import { GeoBuilder } from '../utils/geoBuilder.js';
import { CLOISTER as C } from './cloisterState.js';
import { addWellWaterSurface } from './buildCloisterWell.js';

export const CLOISTER_PRAYER={x:C.X_W+.055,y:1.52,z:C.CZ+1.455};
export const CLOISTER_RAIN_BOWL={x:C.CX+2.41,z:C.CZ-2.06,r:.48};

export function addWildGarth(scene,b,mats,colliders,plant,rng) {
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

  // A single dead bough in the moss. No branches protrude into walking lanes.
  const bark=b.cloisterBark, stem=[[-12.32,.027,-24.78],[-12.03,.048,-24.92],[-11.83,.091,-24.87],[-11.65,.095,-25.10]];
  bark.addSweptTube(stem,.049,{sides:8,radiusEnd:.013,smooth:true,uvScaleV:.55});
  bark.addSweptTube([stem[1],[-12.10,.105,-25.10],[-12.26,.119,-25.18]],.027,
    {sides:7,radiusEnd:.007,smooth:true,uvScaleV:.4});
  bark.addSweptTube([stem[2],[-11.80,.151,-24.69],[-11.72,.185,-24.57]],.018,
    {sides:7,radiusEnd:.005,smooth:true,uvScaleV:.38});

  // Patches grow where water would run off the cloister arcade, not in a
  // symmetrical flowerbed. Open crossroads and ledger faces stay bare.
  const patches=[
    // x, z, species, width, height
    [-18.74,-19.93,'Fern',.97,.74],[-18.77,-24.73,'SilverShrub',.89,1.01],
    [-12.07,-19.96,'Fern',.88,.70],[-12.19,-23.75,'SilverShrub',.91,.97],
    [-16.59,-25.02,'Fern',.34,.38],[-12.51,-19.39,'Fern',.61,.49],
    [-18.19,-19.36,'Nightflowers',.47,.32],[-18.23,-19.72,'Nightflowers',.26,.17],
    [-13.46,-21.02,'Lilac',.41,.42],[-12.61,-20.77,'Nightflowers',.43,.23],
    [-19.08,-24.04,'Lilac',.52,.41],[-18.51,-23.57,'Nightflowers',.40,.23],
    [-17.51,-23.44,'Nightflowers',.44,.25],[-17.84,-23.36,'Nightflowers',.33,.19],
    [-13.57,-24.72,'Lilac',.60,.46],[-13.39,-25.08,'Nightflowers',.44,.30],
    [-12.45,-24.25,'Nightflowers',.46,.26],[-12.35,-23.49,'Lilac',.28,.23],
    [-12.67,-24.83,'Nightflowers',.24,.17],[-14.00,-23.68,'Nightflowers',.30,.24],
    [-18.94,-20.87,'Herb',.37,.16],[-16.59,-19.19,'Herb',.22,.14],
    [-12.69,-19.12,'Herb',.21,.17],[-17.25,-23.24,'Herb',.36,.14],
    [-19.04,-24.37,'Herb',.40,.20],[-13.65,-25.12,'Herb',.34,.16],
  ];
  for(const [px,pz,key,pw,ph] of patches)
    plant(b['cloister'+key],px,soil-.018,pz,pw,ph,rng,(key==='Fern'||key==='SilverShrub')?3:2,.87,1.07);

  function ivy(x,z,y,w,h,turn,flip=false) {
    const dx=Math.cos(turn)*w*.5,dz=Math.sin(turn)*w*.5;
    const points=[[x-dx,y-h,z-dz],[x+dx,y-h+.045,z+dz],[x+dx,y,z+dz],[x-dx,y,z-dz]];
    b.cloisterIvy.addQuad(...points,[-Math.sin(turn),0,Math.cos(turn)],
      flip?[[1,0],[0,0],[0,1],[1,1]]:[[0,0],[1,0],[1,1],[0,1]]);
  }
  // Small asymmetric pockets on the arcade's corner masses and the dry
  // retaining wall. Cards hang from masonry rather than bridging openings.
  ivy(C.GX_W+.27,C.GZ_N-.12,2.29,.54,1.65,Math.PI/2);
  ivy(C.GX_W+.30,C.GZ_N+.01,1.52,.46,1.19,1.24,true);
  ivy(C.GX_E-.24,C.GZ_N-.10,1.82,.52,1.36,Math.PI/2,true);
  ivy(C.GX_W+.22,C.GZ_S+.05,1.67,.53,1.36,Math.PI/2,true);
  ivy(C.X_W+.203,C.CZ-1.82,3.12,.62,2.11,Math.PI/2,true);
  ivy(C.X_W+.213,C.CZ-1.69,1.61,.37,1.28,1.37);
}
