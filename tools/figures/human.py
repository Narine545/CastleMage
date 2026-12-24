"""MakeHuman base mesh (CC0) → a shaped, unposed body in metres.

Conventions used by every figure script: metres, +y up, the figure looks along +z, her left hand is on +x.
FIGURE_SRC must point at a folder holding `mh` (github.com/makehumancommunity/makehuman) and
`ual` (github.com/J-Ponzo/gltf-universal-animation-library), both CC0.
"""
import json, os
import numpy as np

SRC = os.environ.get('FIGURE_SRC', '/home/user/gen/src')
DATA = os.path.join(SRC, 'mh/makehuman/data')
BODY_VERTS = 13380


class Obj:
    def __init__(self, path):
        v, vt, f, ft, g = [], [], [], [], []
        group = ''
        for line in open(path):
            p = line.split()
            if not p: continue
            if p[0] == 'v': v.append([float(c) for c in p[1:4]])
            elif p[0] == 'vt': vt.append([float(c) for c in p[1:3]])
            elif p[0] == 'g': group = p[1]
            elif p[0] == 'f':
                q = [c.split('/') for c in p[1:]]
                f.append([int(c[0]) - 1 for c in q]); ft.append([int(c[1]) - 1 if len(c) > 1 and c[1] else 0 for c in q]); g.append(group)
        self.v, self.vt, self.f, self.ft, self.g = np.array(v), np.array(vt), f, ft, np.array(g)


_cache = {}
def target(name):
    if name not in _cache:
        idx, d = [], []
        for line in open(os.path.join(DATA, 'targets', name + '.target')):
            if line[0] == '#' or not line.strip(): continue
            p = line.split(); idx.append(int(p[0])); d.append([float(c) for c in p[1:4]])
        _cache[name] = (np.array(idx, int), np.array(d).reshape(-1, 3))
    return _cache[name]


class Human:
    """`macro`: muscle, weight, height, proportions, cup, firmness in 0..1; race mix; age 'young'/'old' mix."""
    def __init__(self, macro, details, stature=None, shape=None):
        self.shape = shape
        self.stature = stature
        self.obj = Obj(os.path.join(DATA, '3dobjs/base.obj'))
        self.raw = self.obj.v.copy()
        m = {'muscle': .5, 'weight': .5, 'height': .5, 'proportions': .5, 'cup': .5, 'firmness': .5, 'old': 0, 'race': {'caucasian': 1}, **macro}
        three = lambda v, lo, mid, hi: {lo: max(0, 1 - 2 * v), mid: 1 - abs(2 * v - 1), hi: max(0, 2 * v - 1)}
        mus = three(m['muscle'], 'minmuscle', 'averagemuscle', 'maxmuscle'); wei = three(m['weight'], 'minweight', 'averageweight', 'maxweight')
        ages = {'young': 1 - m['old'], 'old': m['old']}
        for a, wa in ages.items():
            if wa <= 0: continue
            for r, wr in m['race'].items(): self.add(f'macrodetails/{r}-female-{a}', wa * wr)
            for mn, wm in mus.items():
                for wn, ww in wei.items():
                    k = wa * wm * ww
                    if k <= 0: continue
                    self.add(f'macrodetails/universal-female-{a}-{mn}-{wn}', k)
                    h = m['height'] * 2 - 1
                    if h: self.add(f"macrodetails/height/female-{a}-{mn}-{wn}-{'max' if h > 0 else 'min'}height", k * abs(h))
                    p = m['proportions'] * 2 - 1
                    if p: self.add(f"macrodetails/proportions/female-{a}-{mn}-{wn}-{'ideal' if p > 0 else 'uncommon'}proportions", k * abs(p))
                    for cn, wc in three(m['cup'], 'mincup', 'averagecup', 'maxcup').items():
                        for fn, wf in three(m['firmness'], 'minfirmness', 'averagefirmness', 'maxfirmness').items():
                            if wc * wf > 0: self.add(f'breast/female-{a}-{mn}-{wn}-{cn}-{fn}', k * wc * wf, True)
        for name, w in details.items(): self.detail(name, w)
        self.finish()

    def add(self, name, w, optional=False):
        if optional and not os.path.exists(os.path.join(DATA, 'targets', name + '.target')): return
        i, d = target(name); self.raw[i] += d * w

    def detail(self, name, w):
        """`eyes/*-eye-scale:0.4` style: '*' = both sides; '|' splits decr/incr names by sign."""
        for side in ('l', 'r') if '*' in name else ('',):
            n = name.replace('*', side)
            if '|' in n:
                stem, _, pair = n.rpartition('-'); lo, hi = pair.split('|'); n = f'{stem}-{hi if w > 0 else lo}'
            self.add(n, abs(w))

    def finish(self):
        o = self.obj
        v = self.raw * 0.1; v = v - [0, v[:BODY_VERTS, 1].min(), 0]; self.unit = 0.1
        if self.stature: k = self.stature / v[:BODY_VERTS, 1].max(); v *= k; self.unit *= k
        if self.shape: v = self.shape(v)
        self.v = v; self.uv = o.vt
        keep = o.g == 'body'
        self.faces = [f for f, k in zip(o.f, keep) if k]; self.fuv = [f for f, k in zip(o.ft, keep) if k]
        self.height = v[:BODY_VERTS, 1].max()

    def group(self, name):
        """Vertex ids of a helper group."""
        return np.unique([i for f, g in zip(self.obj.f, self.obj.g) if g == name for i in f])
    def joint(self, name): return self.v[self.group('joint-' + name)].mean(0)

    def morph(self, parts):
        """Delta of an expression target in metres."""
        d = np.zeros_like(self.v)
        for name, w in parts.items():
            i, t = target(name); d[i] += t * w * self.unit
        return d


class Skeleton:
    """MakeHuman's 163-bone rig: heads, tails, parents and weights read for a given body."""
    def __init__(self, human):
        d = json.load(open(os.path.join(DATA, 'rigs/default.mhskel')))
        J = {k: human.v[i].mean(0) for k, i in d['joints'].items()}
        self.head = {b: J[q['head']] for b, q in d['bones'].items()}; self.tail = {b: J[q['tail']] for b, q in d['bones'].items()}
        self.parent = {b: q['parent'] for b, q in d['bones'].items()}
        self.weights = json.load(open(os.path.join(DATA, 'rigs/default_weights.mhw')))['weights']


def fit_mhclo(path, human):
    """Fit a CC0 `.mhclo` asset to the body. Returns fitted vertices and the Obj."""
    scale = {}; rows = []; reading = False; obj = None
    for line in open(path):
        p = line.split()
        if not p or p[0].startswith('#'): continue
        if p[0] == 'obj_file': obj = p[1]
        elif p[0] in ('x_scale', 'y_scale', 'z_scale'): scale[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
        elif p[0] == 'verts': reading = True
        elif reading:
            if len(p) == 1 and p[0].lstrip('-').isdigit(): rows.append(([int(p[0])] * 3, [1, 0, 0], [0, 0, 0]))
            elif len(p) >= 6 and p[0].isdigit(): rows.append(([int(c) for c in p[:3]], [float(c) for c in p[3:6]], [float(c) for c in p[6:9]] if len(p) >= 9 else [0, 0, 0]))
            else: reading = False
    v = human.v; s = np.array([abs(v[scale[a][0], i] - v[scale[a][1], i]) / scale[a][2] if a in scale else human.unit for i, a in enumerate('xyz')])
    out = np.array([sum(v[i] * w for i, w in zip(ix, ws)) + np.array(off) * s for ix, ws, off in rows])
    return out, Obj(os.path.join(os.path.dirname(path), obj))
