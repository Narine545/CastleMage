"""Build eight RGBA cutouts. Pass a directory with spray.png, pine.png and
ling.png for the photographic specimens; without it use the drawn variants.
Final cutouts are distributed in public/textures, not fetched at runtime.
"""
from math import cos,sin,pi,hypot
from random import Random
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance
import sys
import numpy as np
rng=Random(71389); S=256; atlas=Image.new('RGBA',(4*S,2*S))
def ink(col,k):return tuple(min(255,max(0,int(x*k))) for x in col)
def leaf(x,y,dx,dy,w,col,serrated=False):
    n=max(.1,hypot(dx,dy));u,v=-dy*w/n,dx*w/n
    pts=[[],[]]; tip=(x+dx,y+dy);mid=(x+.55*dx,y+.55*dy)
    for k in range(11):
        f=k/10; a=sin(pi*f)**.82*(.81 if serrated and k%2 else 1)*(.8+.4*f)
        for j,s in enumerate([-1,1]):pts[j].append((x+dx*f+s*u*a,y+dy*f+s*v*a))
    d.polygon([*pts[0],(x,y)],fill=ink(col,.78));d.polygon([*pts[1],(x,y)],fill=ink(col,1.12));d.line([(x,y),mid,tip],fill=ink(col,1.35),width=1)
    if w>4:
        for k in (3,5,7): d.line([pts[1][k+1],(x+dx*(k-.7)/10,y+dy*(k-.7)/10)], fill=ink(col,1.22))
def twig(x,y,a,l,depth,pine=False,heath=False):
    dx,dy=cos(a)*l,sin(a)*l; end=(x+dx,y+dy);d.line([(x,y),end],fill=ink((105,86,68),.85+.13*depth),width=max(1,depth+1))
    for j in range(1,13 if pine else 7):
        f=j/(14 if pine else 8);q=a+(-1 if j%2 else 1)*rng.uniform(.54,1.24);length=rng.uniform(9,25) if not heath else rng.uniform(5,13)
        c=ink((106,135,105) if not pine else (99,124,108),rng.uniform(.62,1.42))
        at=(x+f*dx,y+f*dy); ex,ey=cos(q)*length,sin(q)*length
        leaf(*at,ex,ey,length*(.035 if pine else .21),c,not pine)
        if heath and depth<2 and f>.24:
            for t in [.5,.8,1]:
                X,Y=at[0]+ex*t,at[1]+ey*t;d.ellipse((X-1.6,Y-2.2,X+1.6,Y+.9),fill=ink((171,93,147),rng.uniform(.77,1.32)))
    if depth:
        for f,q in [(.38,-.65),(.6,.68),(.91,.06)]:twig(x+dx*f,y+dy*f,a+q+rng.uniform(-.31,.31),l*rng.uniform(.53,.73),depth-1,pine,heath)
