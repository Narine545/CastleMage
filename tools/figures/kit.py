"""Modelling kit shared by the figure scripts: skinned part lists, fitted plates, tubes, hair locks, AO and GLB output."""
import json, struct
import numpy as np
import trimesh
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

TAU = np.pi * 2
unit = lambda v: np.asarray(v, float) / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
lerp = lambda a, b, t: a + (b - a) * t
def smooth(a, b, v): u = np.clip((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u)
gauss = lambda x, s: np.exp(-(x / s) ** 2)


def corner_normals(v, f, angle=50):
    """Split normals: faces meet smoothly while they turn by less than `angle` degrees. Returns new (v index, normal, faces)."""
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; fn = np.cross(b - a, c - a); area = np.linalg.norm(fn, axis=1); keep = area > 1e-14; f = f[keep]; fn = fn[keep]; un = unit(fn)
    # Weld by position so that seams of a grid do not show.
    key = np.round(v * 2e5).astype(np.int64); _, weld = np.unique(key, axis=0, return_inverse=True); weld = weld.ravel(); wf = weld[f]
    order = np.argsort(wf.ravel(), kind='stable'); corner_face = np.repeat(np.arange(len(f)), 3)[order]; vert = wf.ravel()[order]
    starts = np.r_[0, np.nonzero(np.diff(vert))[0] + 1, len(vert)]; out = np.zeros((len(f) * 3, 3)); lim = np.cos(np.radians(angle))
    for s, e in zip(starts[:-1], starts[1:]):
        fs = corner_face[s:e]; n = un[fs]; m = (n @ n.T) > lim; out[order[s:e]] = m @ fn[fs]
    out = unit(out); q = np.c_[f.ravel(), np.round(out * 500).astype(np.int64)]; _, first, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    return f.ravel()[first], out[first], inv.reshape(-1, 3)


class Skin:
    """Nearest-point skin weights read off the body."""
    def __init__(self, v, joints, weights): self.tree = cKDTree(v); self.j, self.w, self.n = joints, weights, joints.max() + 1
    def __call__(self, p, k=6):
        d, i = self.tree.query(p, k); q = 1 / (d + 0.004) ** 2; q /= q.sum(1, keepdims=True); W = np.zeros((len(p), self.n)); r = np.arange(len(p))
        for a in range(k):
            for b in range(4): np.add.at(W, (r, self.j[i[:, a], b]), q[:, a] * self.w[i[:, a], b])
        return top4(W)
def top4(W):
    j = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, j, 1); return j.astype(np.uint8), w / w.sum(1, keepdims=True)


class Mesh:
    """One draw call. `kind` selects the material inside the figure shader; aux = (edge distance m, occlusion, kind, flex)."""
    def __init__(self, name): self.name = name; self.parts = []
    def add(self, v, f, uv=None, edge=None, kind=0, flex=0, bone=None, skin=None, angle=50, normals=None, tangent=None, extra=None):
        v = np.asarray(v, float); f = np.asarray(f, int); n = len(v)
        full = lambda x, d: np.full(n, d, float) if x is None else np.broadcast_to(np.asarray(x, float), (n,)).copy()
        uv = np.zeros((n, 2)) if uv is None else np.asarray(uv, float); edge = full(edge, 1.0); flex = full(flex, 0); kind = full(kind, 0)
        if normals is None: ix, nn, f = corner_normals(v, f, angle)
        else: ix, nn = np.arange(n), unit(normals)
        if bone is not None: j = np.zeros((len(ix), 4), np.uint8); j[:, 0] = bone; w = np.zeros((len(ix), 4)); w[:, 0] = 1
        elif isinstance(skin, tuple): j, w = skin[0][ix], skin[1][ix]
        else: j, w = skin(v[ix])
        self.parts.append(dict(v=v[ix], n=nn, f=f, uv=uv[ix], edge=edge[ix], kind=kind[ix], flex=flex[ix], j=j, w=w, t=None if tangent is None else np.asarray(tangent)[ix], x=None if extra is None else np.asarray(extra)[ix]))
        return self
    def merged(self):
        o = {}; base = 0; fs = []
        for p in self.parts: fs.append(p['f'] + base); base += len(p['v'])
        for k in ('v', 'n', 'uv', 'edge', 'kind', 'flex', 'j', 'w'): o[k] = np.concatenate([p[k] for p in self.parts])
        o['f'] = np.concatenate(fs)
        if any(p['t'] is not None for p in self.parts): o['t'] = np.concatenate([p['t'] if p['t'] is not None else np.tile([0, 1, 0], (len(p['v']), 1)) for p in self.parts])
        if any(p['x'] is not None for p in self.parts): o['x'] = np.concatenate([p['x'] if p['x'] is not None else np.zeros((len(p['v']), 3)) for p in self.parts])
        return o
    @property
    def triangles(self): return sum(len(p['f']) for p in self.parts)


