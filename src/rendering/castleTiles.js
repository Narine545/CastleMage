// The mason's workshop. A small piece of mineral grain is cut on different beds:
// block courses, polished slabs, overlapping roof scales and a broken rock face.
// All noise lives on a torus. There is no procedural noise in the game material's hot loop.
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { createRng } from '../utils/rng.js';

const sat = x => Math.max(0, Math.min(1, x));
const ease = x => x * x * (3 - 2 * x);
const mix = (a, b, t) => a + (b - a) * t;
const frac = x => x - Math.floor(x);
const TAU = 2 * Math.PI;

/** Periodic value noise. `period` must be a power of two. Coordinates are in cells. */
export function grainNoise(seed, period = 64) {
  const rng = createRng(seed), mask = period - 1;
  const a = Float32Array.from({ length: period * period }, () => rng());
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j);
    const x0 = i & mask, x1 = (i + 1) & mask, r = (j & mask) * period, s = ((j + 1) & mask) * period;
    return mix(mix(a[r+x0], a[r+x1], u), mix(a[s+x0], a[s+x1], u), v);
  };
}

// Periodic stock from which all the tiles are cut. Four correlated scales: clouded
// minerals, a water-worn edge, a vein of mica, the tooth left by a mason's chisel.
function quarry(size) {
  const rng = createRng(39172), low = grainNoise(50, 4), med = grainNoise(182, 16), fine = grainNoise(630, 64);
  const field = new Float32Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, i = (y * size + x) * 4;
    const a = low(4*u, 4*v), b = med(16*u + a*1.8, 16*v - a*2), c = fine(64*u + b*2, 64*v);
    const vein = Math.abs(med(16*u + v*16 + a*2.1, v*16 + b*.8) - .50);
    field[i] = .46*a + .36*b + .18*c;
    field[i+1] = .50*b + .30*c + .20*rng();
    field[i+2] = sat(1 - vein*18) * (.48 + b*.52);
    field[i+3] = (rng()-.5)*.64 + (c-.5)*.72;
  }
  return field;
}

// Uneven courses; the sum of each row's widths and of the course heights is
// exactly one repeat. Individual stones remain identifiable across a UV seam.
function bond(rows, cols, rng) {
  const cuts = n => { const b=[0]; for(let i=0;i<n;i++) b.push(b[i]+.72+rng()*.56); return b.map(x=>x/b[n]); };
  const edges = cuts(rows);
  return Array.from({length:rows}, (_,i) => {
    const n=cols+(i%3===2?1:0), xs=cuts(n);
    return { y:edges[i], top:edges[i+1], dx:rng(), xs, faces:Array.from({length:n}, () => [rng()-.5,rng()-.5,rng()]) };
  });
}
const STOCK = {
  ashlar:  ['wall',7,4, [111,108,101], 632],
  dark:    ['wall',9,4, [71,67,63], 51],
  damp:    ['wall',6,3, [56,60,53], 883],
  dressed: ['cut', 1,1, [130,128,117], 46],
  paving:  ['flag',4,3, [76,81,88], 312],
  cobble:  ['sett',9,8, [73,74,78], 174],
  slate:   ['roof',10,8,[73,84,100], 904],
  crag:    ['rock',1,1, [101,95,98], 691],
  vault:   ['paint',1,1,[55,75,115], 54],
};

