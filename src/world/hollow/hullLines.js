// Both the shipwright and the water material consume this table of offsets.
// X runs from stern to stem, Z is half breadth, Y is above the water datum.
export const HULL={half:4.6,depth:.52,freeboard:1.09,endRise:.52,flare:.945,flat:.205,taper:.96,camber:.055,power:2.45,stations:32,strakes:6};
export function offsets(t){const h=HULL,stem=Math.abs(t)**h.power;return {x:t*h.half,y:-h.depth+h.endRise*stem,beam:(1-h.taper*stem)*(1+h.camber*t)};}
export function hullPoint(t,k,side,inside=false){const h=HULL,q=offsets(t);return [q.x,q.y+h.freeboard*k+(inside?.076*(1-k):0),side*q.beam*(h.flat+h.flare*k)*(inside?.905:1)];}
// Intersect the exact two outward triangles A-B-C / A-C-D in each strake
// at the fragment's inverse-transformed position. Don't clip the water below
// an emerged stem or outside the skin at maximum roll. The small inset lies
// in solid timber, between the .905 inner skin and the outer one.
const gl=n=>Number.isInteger(n)?n+'.0':String(n);
const {half,stations,strakes,power,depth,freeboard,endRise,flat,flare,taper,camber}=HULL;
export const waterlineCut=`bool dryBilge(vec3 q){float tx=q.x/${gl(half)};if(abs(tx)>1.)return false;
 float cell=(tx+1.)*${gl(stations/2)},a=min(${gl(stations-1)},floor(cell))/${gl(stations/2)}-1.,b=a+${gl(2/stations)},f=clamp((tx-a)*${gl(stations/2)},0.,1.);
 vec2 t=vec2(a,b),stem=pow(abs(t),vec2(${gl(power)})),width=(1.-${gl(taper)}*stem)*(1.+${gl(camber)}*t);
 float keel=-${gl(depth)}+${gl(endRise)}*mix(stem.x,stem.y,f),k=(q.y-keel)/${gl(freeboard)};
 if(k<0.||k>1.)return false;float row=floor(k*${gl(strakes)}),v=k*${gl(strakes)}-row;
 float breadth=mix(width.x,width.y,f)*(${gl(flat)}+row*${gl(flare/strakes)})+${gl(flare/strakes)}*(min(f,v)*width.y+max(0.,v-f)*width.x);
 return abs(q.z)<.976*breadth;}`;
