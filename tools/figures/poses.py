"""The knight's clips. Her feet never move, so every clip can fade into any other."""
import numpy as np
from motion import *
from kit import lerp, gauss

GUARD = np.array([.03, 1.030, .335])      # hilt of the planted sword; the point is a hand deep in the ground
OPEN = [(.12, .16, .10), (.16, .2, .12), (.22, .26, .16), (.30, .32, .2)]; FIST = [(1.25, 1.45, .85), (1.32, 1.5, .9), (1.38, 1.5, .9), (1.42, 1.5, .9)]
easeio = lambda t: smooth(0, 1, t)


class Director:
    def __init__(self, knight):
        self.K = knight; self.r = r = knight.R; g = knight.gear.merged(); self.sole = {}
        for s in SIDES:
            k = np.isin(g['j'][:, 0], [INDEX['foot' + s], INDEX['toe' + s]]) & (g['w'][:, 0] > .5); toe = g['j'][k, 0] * (g['w'][k, 0] > .5) == INDEX['toe' + s]; toe |= g['w'][k, 1] > .5; self.sole[s] = (g['v'][k], toe)
        # How far the ankle stands over the ground once she is up on her heels.
        self.pitch = .30; self.lift = {}
        for s in SIDES: p, toe = self.sole[s]; self.lift[s] = -(qrot(qeuler(x=self.pitch), p[~toe] - r['foot' + s])[:, 1]).min()
        self.leg = {s: r['thigh' + s][1] - r['foot' + s][1] for s in SIDES}

    def stance(self, t, T, breath=1.0, lean=0.0, sway=1.0, period=2):
        """Weight on the right leg, the left one eased out to the side; the ribs lean back over the hips."""
        n = len(t); r = self.r; p = Pose(r, n); w = TAU * t / T; b = np.sin(w * period) * breath; s = np.sin(w) * sway
        p.hip = np.stack([-.046 - .008 * s, 0 * t, -.004 + .004 * np.cos(w)], -1); roll = -.105 - .012 * s; yaw = .10 + .015 * s
        p.turn('hips', qeuler(x=.02 + lean * .3, y=yaw, z=roll)); p.turn('spine1', qeuler(x=.01, y=-.02, z=.070 + .006 * s)); p.turn('spine2', qeuler(x=-.045 + .010 * b, y=-.05, z=.085 + .006 * s)); p.turn('spine3', qeuler(x=-.02 - .014 * b + lean * .5, y=-.05, z=.030)); p.turn('neck', qeuler(x=.03, z=-.030)); p.turn('head', qeuler(x=.02 + .008 * b - lean * .4, z=-.045 - .008 * s))
        for q in SIDES: p.turn('shoulder' + q, qeuler(z=(.020 * b + .01) * (1 if q == 'L' else -1)))
        feet = {'R': (np.array([-.070, 0, -.045]), -.20), 'L': (np.array([.205, 0, .085]), .52)}
        # Let the hips down until the standing leg is all but straight.
        A = np.array(feet['R'][0]) + [0, self.lift['R'], 0]; hipj = p.hip + qrot(p['hips'], r['thighR'] - r['hips']); d = A - hipj; flat = d[:, 0] ** 2 + d[:, 2] ** 2; L = np.linalg.norm(r['shinR'] - r['thighR']) + np.linalg.norm(r['footR'] - r['shinR']); p.hip[:, 1] += A[1] - hipj[:, 1] + np.sqrt((L * .994) ** 2 - flat)
        for q in SIDES:
            pos, yw = feet[q]; F = np.array([np.sin(yw), 0, np.cos(yw)]); p.reach(q, pos + [0, self.lift[q], 0], F + [(.10 if q == 'L' else -.05), 0, 0], qeuler(x=self.pitch, y=yw), ('thigh', 'shin', 'foot')); p.put('toe' + q, qeuler(y=yw))
        return p

    # ---- hands ------------------------------------------------------------------------------------------
    def on_hip(self, p):
        """Left hand on the belt, elbow out: palm in, fingers forward."""
        L = self.K.torso; C = L.at(self.K.T(1.098), -1.18, .046); h = p.positions()[:, INDEX['hips']]; q = p['hips']; r = self.r; F0 = unit(np.array([-.42, -.40, .82])); N0 = unit(np.array([-.93, -.05, -.36])); Cw = h + qrot(q, C - r['hips']); F, N = qrot(q, F0), qrot(q, N0); W = Cw - F * .080 - N * .030
        p.turn('shoulderL', qeuler(z=.05)); p.reach('L', W, np.array([.80, .10, -.75]), p.frame_hand('L', F, N)); p.curl('L', [(.35, .35, .2), (.30, .35, .2), (.32, .4, .2), (.40, .45, .3)], thumb=(-.15, .2, .1)); return p

    def grip(self, p, side, G, axis, pole, twist=0.0, fingers=FIST, thumb=(.55, .75, .5)):
        """Close a hand round a bar at G; the thumb points along `axis`, the wrist stays as straight as it can."""
        n = p.n; G = np.broadcast_to(G, (n, 3)).astype(float); a = np.broadcast_to(unit(axis), (n, 3)); F = np.tile([0, 1., 0], (n, 1)); sg = 1 if side == 'L' else -1
        for _ in range(7):
            F = unit(F - a * (F * a).sum(-1, keepdims=True)); F = qrot(np.broadcast_to(np.concatenate([a * np.sin(twist / 2), np.full((n, 1), np.cos(twist / 2))], -1), (n, 4)), F) if twist else F; N = np.cross(F, a) * sg; W = G - F * .082 - N * .030; p.reach(side, W, pole); P = p.positions(); F = P[:, INDEX['hand' + side]] - P[:, INDEX['forearm' + side]]
        F = unit(F - a * (F * a).sum(-1, keepdims=True)); N = np.cross(F, a) * sg; W = G - F * .082 - N * .030; p.reach(side, W, pole, p.frame_hand(side, F, N)); p.curl(side, fingers, thumb=thumb); return p

    def sword(self, p, pos, q): p.prop['prop'] = np.broadcast_to(pos, (p.n, 3)).copy(); p.q[:, INDEX['prop']] = np.broadcast_to(q, (p.n, 4)); return p
    PLANT = property(lambda s: qmul(qeuler(x=.045), qmul(qaxis([1, 0, 0], np.pi), qaxis([0, 1, 0], .0))))

    def shoulder_rest(self, p, dy=0.0):
        """Greatsword over the right shoulder, the blade passing behind her head."""
        P = p.positions(); S = P[:, INDEX['upperarmR']]; q = p['spine3']; a = qrot(q, unit(np.array([.77, .30, -.565]))); G = S + qrot(q, np.array([-.215, .035 + dy, .150])); O = G + a * .075; self.sword(p, O, qmul(qbetween(np.array([0, 1., 0]), a), qaxis([0, 1, 0], .9))); return self.grip(p, 'R', G, a, np.array([-.55, -.75, -.25]))

    def pommel(self, p):
        """Both hands on the pommel of the planted sword, left over right."""
        d = qrot(self.PLANT, np.array([0, -1., 0])); top = GUARD + d * .335; n = p.n
        for side, up, tw, x in (('R', .014, -.10, -.012), ('L', .042, .22, .012)):
            F = unit(np.array([tw + (.40 if side == 'R' else -.55), -.36, .78])); N = unit(np.array([0, -.9, -.38])); N = unit(N - F * (N @ F)); W = top + [x, up, 0] - F * .072 - N * .020; p.reach(side, W, np.array([.62 if side == 'L' else -.62, -.55, -.25]), p.frame_hand(side, F, N)); c = .55 if side == 'R' else .62; p.curl(side, [(c, .7, .4), (c, .75, .4), (c + .05, .8, .45), (c + .1, .8, .5)], thumb=(.25, .4, .3))
        return self.sword(p, GUARD, self.PLANT)

    # ---- clips --------------------------------------------------------------------------------------------
    def base(self, t, T, **k): return self.on_hip(self.stance(t, T, **k))
    def vigil(self, t, T=6.4):
        p = self.stance(t, T, lean=.05, sway=.6); p.turn('neck', qeuler(x=.07)); p.turn('head', qeuler(x=.10, y=.03 * np.sin(TAU * t / T))); return self.pommel(p)
    def poise(self, t, T=6.4):
        p = self.base(t, T); w = TAU * t / T; p.turn('head', qeuler(x=-.03 + .012 * np.sin(w + 1), y=-.10 + .03 * np.sin(w))); return self.shoulder_rest(p)

    def mix(self, a, b, w, bones=None):
        """Blend two poses bone by bone in local space."""
        la, lb = a.local(), b.local(); w = np.broadcast_to(np.asarray(w, float), (a.n,)); o = Pose(self.r, a.n); ww = w[:, None]; o.hip = a.hip + (b.hip - a.hip) * ww; ids = None if bones is None else {INDEX[x] for x in bones}
        for i, bn in enumerate(BONES):
            q = slerp(la[:, i], lb[:, i], w if ids is None or i in ids else 0 * w); p = PARENT[bn]; o.q[:, i] = q if p is None else qmul(o.q[:, INDEX[p]], q)
        for k in a.prop: o.prop[k] = a.prop[k].copy(); o.q[:, INDEX[k]] = a.q[:, INDEX[k]]
        return o
    ARM = staticmethod(lambda s: [b for b in BONES if b.endswith(s) and not b.startswith(('eye', 'thigh', 'shin', 'foot', 'toe'))])

    def rise(self, t, T=3.0):
        """She lets go; the sword climbs out of the ground by itself, turns over and comes to her hand."""
        a, b = self.vigil(t % 6.4), self.poise(np.maximum(0, t - T) + 0 * t); body = easeio(np.clip(t / 2.2, 0, 1)); o = self.mix(a, b, body)
        o = self.mix(o, b, easeio(np.clip((t - .15) / 1.15, 0, 1)), self.ARM('L')) if 0 else o
        # The right hand opens beside her at shoulder height, waits, and closes.
        wait = b.copy(); G = b.prop['prop'] + [-.035, .02, .045]; wait = self.grip(wait, 'R', G - qrot(b['prop'], np.array([0, .075, 0])), qrot(b['prop'], np.array([0, 1., 0])), np.array([-.55, -.75, -.25]), fingers=[(.35, .4, .25), (.35, .45, .25), (.4, .45, .3), (.45, .5, .3)], thumb=(-.1, .2, .1))
        arm = self.mix(a, wait, easeio(np.clip((t - .05) / 1.45, 0, 1))); o = self.mix(o, arm, 1.0, self.ARM('R')); left = self.mix(a, b, easeio(np.clip((t - .20) / 1.35, 0, 1))); o = self.mix(o, left, 1.0, self.ARM('L')); close = easeio(np.clip((t - 2.02) / .30, 0, 1)); o = self.mix(o, b, close, self.ARM('R'))
        o.turn('head', qeuler(x=0, y=-.32 * gauss(t - 1.35, .55), z=0)); f = np.clip((t - .30) / 1.80, 0, 1); e = easeio(f) ** 1.15; pos = lerp(np.broadcast_to(GUARD, (len(t), 3)), b.prop['prop'], e[:, None]) + np.stack([-.34 * np.sin(f * np.pi) ** 1.3, .36 * np.sin(np.clip(f * 1.12, 0, 1) * np.pi) ** 1.2, .24 * np.sin(f * np.pi)], -1); q = slerp(np.broadcast_to(self.PLANT, (len(t), 4)), b['prop'], easeio(np.clip((f - .28) / .72, 0, 1))); o.prop['prop'] = pos; o.q[:, INDEX['prop']] = q; return o

    def offer(self, t, T=4.6):
        """The left hand leaves the hip and holds out a flame on its palm, then goes back."""
        p = self.poise(t * 0); k = easeio(np.clip(t / .95, 0, 1)) * (1 - easeio(np.clip((t - 3.45) / 1.1, 0, 1))); push = gauss(t - 2.35, .55); r = p.copy(); r.turn('spine3', qeuler(y=-.10 * k, x=.05 * k)); P = r.positions(); S = P[:, INDEX['upperarmL']]
        F = unit(np.stack([-.18 + 0 * t, .16 + .10 * push, .95 + 0 * t], -1)); N = unit(np.array([-.05, 1., .05])); r.reach('L', S + np.stack([.10 - .03 * push, -.235 + .05 * push + .008 * np.sin(t * 3), .315 + .095 * push], -1), np.array([.55, -.95, -.1]), r.frame_hand('L', F, N)); r.curl('L', [(.15, .25, .15), (.25, .30, .2), (.35, .35, .25), (.45, .4, .3)], thumb=(-.25, .1, .1)); o = self.mix(p, r, k); return self.shoulder_rest(o)

    def tell(self, t, T=5.2, lib=None):
        """Speaking: the left hand turns out as the words come."""
        p = self.poise(t * 0); k = easeio(np.clip(t / .8, 0, 1)) * (1 - easeio(np.clip((t - T + 1.1) / 1.1, 0, 1))); r = p.copy(); beat = np.sin(t * 2.6 - .8) * .6 + np.sin(t * 4.3) * .4; P = r.positions(); S = P[:, INDEX['upperarmL']]
        F = unit(np.stack([.30 + .16 * beat, .20 + .16 * np.sin(t * 2.1), .90 + 0 * t], -1)); N = unit(np.stack([-.45 + .18 * beat, .85 + 0 * t, .15 + 0 * t], -1)); r.reach('L', S + np.stack([.115 + .045 * beat, -.205 + .030 * np.sin(t * 2.1 + .5), .235 + .020 * beat], -1), np.array([.7, -.8, -.35]), r.frame_hand('L', F, N)); r.curl('L', [(.10, .2, .12), (.22, .28, .18), (.34, .36, .22), (.44, .42, .28)], thumb=(-.3, .05, .05)); r.turn('head', qeuler(x=.05 * np.sin(t * 2.6), y=.05 * np.sin(t * 1.3), z=.03 * np.sin(t * 1.9)))
        o = self.mix(p, r, k); return self.shoulder_rest(o)

    CLIPS = dict(vigil=6.4, rise=3.0, poise=6.4, offer=4.6, tell=5.2)
    def bake(self, name, fps=15): T = self.CLIPS[name]; t = np.arange(int(round(T * fps)) + 1) / fps; return t, getattr(self, name)(t).twist()
