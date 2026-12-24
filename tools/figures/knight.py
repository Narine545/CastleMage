"""The Knight of the Sunset: body, plate armour, clothes and greatsword, all in the rest pose."""
import numpy as np
import trimesh
from scipy.ndimage import grey_closing, gaussian_filter1d
from human import Human, BODY_VERTS
from rig import Rig, INDEX, BONES, FINGERS
from kit import *
from heads import build_head, build_eyes, curled_bob

STEEL, CLOTH, RED, LEATHER, MAIL, BRASS, BLADE, SHAWL, BLACK, ENAMEL = range(10)
MACRO = dict(muscle=.58, weight=.42, height=.68, proportions=1.0, cup=.54, firmness=.8, race={'caucasian': .66, 'asian': .34})
STATURE, FACE_Y = 1.78, 1.655
# Sliders of her body and face. The painted face is aligned to them: change one and `face_paint.jpg` no longer fits.
DETAILS = {
 'measure/measure-upperleg-height-decr|incr':.30,'measure/measure-lowerleg-height-decr|incr':.35,'neck/neck-scale-vert-decr|incr':.25,'neck/neck-scale-horiz-decr|incr':-.35,'neck/neck-scale-depth-decr|incr':-.25,
 'head/head-scale-horiz-decr|incr':-.10,'head/head-fat-decr|incr':-0.32,'head/head-oval':.25,'head/head-invertedtriangular':0.38,'head/head-age-decr|incr':-.15,
 'eyes/*-eye-scale-decr|incr':1.0,'eyes/*-eye-height2-decr|incr':.45,'eyes/*-eye-height3-decr|incr':.25,'eyes/*-eye-corner2-down|up':.45,'eyes/*-eye-corner1-down|up':-.25,'eyes/*-eye-bag-decr|incr':-.4,'eyes/*-eye-trans-out':.10,
 'eyebrows/eyebrows-trans-down|up':-.35,'eyebrows/eyebrows-angle-down|up':.4,
 'cheek/*-cheek-bones-decr|incr':0.38,'cheek/*-cheek-volume-decr|incr':-0.08,'cheek/*-cheek-inner-decr|incr':0.0,
 'chin/chin-width-decr|incr':-0.58,'chin/chin-height-decr|incr':.15,'chin/chin-triangle':0.28,'chin/chin-prominent-decr|incr':.20,'chin/chin-bones-decr|incr':-0.25,
 'nose/nose-scale-horiz-decr|incr':-0.4,'nose/nose-nostrils-width-decr|incr':-.45,'nose/nose-point-width-decr|incr':-.55,'nose/nose-width1-decr|incr':-.35,'nose/nose-width2-decr|incr':-.45,'nose/nose-width3-decr|incr':-.35,'nose/nose-greek-decr|incr':.25,'nose/nose-point-down|up':.15,'nose/nose-volume-decr|incr':-.25,'nose/nose-scale-depth-decr|incr':.15,
 'mouth/mouth-scale-horiz-decr|incr':-0.3,'mouth/mouth-lowerlip-volume-decr|incr':0.12,'mouth/mouth-upperlip-volume-decr|incr':0.05,'mouth/mouth-upperlip-height-decr|incr':0.12,'mouth/mouth-lowerlip-height-decr|incr':0.1,'mouth/mouth-cupidsbow-decr|incr':.4,'mouth/mouth-angles-down|up':-.05,'mouth/mouth-trans-down|up':.18,
 'eyes/*-eye-height1-decr|incr':.2, 'mouth/mouth-scale-depth-decr|incr':-.45,

}


HIP, LEG = .930, 1.095


def figure(v):
    """Fashion-plate proportions: legs a tenth longer, waist drawn in, calves slimmer. Everything above the hips keeps its height, so she ends below zero (`FLOOR`)."""
    v = v.copy(); y = v[:, 1].copy(); side = np.sign(v[:, 0]); body = smooth(.30, .22, abs(v[:, 0])); w = gauss(y - 1.165, .085) * body; v[:, 0] *= 1 - .135 * w; v[:, 2] = .012 + (v[:, 2] - .012) * (1 - .085 * w)
    for lo, hi, k in ((.06, .47, .115), (.47, .90, .055)):
        band = smooth(lo, lo + .08, y) * smooth(hi, hi - .10, y)
        for s in (-1, 1):
            m = (side == s) & (band > 0) & (abs(v[:, 0]) < .34); q = v[m]; c = np.array([np.polyval(np.polyfit(q[:, 1], q[:, i], 2), q[:, 1]) for i in (0, 2)]).T; v[np.ix_(m, [0, 2])] = c + (q[:, [0, 2]] - c) * (1 - k * band[m])[:, None]
    low = y < HIP; v[low, 1] = HIP - (HIP - y[low]) * LEG; return v
FLOOR = HIP * (1 - LEG)


def two(bones, w): return lambda p: (np.tile(np.array([INDEX[b] for b in bones] + [0] * (4 - len(bones)), np.uint8), (len(p), 1)), np.tile(np.array(list(w) + [0] * (4 - len(w)), float), (len(p), 1)))


