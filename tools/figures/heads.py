"""Heads: skin with a painted front projection, expression morphs, lashes, eyes and the knight's curled bob."""
import numpy as np
from PIL import Image
import trimesh
from human import BODY_VERTS
from kit import *
from rig import INDEX

SPAN, CROP = 0.30, (0.12, 0.27)  # metres covered by the painting, and half width / height kept for the texture
EXPR = 'expression/units/caucasian/'
MORPHS = {
    'blink': {EXPR + 'eye-left-closure': 1, EXPR + 'eye-right-closure': 1},
    'squint': {EXPR + 'eye-left-slit': .5, EXPR + 'eye-right-slit': .5},
    'smile': {EXPR + 'mouth-corner-puller': .55, EXPR + 'mouth-parling': .1},
    'open': {EXPR + 'mouth-open': .42},
    'purse': {EXPR + 'mouth-pursing': .5, EXPR + 'mouth-open': .12},
    'frown': {EXPR + 'eyebrows-left-down': .8, EXPR + 'eyebrows-right-down': .8},
    'lift': {EXPR + 'eyebrows-left-inner-up': .6, EXPR + 'eyebrows-right-inner-up': .6, EXPR + 'eyebrows-left-up': .4, EXPR + 'eyebrows-right-up': .4},
}


def vertex_normals(v, f):
    n = np.zeros_like(v); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], fn)
    return unit(n)


def face_uv(p, cy): return np.stack([.5 + p[:, 0] / (2 * CROP[0]), .5 + (p[:, 1] - cy) / CROP[1]], -1)


def paint_texture(src, out, cy_paint, cy, size=1024):
    """Crop the frontal painting and fill the painted eyeballs with liner, so lids stay dark when they move."""
    im = np.asarray(Image.open(src).convert('RGB').resize((1024, 1024)), float); lum = im.mean(2); from scipy.ndimage import label, binary_dilation, binary_fill_holes, gaussian_filter as gf
    fill = np.zeros((1024, 1024), bool)
    for cx in (410, 613):
        m = np.zeros((1024, 1024), bool); box = np.s_[424:482, cx - 58:cx + 58]; m[box] = lum[box] > 105; yy, xx = np.mgrid[:1024, :1024]; m &= ((xx - cx) / 53) ** 2 + ((yy - 453) / 20.5) ** 2 < 1; lab, _ = label(m); keep = np.zeros_like(m)
        for dx, dy in ((0, 0), (-30, 4), (30, 4), (-22, 0), (22, 0), (0, 16)):
            k = lab[452 + dy, cx + dx];
            if k: keep |= lab == k
        fill |= binary_dilation(binary_fill_holes(binary_dilation(keep, iterations=2)), iterations=1)
    im[fill] = (30, 17, 18); s = 1024 / SPAN; x0, x1 = 512 - CROP[0] * s, 512 + CROP[0] * s; y0 = 512 - (cy + CROP[1] / 2 - cy_paint) * s
    Image.fromarray(im.clip(0, 255).astype(np.uint8)).transform((size, size), Image.EXTENT, (x0, y0, x1, y0 + CROP[1] * s), Image.BICUBIC).save(out, quality=93); return fill


