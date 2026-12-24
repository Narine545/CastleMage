"""Reduction, occlusion and GLB export shared by the figures."""
import numpy as np
import trimesh, fast_simplification
from scipy.spatial import cKDTree
from kit import *
from motion import skinning, qmul
from rig import BONES, INDEX, PARENT


def reduce_part(p, ratio, floor=60, angle=48):
    """Quadric reduction of one part; every attribute, the fine normals too, is read back off the dense surface."""
    if len(p['f']) <= floor or ratio >= 1: return p
    v = p['v']; _, first, inv = np.unique(np.round(v * 1e5).astype(np.int64), axis=0, return_index=True, return_inverse=True); f = inv.ravel()[p['f']]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    q, g = fast_simplification.simplify((v[first] * 10).astype(np.float32), f.astype(np.int32), target_count=int(max(floor * .6, len(f) * ratio)), agg=4); q = q / 10.0; g = g.astype(int)
    a, b, c = q[g[:, 0]], q[g[:, 1]], q[g[:, 2]]; fn = np.cross(b - a, c - a); ar = np.linalg.norm(fn, axis=1); g, fn = g[ar > 1e-10], unit(fn[ar > 1e-10])
    k = min(10, len(v)); d, i = cKDTree(v).query(q[g.ravel()], k); face = np.repeat(fn, 3, 0); same = (p['n'][i] * face[:, None]).sum(-1); w = np.clip(same - np.cos(np.radians(angle + 14)), .0, 1) + 1e-5; w = w ** .5 / (d + 4e-4) ** 2; best = w.argmax(1); r = np.arange(len(i)); uv0 = p['uv'][i[r, best]]; near = np.linalg.norm(p['uv'][i] - uv0[:, None], axis=-1) < 6 * d.max(1)[:, None] + .02; w = w * near; w /= w.sum(1, keepdims=True)
    take = lambda x: (x[i] * w.reshape(w.shape + (1,) * (x.ndim - 1))).sum(1); W = np.zeros((len(i), len(BONES)))
    for a in range(k):
        for b in range(4): np.add.at(W, (r, p['j'][i[:, a], b]), w[:, a] * p['w'][i[:, a], b])
    j, sw = top4(W); o = dict(v=q[g.ravel()], n=unit(take(p['n'])), uv=take(p['uv']), edge=take(p['edge']), kind=p['kind'][i[r, best]], flex=take(p['flex']), j=j, w=sw, t=None if p['t'] is None else unit(take(p['t'])), x=None)
    # Corners of one vertex share it unless the surface breaks or the texture jumps there.
    first, inv, seen = [], np.zeros(len(i), int), {}
    for c, vid in enumerate(g.ravel()):
        for s in seen.setdefault(vid, []):
            if o['n'][first[s]] @ o['n'][c] > .90 and abs(o['uv'][first[s]] - o['uv'][c]).max() < .012: inv[c] = s; break
        else: inv[c] = len(first); seen[vid].append(len(first)); first.append(c)
    for n in ('v', 'n', 'uv', 'edge', 'kind', 'flex', 'j', 'w', 't'):
        if o[n] is not None: o[n] = o[n][first]
    o['f'] = inv.reshape(-1, 3); return o


def reduced(mesh, ratio, floor=60, skip=()):
    m = Mesh(mesh.name); m.parts = [p if int(p['kind'][0]) in skip else reduce_part(p, ratio, floor) for p in mesh.parts]; return m


def occlusion(targets, blockers, reach=.45, rays=56, ground=None):
    """Hemisphere occlusion. targets / blockers are lists of (v, n) and (v, f) in the pose to be shaded."""
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    vs, fs, b = [], [], 0
    for v, f in blockers: vs.append(v); fs.append(f + b); b += len(v)
    if ground is not None: vs.append(np.array([[-3, ground, -3], [3, ground, -3], [3, ground, 3], [-3, ground, 3.]])); fs.append(np.array([[0, 1, 2], [0, 2, 3]]) + b)
    scene = RayMeshIntersector(trimesh.Trimesh(np.concatenate(vs), np.concatenate(fs), process=False), scale_to_box=False)._scene; i = np.arange(rays) + .5; ph = np.pi * (1 + 5 ** .5) * i; z = np.sqrt(1 - i / rays * .98); s = np.sqrt(1 - z * z); H = np.stack([np.cos(ph) * s, np.sin(ph) * s, z], -1); out = []
    for v, n in targets:
        a = unit(np.cross(n, np.where(abs(n[:, :1]) < .8, [[1., 0, 0]], [[0, 1., 0]]))); b = np.cross(n, a); acc = np.zeros(len(v)); o = (v + n * .0028).astype(np.float32)
        for h in H: d = scene.run(o, (a * h[0] + b * h[1] + n * h[2]).astype(np.float32), query='DISTANCE'); acc += np.where(d < reach, 1 - np.clip(d / reach, 0, 1) ** .7, 0)
        out.append(np.clip(1 - acc / rays, 0, 1))
    return out


