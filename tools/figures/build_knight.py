"""python build_knight.py → public/models/knight.glb.gz and public/textures/knight_face.jpg (needs FIGURE_SRC, see docs)."""
import os, sys
import numpy as np
from bake import *
from heads import paint_texture
from knight import Knight, DETAILS, FACE_Y, RED
from poses import Director

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../public')
K = Knight(DETAILS); D = Director(K); os.makedirs(OUT + '/models', exist_ok=True); fig = Figure(K.R)
paint_texture(HERE + '/face_paint.jpg', OUT + '/textures/knight_face.jpg', 1.6515791245262972, FACE_Y)
K.sword.parts = [dict(p, j=np.full_like(p['j'], INDEX['prop']), w=np.tile([1., 0, 0, 0], (len(p['v']), 1))) for p in K.sword.parts]
gear, hair = reduced(K.gear, .50), K.hair; far_gear, far_hair = reduced(K.gear, .13, 24), reduced(K.hair, .30, 24)
H = K.head; head = dict(v=H['v'], n=H['n'], f=H['f'], j=H['j'], w=H['w4']); eyes = K.eyes.merged(); G, R, S, FG, FR = (m.merged() for m in (gear, hair, K.sword, far_gear, far_hair))
# Occlusion in the pose she is seen in most, averaged with the vigil.
# Plates are open sheets: whichever side sees more sky is the outside.
def outward(d):
    f = skinning(K.R, D.poise(np.array([0.])).twist()); v, n = f(d); wall = [(skinned[0], FG['f']) for skinned in (f(FG),)]; a, b = occlusion([(v, n), (v, -n)], wall, rays=24); d['n'] = np.where((b > a + .02)[:, None], -d['n'], d['n']); return d
G, S, FG = outward(G), S, outward(FG)
ao = {}
for clip, k in (('poise', .6), ('vigil', .4)):
    p = getattr(D, clip)(np.array([0.])).twist(); f = skinning(K.R, p); T = {n: f(d) for n, d in dict(gear=G, hair=R, head=head, eyes=eyes, fg=FG, fr=FR).items()}
    r = occlusion(list(T.values()), [(T['fg'][0], FG['f']), (T['fr'][0], FR['f']), (T['head'][0], head['f'])], ground=0.0)
    for n, a in zip(T, r): ao[n] = ao.get(n, 0) + k * a
ao['eyes'] = ao['eyes'] * 0 + 1
def gearmesh(name, d, a): fig.mesh(name, d['v'], d['n'], d['f'], d['uv'], d['j'], d['w'], np.c_[np.clip(d['edge'] / .03, 0, 1), a, d['kind'] * 16 / 255, d['flex']])
def hairmesh(name, d, a): fig.mesh(name, d['v'], d['n'], d['f'], d['uv'], d['j'], d['w'], np.c_[np.clip(d['edge'] / .12, 0, 1), a, np.clip(d['kind'], 0, 1), d['flex']], np.c_[d['t'], np.clip(d['kind'], -1, 1)])
gearmesh('gear', G, ao['gear']); gearmesh('sword', S, np.ones(len(S['v']))); hairmesh('hair', R, ao['hair']); gearmesh('gear_far', FG, ao['fg']); hairmesh('hair_far', FR, ao['fr'])
fig.mesh('head', head['v'], head['n'], head['f'], H['uv'], head['j'], head['w'], np.c_[H['w'], ao['head'], H['lash'], 0 * H['w']], morphs={k: (H['d'][k], H['dn'][k]) for k in H['d']})
fig.mesh('eyes', eyes['v'], eyes['n'], eyes['f'], eyes['uv'] / 4 + .5, eyes['j'], eyes['w'], np.c_[eyes['edge'] * 0, ao['eyes'], eyes['edge'] * 0, eyes['edge'] * 0]); h = K.halo.merged(); fig.mesh('halo', h['v'], h['n'], h['f'], h['uv'], h['j'], h['w'], np.c_[h['edge'], h['edge'] * 0 + 1, h['kind'], h['flex']])
for c in D.CLIPS: t, p = D.bake(c); fig.clip(c, t, p)
fig.g['asset']['extras'] = dict(source='MakeHuman base mesh and rig, CC0', floor=0.0); fig.save(OUT + '/models/knight.glb.gz'); print('knight.glb.gz', os.path.getsize(OUT + '/models/knight.glb.gz') // 1024, 'KB')
