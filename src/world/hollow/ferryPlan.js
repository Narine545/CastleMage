import { survey,offset } from './survey.js';
// A single navigable inlet, from the return gate, across the inner pool,
// through the west throat and into the basin below the watch stair.
export const FAIRWAY=survey([[.35,15.2],[-3.6,6.4],[-4.9,-8.1],[-13.3,-25.3],[-21.8,-32.0],[-34.8,-37.5],[-49.0,-44.0],[-65.6,-56.8],[-76.3,-75.2],[-85.55,-95.15]],.51);
export const LANDINGS=[
  {bank:[3.63,22.66],berth:[.35,15.2],name:'ПРИСТАНЬ У ПОРОГА'},
  {bank:[-89.65,-104.0],berth:[-85.55,-95.15],name:'ЛЕСТНИЦА ПРИЛИВОВ'},
];
export const inFairway=(x,z,pad)=>FAIRWAY.nearest(x,z).dist<pad;
export const QUAYS=LANDINGS.map(({bank},i)=>{
  const bow=FAIRWAY.at(i?FAIRWAY.length:0),end=i?1:-1,stop=offset(bow,0,end*4.89);
  const dx=stop[0]-bank[0],dz=stop[1]-bank[1],l=Math.hypot(dx,dz),f={x:bank[0],z:bank[1],dx:dx/l,dz:dz/l};
  const last=4.89+l+2.22;
  const posts=[[5.17,-1.31],[5.17,2.79],[last-.40,-1.31],[last-.40,1.31],[1.15,2.65],[1.89,2.65]].map(([a,v])=>offset(bow,v,end*a));
  return {f,l,last,stop,posts,lamp:i?offset(bow,1.04,end*(last-1.12)):offset(f,2.07,-1.45)};
});
export const DECK=.84;
// Deck axis is perpendicular to the sailing line at this station. The
// central vault spans the cut, so the west bank remains walkable in a loop.
const channel=FAIRWAY.at(FAIRWAY.nearest(-27.6,-34.45).s);
export const BRIDGE={x:channel.x,z:channel.z,dx:-channel.dz,dz:channel.dx};
export function bridgeCoords(x,z){const u=x-BRIDGE.x,v=z-BRIDGE.z;return {s:u*BRIDGE.dx+v*BRIDGE.dz,w:v*BRIDGE.dx-u*BRIDGE.dz};}
export const bridgeLevel=s=>6.62-Math.max(0,Math.abs(s)-5.2)*.169;
export const bridgeSpace=(s,w)=>Math.min(2.04-Math.abs(w),14.2-Math.abs(s));
// A dog-legged head leads to a finger alongside the hull. The player steps
// across the beam, never through the tall stem. +w is the same side on both
// ends of the double-ender (it need not turn round in its own length).
export const FINGERS=LANDINGS.map((_,i)=>{const f=FAIRWAY.at(i?FAIRWAY.length:0),end=i?1:-1;
  return {f,end,head:offset(f,2.12,end*5.22),board:offset(f,2.12,.18*end)};});
// A flush lateral seam, not two coplanar decks at the outer landing.
// The stair leaves the wharf at right angles between its last two piles.
export const quayExit=(v=-1.47)=>offset(FINGERS[1].f,v,QUAYS[1].last-2.06);
export function quaySpace(x,z){let d=-Infinity;for(const [i,{f,end}]of FINGERS.entries()){const u=x-f.x,v=z-f.z,a=(u*f.dx+v*f.dz)*end,w=v*f.dx-u*f.dz;
  // Overlap adjoining rectangle interiors: eroding each one separately by
  // a capsule radius would leave an invisible barrier across the junction.
  d=Math.max(d,Math.min(1.47-Math.abs(w),a-4.89,QUAYS[i].last-a),Math.min(.84-Math.abs(w-2.12),a+.82,5.94-a),Math.min(w+1.47,2.96-w,a-4.89,5.94-a));}return d;}
