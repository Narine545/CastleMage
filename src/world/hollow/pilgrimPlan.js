import {survey,TAU} from './survey.js';
import {quayExit,DECK} from './ferryPlan.js';
export const TOWER={x:-103,z:-115,base:27.82,deck:38.55,inner:3.25,r:3.71,start:-.84,end:4.31,outer:5.71};
const T=TOWER;
export function polar(a,r){return [T.x+r*Math.cos(a),T.z+r*Math.sin(a)];}
// Each flat return actually is a landing; risers do not turn the hairpin
// into a steep ramp. The head of the stair is tangent to the tower stair.
export const ASCENT_POINTS=[
  [...quayExit(-1.485),DECK+.015],[...quayExit(-2.52),DECK+.015],[...quayExit(-3.90),DECK+.015],[-94.95,-100.05,1.51],[-105.8,-88.3,5.46],[-109,-88.5,5.46],[-110.5,-90.7,5.46],
  [-106.6,-95.6,8.63],[-90.7,-110.7,15.26],[-86.5,-114.8,17.34],[-86.2,-117.6,17.34],[-89.1,-119.0,17.34],
  [-95.15,-123.9,20.63],[-103.55,-124.8,24.73],[-105.67,-123.45,24.73],[-105.10,-122.67,25.42],[-102.24,-122.23,26.64],
  [-101.71,-120.07,T.base],[...polar(T.start,(T.outer+T.r)*.5),T.base],
];
export const ASCENT=survey(ASCENT_POINTS,.73),STAIR_W=1.19;
export const courses=[];
for(let j=1;j<ASCENT_POINTS.length;j++){
  const y0=ASCENT_POINTS[j-1][2],dy=ASCENT_POINTS[j][2]-y0,a=ASCENT.stops[j-1],len=ASCENT.stops[j]-a;
  const n=dy>.001?Math.ceil(dy/.183):Math.ceil(len/.73);
  for(let k=0;k<n;k++){const s=a+len*k/n,end=a+len*(k+1)/n;courses.push({s,end,foot:ASCENT.at(s),head:ASCENT.at(end),y:y0+dy*(k+1)/n,flight:j});}}
export function courseAt(s){let a=0,b=courses.length-1;while(a<b){const m=(a+b)>>1;if(courses[m].end<=s)a=m+1;else b=m;}return courses[a];}
export const ARCH_STATIONS=[ASCENT.stops[3]+2.6,ASCENT.stops[7]+8,ASCENT.stops[12]+2.5];
export const WINDERS=61,delta=(T.end-T.start)/WINDERS,doorHalf=.32;
export const winderY=i=>T.base+(T.deck-T.base)*i/WINDERS;
export function towerAt(x,z){const dx=x-T.x,dz=z-T.z,r=Math.hypot(dx,dz),ang=Math.atan2(dz,dx);let a=T.start+((ang-T.start+2*TAU)%TAU);
  const distanceToDoor=Math.abs(Math.atan2(Math.sin(ang-T.end),Math.cos(ang-T.end))),nearDoor=distanceToDoor<doorHalf;
  const inStair=a<=T.end,landing=!inStair&&a<T.end+.45;
  const top=landing||a>T.end-.25&&a<=T.end;
  let floor=null;if(r<T.r+.09)floor=T.deck;else if(r<T.outer+.025&&(inStair||landing))floor=landing?T.deck:winderY(Math.min(WINDERS,Math.floor((a-T.start)/delta)+1));
  // Inside the drum is the upper ringing room. Its only entrance at this
  // elevation is the stair arch. Window sills and the stair parapet stop feet.
  let wall=Math.hypot(r-(T.r-.22),Math.max(0,doorHalf-distanceToDoor)*T.r)-.25;
  if(nearDoor&&!top&&r>=T.r-.46)wall=Math.min(wall,r-T.r);
  if(r>T.r+1.05&&(inStair&&a>T.start+.17||landing))wall=Math.min(wall,Math.abs(r-(T.outer+.13))-.15);
  if(r<T.outer+.27&&r>T.r-.1&&a>T.end+.42&&a<T.end+.49)wall=Math.min(wall,-.025);
  return {r,a,floor,wall};}
export function stairAt(x,z){const q=ASCENT.nearest(x,z);if(q.dist>7.9)return null;
  const f=ASCENT.at(q.s),v=(z-f.z)*f.dx-(x-f.x)*f.dz;
  return {...q,v,y:courseAt(q.s).y};}
// Stretches of parapet open out to the water on the landings. The offset
// and height here also reserve the walls in the horizontal capsule survey.
export function wallHeight(s,k){
  if(s<6.0||s>ASCENT.length-6.9)return 0;
  if(k<0)return s>27&&s<39?.43:s>60&&s<72?.58:1.04+.27*Math.sin(s*.19);
  if(s>18&&s<26||s>49&&s<58||s>82)return 0;
  return .47+.18*Math.sin(s*.35)+.54*Math.max(0,Math.sin(s*.17));}
