"""Pack the two authored, synthetic albedos and derive weathering/relief maps.
With no argument regenerate relief from the distributed tiles (Pillow, numpy).
An optional directory with alder.png and duff.png replaces the albedos.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

out = Path(__file__).resolve().parents[2] / 'public/textures'
for key in ['alder', 'duff']:
    dest = out / f'shore_{key}.avif'
    if len(sys.argv)>1:
        a = np.array(Image.open(Path(sys.argv[1]) / f'{key}.png').convert('RGB').resize((768,768),Image.Resampling.LANCZOS), dtype=float)
        # Join opposite edges using short soft reflected overlaps, not a
        # four-way mirrored patch. Do not smear the middle of the field.
        for axis in [0,1]:
            a = np.swapaxes(a, 0, axis); n = 34
            edge = .5*(1+np.cos(np.linspace(0,np.pi,n)))[:,None,None]*.5
            f, g = a[:n].copy(), a[-n:][::-1].copy()
            a[:n], a[-n:] = f*(1-edge)+g*edge, (g*(1-edge)+f*edge)[::-1]
            a = np.swapaxes(a, 0, axis)
        Image.fromarray(a.astype('uint8')).save(dest,quality=63,speed=6)
    im=Image.open(dest).convert('RGB').resize((512,512),Image.Resampling.LANCZOS)
    data=np.array(im,dtype=float)/255; h=.48*data[:,:,0]+.43*data[:,:,1]+.09*data[:,:,2]
    def blur(a):return (a*4+sum(np.roll(a,i,axis) for axis in (0,1) for i in (-1,1)))/8
    h=blur(h); big=h
    for i in range(12):big=blur(big)
    bed=h*.57+big*.43
    gx=(np.roll(bed,1,1)-np.roll(bed,-1,1))*9
    gy=(np.roll(bed,-1,0)-np.roll(bed,1,0))*9
    inv=1/np.sqrt(1+gx*gx+gy*gy)
    packed=np.stack([.5+.5*gx*inv,.5+.5*gy*inv,np.clip(.46+1.22*(bed-.26),0,1)],2)
    Image.fromarray((packed*255).astype('uint8')).save(out/f'shore_{key}_relief.webp',quality=85,method=6)
