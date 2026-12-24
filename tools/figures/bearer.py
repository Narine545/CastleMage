"""The Свечница: a thin old body under a hat, a fall of hair, a fringed shawl and rags, with her five candles and a curved knife."""
import numpy as np
import trimesh
from scipy.ndimage import gaussian_filter1d
from human import Human, BODY_VERTS
from rig import Rig, INDEX, BONES, FINGERS
from kit import *
from knight import STEEL, CLOTH, LEATHER, BLADE, SHAWL, BLACK, ENAMEL, two

PALE, WAX, FELT, INDIGO, IRON = 10, 11, 12, 13, 14
MACRO = dict(muscle=.30, weight=.14, height=.74, proportions=.72, cup=.25, firmness=.35, old=.55, race={'caucasian': .8, 'asian': .2})
STATURE = 1.74
# Outline of the hair from the hat to the hips: height, half width, half depth, centre z. Wide enough for the arms that hang inside it.
FALL = np.array([[.60, .205, .175, .010], [.78, .232, .190, .010], [.96, .254, .200, .006], [1.14, .262, .202, .002], [1.28, .258, .192, -.004], [1.38, .234, .172, -.002], [1.46, .180, .146, .008], [1.54, .128, .128, .018], [1.62, .100, .106, .020], [1.72, .072, .076, .014], [1.80, .040, .040, .010]])
_y = np.linspace(.60, 1.80, 121); _f = np.stack([gaussian_filter1d(np.interp(_y, FALL[:, 0], FALL[:, i]), 3.0, mode='nearest') for i in (1, 2, 3)], -1)
def fall(y, a, off=0.0):
    """Point on that outline; a = 0 looks along +z, a = +90° is her left."""
    y, a = np.broadcast_arrays(np.asarray(y, float), np.asarray(a, float)); rx, rz, oz = (np.interp(y, _y, _f[:, i]) for i in range(3)); s, c = np.sin(a), np.cos(a); r = 1 / np.sqrt((s / rx) ** 2 + (c / rz) ** 2) + off; return np.stack([s * r, y, c * r + oz], -1)
def spine(p):
    """Weights by height alone: hair and shawl hang from the head and the shoulders."""
    rows = [(.90, 'hips'), (1.02, 'spine1'), (1.16, 'spine2'), (1.36, 'spine3'), (1.50, 'neck'), (1.61, 'head')]; W = np.zeros((len(p), len(BONES))); ys = np.array([r[0] for r in rows]); k = np.clip(np.searchsorted(ys, p[:, 1]) - 1, 0, len(ys) - 2); t = np.clip((p[:, 1] - ys[k]) / (ys[k + 1] - ys[k]), 0, 1); ids = np.array([INDEX[r[1]] for r in rows]); r = np.arange(len(p)); W[r, ids[k]] += 1 - t; W[r, ids[k + 1]] += t; return top4(W)
def hang(p):
    """Skirts: from the hips down each side goes with its leg."""
    j = np.zeros((len(p), 4), np.uint8); w = np.zeros((len(p), 4)); d = np.clip((.96 - p[:, 1]) / .40, 0, 1) * .80; s = smooth(-.13, .13, p[:, 0]); j[:, 1] = INDEX['thighL']; j[:, 2] = INDEX['thighR']; w[:, 0] = 1 - d; w[:, 1] = d * s; w[:, 2] = d * (1 - s); return j, w
wide = lambda y: np.interp(y, [.30, .55, .80, .98, 1.06], [.285, .262, .222, .180, .160])


