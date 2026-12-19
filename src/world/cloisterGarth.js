import { GeoBuilder } from '../utils/geoBuilder.js';
import { CLOISTER as C, CLOISTER_KERB_WIDTH, cloisterBedBounds } from './cloisterState.js';
import { addWellWaterSurface } from './buildCloisterWell.js';

export const CLOISTER_PRAYER={x:C.X_W+.055,y:1.52,z:C.CZ+1.455};
export const CLOISTER_RAIN_BOWL={x:C.CX+2.41,z:C.CZ-2.06,r:.48};

const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const UV=[[0,0],[1,0],[1,1],[0,1]];

function floorCard(g,x,y,z,w,d,angle,tilt=0) {
  const c=Math.cos(angle),s=Math.sin(angle);
  const p=(a,b)=>[x+c*a-s*b,y+a*tilt,z+s*a+c*b];
  g.addQuad(p(-w/2,-d/2),p(w/2,-d/2),p(w/2,d/2),p(-w/2,d/2),[0,1,0],UV);
}

// Reserve the full projected card footprint, not just the rooted center.
// Includes lean, jitter and shader wind with slack left at the kerbstone.
function bedSpot(px,pz,width,species,low,ledgers) {
  const bed=cloisterBedBounds(px,pz,CLOISTER_KERB_WIDTH+.024);
  for(const scale of [1,.86,.71,.55]) {
    const w=width*scale,r=w*.56+.077;
    const fit=(x,z)=>[clamp(x,bed.x0+r,bed.x1-r),clamp(z,bed.z0+r,bed.z1-r)];
    const safe=([x,z])=>ledgers.every(l=>{
      const dx=Math.max(0,Math.abs(x-l.x)-l.w/2), dz=Math.max(0,Math.abs(z-l.z)-l.d/2);
      return species==='Herb' ? Math.max(dx,dz)>r+.30 : Math.hypot(dx,dz)>r+(low ? .086 : .035);
    })&&Math.hypot(x-CLOISTER_RAIN_BOWL.x,z-CLOISTER_RAIN_BOWL.z)>r+CLOISTER_RAIN_BOWL.r+.033;
    const candidates=[fit(px,pz)];
    for(let a=-4;a<=4;a++) for(let b=-4;b<=4;b++) candidates.push(fit(px+a*.105,pz+b*.105));
    const best=candidates.filter(safe).sort((a,b)=>Math.hypot(a[0]-px,a[1]-pz)-Math.hypot(b[0]-px,b[1]-pz))[0];
    if(best&&Math.hypot(best[0]-px,best[1]-pz)<.49) return [...best,w];
  }
  return null;
}

