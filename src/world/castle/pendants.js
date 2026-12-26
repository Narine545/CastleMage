import { GeoBuilder } from '../../utils/geoBuilder.js';
import { chain,eye } from './suspension.js';
import { addLampTongue } from '../buildLightingProps.js';

import { swingLamp } from './lampMotion.js';

function lantern(g,l) {
  const {x,z,jointY:y,length,scale:s,style}=l, hood=y-length-.22*s;
  const iron=g.pendantIron, trim=style==='cloister'||style==='crypt'?iron:g.pendantBronze;
  chain(iron,x,y,z,length,s);
  eye(trim,x,hood+.181*s,z,.040*s,.043*s,.012*s,Math.PI*(.12+(Math.round(length/(.137*s))%2)*.5));
  const lathe=(m,profile)=>m.addLathe(x,hood,z,profile.map(([r,h])=>[s*r,s*h]),n,{rotY:rot,uvScaleU:1.5,uvScaleV:.46,smooth:false});
  const n=style==='cloister'?4:6, rot=Math.PI/n;
  lathe(iron,[[.011,-.365],[.055,-.332],[.12,-.307],[.15,-.284],[.145,-.256],[.126,-.245]]);
  lathe(iron,[[.190,-.005],[.197,.013],[.176,.032],[.107,.096],[.061,.131],[.055,.163],[.026,.172]]);
  lathe(trim,[[.148,-.284],[.155,-.275],[.149,-.259]]);
  const p=(i,h,r)=>[x+s*r*Math.cos(rot+i*2*Math.PI/n),hood+s*h,z+s*r*Math.sin(rot+i*2*Math.PI/n)];
  for(let i=0;i<n;i++){
    iron.addStrut(p(i,-.265,.136),p(i,.012,.178),.011*s,.012*s,6,.32);
    if(l.glazed)g.pendantPane.addQuad(p(i,-.255,.134),p(i+1,-.255,.134),p(i+1,-.001,.171),p(i,-.001,.171),
      [Math.cos(rot+(i+.5)*2*Math.PI/n),0,Math.sin(rot+(i+.5)*2*Math.PI/n)],[[0,0],[1,0],[1,1],[0,1]]);
    // Pierced skirt: gaps between the curved crowns let the smoke out.
    iron.addSweptTube([p(i,-.101,.157),p(i+.21,-.050,.149),p(i+.5,-.023,.141),p(i+.79,-.050,.149),p(i+1,-.101,.157)],.006*s,{sides:5});
  }
  lathe(trim,[[.071,-.25],[.066,-.221],[.037,-.204],[.031,-.184]]);
  iron.addStrut([x,l.y-.020*s,z],[x,l.y+.009*s,z],.013*s,.005*s,5);
  if(l.lit)addLampTongue(g.pendantWick,x,l.y,z,.061*s,.112*s,(Math.abs(x*1.71+z*.37)%1));
}

export function buildPendants(scene,mats,lamps) {
  const groups=new Map(),lights=[],meshes=[];
  for(const l of lamps.filter(l=>l.kind==='pendant')){
    let g=groups.get(l.group);
    if(!g){g={};groups.set(l.group,g);for(const k of ['pendantIron','pendantBronze','pendantPane','pendantWick']){
      g[k]=new GeoBuilder(`${l.group}-${k}`,null);g[k].joints=[];
    }}
    lantern(g,l);
    for(const b of Object.values(g))while(b.joints.length<b.vertexCount*4)b.joints.push(l.x,l.jointY,l.z,l.draft);
    if(l.lit)lights.push({lamp:l,x:l.x,y:l.y+.056*l.scale,z:l.z,gridPad:1.24*l.draft*(l.jointY-l.y),
      range:l.range,base:l.base,fl:.069,sp:6.4,r:1,g:.66,b:.31,phase:l.x*.71+l.z*.39});
  }
  for(const g of groups.values())for(const [k,b] of Object.entries(g)){
    const m=b.toMesh(scene,mats[k]);if(!m)continue;
    m.setVerticesData('joint',new Float32Array(b.joints),false,4);
    const bounds=m.getBoundingInfo().boundingBox;
    // Rest bounds omit the swept arc. Expand them before frustum culling.
    m.getBoundingInfo().reConstruct(bounds.minimum.clone().addInPlaceFromFloats(-.40,-.06,-.40),bounds.maximum.clone().addInPlaceFromFloats(.40,.08,.40));
    if(k==='pendantWick')m.alphaIndex=3;if(k==='pendantPane')m.alphaIndex=4;
    m.freezeWorldMatrix();meshes.push(m);
  }
  return {lights,meshes,update(t){for(const l of lights)[l.x,l.y,l.z]=swingLamp(l.lamp,t);}};
}