for tile in range(8):
    im=Image.new('RGBA',(S,S));d=ImageDraw.Draw(im)
    if tile in (0,1,4):
        for a in [-2.26,-1.92,-1.59,-1.32,-.99]:twig(127+rng.uniform(-9,9),250,a,rng.uniform(79,99),3,tile==1,tile==4)
    elif tile in (2,3):
        for j in range(84 if tile==2 else 26):
            x=rng.uniform(34,224);dx=rng.uniform(-55,55);h=rng.uniform(60,198);col=ink((119,140,89) if tile==2 else (160,138,91),rng.uniform(.62,1.32));
            pts=[(x,252),(x+dx*.31,252-h*.63),(x+dx,252-h)]; w=rng.uniform(1.4,3.6)
            d.polygon([pts[0],(pts[1][0]-w,pts[1][1]),pts[2],(pts[1][0]+w,pts[1][1])],fill=col);d.line(pts,fill=ink(col,1.35),width=1)
            if tile==3:
                X,Y=pts[2];d.line([(X,Y),(X+.15*dx,Y-27)],fill=(155,129,98),width=2)
                for k in range(20):
                    t=k/20;q=(1-t)*rng.uniform(3,10)*(-1 if k%2 else 1);d.line([(X+dx*t*.15,Y-27*t),(X+dx*t*.15+q,Y-27*t-9)],fill=ink((192,167,131),rng.uniform(.67,1.31)),width=2)
    elif tile==5: # fern croziers: alternating leaflets along arching fronds
        for j in range(10):
            x=128+rng.uniform(-19,19);a=(j-4.5)*.20;h=rng.uniform(126,207);last=(x,248)
            for k in range(1,24):
                t=k/24; X=x+sin(a)*t*128;Y=248-h*(1-(1-t)**1.6);d.line([last,(X,Y)],fill=(132,142,84),width=2);last=(X,Y);w=sin(t*pi)**.78*21
                for side in [-1,1]:leaf(X,Y,side*w*cos(a)+sin(a)*7,side*w*sin(a)-9,2.5,ink((90,141,95),rng.uniform(.73,1.18)))
    elif tile==6: # cotton-grass: each head has its own curved neck
        for j in range(19):
            x=rng.uniform(62,193);X=x+rng.uniform(-44,44);Y=rng.uniform(24,155);d.line([(x,249),(.47*x+.53*X,Y*.55+112),(X,Y)],fill=ink((120,138,90),rng.uniform(.7,1.3)),width=2)
            for k in range(38):
                dx,dy=rng.gauss(0,2.5),rng.gauss(0,3);d.line([(X+dx,Y+3),(X+dx*2.1,Y-7+dy)],fill=ink((208,206,179),rng.uniform(.73,1.19)),width=1)
    else: # trailing catkins and grey beard lichen
        for j in range(16):
            x=rng.uniform(28,224);a=rng.uniform(0,6.28);last=(x,250);h=rng.uniform(98,221)
            for k in range(1,29):
                t=k/28;X=x+8*sin(a+t*7)+15*t;Y=250-h*t;d.line([last,(X,Y)],fill=ink((141,145,117),rng.uniform(.60,1.27)),width=2);last=(X,Y)
                if k%3==0:leaf(X,Y,rng.uniform(-10,10),-rng.uniform(9,21),1.5,(138,150,117))
    atlas.paste(im,((tile%4)*S,(tile//4)*S))
# Optionally rebake the three specimens from their isolated black mattes.
# The other five cells are drawn above. Archive originals need not ship to players.
if len(sys.argv)>1:
    for tile,name in [(0,'spray'),(1,'pine'),(4,'ling')]:
        src=Image.open(Path(sys.argv[1])/(name+'.png')).convert('RGB')
        rgb=np.array(src).astype(float); lum=rgb.max(axis=2);alpha=np.clip((lum-5)/22,0,1)
        # Remove black premultiplication from soft edge pixels before mip filtering.
        straight=np.clip(rgb/np.maximum(.01,alpha[:,:,None]),0,255)
        specimen=Image.fromarray(np.uint8(np.dstack([straight,255*alpha])))
        clump=Image.new('RGBA',(512,512))
        layout=([(-10,62,273,-34),(172,2,248,5),(272,76,235,36),(22,206,232,-48),(190,145,274,32),(121,205,286,-9)] if tile!=4 else [(1,98,305,-17),(191,66,302,18),(105,116,372,4)])
        for j,(x,y,size,angle) in enumerate(layout):
            im=specimen.resize((size,size),Image.Resampling.LANCZOS).rotate(angle,Image.Resampling.BICUBIC);a=im.getchannel('A');im=ImageEnhance.Brightness(im).enhance(.72+.053*j);im.putalpha(a);clump.alpha_composite(im,(x,y))
        atlas.paste(clump.resize((S,S),Image.Resampling.LANCZOS),((tile%4)*S,(tile//4)*S))
atlas.save(Path(__file__).resolve().parents[2]/'public/textures/shore_marsh_atlas.webp',quality=89,method=6)