export function addWildGarth(scene,b,mats,colliders,plant,rng,ledgers) {
  const soil=-.03;
  // The old sundial's footprint becomes a hollow catch-bowl. The same
  // separate metal-free rainwater material as the water inside the bucket.
  const {x,z,r}=CLOISTER_RAIN_BOWL;
  b.cloisterGarthStone.addLathe(x,soil,z,[[.31,0],[.31,.085],[.21,.135],[.16,.24],
    [.16,.34],[.22,.41],[.35,.445],[r-.04,.53],[r,.61],[r-.014,.665],
    [r-.07,.68],[r-.097,.64],[.33,.56],[.19,.501],[0,.495]],14,
    {smooth:false,capTop:false,capBottom:true,uvScaleU:2.2,uvScaleV:.80});
  colliders.push({type:'circle',x,z,r,tag:'cloister-rain-bowl'});
  if(scene) {
    const water=new GeoBuilder('cloister-rain-bowl-water',null);
    // At this height the lap line meets the inner slope without covering the lip.
    addWellWaterSurface(water,x,soil+.599,z,.356,14);
    water.toMesh(scene,mats.wellBucketWater);
  }
  const prayer=CLOISTER_PRAYER, w=.44,h=.325;
  b.cloisterGarthStone.addBox(prayer.x-.063,prayer.y,prayer.z,.126,h,w,0,.71,0,59);
  const yy=prayer.y, xx=prayer.x, zz=prayer.z;
  b.cloisterPrayer.addQuad([xx,yy-h/2,zz-w/2],[xx,yy-h/2,zz+w/2],
    [xx,yy+h/2,zz+w/2],[xx,yy+h/2,zz-w/2],[1,0,0],[[0,0],[1,0],[1,1],[0,1]]);

  // Ground decal, not a hovering cylinder with an artificial sawn end.
  floorCard(b.cloisterFallenTwig,-11.98,soil+.006,-24.95,.86,.58,.16);

  // Patches grow where water would run off the cloister arcade, not in a
  // symmetrical flowerbed. Open crossroads and ledger faces stay bare.
  const patches=[
    // x, z, species, width, height
    [-18.74,-19.93,'Fern',.97,.74],[-18.77,-24.73,'SilverShrub',.89,1.01],
    [-12.07,-19.96,'Fern',.88,.70],[-12.19,-23.75,'SilverShrub',.91,.97],
    [-16.59,-25.02,'Fern',.34,.38],[-12.51,-19.39,'Fern',.61,.49],
    [-18.19,-19.36,'Nightflowers',.47,.32],[-18.23,-19.72,'Nightflowers',.26,.17],
    [-12.82,-20.93,'Lilac',.51,.34],[-12.61,-20.77,'Nightflowers',.43,.23],
    [-19.08,-24.04,'Lilac',.52,.41],[-18.51,-23.57,'Nightflowers',.40,.23],
    [-17.51,-23.44,'Nightflowers',.44,.25],[-17.84,-23.36,'Nightflowers',.33,.19],
    [-13.57,-24.72,'Lilac',.60,.46],[-13.39,-25.08,'Nightflowers',.44,.30],
    [-12.45,-24.25,'Nightflowers',.46,.26],[-12.35,-23.49,'Lilac',.28,.23],
    [-12.67,-24.83,'Nightflowers',.24,.17],[-14.00,-23.68,'Nightflowers',.30,.24],
    [-18.94,-20.87,'Herb',.37,.16],[-16.59,-19.19,'Herb',.22,.14],
    [-12.69,-19.12,'Herb',.21,.17],[-17.25,-23.24,'Herb',.36,.14],
    [-19.04,-24.37,'Herb',.40,.20],[-13.65,-25.12,'Herb',.34,.16],
    [-11.73,-20.49,'Herb',.34,.16],[-12.41,-20.38,'Herb',.31,.13],
    [-18.84,-20.46,'Herb',.33,.15],[-18.98,-23.91,'Herb',.35,.18],
  ];
  const canopy={Nightflowers:'WhiteCanopy',Lilac:'LilacCanopy',Herb:'GrassCanopy'};
  for(const [px,pz,key,pw,ph] of patches) {
    const cap=canopy[key], spot=bedSpot(px,pz,pw,key,!!cap,ledgers);
    if(!spot) continue;
    const [px1,pz1,w]=spot;
    plant(b['cloister'+key],px1,soil-.018,pz1,w,cap?ph*.82:ph,rng,cap?2:3,.87,1.07);
    if(cap) {
      const a=rng()*Math.PI*2, layer=b['cloister'+cap];
      // Up-facing silhouettes give a recognizable rosette/petals from a
      // steep camera angle; retain rooted cards for low-angle stems.
      floorCard(layer,px1,soil+ph*.72,pz1,w*.83,w*.76,a,.20);
      floorCard(layer,px1+Math.cos(a)*w*.18,soil+ph*.45,pz1+Math.sin(a)*w*.18,
        w*.46,w*.42,a+1.7,-.23);
    }
  }

  function ivy(x,z,top,w,h,turn,n,flip=false) {
    const dx=Math.cos(turn)*w*.5,dz=Math.sin(turn)*w*.5;
    // The top is tight to masonry; the lower tips drift away from its face.
    const p=(s,u)=>[x+s*dx+n[0]*(1-u)*.10,top-(1-u)*h,z+s*dz+n[2]*(1-u)*.10];
    b.cloisterIvy.addQuad(p(-1,0),p(1,0),p(1,1),p(-1,1),n,
      flip?[[1,0],[0,0],[0,1],[1,1]]:UV);
    const stalk=[[x,top-.045,z],[x+n[0]*.026,top-h*.29,z+n[2]*.026],
      [x+n[0]*.065,top-h*.62,z+n[2]*.065]];
    b.cloisterBark.addSweptTube(stalk,.010,{sides:6,radiusEnd:.003,smooth:true,uvScaleV:.39});
  }
  // Mount on exposed faces, in full view from the cross paths and loggia.
  // No sprites buried within piers, draped across doorways or pasted to glass.
  ivy(C.GX_E-.292,C.GZ_S+.045,2.87,.83,2.35,Math.PI/2,[-1,0,0]);
  ivy(C.GX_E-.306,C.GZ_S+.21,1.95,.48,1.38,1.30,[-1,0,0],true);
  ivy(C.GX_W+.292,C.GZ_N-.02,2.64,.78,2.08,Math.PI/2,[1,0,0],true);
  ivy(C.GX_W+.301,C.GZ_N-.26,1.89,.49,1.38,1.33,[1,0,0]);
  ivy(C.CX+2.15,C.Z_S+.193,3.33,.84,2.43,0,[0,0,1],true);
  ivy(C.CX-2.15,C.Z_N-.193,3.05,.68,1.96,0,[0,0,-1]);
  ivy(C.X_W+.205,C.CZ-1.82,3.12,.61,2.05,Math.PI/2,[1,0,0],true);
}
