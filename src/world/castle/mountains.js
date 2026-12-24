import { Batch } from '../forest/forestBatch.js';
import { grainNoise } from '../../rendering/castleTiles.js';
import { MOUNTAINS, ridgeOffset } from '../exteriorState.js';

// A cross section from scree, up fluted faces to a narrow crest and down the
// other side. Prominent summits are placed rather than spaced around a ring.
const summits = [
  [[.66,.49,.31], [.85,.40,.18], [-1.14,.72,.24], [-.98,.32,.18], [2.42,.83,.23], [-2.43,.58,.29]],
  [[1.40,.58,.28], [-.74,.56,.21], [2.85,.88,.26], [-2.68,.66,.3]],
];
export function buildRidge(layer, b=new Batch()){
  const {r,width,base,crown,seed}=MOUNTAINS[layer];
  const n=grainNoise(seed), cols=layer?256:320, rows=layer?12:14;
  b.set({tint:layer?[.80,.78,.86]:[1,1,1],fox:2/7});
  b.skin(rows,cols,(i,j)=>{
    const t=i/rows,a=j/cols*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
    const ridge=n(s*8,c*8),fold=n(s*21+t*2,c*21-t*1.8),chip=n(s*52+t*6,c*52+t*3),toe=(1-t);
    let peak=0;for(const [pos,h,w] of summits[layer]){
      const da=Math.abs(Math.atan2(Math.sin(a-pos),Math.cos(a-pos)));
      peak=Math.max(peak,Math.pow(Math.max(0,1-da/(w*1.6)),1.42)*h);
    }
    const spine=.78+.07*(ridge-.5), profile=t<spine?1-Math.pow((spine-t)/spine,.78):1-Math.pow((t-spine)/(1-spine),1.13)*.6;
    const crest=base+crown*(peak*.86+.23*ridge+.08*fold),drain=1-Math.abs(fold*2-1);
    const rr=ridgeOffset(a)+r-width+width*t+(5*ridge+6*drain+1.9*chip)*(toe+.18),x=s*rr,z=c*rr;
    const y=-42*(1-profile)+crest*profile+(drain-.5)*9.7*Math.sin(t*Math.PI)+(chip-.5)*(2.2+3.3*peak);
    return {p:[x,y,z],uv:[j/cols*100+t*2, y/5.1+t*3.2],shade:.86+.26*drain};
  },p=>[-p[0],r*.44,-p[2]],{wrap:true});
  return b;
}

export function buildNeedle(b=new Batch()){
  // The eastern needle is a *massif*, not another high tooth in a skyline
  // ribbon. Facets of its SE buttresses can catch the light across their full depth.
  const n=grainNoise(584);b.set({tint:[1.16,1.05,1.0],fox:2/7});
  for(const [x,z,rad,top,seed] of [[105,147,37,62,4],[124,149,29,36,11],[85,148,23,24,18],[112,128,18,23,8],[90,131,17,16,21]]){
    const cols=rad>30?80:44,rows=rad>30?23:16;
    b.skin(rows,cols,(i,j)=>{
      const t=i/rows,a=j/cols*2*Math.PI,c=Math.cos(a),s=Math.sin(a);
      const v=n(c*4+t*1.7+seed,s*4+t),fine=n(c*13+t*3,s*13-t+seed),cut=1-Math.abs(2*n(c*7-t*.9,s*7+t+seed)-1);
      const h=Math.pow(1-t,.67),gully=Math.abs(2*n(c*7+t*3.9+seed,s*6-t*2.2)-1),bed=t*11+1.85*fine;
      const r=rad*h*(.58+.40*v+.34*cut+.33*gully-.095*(bed-Math.floor(bed)))*(1+.38*Math.pow(1-t,5));
      const y=-18+(top+18)*t+h*((cut-.5)*4+(v-.5)*3);
      return {p:[x+3.7*t*t+c*r,y,z+4.2*t+s*r*.91],uv:[j/cols*27+t*.56,y/5.8],shade:.69+.25*cut+.16*fine};
    },p=>[p[0]-x,.5,p[2]-z],{wrap:true});
  }
  return b;
}

export function buildMountains(){
  const b=new Batch();
  MOUNTAINS.forEach((_,layer)=>buildRidge(layer,b));
  return buildNeedle(b);
}
