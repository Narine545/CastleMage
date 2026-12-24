"""python build_bearer.py → public/models/bearer.glb.gz (needs FIGURE_SRC, see docs)."""
import os
import numpy as np
from bake import *
from bearer import Bearer
from bearer_poses import Keeper

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public'); B = Bearer(); D = Keeper(B); os.makedirs(OUT + '/models', exist_ok=True); fig = Figure(B.R)
gear, hair, light = reduced(B.gear, .62), reduced(B.hair, .72), reduced(B.light, .8); far_gear, far_hair = reduced(B.gear, .16, 24), reduced(B.hair, .26, 24)
G, R, L, S, FG, FR = (m.merged() for m in (gear, hair, light, B.knife, far_gear, far_hair)); ao = {}
for clip, k in (('stand', .6), ('walk', .4)):
    p = getattr(D, clip)(np.array([0.2])).twist(); f = skinning(B.R, p); T = {n: f(d) for n, d in dict(gear=G, hair=R, light=L, knife=S, fg=FG, fr=FR).items()}
    for n, a in zip(T, occlusion(list(T.values()), [(T['fg'][0], FG['f']), (T['fr'][0], FR['f'])], ground=0.0)): ao[n] = ao.get(n, 0) + k * a
def gearmesh(name, d, a): fig.mesh(name, d['v'], d['n'], d['f'], d['uv'], d['j'], d['w'], np.c_[np.clip(d['edge'] / .03, 0, 1), a, d['kind'] * 16 / 255, d['flex']])
def hairmesh(name, d, a): fig.mesh(name, d['v'], d['n'], d['f'], d['uv'], d['j'], d['w'], np.c_[np.clip(d['edge'] / .12, 0, 1), a, np.clip(d['kind'], 0, 1), d['flex']], np.c_[d['t'], np.clip(d['kind'], -1, 1)])
gearmesh('gear', G, ao['gear']); hairmesh('hair', R, ao['hair']); gearmesh('light', L, np.maximum(ao['light'], .35)); gearmesh('knife', S, ao['knife']); gearmesh('gear_far', FG, ao['fg']); hairmesh('hair_far', FR, ao['fr'])
for c in D.CLIPS: t, p = D.bake(c); fig.clip(c, t, p)
fig.g['asset']['extras'] = dict(source='MakeHuman base mesh and rig, Quaternius walks; both CC0', tips=np.round(B.tips, 4).tolist(), pace={k: round(D.pace(k), 3) for k in ('walk', 'run')}); fig.save(OUT + '/models/bearer.glb.gz'); print('bearer.glb.gz', os.path.getsize(OUT + '/models/bearer.glb.gz') // 1024, 'KB', fig.g['asset']['extras'])