def grid_faces(nu, nv, flip=False, close=False):
    """Faces of an nu × nv vertex grid stored row by row (v major)."""
    f = []
    for j in range(nv - 1):
        for i in range(nu if close else nu - 1):
            a, b = j * nu + i, j * nu + (i + 1) % nu; c, d = a + nu, b + nu; f += [[a, b, d], [a, d, c]]
    f = np.array(f); return f[:, ::-1] if flip else f


class Limb:
    """Cylinder coordinates round a body part: t runs along the axis from A to B, angle 0 looks along `front`."""
    def __init__(self, tm, A, B, front, t0=-0.3, t1=1.3, blur=1.6, fill=None, nt=90, na=96):
        self.A, self.B = np.asarray(A, float), np.asarray(B, float); self.len = np.linalg.norm(self.B - self.A); self.a = (self.B - self.A) / self.len
        f = np.asarray(front, float); f = unit(f - self.a * (f @ self.a)); self.f, self.s = f, np.cross(f, self.a); self.t0, self.t1, self.nt, self.na = t0, t1, nt, na
        T, H = np.meshgrid(np.linspace(t0, t1, nt), np.arange(na) / na * TAU, indexing='ij'); d = self.dir(H.ravel()); o = self.A + self.a * (T.ravel() * self.len)[:, None]
        # Outermost hit, but not farther than another limb could be.
        far = 0.32; loc, ray, _ = tm.ray.intersects_location(o + d * far, -d, multiple_hits=False); r = np.full(nt * na, np.nan); r[ray] = np.linalg.norm(loc - o[ray], axis=1) * np.sign(((loc - o[ray]) * d[ray]).sum(1)); r = r.reshape(nt, na)
        bad = ~np.isfinite(r); med = np.nanmedian(r, axis=1); med = np.where(np.isfinite(med), med, np.nanmedian(med)); r[bad] = np.broadcast_to(med[:, None], r.shape)[bad]
        if fill: r = fill(r, T, H)
        self.raw = r; self.r = gaussian_filter(r, (blur, blur), mode=('nearest', 'wrap'))
    def dir(self, th): return np.cos(th)[..., None] * self.f + np.sin(th)[..., None] * self.s
    def R(self, t, th):
        t, th = np.broadcast_arrays(np.asarray(t, float), np.asarray(th, float)); sh = t.shape; t, th = t.ravel(), th.ravel()
        return map_coordinates(self.r, [np.clip((t - self.t0) / (self.t1 - self.t0) * (self.nt - 1), 0, self.nt - 1), th / TAU * self.na % self.na], order=1, mode='grid-wrap').reshape(sh)
    def at(self, t, th, off=0): t, th = np.broadcast_arrays(np.asarray(t, float), np.asarray(th, float)); return self.A + self.a * (t * self.len)[..., None] + self.dir(th) * (self.R(t, th) + off)[..., None]


