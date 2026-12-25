"""Tileable weathered salt limestone: XY relief normal + mineral value in B."""
from pathlib import Path
import numpy as np
from PIL import Image
N=512
rng=np.random.default_rng(91132)
y,x=np.mgrid[:N,:N]
def noise(cells):
    grid=rng.random((cells,cells)); u=x*cells/N; v=y*cells/N
    a=u.astype(int);b=v.astype(int);u=u-a;v=v-b;u=u*u*(3-2*u);v=v*v*(3-2*v)
    return (1-v)*((1-u)*grid[b,a]+u*grid[b,(a+1)%cells])+v*((1-u)*grid[(b+1)%cells,a]+u*grid[(b+1)%cells,(a+1)%cells])
coarse=noise(4); grain=noise(78);warped=noise(9)+.48*noise(23)+.175*noise(59)
streak=np.abs(np.sin(2*np.pi*(3*y/N+.33*np.sin(x*2*np.pi/N)+.52*warped)))
fract=np.exp(-(streak/.068)**2)*np.clip((noise(7)-.21)*2,0,1)
height=8*warped+1.25*grain+1.85*noise(143)-4.2*fract
value=.45+.25*(coarse-.5)+.31*(warped-.79)+.19*(grain-.5)-.30*fract
# Individual vesicles have a shaded cup and a thin encrusted edge, not painted dots.
for _ in range(1360):
    xx,yy=rng.integers(N,size=2);r=rng.uniform(.8,2.6) if rng.random()<.84 else rng.uniform(3,7)
    rad=int(np.ceil(r*1.8));v,u=np.mgrid[-rad:rad+1,-rad:rad+1];a=rng.uniform(0,6.28)
    e=np.hypot((np.cos(a)*u+np.sin(a)*v)/(.78*r),(np.cos(a)*v-np.sin(a)*u)/(1.1*r))
    cup=np.clip(1-e**2,0,1);rim=np.exp(-((e-.97)/.21)**2)
    region=np.ix_((yy+np.arange(-rad,rad+1))%N,(xx+np.arange(-rad,rad+1))%N)
    height[region]+=r*(-.99*cup+.19*rim);value[region]+=-rng.uniform(.14,.34)*cup+.061*rim
nx=(np.roll(height,1,1)-np.roll(height,-1,1))*.9;ny=(np.roll(height,1,0)-np.roll(height,-1,0))*.9
l=np.sqrt(nx**2+ny**2+1);data=np.dstack((nx/l*.5+.5,ny/l*.5+.5,np.clip(value,0,1)))
img=Image.fromarray(np.uint8(np.round(255*data)));img.resize((384,384),Image.Resampling.LANCZOS).save(Path(__file__).resolve().parents[2]/'public/textures/shore_tufa.webp',quality=88,method=6)
