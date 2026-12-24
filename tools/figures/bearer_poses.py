"""Clips of the Свечница: library walks (Quaternius, CC0) under a bent back, with both hands busy."""
import numpy as np
from scipy.ndimage import gaussian_filter1d
from motion import *
from poses import Director, FIST, easeio
from kit import lerp, gauss

REVERSE = [(1.05, 1.35, .8), (1.15, 1.4, .8), (1.22, 1.4, .8), (1.25, 1.4, .8)]


class Keeper(Director):
    CLIPS = dict(stand=5.6, search=4.8, walk=None, run=None, take=1.3, mourn=6.4)
    def __init__(self, bearer):
        super().__init__(bearer); self.lib = Library(); self.CLIPS = dict(self.CLIPS, walk=self.lib.length('Walk_Formal_Loop'), run=self.lib.length('Walk_Loop'))

    def bent(self, p, k=1.0, nod=0.0, breath=0.0):
        """Three hundred years of leaning over a flame."""
        for b, x in (('spine1', .07), ('spine2', .11 + .012 * breath), ('spine3', .13 - .010 * breath), ('neck', .10), ('head', -.20 + nod)): p.turn(b, qeuler(x=x * k if b != 'head' else x))
        for s in SIDES: p.turn('shoulder' + s, qeuler(z=(.03 + .02 * breath) * (1 if s == 'L' else -1), y=-.10 if s == 'L' else .10))
        return p

    def feet(self, p, R=((-.085, -.040), -.16), L=((.100, .055), .24), drop=.022):
        r = self.r; hips = p.hip[:, 1] - drop; p.hip[:, 1] = hips
        for s, ((x, z), yaw) in (('R', R), ('L', L)): F = np.array([np.sin(yaw), 0, np.cos(yaw)]); p.reach(s, np.array([x, self.lift[s], z]), F, qeuler(y=yaw), ('thigh', 'shin', 'foot')); p.put('toe' + s, qeuler(y=yaw))
        return p

    def hands(self, p, light, knife, tilt=(0, 0, 0), away=(0, 0, 0), pole=(-.22, -1.0, -.45), lpole=(.30, -1.0, -.40)):
        """`light` and `knife` are offsets from the shoulders in the frame of the chest's heading; the light stays upright."""
        q = p['spine3']; f = qrot(q, np.array([0, 0, 1.])); yaw = np.arctan2(f[:, 0], f[:, 2]); h = qeuler(y=yaw); P = p.positions(); G = P[:, INDEX['upperarmR']] + qrot(h, np.broadcast_to(light, (p.n, 3))); up = unit(np.broadcast_to(np.asarray(tilt, float) + [0, 1, 0], (p.n, 3)))
        self.grip(p, 'R', G, up, qrot(h, np.asarray(pole, float)), fingers=FIST, thumb=(.45, .65, .5)); p.prop['prop'] = G; p.q[:, INDEX['prop']] = qmul(qbetween(np.array([0, 1., 0]), up), h)
        G = P[:, INDEX['upperarmL']] + qrot(h, np.broadcast_to(knife, (p.n, 3))); d = qrot(h, unit(np.broadcast_to(np.asarray(away, float) + [-.62, .74, .10], (p.n, 3)))); self.grip(p, 'L', G, d, qrot(h, np.asarray(lpole, float)), fingers=FIST, thumb=(.35, .55, .4)); p.prop['prop2'] = G
        # The blade curves away from her: its hollow (+z of the knife) looks back to the left.
        y = d; z = qrot(h, np.broadcast_to([.70, .20, .55], (p.n, 3))); z = unit(z - y * (z * y).sum(-1, keepdims=True)); x = np.cross(y, z); p.q[:, INDEX['prop2']] = qmat(np.stack([x, y, z], -1)); return p

    LIGHT, KNIFE = np.array([-.060, -.300, .345]), np.array([-.165, -.360, .265])
    def base(self, t, T, nod=0, k=1.0): w = TAU * t / T; p = Pose(self.r, len(t)); p.hip = p.hip + np.stack([-.012 + .012 * np.sin(w), 0 * t, .012 + .006 * np.cos(w)], -1); p.turn('hips', qeuler(y=.10, z=-.02 - .012 * np.sin(w))); self.bent(p, k, nod, np.sin(2 * w)); return p, w

    def stand(self, t, T=5.6):
        p, w = self.base(t, T); p.turn('head', qeuler(y=.05 * np.sin(w), z=.04 * np.sin(w + 1))); self.feet(p); b = np.sin(2 * w); return self.hands(p, self.LIGHT + np.stack([.006 * np.sin(w), .008 * b, .006 * np.cos(w)], -1), self.KNIFE + np.stack([0 * t, .006 * b, .004 * np.sin(w)], -1), tilt=(-.03, 0, .03))

    def search(self, t, T=4.8):
        """The light goes out at arm's length and feels round for another flame."""
        p, w = self.base(t, T, -.06, 1.35); s = np.sin(w); p.turn('spine1', qeuler(y=.16 * s)); p.turn('spine3', qeuler(y=.20 * s, x=.05)); p.turn('head', qeuler(y=.22 * np.sin(w + .5), z=.16 * np.sin(w + .9))); self.feet(p, L=((.115, .13), .20), drop=.045); return self.hands(p, np.stack([-.035 - .05 * s, -.105 + .035 * np.sin(2 * w), .500 - .015 * abs(s)], -1), self.KNIFE + [-.02, -.02, -.10], tilt=np.stack([-.05 * s, 0 * t, .08 + 0 * t], -1))

    def settle(self, p, loop=True):
        """Soles on the ground whatever the borrowed clip did."""
        low = np.full(p.n, 9.0); P = p.positions()
        for s in SIDES:
            q, toe = self.sole[s]
            for b, m in (('foot' + s, ~toe), ('toe' + s, toe)): r = self.r[b]; k = P[:, None, INDEX[b]] + qrot(p.q[:, None, INDEX[b]], q[m][None] - r); low = np.minimum(low, k[..., 1].min(1))
        p.hip[:, 1] -= gaussian_filter1d(low, 1.0, mode='wrap') + .002; return p

    def walk(self, t, T=None):
        T = T or self.CLIPS['walk']; p = retarget(self.lib, 'Walk_Formal_Loop', self.r, t % T); self.settle(p); w = TAU * t / T; self.bent(p, 1.05, -.02); p.turn('head', qeuler(z=.05 * np.sin(w), y=.03 * np.sin(w))); return self.hands(p, self.LIGHT + np.stack([.012 * np.sin(w), .012 * np.sin(2 * w + .6), .03 + .010 * np.sin(2 * w)], -1), self.KNIFE + np.stack([.010 * np.sin(w), .010 * np.sin(2 * w), .02 * np.sin(w + .5)], -1), tilt=np.stack([.05 * np.sin(w), 0 * t, .04 + .03 * np.sin(2 * w)], -1))

    def run(self, t, T=None):
        """Quick small steps under a bent back, the light thrust ahead, the knife trailing. A true run would look too healthy."""
        T = T or self.CLIPS['run']; p = retarget(self.lib, 'Walk_Loop', self.r, t % T); w = TAU * t / T; p.hip[:, 1] -= .035; p.turn('hips', qeuler(x=.06)); self.bent(p, 1.45, -.20); self.settle(p); p.turn('head', qeuler(z=.07 * np.sin(w))); return self.hands(p, np.stack([-.02 + .015 * np.sin(w), -.085 + .022 * np.sin(2 * w), .515 + 0 * t], -1), np.stack([.085 + .02 * np.sin(w), -.44 + .02 * np.sin(2 * w), .045 + .05 * np.sin(w)], -1), tilt=np.stack([.05 * np.sin(w), 0 * t, -.12 + .05 * np.sin(2 * w)], -1), away=(.9, -.35, .9), lpole=(.35, -.9, -.6))

    def take(self, t, T=1.3):
        """One long reach: the candles touch your torch and drink it."""
        k = easeio(np.clip(t / .34, 0, 1)) * (1 - easeio(np.clip((t - .72) / .55, 0, 1))); p = Pose(self.r, len(t)); p.hip = p.hip + np.stack([0 * t, 0 * t, .012 + .10 * k], -1); p.turn('hips', qeuler(y=.10 + .22 * k, x=.10 * k)); self.bent(p, 1.0, -.10 * k); p.turn('spine2', qeuler(x=.12 * k, y=.14 * k)); p.turn('spine3', qeuler(x=.06 * k, y=.14 * k)); p.turn('head', qeuler(x=-.12 * k, y=-.42 * k, z=.20 * k)); self.feet(p, L=((.10, .16), .15), drop=.05)
        return self.hands(p, lerp(np.broadcast_to(self.LIGHT, (len(t), 3)), np.array([.02, .10, .52]), k[:, None]), self.KNIFE + np.stack([.08 * k, 0 * t, -.18 * k], -1), tilt=np.stack([0 * t, 0 * t, .03 + .42 * k], -1))

    def mourn(self, t, T=6.4):
        """The candles are out. The light hangs at her side and the hat goes down."""
        p, w = self.base(t, T, .34, 1.25); p.turn('head', qeuler(y=-.06 + .02 * np.sin(w), z=.05)); self.feet(p, R=((-.080, 0), -.10), L=((.085, .015), .14)); return self.hands(p, np.stack([-.050 + .004 * np.sin(w), -.415 + .005 * np.sin(2 * w), .175 + 0 * t], -1), np.stack([-.10 + 0 * t, -.455 + .005 * np.sin(2 * w), .160 + 0 * t], -1), tilt=(-.10, 0, .10), away=(.25, .3, 0))

    def bake(self, name): T = self.CLIPS[name]; fps = 30 if name in ('walk', 'run', 'take') else 15; m = int(round(T * fps)); t = np.linspace(0, T, m + 1); return t, getattr(self, name)(t).twist()
    def pace(self, name):
        """Ground speed at which the feet of a loop do not slide, m/s."""
        T = self.CLIPS[name]; t = np.linspace(0, T, 121); p = getattr(self, name)(t); P = p.positions(); v = []
        for s in SIDES:
            q, toe = self.sole[s]; b = 'foot' + s; c = q[~toe]; c = c[c[:, 2] > np.percentile(c[:, 2], 80)]; c = c[c[:, 1] < c[:, 1].min() + .012].mean(0); k = P[:, INDEX[b]] + qrot(p[b], c - self.r[b]); vz = np.gradient(k[:, 2], t); on = (k[:, 1] < k[:, 1].min() + .035) & (vz < -.3); v.append(-vz[on])
        return float(np.median(np.concatenate(v)))
