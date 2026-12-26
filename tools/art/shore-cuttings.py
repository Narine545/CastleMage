"""Pack the shore path/ashlar albedos and cut one fern from its black matte.
Usage: python tools/art/shore-cuttings.py DIR  (grit.png, greywacke.png, hart.png)
The derived, mip-filterable game textures ship in public/; no build dependency.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

src = Path(sys.argv[1]); out = Path(__file__).resolve().parents[2] / 'public/textures'
for name in ('grit', 'greywacke'):
    image = Image.open(src / (name+'.png')).convert('RGB').resize((640,640),Image.Resampling.LANCZOS)
    a = np.asarray(image, dtype='float32').copy(); n = 42
    blend = (.25+.25*np.cos(np.linspace(0,np.pi,n)))[:,None,None]
    for axis in (0,1):
        q = np.swapaxes(a,0,axis); l,r = q[:n].copy(),q[-n:][::-1].copy()
        q[:n] = l*(1-blend)+r*blend; q[-n:] = (r*(1-blend)+l*blend)[::-1]
    Image.fromarray(a.astype('uint8')).save(out / f'shore_{name}.avif',quality=65,speed=6)

rgb=np.asarray(Image.open(src/'hart.png').convert('RGB'),dtype=float)
alpha=np.clip((rgb.max(axis=2)-3)/19,0,1)
straight=np.clip(rgb/np.maximum(alpha[:,:,None],.01),0,255)
leaf=Image.fromarray(np.uint8(np.dstack([straight,alpha*255])))
x,y,X,Y=leaf.getchannel('A').point(lambda v:255*(v>88)).getbbox()
leaf=leaf.crop((x-6,y-6,X+6,Y+6)).resize((226,512),Image.Resampling.LANCZOS)
leaf.save(out/'shore_ladyfern.webp',quality=84,method=6,exact=True)