def plate(mesh, P, kind=0, bone=None, skin=None, rim=0.0032, thick=0.0025, rims='uUvV', wrap=False, uvs=1.0, angle=50, edge0=0.0, flex=0, out=None, turn=1.0):
    """A sheet of metal from a grid of outer points P[v][u]; borders named in `rims` are rolled over (u,U = first and last column)."""
    P = np.asarray(P, float); nv, nu = P.shape[:2]
    du = np.gradient(P, axis=1) if not wrap else (np.roll(P, -1, 1) - np.roll(P, 1, 1)) / 2; dv = np.gradient(P, axis=0); n = unit(np.cross(du, dv))
    if out is not None and ((P - out) * n).sum() < 0: n = -n
    lu = np.linalg.norm(np.diff(P, axis=1), axis=2); lv = np.linalg.norm(np.diff(P, axis=0), axis=2); cu = np.c_[np.zeros(nv), np.cumsum(lu, 1)]; cv = np.r_[np.zeros((1, nu)), np.cumsum(lv, 0)]
    E = np.minimum(cv, cv[-1:] - cv);
    if not wrap: E = np.minimum(E, np.minimum(cu, cu[:, -1:] - cu))
    U = np.stack([cu - cu[:, -1:] / 2, cv], -1) * uvs; rows = [(P, U, E + edge0)]
    # Rolled lip: a bead that climbs out of the sheet, turns over and ends underneath.
    prof = [(0.35, 0.85), (1.15, 0.90), (1.50, -0.10), (0.75, -1.0)]
    def lip(Q, N, T, UQ):
        L = [Q + T * (a * rim * turn) + N * (b * rim) for a, b in prof]; return [Q] + L, [UQ + [0, 0]] * (len(prof) + 1)
    V, F, UV, ED, off = [], [], [], [], 0
    def push(G, UG, EG, flip, close=False):
        nonlocal off; m, k = G.shape[:2]; V.append(G.reshape(-1, 3)); UV.append(UG.reshape(-1, 2)); ED.append(np.broadcast_to(EG, (m, k)).ravel()); F.append(grid_faces(k, m, flip, close) + off); off += m * k
    test = np.cross(P[0, 1] - P[0, 0], P[1, 0] - P[0, 0]) @ n[0, 0] + np.cross(P[nv // 2, nu // 2 + 1] - P[nv // 2, nu // 2], P[nv // 2 + 1, nu // 2] - P[nv // 2, nu // 2]) @ n[nv // 2, nu // 2]
    flip = test < 0; push(P, U, E + edge0, flip, wrap)
    # No underside: the shader lights both faces, and the lip hides the missing thickness.
    if rim > 0:
        for side in rims:
            if side in 'uU' and wrap: continue
            Q, N, T, Uq = {'u': (P[:, 0], n[:, 0], unit(P[:, 0] - P[:, 1]), U[:, 0]), 'U': (P[:, -1], n[:, -1], unit(P[:, -1] - P[:, -2]), U[:, -1]), 'v': (P[0], n[0], unit(P[0] - P[1]), U[0]), 'V': (P[-1], n[-1], unit(P[-1] - P[-2]), U[-1])}[side]
            L, UL = lip(Q, N, T, Uq); G = np.stack(L); k = side in 'vU'
            push(G, np.stack(UL), 0.0, flip ^ (side in 'vU') , wrap)
    mesh.add(np.concatenate(V), np.concatenate(F), np.concatenate(UV), np.concatenate(ED), kind, flex, bone, skin, angle); return n


def tube(mesh, path, rad, sides=8, kind=0, bone=None, skin=None, caps=True, flat=1.0, up=(0, 1, 0), edge=1.0, uvs=1.0, closed=False, angle=70, flex=0):
    """Swept tube; `flat` squashes the section along the frame's second axis."""
    P = np.asarray(path, float); n = len(P); r = np.broadcast_to(np.asarray(rad, float), (n,)); T = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0)) if closed else unit(np.gradient(P, axis=0))
    A = np.cross(np.broadcast_to(up, P.shape), T); weak = np.linalg.norm(A, axis=1) < 0.05; A[weak] = np.cross([1, 0, 0], T[weak]); A = unit(A)
    for i in range(1, n):
        if A[i] @ A[i - 1] < 0: A[i] = -A[i]
    B = np.cross(T, A); th = np.arange(sides) / sides * TAU; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    V = P[:, None] + (np.cos(th)[None, :, None] * A[:, None] + np.sin(th)[None, :, None] * flat * B[:, None]) * r[:, None, None]; uv = np.stack(np.broadcast_arrays(th[None] / TAU * r.max() * 6, L[:, None]), -1)
    v = V.reshape(-1, 3); f = grid_faces(sides, n, True, True)
    if closed: k = (n - 1) * sides; f = np.r_[f, [[k + (i + 1) % sides, k + i, i] for i in range(sides)], [[k + (i + 1) % sides, i, (i + 1) % sides] for i in range(sides)]]
    elif caps:
        m = len(v); v = np.r_[v, [P[0], P[-1]]]; f = np.r_[f, [[m, i, (i + 1) % sides] for i in range(sides)], [[m + 1, (n - 1) * sides + (i + 1) % sides, (n - 1) * sides + i] for i in range(sides)]]; uv = np.r_[uv.reshape(-1, 2), [[0, 0], [0, 0]]]
    mesh.add(v, f, uv.reshape(-1, 2) * uvs, edge, kind, flex, bone, skin, angle); return mesh