class Knight:
    def __init__(self, details):
        self.H = H = Human(MACRO, details, STATURE, shape=figure); self.R = R = Rig(H); v = self.v = H.v[:BODY_VERTS]
        quads = np.array([f for f in H.faces]); self.tri = np.r_[quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]]; self.main = R.W[:BODY_VERTS].argmax(1); self.skin = Skin(v, R.j[:BODY_VERTS], R.w[:BODY_VERTS]); self.gear = Mesh('gear'); self.sword = Mesh('sword')
        self.parts = {'torso': self.sub('hips spine1 spine2 spine3 neck shoulderL shoulderR thighL thighR'.split())}
        self.torso = Limb(self.parts['torso'], (0, 1.0, .008), (0, 1.5, .008), (0, 0, 1), -.7, 1.12, blur=2.0, nt=110, fill=lambda r, T, A: grey_closing(np.pad(r, ((0, 0), (24, 24)), 'wrap'), (5, 21))[:, 24:-24])
        self.under(); self.cuirass(); self.skirts(); self.collar(); self.shoulders(); self.arms(); self.legs(); self.cape(); self.blade(); self.stars()
        self.hair = Mesh('hair'); curled_bob(H, R, self.hair); self.eyes = Mesh('eyes'); build_eyes(H, R, self.eyes); self.head = build_head(H, R, 1.49, FACE_Y, None)

    def sub(self, bones):
        ids = [INDEX[b] for b in bones]; k = np.isin(self.main, ids)[self.tri].all(1); return trimesh.Trimesh(self.v, self.tri[k], process=False)

    # ---- quilted suit and gloves: the body itself, let out by a few millimetres --------------------
    def under(self):
        v, f = self.v, self.tri; n = trimesh.Trimesh(v, f, process=False).vertex_normals; hand = np.isin(self.main, [i for i, b in enumerate(BONES) if b[:-1] in ('hand',) or b[:-2] in FINGERS]); foot = np.isin(self.main, [INDEX[b + s] for b in ('foot', 'toe') for s in 'LR'])
        out = np.where(hand, .0016, .0050); p = v + n * out[:, None]; c = v[f].mean(1); t = c[:, 1]; keep = ~foot[f].any(1) & (t < 1.50) & ~((abs(c[:, 0]) < .115) & (t > 1.10) & (t < 1.44)) & ~((t < .43) & (abs(c[:, 0]) < .3))
        for h, kind in ((hand, BLACK), (~hand, CLOTH)):
            q = f[keep & (h[f].sum(1) >= 2 if h is hand else ~(hand[f].sum(1) >= 2))]; use = np.unique(q); m = -np.ones(len(v), int); m[use] = np.arange(len(use)); P = p[use]; self.gear.add(P, m[q], np.stack([np.arctan2(P[:, 2], P[:, 0] % .3) * .1, P[:, 1]], -1), 1, kind, skin=(self.R.j[use], self.R.w[use]), angle=180)

    # ---- body armour -------------------------------------------------------------------------------
    def T(self, y): return (np.asarray(y) - 1.0) / .5
    def cuirass(self):
        g, L, T = self.gear, self.torso, self.T; b3 = two(['spine3', 'spine2'], [.8, .2]); b1 = two(['spine2', 'spine1'], [.5, .5])
        nu, nv = 61, 26; th = np.linspace(-1.50, 1.50, nu); a = abs(th); u = np.linspace(0, 1, nv)[:, None]
        # Breastplate: one swelling globe with a keel down the middle.
        top = 1.452 - .008 * gauss(th, .3) - .118 * smooth(.62, 1.42, a) ** .85; low = 1.150 - .018 * gauss(th, .28); y = lerp(low, top, u); keel = .0085 * gauss(th, .075) * smooth(1.12, 1.24, y) * smooth(1.47, 1.40, y); globe = .010 * gauss(y - 1.315, .07) * gauss(th, 1.0)
        P = L.at(T(y), th, .0125 + keel + globe); plate(g, P, STEEL, None, b3)
        # A second line and a small star over the heart.
        for s in (1, -1): self.trim(L, lambda q: T(1.436 - .118 * smooth(.62, 1.42, abs(q)) ** .85), s, b3)
        # A four-pointed star over the heart: the sign of her halo, in red enamel.
        rho = np.linspace(0.001, 1, 5)[:, None]; q = np.arange(48) / 48 * TAU; c, sn = np.cos(q), np.sin(q); R4 = (abs(c / .036) ** .56 + abs(sn / np.where(sn > 0, .046, .070)) ** .56) ** (-1 / .56); X, Y = rho * R4 * c, 1.322 + rho * R4 * sn; thx = X / (L.R(T(Y), 0 * X) + .03); kl = .0085 * gauss(thx, .075) * smooth(1.12, 1.24, Y) * smooth(1.47, 1.40, Y); P = L.at(T(Y), thx, .0125 + kl + .010 * gauss(Y - 1.315, .07) * gauss(thx, 1.0) + .0022 + .0030 * (1 - rho)); g.add(P.reshape(-1, 3), grid_faces(48, 5, True, True), np.stack([X, Y], -1).reshape(-1, 2), (1 - rho * np.ones(48)).ravel() * .012, ENAMEL, skin=b3, angle=70)
        # Plackart: rises to a point between the breasts, fluted like a shell.
        th2 = np.linspace(-1.42, 1.42, 73); top = 1.205 + .066 * np.clip(1 - abs(th2) / .62, 0, 1) ** 1.6 + .012 * smooth(.7, 1.4, abs(th2)); low = 1.128 - .012 * gauss(th2, .3); u2 = np.linspace(0, 1, 16)[:, None]; y = lerp(low, top, u2)
        flute = .0022 * np.abs(np.cos(th2 * 8.5)) ** 6 * np.sin(u2 * np.pi) ** .5; P = L.at(T(y), th2, .0185 + .0085 * gauss(th2, .07) + flute); plate(g, P, STEEL, None, b1)
        for x in (-1.28, -.86, .86, 1.28): self.rivet_on(L, T(1.143), x, .0195, b1)
        # Back plate with a spine ridge.
        th3 = np.linspace(1.42, TAU - 1.42, 49); c = abs(th3 - np.pi); top = 1.462 - .10 * smooth(.75, 1.6, c); y = lerp(1.142 + 0 * th3, top, np.linspace(0, 1, 18)[:, None]); P = L.at(T(y), th3, .0105 + .005 * gauss(th3 - np.pi, .07)); plate(g, P, STEEL, None, b3)
        # Side straps with buckles.
        for s in (-1, 1):
            for yy in (1.20, 1.285): self.strap(L, T(yy), s * 1.18, s * 1.80, .020, .009, b3, buckle=s * 1.34)
        # Fauld: three hoops that open over the hips.
        hips = two(['hips', 'spine1'], [.75, .25]); wrap = np.arange(72) / 72 * TAU; q = np.minimum(wrap, TAU - wrap)
        for k in range(3):
            hi, lo = 1.142 - .031 * k, 1.098 - .032 * k; pt = .013 * gauss(q, .30) + .008 * gauss(np.pi - q, .35); u3 = np.linspace(0, 1, 7)[:, None]; y = lerp(lo - pt, hi - pt * .4, u3); off = .017 + .0055 * k + (1 - u3) * (.0105 + .002 * k) + .003 * gauss(q, .07); plate(g, L.at(T(y), wrap, off), STEEL, None, hips if k else b1, rims='v', wrap=True)
            for x in (.55, 1.25, -.55, -1.25, 2.3, -2.3): self.rivet_on(L, T(hi - .012), x, .0195 + .0055 * k, hips)
        # Tassets: two pointed shields over the thighs, two small ones on the hips.
        for s in (-1, 1):
            for x0, wid, y0, y1, bt in ((.60, .44, 1.052, .858, .55), (1.52, .36, 1.050, .912, .40)):
                m = 19; e = np.linspace(-1, 1, m); vv = np.linspace(0, 1, 15)[:, None]; low = y1 + (y0 - y1) * .42 * abs(e) ** 1.7; y = lerp(low, y0 + 0 * e, vv); half = wid * (.86 + .14 * np.sin(vv * np.pi)); rise = .034 + .012 * (1 - vv) + .006 * gauss(e, .18) - .008 * abs(e) ** 3
                tt, hh = np.broadcast_arrays(T(y), s * (x0 + e * half)); us = np.clip((1.075 - y) / .26, 0, 1); over = L.R(T(np.maximum(y, .985)), hh) + .020 + .054 * us ** 1.15 + .013 * us ** 1.4 + .017 - .005 * abs(e) ** 3; P = L.A + L.a * (tt * L.len)[..., None] + L.dir(hh) * np.maximum(L.R(tt, hh) + rise, over)[..., None]; plate(g, P, STEEL, None, self.hem)
                self.strap_v(L, T(1.075), T(1.035), s * x0, .018, .036, hips)
        # Belt, a touch crooked, its long tongue hanging in front.
        n = 80; ph = np.arange(n) / n * TAU; yb = 1.106 - .012 * np.cos(ph - .5); self.band(L, T(yb), ph, .024, .0275, LEATHER, hips, closed=True); C = L.at(T(1.095), .16, .034); N = L.dir(np.array(.16)); up = np.array([0, 1, 0]); S = np.cross(up, N)
        self.buckle(C, S, up, N, .021, .019, hips); tongue = np.stack([L.at(T(yy), .06 + .02 * i, .036 + .010 * i / 6) for i, yy in enumerate(np.linspace(1.10, .905, 9))]); self.ribbon(tongue, .024, LEATHER, hips, .003); lathe(g, tongue[-1] + [0, .008, .001], (0, 0, 1), [(.013, -.002), (.013, .003), (.009, .005), (.0001, .005)], 10, BRASS, None, hips)
        for i in (3, 5): lathe(g, tongue[i] + [0, 0, .0015], (0, 0, 1), [(.004, 0), (.004, .002), (.0001, .003)], 8, BRASS, None, hips)
    def trim(self, L, ty, s, skin):
        th = np.linspace(.02, 1.42, 26) * s; tube(self.gear, L.at(ty(th), th, .0128), .0017, 5, STEEL, skin=skin, edge=.0)
    def rivet_on(self, L, t, th, off, skin, r=.0042, kind=STEEL): p = L.at(t, th, off); rivet(self.gear, p, L.dir(np.array(float(th))), r, kind, None, skin)
    def band(self, L, t, th, width, off, kind, skin, closed=False, thick=.0035):
        t = np.broadcast_to(t, np.shape(th)); d = width / L.len / 2; P = [L.at(t - d, th, off), L.at(t - d * .8, th, off + thick), L.at(t + d * .8, th, off + thick), L.at(t + d, th, off)]; P = np.stack(P); m = P.shape[1]
        self.gear.add(P.reshape(-1, 3), grid_faces(m, 4, False, closed), np.stack([np.tile(np.arange(m) * .02, 4), np.repeat(np.arange(4) * width / 3, m)], -1), np.repeat([0, width * .25, width * .25, 0], m), kind, skin=skin, angle=40)
    def strap(self, L, t, a, b, width, off, skin, buckle=None):
        self.band(L, t, np.linspace(a, b, 10) if a < b else np.linspace(b, a, 10), width, off + .004, LEATHER, skin)
        if buckle is not None: N = L.dir(np.array(float(buckle))); up = L.a; self.buckle(L.at(t, buckle, off + .010), np.cross(up, N), up, N, width * .62, width * .72, skin, .0022)
    def strap_v(self, L, t0, t1, th, width, off, skin): self.ribbon(np.stack([L.at(t, th, off) for t in np.linspace(t0, t1, 4)]), width, LEATHER, skin, .003); self.rivet_on(L, t1, th, off + .003, skin, .005, BRASS)
    def buckle(self, C, S, U, N, w, h, skin, r=.0028, kind=BRASS):
        c = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)]); P = []
        for i in range(4):
            for t in (0.12, .5, .88): q = lerp(c[i], c[(i + 1) % 4], t); P.append(C + S * q[0] * w + U * q[1] * h)
        tube(self.gear, P, r, 6, kind, skin=skin, closed=True, up=N); tube(self.gear, [C - S * w, C + S * w * 1.05], r * .7, 5, kind, skin=skin, up=N)
    def ribbon(self, path, width, kind, skin, thick=.003, bone=None, out=None):
        P = np.asarray(path); T = unit(np.gradient(P, axis=0)); O = np.broadcast_to(unit(P.mean(0) * [1, 0, 1]) if out is None else out, P.shape); S = unit(np.cross(T, O)); N = np.cross(S, T); w = width / 2; Q = np.stack([P - S * w, P - S * w * .8 + N * thick, P + S * w * .8 + N * thick, P + S * w], 1); n = len(P); f = grid_faces(4, n); v = Q.reshape(-1, 3)
        if np.cross(v[f[0, 1]] - v[f[0, 0]], v[f[0, 2]] - v[f[0, 0]]) @ N[0] < 0: f = f[:, ::-1]
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; self.gear.add(v, f, np.stack([np.repeat(L, 4), np.tile(np.array([0, .33, .67, 1]) * width, n)], -1), np.tile([0, w * .4, w * .4, 0], n), kind, bone=bone, skin=skin, angle=40)

    # ---- mail and cloth over the hips --------------------------------------------------------------
    @staticmethod
    def hem(p):
        """Everything that hangs from the belt follows the thighs, the lower and the more in front the more."""
        j = np.zeros((len(p), 4), np.uint8); w = np.zeros((len(p), 4)); d = np.clip((1.02 - p[:, 1]) / .24, 0, 1) * .68; s = smooth(-.10, .10, p[:, 0]); j[:, 1] = INDEX['thighL']; j[:, 2] = INDEX['thighR']; fr = smooth(-.05, .12, p[:, 2]); d = d * (1 + .28 * fr); w[:, 0] = 1 - d; w[:, 1] = d * s; w[:, 2] = d * (1 - s); return j, w
    def skirts(self):
        g, L, T = self.gear, self.torso, self.T; n = 96; ph = np.arange(n) / n * TAU; skin = self.hem
        rad = L.at(T(1.035), ph, 0); ax, az = abs(rad[:, 0]).max(), None; rng = np.random.default_rng(3)
        for kind, y1, off, fl, k, fr in ((CLOTH, .770, .012, .055, 9, .020), (MAIL, .815, .020, .052, 15, .012)):
            u = np.linspace(0, 1, k)[:, None]; fold = .009 * np.sin(ph * 14 + np.sin(ph * 3)) + .005 * np.sin(ph * 23 + 1); low = y1 + fr * rng.random(n) * (np.arange(n) % 2) + .010 * np.cos(ph * 2)
            y = lerp(1.075 + 0 * ph, low, u); yy = np.maximum(y, .985); P = L.at(T(yy), ph, off + fl * u ** 1.15 + fold * u ** 1.4); P[..., 1] = y; # below the hips the cone keeps its own shape
            E = (P[-1:, :, 1] * 0 + (y - low)); per = np.linalg.norm(np.diff(np.r_[P[k // 2], P[k // 2, :1]], axis=0), axis=1).sum(); f = grid_faces(n, k, True, True); uvn = np.stack(np.broadcast_arrays(ph / TAU * per, 1.075 - y), -1)
            v = P.reshape(-1, 3); a = v[f[5]]
            if np.cross(a[1] - a[0], a[2] - a[0]) @ (a.mean(0) * [1, 0, 1]) < 0: f = f[:, ::-1]
            # Seam: repeat the first column so the ring pattern closes.
            uvf = uvn.reshape(-1, 2); last = np.arange(k) * n; vv = np.r_[v, v[last]]; uu = np.r_[uvf, uvf[last] + [per, 0]]; ee = np.r_[E.ravel(), E.reshape(-1)[last]]; f = f.copy()
            for q in f:
                c = q % n
                if c.max() == n - 1 and c.min() == 0:
                    for i in range(3):
                        if c[i] == 0: q[i] = n * k + q[i] // n
            g.add(vv, f, uu, ee, kind, np.clip((1.03 - vv[:, 1]) / .22, 0, 1) * (.16 if kind == MAIL else .26), skin=skin, angle=180)

    # ---- gorget and scarf ----------------------------------------------------------------------------
    def collar(self):
        g = self.gear; C = np.array([0, 1.470, .010]); n = 64; ph = np.arange(n) / n * TAU; d = np.stack([np.sin(ph), 0 * ph, np.cos(ph)], -1); L, T = self.torso, self.T; b = two(['spine3', 'neck'], [.85, .15])
        # One steel lame on the collar bones and a standing ring, as wide as in the drawing.
        u = np.linspace(0, 1, 7)[:, None]; dip = .014 * gauss(np.minimum(ph, TAU - ph), .5); y = lerp(1.462 - dip, 1.502 + 0 * ph, u); a = np.minimum(L.R(T(1.462 - dip), ph) + .016, .135); P = C * [1, 0, 1] + d * lerp(a, .083 + .010 * abs(np.sin(ph)), smooth(0, 1, u) ** .85)[..., None]; P[..., 1] = y + (.018 * abs(np.sin(ph)) ** 2) * (1 - u); plate(g, P, STEEL, None, b, rims='v', wrap=True)
        # A red scarf wound under it: heavy rolls that sag to a point between the collar bones.
        m = 84; q = np.arange(m) / m * TAU; k = 26; u = np.linspace(0, 1, k)[:, None]; e = np.stack([np.sin(q), 0 * q, np.cos(q)], -1); front = gauss(np.minimum(q, TAU - q), .62); low = 1.405 - .040 * front + .012 * gauss(q - np.pi, .8) + .062 * abs(np.sin(q)) ** 3; y = lerp(low, 1.496 + 0 * q, u)
        r0 = np.minimum(L.R(T(low), q) + .034, .176 - .012 * np.cos(q)); r = lerp(r0, .096 + .006 * abs(np.sin(q)), smooth(-.12, 1.02, u) ** 1.12); ph1 = u * TAU * 2.35 + 1.1 * np.sin(q + .7) + .55 * np.sin(q * 3 + 2) + .9 * front * u; roll = .0085 * np.sin(ph1) + .0034 * np.sin(ph1 * 2.1 + q * 2 + 1) + .0016 * np.sin(q * 19 + u * 9)
        r = np.maximum(r, np.minimum(L.R(T(np.clip(y, 0, 1.462)), q) + .037, .196 - .05 * smooth(0, .5, u))); r = np.stack([gaussian_filter1d(x, 1.6, mode='wrap') for x in gaussian_filter1d(r, 1.5, axis=0, mode='nearest')]); P = np.array([0, 0, .010]) + e * (r + (roll + .007) * smooth(0, .10, u) * smooth(1.05, .86, u))[..., None]; P[..., 1] = y + .4 * roll; plate(g, P, RED, None, two(['spine3', 'neck'], [.9, .1]), rim=.0042, thick=.006, rims='vV', wrap=True, angle=180)
        u = np.linspace(0, 1, 9)[:, None]; y = lerp(1.488, 1.538, u) - .010 * np.cos(ph) * u; r = .080 + .006 * abs(np.sin(ph)) - .010 * np.sin(u * np.pi) + .010 * u ** 3; P = np.array([0, 0, .016]) + d * r[..., None]; P[..., 1] = y; plate(g, P, STEEL, None, two(['neck', 'spine3'], [.6, .4]), rims='vV', wrap=True)
        for x in np.linspace(-1.2, 1.2, 7): p = np.array([0, 1.482, .010]) + np.array([np.sin(x), 0, np.cos(x)]) * (.103 + .006 * abs(np.sin(x))); rivet(g, p, unit([np.sin(x), .7, np.cos(x)]), .004, STEEL, None, b)

    # ---- shoulders -------------------------------------------------------------------------------------
    def shoulders(self):
        g = self.gear
        for s, side in ((1, 'L'), (-1, 'R')):
            S, E = self.R['upperarm' + side], self.R['forearm' + side]; ax = unit(E - S); up = unit(np.array([s * .55, .84, 0])); C = S + np.array([s * .004, .004, -.002]); mix = two(['shoulder' + side, 'upperarm' + side], [.52, .48]); arm = two(['upperarm' + side, 'shoulder' + side], [.88, .12])
            # Frame: pole looks out and up; front stays front.
            pole = unit(np.array([s * .78, .62, .05])); F = unit(np.array([0, 0, 1]) - pole * pole[2]); Q = np.cross(F, pole)
            nu, nv = 56, 17; ph = np.arange(nu) / nu * TAU; al = np.linspace(.0, 1.30, nv)[:, None]; low = (Q * s) @ np.array([0, -1, 0]);
            down = np.cos(ph) * (F @ [0, -1, 0]) + np.sin(ph) * (Q @ [0, -1, 0]); inn = np.cos(ph) * (F @ [-s, 0, 0]) + np.sin(ph) * (Q @ [-s, 0, 0])
            stretch = 1 + .10 * down - .16 * np.clip(inn, 0, 1); a = al * stretch; ring = .0016 * np.cos(np.clip(a, .12, 1.02) * 33) * smooth(.10, .16, a) * smooth(1.04, .96, a); ridge = .0065 * gauss(np.sin((ph - np.arctan2((Q @ [0, 1, 0]), 0)) / 2), .06) * 0
            rr = .0865 * (1 + .05 * down * a) + ring; P = C + (np.sin(a) * rr * 1.03)[..., None] * (np.cos(ph)[:, None] * F * .98 + np.sin(ph)[:, None] * Q) + (np.cos(a) * rr * .80)[..., None] * pole; plate(g, P, STEEL, None, mix, rims='V', wrap=True, out=C, angle=60)
            lathe(g, C + pole * .0865 * .80, pole, [(.015, -.003), (.0145, .003), (.010, .005), (.0085, .009), (.004, .013), (.0001, .014)], 14, BRASS, None, mix)
            for i in range(9): x = i / 9 * TAU; p = C + np.sin(1.16) * .0865 * 1.03 * (np.cos(x) * F * .98 + np.sin(x) * Q) + np.cos(1.16) * .0865 * .8 * pole; rivet(g, p, unit(p - C), .0036, STEEL, None, mix)
            # Three lames down the arm.
            limb = Limb(self.sub(['upperarm' + side, 'forearm' + side]), S, E, (s * .84, .54, 0), -.3, 1.3, blur=2.2); self.__dict__['arm' + side] = limb
            for k in range(3):
                t0, t1 = .16 + .105 * k, .33 + .105 * k; th = np.linspace(-1.85 + .1 * k, 1.85 - .1 * k, 33); u = np.linspace(0, 1, 7)[:, None]; pt = .05 * gauss(th, .35); t = lerp(t0 + 0 * th, t1 + pt, u); plate(g, limb.at(t, th, .030 - .0055 * k + .006 * (u - .3)), STEEL, None, arm if k else two(['upperarm' + side, 'shoulder' + side], [.7, .3]), rims='VuU')
                for x in (-1.5, 1.5): self.rivet_on(limb, t1 - .045, x, .031 - .0055 * k, arm)
            # Besagew: the crossed disc in front of the armpit.
            c = S + np.array([-s * .030, -.046, .106]); nrm = unit(np.array([s * .22, .10, 1])); sk = two(['spine3', 'shoulder' + side], [.55, .45]); lathe(g, c, nrm, [(.034, -.004), (.0365, .000), (.0365, .004), (.033, .006), (.031, .0045), (.024, .006), (.0225, .0075), (.0205, .006), (.010, .008), (.0085, .011), (.0001, .013)], 26, STEEL, None, sk)
            e1 = unit(np.cross([0, 1, 0], nrm)); e2 = np.cross(nrm, e1)
            for e in (e1, e2): tube(g, [c + nrm * .0065 - e * .031, c + nrm * .009, c + nrm * .0065 + e * .031], .0022, 5, STEEL, skin=sk, edge=0)
            tube(g, [c + e2 * .03, c + e2 * .062 - nrm * .012], .006, 5, LEATHER, skin=sk, flat=.4)

    # ---- arms ----------------------------------------------------------------------------------------------
    def arms(self):
        g = self.gear
        for s, side in ((1, 'L'), (-1, 'R')):
            S, E, W = (self.R[b + side] for b in ('upperarm', 'forearm', 'hand')); up = self.__dict__['arm' + side]; ub = INDEX['upperarm' + side]; fb = INDEX['forearm' + side]; hb = INDEX['hand' + side]
            th = np.linspace(-1.9, 1.9, 33); u = np.linspace(0, 1, 9)[:, None]; plate(g, up.at(lerp(.50, .86, u) + .03 * gauss(th, .5) * (1 - 2 * u), th, .0085 + .004 * gauss(th, .12) + .004 * (abs(u - .5) * 2) ** 4), STEEL, ub)
            self.strap(up, .60, 1.7, TAU - 1.7, .016, .004, two(['upperarm' + side], [1])); self.strap(up, .77, 1.7, TAU - 1.7, .016, .004, two(['upperarm' + side], [1]))
            # Elbow cop with a heart-shaped wing on the outside of the bend.
            back = unit(unit(E - S) - unit(W - E)); outw = np.array([s * .75, .1, -.4]); outw = unit(outw - back * (outw @ back)); ax2 = np.cross(back, outw); mix = two(['forearm' + side, 'upperarm' + side], [.5, .5]); c = E + back * .004
            ph = np.arange(28) / 28 * TAU; al = np.linspace(0, 1.42, 11)[:, None]; pyr = .010 * gauss(al, .22); P = c + (np.cos(al) * .043 + pyr)[..., None] * back + (np.sin(al) * .046)[..., None] * (np.cos(ph)[:, None] * outw * 1.05 + np.sin(ph)[:, None] * ax2 * 1.12); plate(g, P, STEEL, None, mix, rims='V', wrap=True, out=c, angle=60)
            fan = np.linspace(-1.25, 1.25, 23); rad = np.linspace(.35, 1, 9)[:, None]; ln = .060 * (1 - .16 * gauss(fan, .16) - .16 * smooth(.9, 1.25, abs(fan))); P = c + outw * (.036 + .010 * rad)[..., None] + (np.cos(fan) * rad * ln)[..., None] * -back * 1 + (np.sin(fan) * rad * ln)[..., None] * ax2 + outw * (.0045 * np.cos(fan * 9) * rad * (1 - .2 * rad))[..., None] - outw * (.018 * rad ** 2)[..., None]; plate(g, P, STEEL, None, mix, rims='VuU', out=c - outw)
            rivet(g, c + outw * .0475, outw, .006, BRASS, None, mix)
            low = Limb(self.sub(['forearm' + side, 'twist' + side, 'hand' + side]), E, W, back, -.2, 1.25, blur=2.0); self.__dict__['low' + side] = low; w = np.arange(40) / 40 * TAU; tw = two(['forearm' + side, 'twist' + side], [.6, .4]); u = np.linspace(0, 1, 13)[:, None]
            if side == 'L': plate(g, low.at(lerp(.16, .74, u), w, .0085 + .005 * gauss(np.minimum(w, TAU - w), .1) + .006 * smooth(.25, 0, u) + .0016 * np.cos(np.minimum(w, TAU - w) * 9) * np.sin(u * np.pi)), STEEL, None, tw, rims='vV', wrap=True)
            else:
                plate(g, low.at(lerp(.18, .74, u), w, .0065 + .004 * smooth(.2, 0, u)), LEATHER, None, tw, rims='vV', wrap=True, rim=.0025)
                for t in (.26, .38, .50, .62): self.band(low, t, w, .020, .0085, BLACK, tw, closed=True); q = .9 * s; N = low.dir(np.array(q)); self.buckle(low.at(t, q, .0145), np.cross(low.a, N), low.a, N, .010, .012, tw, .0018)
            # Bell cuff, longer on the outside.
            q = np.minimum(w, TAU - w); u = np.linspace(0, 1, 12)[:, None]; t = lerp(.985 + 0 * w, .70 - .085 * gauss(q, 1.0), u); plate(g, low.at(t, w, .0075 + .024 * u ** 1.6 + .004 * gauss(q, .09) * u), STEEL, None, two(['twist' + side, 'hand' + side], [.75, .25]), rims='vV', wrap=True); self.hand(s, side, W, hb)

    def hand(self, s, side, W, hb):
        """Back plate and finger lames, laid on the measured back of the hand."""
        g, R = self.gear, self.R; K = np.array([R[f + '1' + side] for f in FINGERS[1:]]); mid = K[1:3].mean(0); along = unit(mid - W); across = unit(K[0] - K[3]); across = unit(across - along * (across @ along)); dors = np.cross(across, along); palm = unit(R['middle3' + side] - R['middle1' + side])
        if dors @ palm > 0: dors = -dors
        tm = trimesh.Trimesh(self.v, self.tri[np.isin(self.main, [i for i, b in enumerate(BONES) if b.endswith(side) and (b.startswith('hand') or b[:-2] in FINGERS)])[self.tri].all(1)], process=False)
        def surf(o, off):
            loc, ray, _ = tm.ray.intersects_location(o + dors * .06, np.broadcast_to(-dors, o.shape), multiple_hits=False); h = np.full(len(o), np.nan); h[ray] = ((loc - o[ray]) * dors).sum(1); m = np.nanmin(h) if np.isfinite(h).any() else 0; h = np.where(np.isfinite(h), h, m - .004); return h
        nu, nv = 15, 11; e = np.linspace(-1, 1, nu); u = np.linspace(0, 1, nv)[:, None]; ln = np.linalg.norm(mid - W); half = lerp(.026, .043, u ** .8); O = W + along * (lerp(-.004, ln + .010, u) - .010 * abs(e) ** 2 * u)[..., None] + across * (e * half + .004 * u)[..., None]; h = surf(O.reshape(-1, 3), 0).reshape(nv, nu); from scipy.ndimage import gaussian_filter as gf
        h = gf(h, 1.6, mode='nearest') - .010 * abs(e) ** 3; knock = .0042 * np.cos(e * np.pi * 2.0) * smooth(.72, .95, u); plate(g, O + dors * (h + .0075 + knock + .003 * gauss(e, .12))[..., None], STEEL, hb, rim=.0022, thick=.0018, out=W - dors)
        for f in FINGERS:
            for k in (1, 2, 3):
                b = f'{f}{k}{side}'; A = R[b]; B = R[f'{f}{k+1}{side}'] if k < 3 else A + (A - R[f'{f}2{side}']) * .80; ax = B - A; ln = np.linalg.norm(ax); a = ax / ln; d = unit(dors - a * (dors @ a)) if f != 'thumb' else unit((dors * .55 + across * .8 * 1) - a * ((dors * .55 + across * .8) @ a)); c = np.cross(a, d); r = (.0112 if f != 'pinky' else .0095) * (1.12 if f == 'thumb' else 1) * (1 - .09 * (k - 1)); th = np.linspace(-1.5, 1.5, 9); u = np.linspace(0, 1, 4)[:, None]; rr = r * (1 + .10 * (1 - u)) ; tip = 1.0 if k < 3 else .62 + .38 * (1 - u ** 2); P = A + a * (lerp(-.10, .86 if k < 3 else 1.0, u) * ln + .10 * ln * np.cos(th) * u)[..., None] + (np.cos(th) * rr * tip)[..., None] * d + (np.sin(th) * rr * tip)[..., None] * c; plate(g, P, STEEL, INDEX[b], rim=.0011, thick=.0012, rims='vV', out=A)

    # ---- legs -------------------------------------------------------------------------------------------------
    def legs(self):
        g = self.gear
        for s, side in ((1, 'L'), (-1, 'R')):
            Hh, K, A = (self.R[b + side] for b in ('thigh', 'shin', 'foot')); tb, sb, fb = (INDEX[b + side] for b in ('thigh', 'shin', 'foot')); th = np.linspace(-1.95, 1.95, 41); u = np.linspace(0, 1, 17)[:, None]
            up = Limb(self.sub(['thigh' + side]), Hh, K, (s * .22, 0, 1), .1, 1.1, blur=2.2); arch = .36 + .10 * (abs(th) / 1.95) ** 2 * 1.4 - .055 * gauss(th, .5); t = lerp(arch, .90 - .03 * gauss(th, .8), u); flutes = .0022 * np.abs(np.cos(th * 5)) ** 8 * np.sin(u * np.pi) ** .6; plate(g, up.at(t, th, .010 + .006 * gauss(th, .08) + flutes + .005 * smooth(.12, 0, u)), STEEL, tb)
            for t in (.50, .74): self.strap(up, t, 1.85, TAU - 1.85, .020, .003, two(['thigh' + side], [1]), buckle=TAU - 2.1 if s > 0 else 2.1)
            dn = Limb(self.sub(['shin' + side]), K, A, (s * .06, 0, 1), -.1, 1.06, blur=2.0); w = np.arange(48) / 48 * TAU; q = np.minimum(w, TAU - w); u = np.linspace(0, 1, 23)[:, None]; t = lerp(.105 - .045 * gauss(q, .6), .925 + .02 * gauss(q, .5), u); plate(g, dn.at(t, w, .0070 + .0085 * gauss(q, .13) * smooth(1, .7, u) + .004 * smooth(.10, 0, u) + .007 * smooth(.92, 1, u)), STEEL, sb, rims='vV', wrap=True)
            for sg in (-1, 1): tube(g, dn.at(np.linspace(.2, .93, 14), sg * 1.62, .0105), .0016, 5, STEEL, bone=sb, edge=0)
            for t in (.30, .55, .80): self.buckle(dn.at(t, s * 1.95, .0125), np.cross(dn.a, dn.dir(np.array(s * 1.95))), dn.a, dn.dir(np.array(s * 1.95)), .010, .011, two(['shin' + side], [1]), .0018)
            # Knee cop: pointed dome, a fan-shaped wing outside, a lame above and below.
            F = unit(np.array([s * .10, 0, 1])); ax = unit(A - Hh); F = unit(F - ax * (F @ ax)); O = np.cross(ax, F); O = O if O[0] * s > 0 else -O; c = K + F * .010; mix = two(['shin' + side, 'thigh' + side], [.5, .5]); ph = np.arange(32) / 32 * TAU; al = np.linspace(0, 1.40, 13)[:, None]
            P = c + (np.cos(al) * .056 + .012 * gauss(al, .20))[..., None] * F + (np.sin(al) * .060)[..., None] * (np.cos(ph)[:, None] * O * .98 + np.sin(ph)[:, None] * ax * 1.08); plate(g, P, STEEL, None, mix, rims='V', wrap=True, out=c, angle=60)
            fan = np.linspace(-1.35, 1.35, 27); rad = np.linspace(.30, 1, 9)[:, None]; ln = .074 * (1 - .20 * gauss(fan, .15) - .10 * smooth(1.0, 1.35, abs(fan))); P = c + O * (.050 + .008 * rad)[..., None] + (np.cos(fan) * rad * ln * .92)[..., None] * -F + (np.sin(fan) * rad * ln)[..., None] * ax + O * (.0045 * np.cos(fan * 10) * rad - .016 * rad ** 2)[..., None]; plate(g, P, STEEL, None, mix, rims='VuU', out=c - O); rivet(g, c + O * .0615, O, .007, BRASS, None, mix)
            for lim, t0, t1, bn, o in ((up, .865, .940, tb, .0105), (dn, .03, .12, sb, .0095)): th2 = np.linspace(-1.75, 1.75, 29); u = np.linspace(0, 1, 6)[:, None]; plate(g, lim.at(lerp(t0, t1, u), th2, o + .003 * gauss(th2, .1)), STEEL, bn, rims='vV')
            self.foot(s, side, A, fb)

    def foot(self, s, side, A, fb):
        """Sabaton: a pointed shoe of overlapping lames on a low heel. Built flat; the pose puts her on the heel."""
        g = self.gear; R = self.R; ball = R['toe' + side]; v = self.v[np.isin(self.main, [fb, INDEX['toe' + side]])]; d = unit((v[v[:, 2].argmax()] - A) * [1, 0, 1]); x = np.cross([0, 1, 0], d); base = np.array([A[0], FLOOR, A[2]]); loc = np.stack([(v - base) @ x, v[:, 1] - FLOOR, (v - base) @ d], -1); heel, toe = loc[:, 2].min() - .010, loc[:, 2].max() + .030
        zs = np.linspace(heel, toe, 27); n = 28; ph = np.linspace(0, TAU, n, endpoint=False); prof = []
        for z in zs:
            k = abs(loc[:, 2] - np.clip(z, loc[:, 2].min() + .006, loc[:, 2].max() - .012)) < .014; q = loc[k]; lo, hi = q[:, 0].min(), q[:, 0].max(); top = q[:, 1].max(); prof.append((lo, hi, min(top, .100)))
        prof = gaussian_filter1d(np.array(prof), 1.6, axis=0, mode='nearest'); f = (zs - heel) / (toe - heel); taper = np.where(f > .62, 1 - ((f - .62) / .38) ** 1.9 * .93, 1); hr = np.where(f < .10, .72 + .28 * smooth(0, .10, f), 1); cx = (prof[:, 0] + prof[:, 1]) / 2 * np.where(f > .62, 1 - .35 * smooth(.62, 1, f), 1); hw = ((prof[:, 1] - prof[:, 0]) / 2 + .008) * taper * hr; tp = np.maximum(.012, (prof[:, 2] + .008) * (1 - .62 * smooth(.62, 1.0, f)) * np.where(f < .07, .9, 1)); tp = np.where(f < .42, np.maximum(tp, .098), tp); tp = gaussian_filter1d(tp, 1.1)
        c, sn = np.cos(ph), np.sin(ph); X = np.sign(c) * abs(c) ** .8; Y = np.where(sn > 0, abs(sn) ** .82, 0); tz = INDEX['toe' + side]; bz = (ball - base) @ d
        def ring(i, o): return base + x[None] * (cx[i] + X * (hw[i] + o))[:, None] + np.array([0, 1, 0]) * (.004 + Y * (tp[i] + o))[:, None] + d * zs[i]
        def bone(p): w = smooth(bz - .018, bz + .022, (p - base) @ d); j = np.zeros((len(p), 4), np.uint8); j[:, 0] = fb; j[:, 1] = tz; return j, np.stack([1 - w, w, 0 * w, 0 * w], -1)
        P = np.stack([ring(i, 0) for i in range(len(zs))]); plate(g, P, BLACK, None, bone, rim=0, wrap=True, out=base + d * .1 + [0, .03, 0]); half = np.arange(1, n // 2)
        # Lames: each starts under the previous one.
        cuts = [(2, 9), (8, 12), (11, 15), (14, 18), (17, 26)]
        for k, (a, b) in enumerate(cuts):
            ii = np.linspace(a, b, 8 if k in (0, 4) else 5); G = np.stack([lerp(ring(int(np.floor(q)), .0045), ring(min(26, int(np.floor(q)) + 1), .0045), q - np.floor(q))[np.r_[0:n // 2 + 1]] for q in ii]); u = np.linspace(0, 1, len(ii))[:, None]; G[..., 1] += .0035 * (1 - u) * 1 + .004 * gauss(np.arange(n // 2 + 1) - n / 4, 1.3); plate(g, G, STEEL, None, bone, rims='vV' if k < 4 else 'v', rim=.0022, out=base + d * .1)
        # Sole and heel block (.040 m, meets the ground once the foot is pitched).
        i0 = 1; hl = np.array([ring(i, -.002)[np.r_[0:n // 2 + 1]] for i in (0, 1, 2, 3, 4)]); q = np.array([base + d * (heel + .012 + .044 * k) + x * (cx[2] + sg * .022) for k in (0, 1) for sg in (-1, 1)]); lathe(g, base + d * (heel + .036) + [0, .006, 0], (0, -1, 0), [(.0265, -.004), (.026, .004), (.019, .030), (.0185, .047), (.0205, .050), (.0205, .056), (.0001, .056)], 14, STEEL, fb, front=d)

    # ---- cape and halo --------------------------------------------------------------------------------------------
    def cape(self):
        """A long red cape from under the scarf: gathered at the neck, deep folds that widen towards the hem."""
        g, L, T = self.gear, self.torso, self.T; m, k = 113, 30; u = np.linspace(-1, 1, m); v = np.linspace(0, 1, k)[:, None]; a = np.pi + u * 1.62; top = L.at(T(1.452 + .020 * abs(u)), a, .026); top[:, 0] = np.clip(top[:, 0], -.142, .142); hemy = FLOOR + .085 + .045 * abs(u) ** 3
        fold = np.cos(u * 17.5 + .8 * np.sin(u * 4)) + .45 * np.cos(u * 31 + 2) * smooth(.2, .8, v); s = 1 - (1 - v) ** 2.1; X = u * .385 + .050 * np.sin(u * 17.5 + .5) * (1 - .4 * abs(u)); Z = -.345 + .150 * abs(u) ** 2.4
        P = np.zeros((k, m, 3)); P[..., 0] = lerp(top[:, 0], X, s ** .85); P[..., 1] = lerp(top[:, 1], hemy, v); P[..., 2] = lerp(top[:, 2], Z, s) - .010 * np.sin(np.clip(v * 7, 0, np.pi)) + fold * .034 * smooth(.02, .75, v) * (.55 + .45 * v); P[-1, :, 1] += .016 * np.random.default_rng(5).random(m)
        lu = np.linalg.norm(np.diff(P, axis=1), axis=2); cu = np.c_[np.zeros(k), np.cumsum(lu, 1)]; cv = v * (1.45 - hemy); E = np.minimum(np.minimum(cu, cu[:, -1:] - cu), cv[-1:] - cv); f = grid_faces(m, k); V = P.reshape(-1, 3); fn = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]]).sum(0); f = f if fn[2] < 0 else f[:, ::-1]
        def skin(p): w = np.clip((1.42 - p[:, 1]) / 1.2, 0, 1); j = np.zeros((len(p), 4), np.uint8); j[:, 0] = INDEX['spine3']; j[:, 1] = INDEX['hips']; return j, np.stack([1 - .75 * w, .75 * w, 0 * w, 0 * w], -1)
        g.add(V, f, np.stack([cu - cu[:, -1:] / 2, np.broadcast_to(cv, cu.shape)], -1).reshape(-1, 2), E.ravel(), RED, (v ** 1.6 * np.ones(m)).ravel(), skin=skin, angle=180)
    def stars(self):
        """The halo: eleven tall four-pointed stars in a ring, one quad each; the shader draws them. uv = -1…1, edge = seed, flex = order of lighting."""
        h = self.halo = Mesh('halo'); c = np.array([0, self.H.height - .058, .030]); rng = np.random.default_rng(12)
        for i, a in enumerate((.60, -.60, 1.03, -1.03, 1.50, -1.50, 2.0, -2.0, 2.55, -2.55, np.pi)):
            d = np.array([np.sin(a), 0, np.cos(a)]); t = np.array([np.cos(a), 0, -np.sin(a)]); up, w = .250 + .10 * rng.random(), .086 + .014 * rng.random(); dn = .58 * up; p = c + d * [.205, 0, .200]; Q = [p - t * w - [0, dn, 0], p + t * w - [0, dn, 0], p + t * w + [0, up, 0], p - t * w + [0, up, 0]]
            h.add(Q, [[0, 1, 2], [0, 2, 3]], [[-1, -dn / up], [1, -dn / up], [1, 1], [-1, 1]], rng.random(), 0, i / 11, INDEX['head'], normals=np.tile(d, (4, 1)))

    # ---- greatsword -----------------------------------------------------------------------------------------------
    def blade(self):
        """Built round the origin, +y towards the point, edges on ±x. The pose places it."""
        g = self.sword; n = 30; u = np.linspace(0, 1, n); L0, L1 = .045, 1.06; y = lerp(L0, L1, u); w = lerp(.0295, .0215, u) * np.where(u > .90, np.sqrt(np.clip(1 - ((u - .90) / .10) ** 1.6, 0, 1)), 1) + .0005; t = lerp(.0052, .0030, u); fu = smooth(.60, .52, u) * .0030 + .0002
        X = np.stack([-w, -w * .62, -w * .30, 0 * w, w * .30, w * .62, w], 1); Z = np.stack([0 * t, t * .85, t, t - fu, t, t * .85, 0 * t], 1); E = np.stack([0 * w, w * .38, w * .7, w, w * .7, w * .38, 0 * w], 1)
        for sg in (1, -1): V = np.stack([X, np.broadcast_to(y[:, None], X.shape), Z * sg], -1).reshape(-1, 3); g.add(V, grid_faces(7, n, sg < 0), np.stack([X, np.broadcast_to(y[:, None], X.shape)], -1).reshape(-1, 2), E.ravel(), BLADE, bone=0, angle=24)
        lathe(g, (0, .02, 0), (0, 1, 0), [(.0001, .042), (.019, .040), (.021, .022), (.019, .010), (.022, .002), (.020, -.012), (.0001, -.013)], 12, STEEL, 0, sx=.75)
        for s in (-1, 1):
            P = np.array([[0, .018, 0], [s * .035, .019, 0], [s * .080, .023, 0], [s * .118, .034, 0], [s * .134, .044, 0]]); tube(g, P, [.013, .0105, .0085, .0095, .0115], 8, STEEL, 0, flat=.9, up=(0, 0, 1)); lathe(g, P[-1], unit([s, .7, 0]), [(.0115, -.004), (.0165, .003), (.0165, .009), (.009, .016), (.0001, .021)], 10, STEEL, 0)
            for q in (.055, .098): lathe(g, np.array([s * q, .021 + (.006 if q > .06 else 0), 0]), (s, .1, 0), [(.0125, -.004), (.0135, 0), (.0125, .004)], 10, BRASS, 0)
        yy = np.linspace(.008, -.262, 34); tube(g, np.stack([0 * yy, yy, 0 * yy], -1), .0135 + .0016 * np.abs(np.sin(np.arange(34) * 1.35)) - .0020 * (np.linspace(-1, 1, 34) ** 2) * -1, 10, LEATHER, 0, flat=.86, up=(0, 0, 1)); lathe(g, (0, -.128, 0), (0, 1, 0), [(.0165, -.007), (.0185, 0), (.0165, .007)], 12, BRASS, 0)
        lathe(g, (0, -.262, 0), (0, -1, 0), [(.0001, -.004), (.016, -.002), (.015, .008), (.024, .020), (.031, .034), (.024, .050), (.012, .058), (.009, .066), (.0001, .070)], 8, STEEL, 0, angle=25)