export function cutCastleTiles(size = 256) {
  const grain = quarry(size), result = {};
  for (const [name, [kind, n, m, rgb, seed]] of Object.entries(STOCK)) {
    const rng = createRng(seed), rows = bond(n, m, rng), bytes = new Uint8ClampedArray(size * size * 4);
    const mask = name === 'paving' ? new Uint8ClampedArray(bytes.length) : null;
    const rowFun = kind==='wall'||kind==='flag'||kind==='sett';
    const ox = rng.int(0,size-1), oy = rng.int(0,size-1);
    for (let y=0; y<size; y++) for(let x=0; x<size; x++) {
      const u=x/size,v=y/size,j=(y*size+x)*4,k=(((y+oy)%size)*size+(x+ox)%size)*4;
      const g=grain[k], chip=grain[k+1], vein=grain[k+2], tooth=grain[k+3];
      let value=.70+g*.60+tooth*.22, rust=0, seam=1, mineral=vein*(.24+g*.2), gold=0;
      if(rowFun) {
        const w=kind==='sett'?.035:kind==='wall'?.016:.010;
        const V=frac(v+(chip-.5)*w),U=u+(grain[(k+size*67*4)%grain.length+1]-.5)*w;
        let row=0;while(row<n-1 && V>rows[row].top)row++;
        const r=rows[row], h=r.top-r.y, s=frac(U+r.dx),xs=r.xs;
        let col=0;while(col<xs.length-2 && s>xs[col+1])col++;
        const [variation,ore,cut]=r.faces[col];
        const ax=Math.min(s-xs[col],xs[col+1]-s),ay=Math.min(V-r.y,r.top-V), soft=kind==='sett'?.023:.009;
        // Rounded, chipped corners, but broad flat lit faces between them.
        const d=Math.min(ax,ay)-Math.max(0,soft*1.5-ax-ay)*.55;
        seam=sat((d-.0016)/(kind==='flag'?.0038:.007));
        const bevel=(1-ease(sat(d/soft)))*seam, lip=V-r.y<soft||s-xs[col]<soft;
        value+=variation*(kind==='wall'?.49:.35)+bevel*(lip?.36:-.30)+.085*(cut-.5)*Math.sin((V-r.y)/h*TAU);
        value=mix(.27+chip*.20,value,seam);rust=ore*.16+(g-.5)*.2; mineral*=seam;
      } else if(kind==='roof') {
        const row=Math.floor(v*n), t=frac(v*n), s=frac(u*m+row*.5), arc=(1-Math.pow(Math.abs(2*s-1),2.4))*.26;
        const edge=t-.04-arc+(chip-.5)*.10,joint=Math.min(s,1-s);
        value+=.24*(1-t)-.45*Math.exp(-Math.abs(edge)*21)+.30*Math.exp(-Math.abs(edge-.055)*32);
        value-=.4*(1-sat(joint*27))*sat(edge*10);mineral*=.4;
      } else if(kind==='rock') {
        const plane=frac((u*7+v*3)+g*3.3+chip*.26);
        value += (plane-.5)*.52-.37*Math.exp(-plane*13)+.25*Math.exp(-(1-plane)*14);
        rust=(g-.47)*.55;mineral*=.6;
      } else if(kind==='cut') {
        value+=.045*Math.sin((u*48+v*64+chip*.55)*TAU)*sat((g-.28)*3.2);rust=(g-.46)*.13;
      } else { // Lapis on lime plaster, gold leaf laid into the webs of the nave vault.
        const X=Math.abs(2*u-1),Y=Math.abs(2*v-1), border=Math.min(1-X,1-Y,Math.abs(X-Y)*.70);
        gold=.86*Math.exp(-Math.abs(border-.048)*270)+.49*Math.exp(-Math.abs(border-.080)*330);
        const sx=(frac(u*16+.5*Math.floor(v*10))-.5),sy=(frac(v*10)-.5);
        const star=Math.abs(sx)*Math.abs(sy)*8+Math.abs(sx)*.11+Math.abs(sy)*.16;
        gold+=sat((.035-star)*72)*sat((border-.09)*25);value*=.8+g*.38;mineral*=.4;
      }
      const worn=gold*(.62+chip*.38);
      bytes[j]=rgb[0]*(value+rust)+mineral*23+worn*136;
      bytes[j+1]=rgb[1]*value+mineral*20+worn*90;
      bytes[j+2]=rgb[2]*(value-rust*.64)+mineral*18+worn*14;bytes[j+3]=255;
      if(mask){const p=Math.round(255*seam*seam*(.03+.34*sat((g-.25)*2.6)**2)*(1-.7*vein));mask[j]=mask[j+1]=mask[j+2]=p;mask[j+3]=255;}
    }
    result[name]=new Uint8Array(bytes.buffer); if(mask)result.polish=new Uint8Array(mask.buffer);
  }
  return result;
}

export function createCastleTiles(scene) {
  const size=256;
  return Object.fromEntries(Object.entries(cutCastleTiles(size)).map(([name, data])=>{
    const tex=RawTexture.CreateRGBATexture(data,size,size,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);
    tex.name=`quarry_${name}`; tex.wrapU=tex.wrapV=Texture.WRAP_ADDRESSMODE;
    return [name,tex];
  }));
}