class Figure(Glb):
    """A skinned figure in one GLB: standard skin and clips, extra vertex data in `_AUX` / `_FLOW`."""
    def __init__(self, rig, props=('prop', 'prop2')):
        super().__init__(); g = self.g; g['extensionsUsed'] = ['KHR_mesh_quantization']; g['extensionsRequired'] = ['KHR_mesh_quantization']; self.rig = rig; r = rig.rest
        for i, b in enumerate(BONES):
            p = PARENT[b]; n = dict(name=b, translation=[round(float(x), 6) for x in (r[i] - (r[INDEX[p]] if p and b not in props else 0))]); c = [INDEX[k] for k, q in PARENT.items() if q == b]
            if c: n['children'] = c
            g['nodes'].append(n)
        ib = np.tile(np.eye(4, dtype='f4'), (len(BONES), 1, 1)); ib[:, 3, :3] = -r; g['skins'].append(dict(joints=list(range(len(BONES))), skeleton=0, inverseBindMatrices=self.acc(ib.reshape(-1, 16), 'MAT4'))); g['scenes'][0]['nodes'] = [0]; g['materials'].append(dict(name='figure', doubleSided=True))
    def save(self, path):
        import os, subprocess, tempfile
        with tempfile.TemporaryDirectory() as tmp:
            raw = os.path.join(tmp, 'figure.glb')
            super().save(raw)
            subprocess.run(['node', os.path.join(os.path.dirname(__file__), 'pack.mjs'), raw, path], check=True)

    def mesh(self, name, v, n, f, uv, j, w, aux, flow=None, morphs=None):
        i8 = lambda a: np.clip(np.round(np.asarray(a) * 127), -127, 127).astype('i1'); u8 = lambda a: np.clip(np.round(np.asarray(a) * 255), 0, 255).astype('u1'); four = lambda a: np.c_[a, np.zeros(len(a), a.dtype)]; w = np.asarray(w) / np.sum(w, 1, keepdims=True); w8 = np.round(w * 255).astype(int); w8[np.arange(len(w8)), w8.argmax(1)] += 255 - w8.sum(1)
        # Vertices in order of use: friendlier to the vertex cache and to compression.
        order = np.unique(f.ravel(), return_index=True); ids = order[0][np.argsort(order[1])]; back = -np.ones(len(v), int); back[ids] = np.arange(len(ids)); f = back[f]; T = lambda a: np.asarray(a)[ids]
        at = dict(POSITION=self.acc(T(v).astype('f4'), 'VEC3', target=34962), NORMAL=self.acc(four(i8(T(n))), 'VEC4', True, 34962), TEXCOORD_0=self.acc(T(uv).astype('f4'), 'VEC2', target=34962), JOINTS_0=self.acc(T(j).astype('u1'), 'VEC4', target=34962), WEIGHTS_0=self.acc(T(w8).astype('u1'), 'VEC4', True, 34962), _AUX=self.acc(u8(T(aux)), 'VEC4', True, 34962))
        # glTF wants VEC3 normals: same bytes, stride 4.
        a = self.g['accessors'][at['NORMAL']]; a['type'] = 'VEC3'; self.g['bufferViews'][a['bufferView']]['byteStride'] = 4
        if flow is not None: at['_FLOW'] = self.acc(i8(T(flow)), 'VEC4', True, 34962)
        m = dict(name=name, primitives=[dict(attributes=at, indices=self.acc(f.ravel().astype('u2' if len(ids) < 65536 else 'u4'), 'SCALAR', target=34963), material=0)])
        if morphs:
            ex = m['extras'] = dict(morphs=[])
            for k, (d, dn) in morphs.items(): d, dn = T(d), T(dn); s = float(abs(d).max()); ex['morphs'].append(dict(name=k, scale=s, position=self.acc(four(i8(d / s)), 'VEC4', True), normal=self.acc(four(i8(np.clip(dn, -1, 1))), 'VEC4', True)))
        self.g['meshes'].append(m); self.g['nodes'].append(dict(name=name, mesh=len(self.g['meshes']) - 1, skin=0)); self.g['scenes'][0]['nodes'].append(len(self.g['nodes']) - 1); print(f'  {name}: {len(f)} triangles, {len(ids)} vertices'); return self
    def clip(self, name, t, pose, skip=('eyeL', 'eyeR')):
        from motion import qinv, qrot
        L = pose.local(); P = pose.positions(); inp = self.acc(t.astype('f4'), 'SCALAR'); one = None; S, C = [], []
        for i, b in enumerate(BONES):
            if b in skip or (b in ('prop', 'prop2') and b not in pose.prop): continue
            q = L[:, i].copy()
            for k in range(1, len(q)):
                if q[k] @ q[k - 1] < 0: q[k] = -q[k]
            still = abs(q - q[0]).max() < 2e-4
            if still:
                if abs(q[0] - [0, 0, 0, 1]).max() < 1e-4: continue
                if one is None: one = self.acc(np.zeros(1, 'f4'), 'SCALAR')
                q = q[:1]
            S.append(dict(input=one if still else inp, output=self.acc(np.round(q * 32767).astype('i2'), 'VEC4', True), interpolation='LINEAR')); C.append(dict(sampler=len(S) - 1, target=dict(node=i, path='rotation')))
        def move(i, x): S.append(dict(input=inp, output=self.acc(x.astype('f4'), 'VEC3'), interpolation='LINEAR')); C.append(dict(sampler=len(S) - 1, target=dict(node=i, path='translation')))
        move(INDEX['hips'], P[:, INDEX['hips']])
        for b in pose.prop: p = INDEX[PARENT[b]]; move(INDEX[b], qrot(qinv(pose.q[:, p]), P[:, INDEX[b]] - P[:, p]))
        self.g['animations'].append(dict(name=name, samplers=S, channels=C))