def lathe(mesh, origin, axis, prof, seg=20, kind=0, bone=None, skin=None, front=(0, 0, 1), edge=1.0, sx=1.0, angle=45, close=True):
    """Profile [(radius, height)] turned round `axis`."""
    a = unit(axis); f = np.asarray(front, float); f = f - a * (f @ a); f = unit(f) if np.linalg.norm(f) > 1e-6 else unit(np.cross(a, [1, 0, 0])); s = np.cross(f, a); th = np.arange(seg) / seg * TAU; pr = np.asarray(prof, float)
    V = np.asarray(origin) + a * pr[:, 1, None, None] + (np.cos(th)[:, None] * f + np.sin(th)[:, None] * s * sx)[None] * pr[:, 0, None, None]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]
    uv = np.stack(np.broadcast_arrays(th[None] / TAU * pr[:, 0].max() * 6, L[:, None]), -1); mesh.add(V.reshape(-1, 3), grid_faces(seg, len(pr), True, True), uv.reshape(-1, 2), edge, kind, 0, bone, skin, angle); return mesh


def rivet(mesh, p, n, r=0.0042, kind=0, bone=None, skin=None): lathe(mesh, np.asarray(p), n, [(r * 1.15, -0.001), (r, r * 0.35), (r * 0.62, r * 0.75), (0.0001, r * 0.9)], 7, kind, bone, skin, front=(0.3, 0.9, 0.2), angle=80)


def lock(mesh, path, width, outward, thick=0.34, sides=5, kind=0, bone=None, skin=None, flex=None, seed=0.0, shade=1.0, curl=0.0):
    """One hair lock: a lens-shaped tapering sweep. Tangent = growth direction, uv = (across, metres along)."""
    P = np.asarray(path, float); n = len(P); T = unit(np.gradient(P, axis=0)); w = np.asarray(width, float); N = np.asarray(outward, float); N = unit(N - T * (N * T).sum(1, keepdims=True)); S = np.cross(T, N)
    th = np.arange(sides) / sides * TAU; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    V = P[:, None] + (np.cos(th)[None, :, None] * S[:, None] + np.sin(th)[None, :, None] * thick * N[:, None]) * w[:, None, None] / 2
    nn = unit(np.cos(th)[None, :, None] * S[:, None] * 0.75 + np.sin(th)[None, :, None] * N[:, None]); uv = np.stack(np.broadcast_arrays(np.cos(th)[None] * 0.5 + 0.5 + seed, L[:, None]), -1); t = np.broadcast_to(T[:, None], V.shape)
    e = np.broadcast_to((L[-1] - L)[:, None], V.shape[:2]).ravel(); fx = np.broadcast_to((np.zeros(n) if flex is None else np.asarray(flex))[:, None], V.shape[:2]).ravel()
    mesh.add(V.reshape(-1, 3), grid_faces(sides, n, True, True), uv.reshape(-1, 2), e, shade, fx, bone, skin, normals=nn.reshape(-1, 3), tangent=t.reshape(-1, 3))


# ---- output ----------------------------------------------------------------------------------
class Glb:
    """Minimal, standard glTF 2.0 binary writer."""
    def __init__(self): self.g = dict(asset=dict(version='2.0', generator='CastleMage tools/figures'), buffers=[{}], bufferViews=[], accessors=[], meshes=[], nodes=[], materials=[], skins=[], animations=[], scenes=[dict(nodes=[])], scene=0); self.b = bytearray()
    def acc(self, a, kind, norm=False, target=None):
        a = np.ascontiguousarray(a); ct = {np.dtype('f4'): 5126, np.dtype('u4'): 5125, np.dtype('u2'): 5123, np.dtype('i2'): 5122, np.dtype('u1'): 5121, np.dtype('i1'): 5120}[a.dtype]
        while len(self.b) % 4: self.b += b'\0'
        w = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[kind]; bv = dict(buffer=0, byteOffset=len(self.b), byteLength=a.nbytes)
        if target: bv['target'] = target
        self.b += a.tobytes(); self.g['bufferViews'].append(bv); q = dict(bufferView=len(self.g['bufferViews']) - 1, componentType=ct, count=a.size // w, type=kind)
        if norm: q['normalized'] = True
        if kind == 'VEC3' and ct == 5126 or kind == 'SCALAR' and ct == 5126: r = a.reshape(-1, w); q['min'] = r.min(0).tolist(); q['max'] = r.max(0).tolist()
        self.g['accessors'].append(q); return len(self.g['accessors']) - 1
    def save(self, path):
        while len(self.b) % 4: self.b += b'\0'
        self.g['buffers'][0]['byteLength'] = len(self.b)
        for k in [k for k, v in self.g.items() if v == []]: del self.g[k]
        j = json.dumps(self.g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
        with open(path, 'wb') as o: o.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(self.b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(self.b), 0x004E4942) + self.b)