def build_head(H, rig, floor, cy, skin_tone, morphs=MORPHS):
    """Head and neck above `floor`. Returns a dict with merged arrays, morph deltas and the lash strips baked in."""
    v = H.v; faces = [f for f in H.faces if min(v[i][1] for i in f) > floor and max(abs(v[i][0]) for i in f) < .13]
    tri = np.array([t for q in faces for t in ([q[0], q[1], q[2]], [q[0], q[2], q[3]])]); used = np.unique(tri); remap = -np.ones(len(v), int); remap[used] = np.arange(len(used)); f = remap[tri]
    P = v[used]; N = vertex_normals(P, f); D = {k: H.morph(m)[used] for k, m in morphs.items()}; DN = {k: vertex_normals(P + d, f) - N for k, d in D.items()}
    # Painting belongs to what faces forward and lies in front of the ears.
    w = smooth(.12, .48, N[:, 2]) * smooth(.045, .075, P[:, 2]) * smooth(cy - CROP[1] / 2 + .002, cy - CROP[1] / 2 + .03, P[:, 1]); mouth = H.joint('mouth'); inner = ((P - [0, mouth[1] - .004, 0])[:, 1:] ** 2).sum(1) ** .5
    o = dict(v=P, n=N, f=f, uv=face_uv(P, cy), w=w, lash=np.zeros(len(P)), j=rig.j[used], w4=rig.w[used], d=D, dn=DN)
    # Lashes: fans of thin spikes standing between the two edges of MakeHuman's lash strips.
    A = dict(v=[], f=[], src=[], n=[]); base = len(P)
    for s in 'lr':
        for strip, count, reach in ((1, 26, 1.0), (2, 17, .55)):
            fs = [q for q, g in zip(H.obj.f, H.obj.g) if g == f'helper-{s}-eyelashes-{strip}']; vs = np.unique(np.concatenate([np.array(q) for q in fs])); eye = H.joint(f'{s}-eye'); d = np.linalg.norm(v[vs] - eye, axis=1); root = vs[d < np.median(d)]; tip = vs[d >= np.median(d)]
            root = root[np.argsort(v[root, 0])]; tip = tip[np.argsort(v[tip, 0])]; X = lambda ids, u: (ids[int(min(len(ids) - 2, u * (len(ids) - 1)))], ids[int(min(len(ids) - 2, u * (len(ids) - 1))) + 1], u * (len(ids) - 1) - int(min(len(ids) - 2, u * (len(ids) - 1))))
            sgn = 1 if s == 'l' else -1
            for i in range(count):
                u = (i + .5) / count; e = u if sgn > 0 else 1 - u; h = .5 / count * 1.05; lean = .05 * (e - .3) * sgn; L = reach * (.45 + .55 * smooth(0, .8, e))
                r0, r1, t0 = X(root, max(0, u - h)), X(root, min(1, u + h)), X(tip, min(1, max(0, u + lean))); rm = X(root, u)
                mix = lambda q, a=1.0: [(q[0], (1 - q[2]) * a), (q[1], q[2] * a)]
                k = base + len(A['src']); A['src'] += [mix(r0), mix(r1), mix(rm, 1 - L) + mix(t0, L)]; A['f'].append([k, k + 1, k + 2])
    S = np.array([sum(v[i] * a for i, a in q) for q in A['src']]); SD = {k: np.array([sum(H.morph(m)[i] * a for i, a in q) for q in A['src']]) for k, m in ()}; full = {k: H.morph(m) for k, m in morphs.items()}
    for k in D: D[k] = np.r_[D[k], np.array([sum(full[k][i] * a for i, a in q) for q in A['src']])]; DN[k] = np.r_[DN[k], np.zeros_like(S)]
    m = len(S); jj = np.zeros((m, 4), np.uint8); jj[:, 0] = INDEX['head']; ww = np.zeros((m, 4)); ww[:, 0] = 1
    o.update(v=np.r_[P, S], n=np.r_[N, np.tile([0, .3, .95], (m, 1))], f=np.r_[f, A['f']], uv=np.r_[o['uv'], np.zeros((m, 2))], w=np.r_[w, np.zeros(m)], lash=np.r_[o['lash'], np.ones(m)], j=np.r_[o['j'], jj], w4=np.r_[o['w4'], ww]); return o


def build_eyes(H, rig, mesh, iris=.0066):
    """Spheres with a raised cornea; uv holds the direction off the axis so the shader can draw the rings."""
    for s in 'LR':
        c = rig['eye' + s]; ids = H.group(f'helper-{s.lower()}-eye'); r = (H.v[ids].max(0) - H.v[ids].min(0)).mean() / 2 * .985; nu, nv = 24, 14; th = np.linspace(0, 1, nv) ** 1.15 * 1.9; ph = np.arange(nu) / nu * TAU
        q = np.sin(th)[:, None] * r; rr = r * (1 + .045 * smooth(iris * 1.15, iris * .5, q)); V = c + np.stack([q * np.cos(ph) * (rr / r), q * np.sin(ph) * (rr / r), np.broadcast_to(np.cos(th)[:, None] * rr, (nv, nu))], -1); uv = np.stack([q * np.cos(ph), q * np.sin(ph)], -1) / iris
        mesh.add(V.reshape(-1, 3), grid_faces(nu, nv, True, True), uv.reshape(-1, 2), 1, 0, 0, INDEX['eye' + s], angle=180)


