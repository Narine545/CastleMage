"""Repaint the shore's four cutouts. Pillow only; no photographic source assets."""
from math import cos, sin, pi
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw

rng = Random(44182)
S = 256
atlas = Image.new('RGBA', (2*S, 2*S))

def leaf(x,y,dx,dy,width,colour):
    length=max(.01,(dx*dx+dy*dy)**.5); nx,ny=-dy*width/length,dx*width/length
    tip=(x+dx,y+dy); mid=(x+dx*.51,y+dy*.51)
    d.polygon([(x,y),(mid[0]+nx,mid[1]+ny),tip], fill=colour)
    d.polygon([(x,y),(mid[0]-nx,mid[1]-ny),tip], fill=tuple(min(255,int(c*1.23)) for c in colour))

def twig(x,y,a,l,n):
    dx,dy=cos(a)*l,sin(a)*l
    d.line([(x,y),(x+dx,y+dy)], fill=(73,61,67), width=max(1,n+1))
    for i in range(1,7):
        q=i/7; an=a+(-1 if i%2 else 1)*rng.uniform(.49,1.06)
        size=rng.uniform(7,15)*(1+.14*n)
        v=rng.uniform(.6,1.26); col=tuple(int(c*v) for c in (73,82,71))
        leaf(x+q*dx,y+q*dy,size*cos(an),size*sin(an),size*.19,col)
    if n:
        for q,shift in [(.41,-.75),(.61,.72),(.92,-.10)]:
            twig(x+q*dx,y+q*dy,a+shift+rng.uniform(-.22,.22),l*rng.uniform(.53,.74),n-1)

def flowers(black):
    for j in range(8):
        x=rng.uniform(53,212); y=rng.uniform(20,141); x0=120+rng.uniform(-38,38)
        d.line([(x0,254),((x+x0)*.5+3,y+(254-y)*.55),(x,y+8)],fill=(66,73,60),width=2)
        for q in [.46,.72,.89]:
            u=x0+(x-x0)*q; v=254+(y-254)*q
            leaf(u,v,(-1 if rng.random()<.5 else 1)*rng.uniform(7,26),-rng.uniform(11,29),3,(59,76,62))
        r=rng.uniform(7,12); k=5 if black else 6
        for i in range(k):
            a=i*2*pi/k+j*.87; dx,dy=cos(a)*r,sin(a)*r*.75
            cc=rng.choice([(60,40,66),(86,62,88),(79,53,74)] if black else [(208,196,198),(201,197,177),(199,179,196)])
            leaf(x,y,dx,dy,r*(.52 if black else .29),cc)
        d.ellipse([x-2,y-2,x+2,y+2],fill=(206,164,113))

for i in range(4):
    tile=Image.new('RGBA',(S,S));d=ImageDraw.Draw(tile)
    if i==0:
        for a in [-2.20,-1.84,-1.57,-1.26,-.99]:twig(129,253,a,88+rng.uniform(-9,11),3)
    elif i==1:
        for j in range(75):
            x=rng.uniform(46,217);h=rng.uniform(49,204);dx=rng.uniform(-51,51);c=rng.uniform(.60,1.4)
            leaf(x,255,dx,-h,rng.uniform(.75,3.0),tuple(int(c*v) for v in (80,84,64)))
            if j%7==0:twig(x+dx,255-h,-pi/2+dx*.008,14,0)
    else:flowers(i==3)
    # Texture V=0 is the bottom row in Babylon.
    atlas.paste(tile,((i%2)*S,(i//2)*S))
atlas.save(Path(__file__).resolve().parents[2]/'public/textures/shore_herbarium.webp',quality=89,method=6)