class Bearer:
    PITCH = 0.0
    def __init__(self):
        self.H = H = Human(MACRO, {'head/head-scale-horiz-decr|incr': -.1}, STATURE); self.R = R = Rig(H); v = self.v = H.v[:BODY_VERTS]; q = np.array(list(H.faces)); self.tri = np.r_[q[:, [0, 1, 2]], q[:, [0, 2, 3]]]; self.main = R.W[:BODY_VERTS].argmax(1); self.skin = Skin(v, R.j[:BODY_VERTS], R.w[:BODY_VERTS])
        self.gear = Mesh('gear'); self.hair = Mesh('hair'); self.light = Mesh('light'); self.knife = Mesh('knife'); self.rng = np.random.default_rng(733); self.tips = []
        self.body(); self.sleeves(); self.skirts(); self.boots(); self.shawl(); self.hat(); self.locks(); self.candles(); self.dagger()
    sub = lambda s, bones: trimesh.Trimesh(s.v, s.tri[np.isin(s.main, [INDEX[b] for b in bones])[s.tri].all(1)], process=False)

    def body(self):
        """Hands and wrists as they are, stockings a little proud of the legs."""
        v, f = self.v, self.tri; n = trimesh.Trimesh(v, f, process=False).vertex_normals; R = self.R; tips = []
        for s in 'LR':
            for g in FINGERS: a, b = R[f'{g}2{s}'], R[f'{g}3{s}']; tips.append(b + unit(b - a) * .024)
        hand = np.isin(self.main, [i for i, b in enumerate(BONES) if b[:-1] in ('hand', 'twist') or b[:-2] in FINGERS]); leg = np.isin(self.main, [INDEX[b + s] for b in ('thigh', 'shin') for s in 'LR'])
        for m, kind, out in ((hand, PALE, -.0006), (leg, CLOTH, .004)):
            q = f[m[f].all(1)]; use = np.unique(q); k = -np.ones(len(v), int); k[use] = np.arange(len(use)); P = (v + n * out)[use]; tip = np.linalg.norm(P[:, None] - np.array(tips)[None], axis=-1).min(1) if kind == PALE else 1
            self.gear.add(P, k[q], np.stack([P[:, 0] + P[:, 2], P[:, 1]], -1), tip, kind, skin=(R.j[use], R.w[use]), angle=180)

    def sheet(self, P, kind, skin, edge, flex=0, uv=None, angle=80, mesh=None):
        """Open grid P[v][u] → cloth."""
        nv, nu = P.shape[:2]; du = np.linalg.norm(np.diff(P, axis=1), axis=2); dv = np.linalg.norm(np.diff(P, axis=0), axis=2); U = np.stack([np.c_[np.zeros(nv), np.cumsum(du, 1)], np.r_[np.zeros((1, nu)), np.cumsum(dv, 0)]], -1) if uv is None else uv
        c = P.reshape(-1, 3); f = grid_faces(nu, nv); a = c[f[len(f) // 2]]; o = a.mean(0) * [1, 0, 1]
        if np.cross(a[1] - a[0], a[2] - a[0]) @ o < 0: f = f[:, ::-1]
        (mesh or self.gear).add(c, f, U.reshape(-1, 2), np.broadcast_to(edge, (nv, nu)).ravel(), kind, np.broadcast_to(flex, (nv, nu)).ravel(), skin=skin, angle=angle)

    def sleeves(self):
        rng = self.rng; n = 49; th = np.linspace(0, TAU, n)
        for s, sg in (('L', 1), ('R', -1)):
            S, E, W = (self.R[b + s] for b in ('upperarm', 'forearm', 'hand')); up = Limb(self.sub(['upperarm' + s, 'shoulder' + s]), S, E, (0, 0, 1), -.05, 1.1, blur=2.5); lo = Limb(self.sub(['forearm' + s, 'twist' + s]), E, W, (0, 0, 1), -.1, 1.05, blur=2.5)
            u = np.linspace(0, 1, 13)[:, None]; self.sheet(up.at(lerp(.05, 1.04, u), th, .012 + .005 * np.sin(u * 30 + th * 2)), CLOTH, self.skin, 1)
            if s == 'R':
                # Bell sleeve, torn at the wrist: the arm that holds the light.
                tear = .86 + .10 * np.sin(th * 5 + 1) * np.sin(th * 2) + .05 * rng.random(n); tear[-1] = tear[0]; t = lerp(-.10, tear, u); self.sheet(lo.at(t, th, .010 + .030 * u ** 2 * (1 + .35 * np.sin(th * 7))), CLOTH, self.skin, (1 - u) * .25, .06 * u ** 2)
            else:
                self.sheet(lo.at(lerp(-.10, .84, u), th, .010 + .004 * np.sin(u * 26 + th)), CLOTH, self.skin, 1)
                # Three gathered frills, each edged with little beads.
                for t0, w in ((.36, .020), (.58, .022), (.80, .027)):
                    k = np.linspace(0, 1, 5)[:, None]; q = np.linspace(0, TAU, 97); rf = .011 + w * k ** .8 * (1 + .30 * np.sin(q * 15)) ; self.sheet(lo.at(t0 + .13 * k + .012 * np.cos(q * 15) * k, q, rf), CLOTH, self.skin, (1 - k) * .03)
                    for a in np.arange(15) / 15 * TAU + .1: c = lo.at(t0 + .135, a, .011 + w * 1.28); lathe(self.gear, c - lo.a * .003, lo.a, [(.0002, 0), (.0034, .0025), (.0034, .0055), (.0002, .008)], 6, IRON, skin=self.skin)

    def skirts(self):
        rng = self.rng; n = 121; a = np.linspace(0, TAU, n); u = np.linspace(0, 1, 20)[:, None]
        def ring(y, a, off=0, fold=0): r = wide(y) + off + fold; return np.stack([np.sin(a) * r, y + 0 * a, np.cos(a) * r * .90 + .004], -1)
        # The good skirt underneath: indigo, veined with black, a hem of bobbles.
        low = .525 + .030 * np.cos(a * 9) + .025 * np.cos(a - 1); y = lerp(1.05, low, u); f = (.010 * np.sin(a * 13 + .8 * np.sin(a * 3)) + .006 * np.sin(a * 22)) * smooth(.05, .6, u); P = ring(y, a, 0, f); self.sheet(P, INDIGO, hang, y - low, .24 * u ** 1.6)
        for i in range(0, n - 1, 5): c = P[-1, i]; lathe(self.gear, c + [0, -.014, 0], (0, 1, 0), [(.0002, 0), (.0062, .004), (.0072, .008), (.0050, .013), (.0002, .016)], 7, IRON, skin=hang)
        # Black rags over it, open at her left knee and long behind and on the right.
        for layer in range(3):
            m = 26
            for i in range(m):
                c = (i + .5 * layer + .5 * rng.random()) / m * TAU; left = gauss((c - .85 + np.pi) % TAU - np.pi, .75)
                if rng.random() < left * 1.1: continue
                right = .5 - .5 * np.cos(c - 1.2); end = lerp(.62, .37, right) + .11 * rng.random() - (.10 if rng.random() < .12 else 0); w = TAU / m * (.75 + .5 * rng.random()); k = np.linspace(0, 1, 15)[:, None]; q = np.linspace(-1, 1, 5); y = lerp(1.045, end, k) - .025 * (1 - abs(q)) * k
                ph = rng.random() * TAU; shape = (1 - .75 * smooth(.55, 1.0, k) ** 1.4) * (1 + .22 * np.sin(k * 13 + ph)); aa = c + q * w * shape + .16 * np.sin(k * 3.0 + ph) * k ** 1.5; off = .012 + .009 * layer + .012 * np.sin(k * 5 + ph) * k + .010 * (1 - q ** 2)
                self.sheet(ring(y, aa, off), CLOTH, hang, np.minimum((1 - k) * .3, (1 - abs(q)) * .02 + .002), (.10 + .45 * rng.random()) * k ** 1.7 + .02 * k)
        # Threads that have come loose.
        for i in range(46): c = rng.random() * TAU; y0 = .50 + .18 * rng.random(); l = .08 + .14 * rng.random(); k = np.linspace(0, 1, 5); P = ring(y0 - l * k, c + .10 * np.sin(k * 3 + i) * k, .022); self.ribbon(P, .0030, CLOTH, hang, .75 * k)
        self.ribbon(ring(1.035 + .006 * np.sin(a * 2), a, .030), .040, LEATHER, hang, 0 * a)

    def ribbon(self, P, width, kind, skin, flex):
        P = np.asarray(P, float); T = unit(np.gradient(P, axis=0)); S = unit(np.cross(T, unit(P * [1, 0, 1]))) * width / 2; self.sheet(np.stack([P - S, P + S], 1), kind, skin, .01, np.asarray(flex)[:, None])

    def boots(self):
        """Laced ankle boots with a needle toe, one loft from shaft to tip."""
        g = self.gear; m = 24; ph = np.linspace(0, TAU, m, endpoint=False)
        for s, sg in (('L', 1), ('R', -1)):
            K, A, B = (self.R[b + s] for b in ('shin', 'foot', 'toe')); d = unit((B - A) * [1, 0, 1]); x = np.cross([0, 1, 0], d); foot = [INDEX['foot' + s], INDEX['toe' + s]]; v = self.v[np.isin(self.main, foot)]; ln = ((v - A) @ d).max(); tip = ln + .085; heel = ((v - A) @ d).min()
            shaft = lambda y: A + (K - A) * ((y - A[1]) / (K[1] - A[1]))
            # Rings: centre, the two half axes, how flat the sole is.
            rows = []
            for y, w, dep in ((.315, .047, .055), (.306, .049, .057), (.28, .046, .054), (.24, .042, .049), (.19, .0385, .046), (.145, .0385, .049), (.112, .040, .056)): c = shaft(y); rows.append((c * [1, 0, 1] + [0, y, 0] - d * .004, x * w, d * dep, 0))
            for t, w, top in ((.10, .0375, .100), (.24, .0375, .088), (.40, .0385, .071), (.56, .0400, .057), (.72, .0350, .046), (.86, .0235, .036), (.95, .0125, .031), (.995, .0045, .029)):
                z = lerp(-.010, tip, t); zc = z; bow = .012 * smooth(.6, 1, t); rows.append((A * [1, 0, 1] + d * zc + x * (-sg * .004) + [0, (top + .006) / 2 + bow, 0], x * w, np.array([0, (top - .006) / 2, 0]) - d * .016 * (1 - t), 1))
            P = []
            for c, a, b, flat in rows:
                q = c + np.cos(ph)[:, None] * a + np.sin(ph)[:, None] * b
                if flat: q = c + (np.sign(np.cos(ph)) * abs(np.cos(ph)) ** .85)[:, None] * a + (np.where(np.sin(ph) < 0, -abs(np.sin(ph)) ** .5, np.sin(ph)))[:, None] * b
                P.append(q)
            # Heel cup: pull the back of the last shaft rings onto the heel, then close underneath.
            P = np.array(P); back = A * [1, 0, 1] + d * (heel + .004)
            for i in range(5, 7): k = np.sin(ph) < 0; P[i, k] += d * ((back - A) @ d + .046 + .010 * (i - 5)) * abs(np.sin(ph[k]))[:, None] * .3
            for i in range(7, 10): k = np.sin(ph) < 0; f = (i - 7) / 3; P[i, k] += d * ((heel + .012) * (1 - f)) * abs(np.sin(ph[k]))[:, None] ** .7
            ball = (B - A) @ d
            def bone(p):
                y = smooth(.075, .135, p[:, 1]) * ((p - A) @ d < .075); t = smooth(ball - .02, ball + .025, (p - A) @ d) * (1 - y); j = np.zeros((len(p), 4), np.uint8); j[:, 0] = foot[0]; j[:, 1] = foot[1]; j[:, 2] = INDEX['shin' + s]; return j, np.stack([(1 - y) * (1 - t), (1 - y) * t, y, 0 * y], -1)
            plate(g, P, BLACK, None, bone, rim=.0026, rims='v', wrap=True, out=A, angle=70)
            H = A * [1, 0, 1] + d * (heel + .030); g_ = [(.0225, 0), (.0215, .004), (.0190, .022), (.0230, .040)]; lathe(g, H + [0, 0, 0], (0, 1, 0), g_, 14, BLACK, skin=bone); lathe(g, H + [0, .0002, 0], (0, -1, 0), [(.0225, 0), (.0001, .0001)], 14, BLACK, skin=bone)
            f0 = lambda y: shaft(y) * [1, 0, 1] + [0, y, 0] + d * (np.interp(y, [.11, .145, .19, .24, .28, .31], [.060, .050, .047, .050, .055, .058]) - .004)
            ys = np.linspace(.125, .295, 8)
            for i, y in enumerate(ys):
                for e in (-1, 1): rivet(g, f0(y) + x * e * .016 - d * .003, d + x * e * .3, .0034, IRON, None, bone)
                if i: q = f0(ys[i - 1]); r = f0(y); [tube(g, [q + x * e * .016, (q + r) / 2 + d * .004, r - x * e * .016], .0014, 4, IRON, skin=bone, caps=False) for e in (-1, 1)]

    def shawl(self):
        """Slipped off the right shoulder; heavy fringe, woven with thistles."""
        rng = self.rng; n = 90; a = np.linspace(.42, 4.30, n); q = np.linspace(0, 1, n); u = np.linspace(0, 1, 26)[:, None]; top = 1.505 - .015 * gauss(a - 1.4, .5) - .135 * smooth(.70, 1.0, q) - .10 * smooth(.16, 0, q); low = 1.00 - .10 * gauss(a - 2.3, .9) + .16 * smooth(.16, 0, q) + .12 * smooth(.80, 1, q)
        y = lerp(top, low, u); fold = (.012 * np.sin(a * 8 + y * 5) + .006 * np.sin(a * 17 - y * 9)) * smooth(.08, .6, u) - .010 * smooth(.12, 0, u); P = fall(y, a, .024 + .016 * smooth(0, .4, u) + fold); E = np.minimum(np.minimum(q, 1 - q) * 1.2, (1 - u) * .5); flex = .26 * u ** 2; self.sheet(P, SHAWL, spine, E, flex, uv=np.stack([np.broadcast_to(q * 1.02, y.shape), 1.55 - y], -1), angle=180)
        # Rolled collar edge, then the fringe.
        tube(self.gear, P[0] + [0, .002, 0], .0075, 7, SHAWL, skin=spine, caps=True, edge=.5); hem = P[-1]
        for i in range(190):
            t = rng.random() * (n - 1.001); k = int(t); p = lerp(hem[k], hem[k + 1], t - k); l = .085 + .075 * rng.random(); s = np.linspace(0, 1, 4)[:, None]; o = unit(p * [1, 0, 1]); w = .0021 + .0012 * rng.random(); path = p + np.array([0, -l, 0]) * s + o * .008 * np.sin(s * 3 + i) + np.cross([0, 1, 0], o) * (rng.random() - .5) * .03 * s; self.ribbon(path, w * 2, CLOTH, spine, .26 + .30 * s[:, 0])

    def hat(self):
        """Straight and tall, a worn brim, a small red cross in front."""
        g = self.gear; hd = INDEX['head']; C = np.array([0, 1.655, .012]); n = 60; a = np.linspace(0, TAU, n + 1); u = np.linspace(0, 1, 9)[:, None]; ax = unit(np.array([.03, 1, -.10])); f = unit(np.array([0, 0, 1.]) - ax * ax[2]); s = np.cross(ax, f); d = np.sin(a)[:, None] * s + np.cos(a)[:, None] * f; r0 = .122
        edge = .262 * (1 + .035 * np.sin(a * 2 + 1) + .018 * np.sin(a * 5) + .008 * np.sin(a * 13)); r = lerp(r0 * .97, edge, u); up = .020 * u ** 2 * np.sin(a * 2 + .6) - .022 * u ** 1.6 + .016 * u ** 3 * np.sin(a * 3 + 2)
        for sg in (1, -1): P = C + d * r[..., None] + ax * (up + sg * .0032 * (1 - .6 * u))[..., None]; self.sheet(P, FELT, two(['head'], [1]), (edge - r), uv=np.stack([a / TAU * 1.2 + 0 * u, r], -1), angle=180) if sg > 0 else self.gear.add(P.reshape(-1, 3), grid_faces(n + 1, 9)[:, ::-1] if np.cross(P[0, 1] - P[0, 0], P[1, 0] - P[0, 0]) @ ax < 0 else grid_faces(n + 1, 9), np.stack([a / TAU * 1.2 + 0 * u, r], -1).reshape(-1, 2), (edge - r).ravel(), FELT, bone=hd, angle=180)
        t = np.linspace(0, 1, 30)[:, None]; h = .56; k = r0 * (1 - .965 * t ** .86) * (1 + .030 * np.sin(t * 21 + a) * smooth(.1, .4, t) + .10 * gauss(t - .46, .05) * np.cos(a - 1) - .12 * gauss(t - .66, .045) * np.cos(a + 2)); lean = np.stack([.030 * t[:, 0] ** 2 + .010 * np.sin(t[:, 0] * 5), h * t[:, 0], -.050 * t[:, 0] ** 1.7], -1); B = np.stack([s, ax, f]); P = C + (lean @ B)[:, None] + d * k[..., None]
        self.sheet(P, FELT, two(['head'], [1]), 1, uv=np.stack([a / TAU * .7 + 0 * t, h * t + 0 * a], -1), angle=180); tube(g, C + d[:-1] * (r0 * 1.015) + ax * .016, .0125, 8, FELT, bone=hd, closed=True, flat=.45, up=ax, edge=.004)
        q = C + f * (r0 * .955) + ax * .062 + s * .022; o = unit(f + ax * .22)
        for v, l, w in ((ax, .031, .0046), (s, .0185, .0046)): e = np.array([-1, -.9, .9, 1]) * l; self.gear.add(np.concatenate([[q + v * x + np.cross(o, v) * y * (w * (1.7 if abs(x) > .8 * l else 1)) + o * z for y, z in ((-1, 0), (-.6, .004), (.6, .004), (1, 0))] for x in e]), grid_faces(4, 4), None, .02, ENAMEL, bone=hd, angle=40)
        for p in self.gear.parts[-2:]:
            if (np.cross(p['v'][p['f'][8, 1]] - p['v'][p['f'][8, 0]], p['v'][p['f'][8, 2]] - p['v'][p['f'][8, 0]]) @ o) < 0: p['f'] = p['f'][:, ::-1]; p['n'] = -p['n']

    def locks(self):
        """One fall of hair from the hat to the hips. Nobody has seen a face behind it."""
        rng = self.rng; n = 73; a = np.linspace(0, TAU, n); u = np.linspace(0, 1, 22)[:, None]; low = .84 + .05 * np.sin(a * 6) + .04 * np.sin(a * 11 + 1); y = lerp(1.735, low, u); P = fall(y, a, -.012 + .006 * np.sin(a * 19 + 2 * np.sin(y * 5))); N = unit(P * [1, 0, 1] - [0, 0, .01]); T = unit(np.gradient(P, axis=0)); f = grid_faces(n, 22); c = P.reshape(-1, 3); k = c[f[0]]; f = f[:, ::-1] if np.cross(k[1] - k[0], k[2] - k[0]) @ N[0, 0] < 0 else f
        self.hair.add(c, f, np.stack([a * 1.6 + 0 * y, 1.8 - y], -1).reshape(-1, 2), .12, .25, (.55 * u ** 2 + 0 * a).ravel(), skin=spine, normals=N.reshape(-1, 3), tangent=T.reshape(-1, 3))
        def one(a0, y0, y1, off, width, fly=0.0, wave=.012, twist=0.0, shade=1.0, seed=0.0):
            k = np.linspace(0, 1, 13); y = lerp(y0, y1, k); ph = rng.random() * TAU; aa = a0 + twist * k + (wave / .2) * np.sin(k * (5 + 3 * rng.random()) + ph) * k; p = fall(np.maximum(y, .61), aa, off + .010 * np.sin(k * 7 + ph) * k + fly * k ** 2.2); p[:, 1] = y; o = unit(p * [1, 0, 1]); lock(self.hair, p, width * np.interp(k, [0, .12, .6, .88, 1], [.55, 1, .95, .55, .06]), o, .24, 5, shade, skin=spine, flex=.75 * k ** 1.5, seed=seed)
        for layer, (m, off, w) in enumerate(((72, -.004, .042), (84, .004, .036), (66, .010, .024))):
            for i in range(m):
                c = (i + rng.random()) / m * TAU; front = .5 + .5 * np.cos(c); one(c, 1.700 - .02 * rng.random(), .80 - .10 * front + .24 * rng.random() ** 1.5, off + .004 * rng.random(), w * (.75 + .5 * rng.random()), .02 * rng.random(), .010, (rng.random() - .5) * .30, .35 + .30 * layer + .15 * rng.random(), rng.random())
        # Wisps: the right side has been in the wind for three hundred years.
        for i in range(74): c = -1.2 + .95 * rng.standard_normal() * .6 if i < 50 else rng.random() * TAU; one(c, 1.60 - .35 * rng.random(), .84 + .34 * rng.random(), .016, .006 + .006 * rng.random(), .05 + .11 * rng.random(), .030, (rng.random() - .5) * .5, 1.0, rng.random())

    def candles(self):
        """Five-armed candelabrum round its own origin, which is where the hand closes on the stem."""
        g = self.light; rng = self.rng; b = INDEX['prop']; up = (0, 1, 0)
        lathe(g, (0, -.205, 0), up, [(.0001, 0), (.070, .0005), (.074, .006), (.066, .013), (.046, .020), (.040, .027), (.022, .036), (.013, .052), (.012, .066), (.021, .078), (.024, .086), (.013, .097), (.0098, .118), (.0092, .205), (.0098, .262), (.016, .272), (.023, .283), (.024, .294), (.013, .306), (.0105, .330), (.0105, .355)], 20, IRON, b)
        def pan(p, h, i):
            p = np.asarray(p, float); lathe(g, p + [0, -.012, 0], up, [(.0005, 0), (.0085, .0005), (.0115, .006), (.040, .013), (.043, .018), (.040, .020), (.0145, .014), (.0145, .030), (.0125, .031)], 16, IRON, b); r = .0118; n = 12; lean = np.array([rng.normal() * .006, 0, rng.normal() * .006])
            prof = np.array([(r * 1.25, 0), (r * 1.12, .012), (r * 1.02, h * .4), (r, h * .75), (r * 1.03, h - .012), (r * 1.0, h - .004), (r * .80, h), (r * .45, h - .003), (.0001, h - .005)]); q = np.arange(n) / n * TAU; wob = 1 + .05 * np.sin(q * 2 + i) + .04 * np.sin(q * 3 + i * 2); V = p + np.stack([np.sin(q) * prof[:, :1] * wob, prof[:, 1:] + .004 * np.sin(q + i) * (prof[:, 1:] > h - .02), np.cos(q) * prof[:, :1] * wob], -1) + lean * (prof[:, 1:, None] / h); g.add(V.reshape(-1, 3), grid_faces(n, len(prof), True, True), np.stack([np.full((len(prof), n), i + .5), np.broadcast_to(h - prof[:, 1:], (len(prof), n))], -1).reshape(-1, 2), 1, WAX, bone=b, angle=60)
            tube(g, [p + lean + [0, h - .005, 0], p + lean + [.001, h + .004, 0], p + lean + [.003, h + .010, .001]], .0011, 4, BLACK, bone=b)
            for k in range(6):
                a = rng.random() * TAU; d = np.array([np.sin(a), 0, np.cos(a)]); l = .03 + .09 * rng.random() ** 2; y0 = h * (.45 + .5 * rng.random()); path = [p + d * r * 1.0 + [0, y0, 0], p + d * r * 1.08 + [0, y0 * .5 + .01, 0], p + d * .016 + [0, .016, 0], p + d * .038 + [0, .010, 0], p + d * .0445 + [0, .004, 0], p + d * .0450 + [0, -l * .5, 0], p + d * .0445 + [0, -l, 0]]; from scipy.interpolate import make_interp_spline; t = np.linspace(0, 6, 15); P = make_interp_spline(np.arange(7), np.array(path), k=2)(t); m = len(P); before = len(g.parts); tube(g, P, np.interp(t, [0, 1, 3, 4, 5.6, 6], [.0018, .0032, .0034, .0036, .0020, .0030]), 5, WAX, bone=b); g.parts[before]['uv'] = np.stack([np.full(len(g.parts[before]['v']), i + .5), np.maximum(0, h + p[1] - g.parts[before]['v'][:, 1])], -1)
            self.tips.append((p + lean + [.003, h + .012, .001]).tolist())
        pan((0, .162, 0), .205, 0); from scipy.interpolate import make_interp_spline
        for i, (a, r, y, h) in enumerate(((.35, .098, .098, .150), (np.pi + .35, .098, .098, .175), (1.25, .168, .072, .190), (np.pi + 1.25, .168, .072, .120))):
            d = np.array([np.cos(a), 0, np.sin(a)]); q = np.array([d * .006 + [0, .082, 0], d * r * .38 + [0, .036, 0], d * r * .80 + [0, .026, 0], d * r * 1.05 + [0, .050, 0], d * r + [0, y - .010, 0]]); P = make_interp_spline(np.arange(5), q, k=3)(np.linspace(0, 4, 17)); tube(g, P, .0060 + .0022 * gauss(np.linspace(0, 1, 17) - .5, .07), 8, IRON, bone=b); tube(g, make_interp_spline(np.arange(4), [d * r * .40 + [0, .036, 0], d * r * .52 + [0, .058, 0], d * r * .68 + [0, .052, 0], d * r * .62 + [0, .040, 0]], k=2)(np.linspace(0, 3, 9)), np.linspace(.0042, .0022, 9), 6, IRON, bone=b); pan(d * r + [0, y, 0], h, i + 1)

    def dagger(self):
        """Curved knife; the origin is the middle of the grip, +y runs to the pommel."""
        g = self.knife; b = INDEX['prop2']; lathe(g, (0, -.052, 0), (0, 1, 0), [(.0110, 0), (.0125, .010), (.0112, .030), (.0128, .050), (.0115, .072), (.0105, .100)], 12, LEATHER, b, sx=.72); lathe(g, (0, .046, 0), (0, 1, 0), [(.0110, 0), (.0170, .006), (.0165, .014), (.0080, .022), (.0002, .026)], 12, IRON, b, sx=.8); tube(g, [[0, -.050, -.036], [0, -.056, -.016], [0, -.056, .016], [0, -.046, .042]], [.0035, .0062, .0062, .0040], 7, IRON, bone=b)
        k = np.linspace(0, 1, 24); L = .285; c = np.stack([0 * k, -.055 - L * np.sin(k * 1.12) / np.sin(1.12) * .97, .150 * k ** 1.9], -1); T = unit(np.gradient(c, axis=0)); S = np.cross(T, [1, 0, 0]); w = .0165 * (1 - k ** 2.6) * (1 + .45 * np.sin(k * np.pi)) + .0004; sec = np.array([(-1, 0), (-.35, .0036), (.15, .0040), (1, 0), (.15, -.0040), (-.35, -.0036)]); V = c[:, None] + S[:, None] * (sec[:, 0] * w[:, None])[..., None] + np.array([1., 0, 0]) * ((1 - .75 * k)[:, None] * sec[:, 1])[..., None]
        g.add(V.reshape(-1, 3), grid_faces(6, 24, False, True), np.stack([np.broadcast_to(sec[:, 0] * .016, (24, 6)), 1 + np.broadcast_to((k * L)[:, None], (24, 6))], -1).reshape(-1, 2), np.broadcast_to((1 - abs(sec[:, 0])) * .016, (24, 6)).ravel(), BLADE, bone=b, angle=30); p = g.parts[-1]; f = p['f']; q = p['v']; m = q[f].mean(1) - np.interp(q[f].mean(1)[:, 1], c[::-1, 1], c[::-1, 2])[:, None] * [0, 0, 1]
        if (np.einsum('ij,ij->i', np.cross(q[f[:, 1]] - q[f[:, 0]], q[f[:, 2]] - q[f[:, 0]]), m * [1, 0, 1])).sum() < 0: p['f'] = f[:, ::-1]; p['n'] = -p['n']


if __name__ == '__main__': B = Bearer(); print({m.name: m.triangles for m in (B.gear, B.hair, B.light, B.knife)}, np.round(B.tips, 4).tolist())
