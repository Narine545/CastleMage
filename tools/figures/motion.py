"""Animation: Quaternius' Universal Animation Library (CC0) laid over our skeleton, plus two-bone IK for props."""
import json, os
import numpy as np
from human import SRC
from rig import BONES, INDEX, PARENT, FINGERS, SIDES
from kit import unit, smooth, TAU

FPS = 30
# ---- quaternions, xyzw ---------------------------------------------------------------------------
def qmul(a, b):
    ax, ay, az, aw = np.moveaxis(np.asarray(a, float), -1, 0); bx, by, bz, bw = np.moveaxis(np.asarray(b, float), -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
qinv = lambda q: np.asarray(q) * [-1, -1, -1, 1]
def qrot(q, v): q = np.asarray(q, float); v = np.asarray(v, float); t = 2 * np.cross(q[..., :3], v); return v + q[..., 3:] * t + np.cross(q[..., :3], t)
def qaxis(axis, ang): a = unit(axis); ang = np.asarray(ang, float)[..., None] / 2; return np.concatenate([np.broadcast_to(a, ang.shape[:-1] + (3,)) * np.sin(ang), np.cos(ang)], -1)
def qbetween(a, b): a, b = np.broadcast_arrays(unit(a), unit(b)); q = np.concatenate([np.cross(a, b), 1 + (a * b).sum(-1, keepdims=True)], -1); return unit(q)
def qeuler(x=0, y=0, z=0): return qmul(qaxis([0, 1, 0], y), qmul(qaxis([1, 0, 0], x), qaxis([0, 0, 1], z)))
def slerp(a, b, t):
    a, b = np.broadcast_arrays(np.asarray(a, float), np.asarray(b, float)); t = np.asarray(t, float); t = t[..., None] if t.ndim else t; d = (a * b).sum(-1, keepdims=True); b = np.where(d < 0, -b, b); d = np.clip(abs(d), 0, 1); th = np.arccos(d); s = np.sin(th)
    return unit(np.where(s < 1e-5, a + (b - a) * t, (np.sin((1 - t) * th) * a + np.sin(t * th) * b) / np.maximum(s, 1e-9)))
def qmat(R):
    from scipy.spatial.transform import Rotation; return Rotation.from_matrix(R).as_quat()
def matq(q):
    from scipy.spatial.transform import Rotation; return Rotation.from_quat(q.reshape(-1, 4)).as_matrix().reshape(q.shape[:-1] + (3, 3))


def _names():
    m = {'hips': 'DEF-hips', 'spine1': 'DEF-spine.001', 'spine2': 'DEF-spine.002', 'spine3': 'DEF-spine.003', 'neck': 'DEF-neck', 'head': 'DEF-head'}
    for s in SIDES:
        for a, b in dict(shoulder='shoulder', upperarm='upper_arm', forearm='forearm', hand='hand', thigh='thigh', shin='shin', foot='foot', toe='toe').items(): m[a + s] = f'DEF-{b}.{s}'
        for f in FINGERS:
            for k in (1, 2, 3): m[f'{f}{k}{s}'] = f"DEF-{'thumb' if f == 'thumb' else 'f_' + f}.0{k}.{s}"
    return m


class Library:
    MAP = _names()
    def __init__(self):
        d = os.path.join(SRC, 'ual/glTF'); g = self.g = json.load(open(os.path.join(d, 'AnimationLibrary_Godot_Standard.gltf'))); self.b = open(os.path.join(d, g['buffers'][0]['uri']), 'rb').read(); self.name = {n.get('name'): i for i, n in enumerate(g['nodes'])}; self.par = {c: i for i, n in enumerate(g['nodes']) for c in n.get('children', [])}
        self.anim = {a['name']: a for a in g['animations']}; self.rest = self.globals('A_TPose', np.array([0.]))
    def acc(self, i):
        a = self.g['accessors'][i]; v = self.g['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]; return np.frombuffer(self.b, 'f4', a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
    def length(self, clip): return max(self.acc(s['input']).max() for s in self.anim[clip]['samplers'])
    def globals(self, clip, t):
        """Global rotation and position of every node at times t."""
        ch = {}; a = self.anim[clip]
        for c in a['channels']: s = a['samplers'][c['sampler']]; ch[c['target']['node'], c['target']['path']] = (self.acc(s['input'])[:, 0], self.acc(s['output']))
        Q, P = {}, {}
        def node(i):
            if i in Q: return
            n = self.g['nodes'][i]; q = np.tile(n.get('rotation', [0, 0, 0, 1]), (len(t), 1)); p = np.tile(n.get('translation', [0, 0, 0]), (len(t), 1)).astype(float)
            if (i, 'rotation') in ch: x, y = ch[i, 'rotation']; k = np.clip(np.searchsorted(x, t, 'right') - 1, 0, len(x) - 2) if len(x) > 1 else np.zeros(len(t), int); q = slerp(y[k], y[np.minimum(k + 1, len(y) - 1)], np.clip((t - x[k]) / np.maximum(1e-6, x[np.minimum(k + 1, len(x) - 1)] - x[k]), 0, 1))
            if (i, 'translation') in ch: x, y = ch[i, 'translation']; p = np.stack([np.interp(t, x, y[:, c]) for c in range(3)], -1)
            if i in self.par: j = self.par[i]; node(j); Q[i] = qmul(Q[j], q); P[i] = P[j] + qrot(Q[j], p)
            else: Q[i], P[i] = q, p
        for i in self.name.values(): node(i)
        return Q, P


class Pose:
    """Global rotations [frame][bone] relative to rest plus the hip position; helpers edit it in place."""
    def __init__(self, rig, n): self.rig = rig; self.n = n; self.q = np.tile([0, 0, 0, 1.], (n, len(BONES), 1)); self.hip = np.tile(rig['hips'], (n, 1)); self.prop = {}  # props carry their own global positions
    def copy(self): p = Pose(self.rig, self.n); p.q = self.q.copy(); p.hip = self.hip.copy(); p.prop = {k: v.copy() for k, v in self.prop.items()}; return p
    def __getitem__(self, b): return self.q[:, INDEX[b]]
    def local(self):
        o = np.empty_like(self.q)
        for i, b in enumerate(BONES): p = PARENT[b]; o[:, i] = self.q[:, i] if p is None else qmul(qinv(self.q[:, INDEX[p]]), self.q[:, i])
        return o
    def positions(self):
        P = np.zeros((self.n, len(BONES), 3)); r = self.rig.rest
        for i, b in enumerate(BONES): p = PARENT[b]; P[:, i] = self.hip if p is None else P[:, INDEX[p]] + qrot(self.q[:, INDEX[p]], r[i] - r[INDEX[p]])
        for b, q in self.prop.items(): P[:, INDEX[b]] = q
        return P
    def children(self, b):
        out = []; todo = [b]
        while todo: c = todo.pop(); out.append(c); todo += [k for k, p in PARENT.items() if p == c]
        return [INDEX[c] for c in out if c not in self.prop]
    def turn(self, b, q):
        """Rotate a bone and everything below it, in world axes."""
        q = np.broadcast_to(q, (self.n, 4))
        for i in self.children(b): self.q[:, i] = qmul(q, self.q[:, i])
        return self
    def put(self, b, q, keep=False):
        """Set a bone's global rotation; children follow."""
        q = np.broadcast_to(q, (self.n, 4)); return self.turn(b, qmul(q, qinv(self[b])))
    def reach(self, side, target, pole, hand=None, chain=('upperarm', 'forearm', 'hand')):
        """Two-bone IK: put the wrist (or ankle) at `target`, elbow (knee) towards `pole`."""
        a, b, c = (x + side for x in chain); r = self.rig; target = np.broadcast_to(target, (self.n, 3)).astype(float); A = self.positions()[:, INDEX[a]]; l1, l2 = np.linalg.norm(r[b] - r[a]), np.linalg.norm(r[c] - r[b]); d = target - A; L = np.linalg.norm(d, axis=1); Lc = np.clip(L, abs(l1 - l2) + .01, (l1 + l2) * .998); u = d / L[:, None]; target = A + u * Lc[:, None]
        x = (l1 ** 2 - l2 ** 2 + Lc ** 2) / (2 * Lc); h = np.sqrt(np.maximum(0, l1 ** 2 - x ** 2)); pl = np.broadcast_to(pole, (self.n, 3)); w = unit(pl - u * (pl * u).sum(-1, keepdims=True)); B = A + u * x[:, None] + w * h[:, None]
        # Keep the hinge axis of the joint: it bends in the plane of its rest pose.
        for bone, frm, to, rest in ((a, A, B, r[b] - r[a]), (b, B, target, r[c] - r[b])):
            hinge = np.cross(r[b] - r[a], r[c] - r[b]); f = np.stack([unit(rest), unit(np.cross(hinge, rest)), unit(hinge)], -1); h2 = np.cross(B - A, target - B); y = unit(to - frm); h2 = unit(h2 - y * (h2 * y).sum(-1, keepdims=True)); g = np.stack([y, np.cross(h2, y), h2], -1); self.put(bone, qmat(g @ f.T))
        if hand is not None: self.put(c, hand)
        return self
    def frame_hand(self, side, fingers, palm):
        """Global hand rotation that points the fingers along `fingers` with the palm facing `palm`."""
        r = self.rig; f0, p0 = hand_axes(r, side); F = unit(np.broadcast_to(fingers, (self.n, 3))); P = np.broadcast_to(palm, (self.n, 3)); P = unit(P - F * (P * F).sum(-1, keepdims=True)); A = np.stack([f0, p0, np.cross(f0, p0)], -1); return qmat(np.stack([F, P, np.cross(F, P)], -1) @ A.T)
    def twist(self):
        """Forearm twist bones take half of the hand's roll."""
        for s in SIDES:
            ax = unit(self.rig['hand' + s] - self.rig['forearm' + s]); f = self['forearm' + s]; rel = qmul(qinv(f), self['hand' + s]); d = (rel[:, :3] * ax).sum(-1, keepdims=True); tw = unit(np.concatenate([ax * d, rel[:, 3:]], -1)); self.q[:, INDEX['twist' + s]] = qmul(f, slerp(np.array([0, 0, 0, 1.]), tw, np.full(self.n, .55)))
        return self
    def curl(self, side, amounts, spread=0.0, thumb=(.3, .3, .3)):
        """Close the fingers: amounts for index..pinky, each a triple of angles."""
        r = self.rig; f0, p0 = hand_axes(r, side); ax = np.cross(f0, p0)
        for f, a in zip(FINGERS[1:], amounts):
            for k in (1, 2, 3): b = f'{f}{k}{side}'; h = self['hand' + side] if k == 1 else self[f'{f}{k-1}{side}']; d = unit((r[f'{f}2{side}'] - r[f'{f}1{side}'])); hinge = unit(np.cross(d, p0)); self.put(b, qmul(h, qaxis(hinge, np.full(self.n, a[k - 1]))))
        d = unit(r['thumb2' + side] - r['thumb1' + side]); hinge = unit(np.cross(d, p0 * .8 + (r['middle1' + side] - r['thumb1' + side]) / .1 * .6))
        for k in (1, 2, 3): b = f'thumb{k}{side}'; h = self['hand' + side] if k == 1 else self[f'thumb{k-1}{side}']; self.put(b, qmul(h, qaxis(hinge, np.full(self.n, thumb[k - 1]))))
        return self


def hand_axes(r, side):
    """Rest directions of a hand: along the fingers, and out of the palm."""
    f = unit(r['middle1' + side] - r['hand' + side]); a = unit(r['index1' + side] - r['pinky1' + side]); a = unit(a - f * (a @ f)); p = np.cross(f, a) if side == 'L' else np.cross(a, f)
    c = r['middle3' + side] - r['middle1' + side]
    return f, p if p @ c > 0 else -p


def retarget(lib, clip, rig, t):
    """Lay a library clip over the rig at times t."""
    Q, P = lib.globals(clip, t); Q0, P0 = lib.rest; o = Pose(rig, len(t)); N = lib.name; pos0 = {b: P0[N[s]][0] for b, s in Library.MAP.items()}
    nxt = {'upperarm': 'forearm', 'forearm': 'hand', 'thigh': 'shin', 'shin': 'foot', 'foot': 'toe', 'hand': 'middle1'}
    for b in BONES:
        if b not in Library.MAP: continue
        i = N[Library.MAP[b]]; d = qmul(Q[i], qinv(Q0[i])); al = np.array([0, 0, 0, 1.]); stem, s = (b[:-1], b[-1]) if b[-1] in SIDES else (b, '')
        if stem in nxt: al = qbetween(rig[nxt[stem] + s] - rig[b], pos0[nxt[stem] + s] - pos0[b])
        elif stem[:-1] in FINGERS:
            f, k = stem[:-1], int(stem[-1]); c = f'{f}{min(k + 1, 3)}{s}'; e = f'{f}{min(k, 2)}{s}'; al = qbetween(rig[c] - rig[e], pos0[c] - pos0[e])
        o.q[:, INDEX[b]] = qmul(d, al)
    k = (rig['hips'][1] - .05) / (pos0['hips'][1] - .05); h = P[N['DEF-hips']] - pos0['hips']; o.hip = rig['hips'] + h * k
    for b in BONES:
        if b not in Library.MAP: o.q[:, INDEX[b]] = o.q[:, INDEX[PARENT[b]]]
    return o


def skinning(rig, pose, frame=0):
    """Function moving merged kit arrays into a pose (for previews and occlusion)."""
    P = pose.positions()[frame]; M = matq(pose.q[frame]); T = P - np.einsum('bij,bj->bi', M, rig.rest)
    def f(d):
        w = d['w'][..., None]; j = d['j']; m = (M[j] * w[..., None]).sum(1); t = (T[j] * w).sum(1); return np.einsum('nij,nj->ni', m, d['v']) + t, unit(np.einsum('nij,nj->ni', m, d['n']))
    return f