def curled_bob(H, rig, mesh, seed=7):
    """Straight fringe, smooth crown, a cloud of curls from the cheekbones to the jaw (reference: the ink portrait)."""
    rng = np.random.default_rng(seed); top = H.height; C = np.array([0, top - .097, .045]); bone = INDEX['head']; RY = .121
    ax = lambda ph: 1 / np.sqrt((np.sin(ph) / .083) ** 2 + (np.cos(ph) / np.where(np.cos(ph) > 0, .104, .098)) ** 2); D = lambda ph: np.stack([np.sin(ph), np.zeros_like(ph), np.cos(ph)], -1)
    def base(ph, y, off, puff):
        """Radius of the hair mass round the vertical axis."""
        h = (y - C[1]) / RY; cap = ax(ph) * np.sqrt(np.clip(1 - h ** 2, 0, 1)); d = np.clip(-h, 0, 2.2); return np.where(h > 0, cap, ax(ph) * (1 + 0 * d)) + off * smooth(1.0, .25, h) + puff * np.sin(np.clip((d + .12) / 1.38, 0, 1) * np.pi) ** .8
    def strand(ph0, y1, off, puff, w, curl=0, turns=1.5, phase=0, end=0, n=16, y0=.998, sweep=0, flick=0, thick=.42, shade=0.0, seed=0.0):
        t = np.linspace(0, 1, n); a0 = np.arcsin(y0); H1 = (C[1] - y1); k = .52 if H1 > .02 else 1.0
        el = lerp(a0, 0 if H1 > .02 else np.arcsin(np.clip((y1 - C[1]) / RY, -1, 1)), np.clip(t / k, 0, 1)); y = C[1] + RY * np.sin(el) - np.clip((t - k) / max(1e-6, 1 - k), 0, 1) * max(0, H1); ph = ph0 + sweep * smooth(0, 1, t); ph = ph if abs(ph0) < .76 and not curl else np.where(np.mod(ph, TAU) < np.pi, np.maximum(np.mod(ph, TAU), .72 + .10 * t), np.minimum(np.mod(ph, TAU), TAU - .72 - .10 * t)); r = base(ph, y, off, puff)
        p = np.array([0, 0, C[2]]) + D(ph) * r[:, None]; p[:, 1] = y; side = np.stack([np.cos(ph), 0 * ph, -np.sin(ph)], -1); out = D(ph); g = curl * smooth(.38, .95, t); q = phase + turns * TAU * np.clip((t - .35) / .65, 0, 1)
        p = p + side * (np.sin(q) * g)[:, None] + out * (np.cos(q) * g * .8 + flick * smooth(.7, 1, t))[:, None]; nor = unit(p - C + [0, .02, 0])
        if end:  # a last roll of the lock: the spirals of the drawing
            m = 9; a = np.linspace(0, 1, m + 1)[1:]; T = unit(p[-1] - p[-2]); O = unit(nor[-1] - T * (nor[-1] @ T)) * np.sign(end); R = abs(end); ang = a * TAU * .84; rad = R * (1 - .62 * a); cen = p[-1] + O * R; roll = cen + (-O * np.cos(ang)[:, None] + T * np.sin(ang)[:, None]) * rad[:, None] + side[-1] * (a * R * .9 * rng.choice([-1, 1]))[:, None]
            p = np.r_[p, roll]; nor = np.r_[nor, unit(nor[-1] + unit(roll - cen) * .8)]
        L = np.linspace(0, 1, len(p)); width = w * np.clip(smooth(-.02, .14, L), 0, 1) ** .6 * np.where(L > .55, 1 - .86 * ((L - .55) / .45) ** 1.7, 1); fx = smooth(.35, 1, L) * smooth(0, 1, (top - .1 - p[:, 1]) / .12 + .3)
        lock(mesh, p, width, nor, thick, 4, shade, bone, None, fx, seed)
    J = lambda s: rng.normal(0, s); jaw = top - .222
    # Under-layer: broad dark locks that close the mass.
    for i in range(46): ph = .92 + (TAU - 1.84) * (i + .5) / 46; strand(ph + J(.03), jaw + .012 + J(.006), .004, .020, .030, .003, 1, rng.random() * 6, n=11, thick=.30, shade=.0, seed=rng.random())
    # Crown: smooth locks running from the whorl into the curls.
    for i in range(62): ph = .80 + (TAU - 1.60) * (i + .5) / 62; side = np.sin(ph) ** 2; strand(ph + J(.05), jaw + .006 + J(.013), .013 + J(.003), .030 + .020 * side + J(.006), .021 + J(.003), .007 + J(.002), 1.2 + rng.random(), rng.random() * 6, n=17, shade=.35 + rng.random() * .3, seed=rng.random(), y0=.9995 - rng.random() * .012, sweep=J(.12))
    # Curls: rolls hanging off the mass, thickest beside the cheeks.
    for i in range(96):
        ph = .98 + (TAU - 1.96) * rng.random(); side = abs(np.sin(ph)); low = rng.random(); strand(ph, jaw + .066 * low + J(.006), .018 + J(.004), .034 + .026 * side + J(.008), .0165 + J(.0025), .010 + J(.003), 1.6 + rng.random() * 1.2, rng.random() * 6, end=(.0120 + rng.random() * .010) * (1 if rng.random() < .62 else -1), n=13, shade=.45 + rng.random() * .55, seed=rng.random(), y0=.80 + rng.random() * .16, sweep=J(.25), thick=.30)
    # Locks that frame the face.
    for sg in (-1, 1):
        for a, y1, w, cu in ((.70, jaw + .060, .015, .003), (.78, jaw + .034, .018, .004), (.86, jaw + .018, .019, .006), (.95, jaw + .004, .020, .008), (.74, jaw + .082, .010, .005)): strand(sg * a, y1 + J(.004), .010 + J(.002), .010 + .012 * (a - .7) / .25, w, cu, 1.1, 1.2 if sg > 0 else 2.0, end=.010 * (1 if a > .8 else -1), n=13, shade=.4 + rng.random() * .4, seed=rng.random(), sweep=sg * .05)
    # Fringe: two rows, cut straight a finger above the brows.
    cut = top - .066
    for row, (cnt, off, w, sh) in enumerate(((19, .003, .0150, .15), (22, .0075, .0118, .55))):
        for i in range(cnt): ph = -.74 + 1.48 * (i + .5) / cnt; strand(ph * (.92 + .1 * row) + J(.012), cut + J(.0022) + .010 * abs(ph) ** 3 * (-1) + (.002 if row else 0), off + J(.0008), 0, w + J(.0012), 0, 0, 0, n=10, sweep=J(.015), shade=sh + rng.random() * .35, seed=rng.random(), y0=.975 + rng.random() * .022, thick=.34, flick=-.003)
    # Flyaways.
    for i in range(54):
        ph = .8 + (TAU - 1.6) * rng.random(); strand(ph, jaw + .11 * rng.random() - .012, .020 + J(.004), .045 + J(.014), .0032, .014 + J(.004), 1.5 + rng.random() * 1.5, rng.random() * 6, end=.012 * rng.choice([-1, 1]) if rng.random() < .5 else 0, n=15, shade=1.0, seed=rng.random(), y0=.7 + .25 * rng.random(), sweep=J(.3), flick=.012 * rng.random())
    # A close cap keeps the scalp from showing between them.
    n1, n2 = 28, 12; ph = np.arange(n1) / n1 * TAU; el = np.linspace(1.5, -.55, n2); r = np.stack([ax(ph)] * n2) * np.where(np.cos(ph) > .72, .96, .985); y = C[1] + (RY - .003) * np.sin(el)[:, None] * np.ones(n1); front = np.where(np.cos(ph) > .60, smooth(cut + .012, cut + .035, y), 1.0); front = np.where((np.cos(ph) > .35) & (np.cos(ph) <= .60), smooth(jaw + .10, jaw + .13, y), front)
    V = np.array([0, 0, C[2]]) + D(ph)[None] * (r * np.cos(np.maximum(el, 0))[:, None] * (.80 + .20 * front))[..., None]; V[..., 1] = y; keep = front.reshape(-1) > .5; f = grid_faces(n1, n2, True, True); f = f[keep[f].all(1)]
    mesh.add(V.reshape(-1, 3), f, np.zeros((n1 * n2, 2)), 1, -.4, 0, bone, normals=unit(V.reshape(-1, 3) - C), tangent=np.tile([0, -1, 0], (n1 * n2, 1)))
