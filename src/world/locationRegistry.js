import { ARCH as A } from '../config.js';
import { CORR as R } from './buildCorridor.js';
import { CONS as C } from './buildConservatory.js';
import { GREAT as H } from './buildGreatHall.js';
import { OBS as O } from './buildObservatory.js';
import { CLOISTER as L } from './cloisterState.js';
import { SCRIPTORIUM as S } from './scriptoriumState.js';
import { NECROPOLIS as N, NECROPOLIS_RECTS as NR, NECROPOLIS_CRYPT_BAYS as NB } from './necropolisState.js';
import { CW } from './counterweightState.js';
import { SERVICE_ROOMS, SERVICE } from './counterweightService.js';
import { UTILITY } from './counterweightUtilityGallery.js';
import { GROTTO as G, LANDING_Y, LAKE_FLOOR, shoreRings } from './grottoState.js';
import { LOGGIA, LOGGIA_EDGE, LOGGIA_ROOF } from './castle/loggiaPlan.js';
import { WARDS, MOUNTAINS, ridgeOffset, MAX_RIDGE_OFFSET } from './exteriorState.js';

export const LEVELS={upper:'Верхние этажи',main:'Основной этаж',court:'Дворы и открытые переходы',lower:'Нижние помещения',deep:'Подземные уровни',outside:'Внешнее окружение'};
const rectangle=(a,b,c,d)=>[[Math.min(a,b),Math.min(c,d)],[Math.max(a,b),Math.min(c,d)],[Math.max(a,b),Math.max(c,d)],[Math.min(a,b),Math.max(c,d)]];
const around=(x,z,r,n,rot=0)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(rot+i*2*Math.PI/n),z+r*Math.sin(rot+i*2*Math.PI/n)]);
const rects=(...rs)=>rs.map(r=>rectangle(...r));
const record=(id,name,level,source,outline,floor,top,kind='space')=>({id,name,level,source,outline,floor:Array.isArray(floor)?floor:[floor,floor],top,kind});
// Analytic shell for clearance; the polygons are only its drawing on the plan.
function scenery(id,name,source,x,z,inner,outer,floor,top) {
  const outline=(inner?[outer,inner]:[outer]).map(r=>around(x,z,r,inner?96:32));
  return {...record(id,name,'outside',source,outline,floor,top,'scenery'), radial:{x,z,inner,outer}};
}
const width=(a,b,z,w)=>[a,b,z-w,z+w];
const length=(x,w,a,b)=>[x-w,x+w,a,b];
const nr=({x0,x1,z0,z1})=>[x0,x1,z0,z1];
const sc=(a,b,c,d)=>[CW.X+a,CW.X+b,CW.Z_SHIFT+c,CW.Z_SHIFT+d];
const gc=(a,b,w)=>rects(width(G.originX+a,G.originX+b,G.originZ,w));
const deck=CW.Y_SHIFT-CW.DROP-CW.LIFT_TRAVEL;
const main='config.js / buildHall.js',west='buildGreatHall.js',east='buildObservatory.js',necro='necropolisState.js / buildNecropolis.js';
const machine='counterweightState.js / buildCounterweight.js',service='counterweightService.js / counterweightUtilityGallery.js',grotto='grottoState.js / buildCrystalGrotto.js';
const rooms=[
  record('nave','Неф Ночного придела','main',main,rects([-A.NAVE_HALF_W,A.NAVE_HALF_W,A.SOUTH_Z,A.NORTH_Z]),0,A.VAULT_APEX_Y),
  record('apse','Апсида и ступени алтаря','main',main,[A.APSE_PTS],[0,A.DAIS_Y],A.APSE_HUB[1]),
  record('mezzanine','Западная и южная антресоли','upper',main,rects([-A.NAVE_HALF_W,-A.NAVE_HALF_W+A.GAL_DEPTH,A.SOUTH_Z+A.GAL_DEPTH,A.NORTH_Z],[-A.NAVE_HALF_W,A.NAVE_HALF_W,A.SOUTH_Z,A.SOUTH_Z+A.GAL_DEPTH]),A.GAL_Y,A.VAULT_APEX_Y,'feature'),
  record('vestibule','Тамбур нефа','main','buildCorridor.js',rects(length(0,R.NVEST_HW,R.Z_N,A.SOUTH_Z)),0,R.PORTAL_SPRING+R.PORTAL_RISE),
  record('corridor','Галерея сводов','main','buildCorridor.js',rects([R.X_MIN,R.X_MAX,R.Z_S,R.Z_N]),0,R.SPRING_Y+R.VAULT_RISE),
  record('conservatory-throat','Портал оранжереи','main','buildCorridor.js',rects(length(0,R.STHROAT_HW,R.STHROAT_Z1,R.Z_S)),0,R.PORTAL_SPRING+R.PORTAL_RISE),
  record('conservatory','Лунная оранжерея','main','buildConservatory.js',rects([-C.HALF_W,C.HALF_W,C.SOUTH_Z,C.NORTH_Z]),0,C.EAVE_Y+C.ROOF_RISE),
  record('cupola','Купол оранжереи','upper','buildConservatory.js',[around(C.CENTER_X,C.CENTER_Z,C.CUPOLA_R,16)],C.EAVE_Y+C.ROOF_RISE,11.25,'feature'),
  record('scriptorium-door','Тайный проход за шкафом','main','scriptoriumState.js',rects(width(S.portal.outerX,S.portal.innerX,S.portal.centerZ,S.portal.halfWidth)),0,S.portal.springY+S.portal.rise),
  record('scriptorium','Скрипторий и запечатанный архив','main','scriptoriumState.js / buildScriptorium.js',rects([S.room.minX,S.room.maxX,S.room.minZ,S.room.maxZ]),0,S.room.springY+S.room.vaultRise),
  record('cloister-entry','Вход в клуатр','court','cloisterState.js',rects(width(L.THROAT_X0,L.THROAT_X1,L.CZ,L.THROAT_HW)),0,L.THROAT_SPRING+L.THROAT_RISE),
  record('cloister-walk','Аркады клуатра','court','cloisterState.js',rects([L.X_W,L.GX_W,L.Z_S,L.Z_N],[L.GX_E,L.X_E,L.Z_S,L.Z_N],[L.GX_W,L.GX_E,L.Z_S,L.GZ_S],[L.GX_W,L.GX_E,L.GZ_N,L.Z_N]),0,L.OUT_WALL_H),
  record('garth','Сад клуатра','court','cloisterState.js',rects([L.GX_W,L.GX_E,L.GZ_S,L.GZ_N]),0,null),
  record('well','Шахта колодца','deep','buildCloisterWell.js / cloisterState.js',[around(L.WELL_X,L.WELL_Z,L.WELL_R-.20,8,Math.PI/8)],-4.78,.8,'feature'),
  record('west-ramp','Западный подъём','upper',west,rects(width(H.STAIR_X0,H.STAIR_X1,H.Z_MID,H.STAIR_HW)),[0,H.LAND_Y],H.LAND_Y+H.STAIR_SPRING+H.STAIR_RISE),
  record('west-landing','Верхние сени','upper',west,rects(width(H.LAND_X0,H.LAND_X1,H.Z_MID,H.LAND_HW)),H.LAND_Y,H.LAND_SPRING+H.LAND_RISE),
  record('royal-portal','Королевский портал','upper',west,rects(width(H.LAND_X1,H.X0,H.Z_MID,H.PORTAL_HW)),H.LAND_Y,H.PORTAL_SPRING+H.PORTAL_RISE),
  record('great-hall','Великий зал Пепла и Клятв','main',west,rects([H.X1,H.X0,H.Z_S,H.Z_N]),[0,H.LAND_Y],H.APEX_Y),
  record('herald-terrace','Галерея Герольдов и парадная лестница','upper',west,rects([H.TERRACE_X,H.X0,H.Z_S,H.Z_N],width(H.TERRACE_X,H.DSC_X1,H.Z_MID,H.DSC_HW)),[0,H.LAND_Y],H.APEX_Y,'feature'),
  record('crypt-stair-a','Спуск в усыпальницу','lower',west,rects(length(H.CRYPT_XC,H.CRYPT_HW,H.CRYPT_Z0,H.CRYPT_Z_MID0)),[H.CRYPT_MID_Y,0],5.1),
  record('crypt-landing','Площадка усыпальницы','lower',west,rects(length(H.CRYPT_XC,H.CRYPT_MID_HW,H.CRYPT_Z_MID0,H.CRYPT_Z_MID1)),H.CRYPT_MID_Y,H.CRYPT_MID_Y+5.1),
  record('crypt-stair-b','Нижний марш усыпальницы','lower',west,rects(length(H.CRYPT_XC,H.CRYPT_HW,H.CRYPT_Z_MID1,H.CRYPT_Z_BOT0)),[H.CRYPT_Y,H.CRYPT_MID_Y],H.CRYPT_MID_Y+5.1),
  record('crypt-vestibule','Тамбур усыпальницы','lower',west,rects(length(H.CRYPT_XC,H.CRYPT_VEST_HW,H.CRYPT_Z_BOT0,H.CRYPT_Z_HALL0)),H.CRYPT_Y,H.CRYPT_Y+5.1),
  record('castellan-crypt','Нижняя усыпальница кастелянов','lower',west,rects(length(H.CRYPT_XC,H.CRYPT_HALL_HW,H.CRYPT_Z_HALL0,H.CRYPT_Z_HALL1)),H.CRYPT_Y,H.CRYPT_Y+6),
  record('catacomb-alcove','Запечатанная ниша за воротами','lower',west,rects(length(H.CRYPT_XC,1.90,H.CRYPT_Z_HALL1,H.CRYPT_Z_ALCOVE)),H.CRYPT_Y,H.CRYPT_Y+5),
  record('east-portal','Восточные сени','main','buildCorridor.js / buildObservatory.js',rects(width(R.X_MAX,O.W_THROAT_X1,O.Z_MID,O.W_GATE_HW)),0,O.GATE_SPRING+O.GATE_RISE),
  record('loggia','Северная смотровая лоджия','court','castle/loggiaPlan.js',[LOGGIA_EDGE],[LOGGIA.rise,LOGGIA.count*LOGGIA.rise],LOGGIA_ROOF+.08),
  record('viaduct','Виадук Шепчущих Ветров','court',east,rects(width(O.VIA_X0,O.VIA_X1,O.Z_MID,O.VIA_HW)),0,null),
  record('observatory-entry','Портал Башни Затмений','main',east,rects(width(O.E_THROAT_X0,O.CX-O.APOTHEM,O.CZ,O.E_GATE_HW)),0,O.GATE_SPRING+O.GATE_RISE),
  record('observatory','Башня Затмений','main',east,[around(O.CX,O.CZ,O.RV,O.SIDES,Math.PI/O.SIDES)],[0,.28],O.WALL_H+O.DOME_H),
  record('necro-stairs','Два марша и площадка некрополя','lower',necro,rects(nr(NR.upper),nr(NR.landing),nr(NR.lower)),[N.COURT_FLOOR_Y,0],null),
  record('necro-court','Двор некрополя','court',necro,rects([12.7,35.3,N.CRYPT_FRONT,NR.court.z1]),N.COURT_FLOOR_Y,null),
  record('necro-arcades','Боковые галереи некрополя','lower',necro,rects([N.COURT_MIN_X,12.7,N.CRYPT_FRONT,NR.court.z1],[35.3,N.COURT_MAX_X,N.CRYPT_FRONT,NR.court.z1]),N.COURT_FLOOR_Y,N.COURT_FLOOR_Y+3.87),
  ...NB.map(([x,w,r],i)=>record(`necro-vault-${i+1}`,`Крипта некрополя · пролёт ${i+1}`,'lower',necro,rects(length(x,w,N.COURT_MIN_Z,N.CRYPT_FRONT)),N.COURT_FLOOR_Y,N.COURT_FLOOR_Y+2.65+r)),
  record('machine-tunnel','Спуск к противовесам','deep','counterweightState.js / buildCounterweightTunnel.js',rects(length(CW.X,CW.DOOR_HW,CW.THROAT_Z+CW.Z_SHIFT,CW.DOOR_Z)),[CW.Y_SHIFT,0],5),
  record('machine-room','Палата противовесов','deep',machine,rects(sc(-CW.HW,CW.HW,CW.END,CW.THROAT_Z)),[deck,CW.Y_SHIFT],9.2+CW.Y_SHIFT),
  record('machine-lift','Шахта первого подъёмника','deep',machine,rects(sc(-CW.INNER,CW.INNER,CW.END+1.48,CW.LANDING)),[deck,CW.Y_SHIFT-CW.DROP],9.2+CW.Y_SHIFT,'feature'),
  record('service-door','Служебный дверной проём','deep',service,rects(sc(-SERVICE.throat,SERVICE.throat,CW.END-.96,CW.END)),deck,deck+2.42),
  ...SERVICE_ROOMS.map((r,i)=>record(`service-${i+1}`,['Клапанный тамбур','Смотровая решётка и вентиль','Галерея магистралей','Цистерна и насосная','Восточный трубный ход','Южная обратная галерея','Западная обратная галерея'][i],'deep',service,rects(sc(...r)),deck,deck+3.12)),
  record('cistern','Чаша цистерны','deep',service,rects(sc(...UTILITY.basin)),deck-1.46,deck+.28,'feature'),
  record('service-hatch','Шахта под решёткой','deep',service,rects(sc(...SERVICE.hatch)),deck-1.2,deck,'feature'),
  record('grotto-approach','Прямой туннель к гроту','deep',grotto,gc(0,G.rampStart,G.half),G.entryY,G.entryY+3.12),
  record('grotto-incline','Каменная лестница к шахте','deep',grotto,gc(G.rampStart,G.rampEnd,G.half),[LANDING_Y,G.entryY],G.entryY+3.12),
  record('grotto-landing','Помещение подъёмника','deep',grotto,gc(G.rampEnd,G.landing,G.landingHalf),LANDING_Y,LANDING_Y+4.3),
  record('grotto-shaft','Шахта подъёмника грота','deep',grotto,gc(G.landing,G.shaftEnd,1.55),[LAKE_FLOOR,LANDING_Y],LANDING_Y+4.3),
  record('grotto','Грот преломлений','deep',grotto,[shoreRings.at(-1).map(([x,,z])=>[G.originX+x,G.originZ+z])],[LAKE_FLOOR-.45,LAKE_FLOOR+.46],LAKE_FLOOR+13.02),
  record('silver-lake','Серебряное озеро','deep',grotto,[shoreRings[0].map(([x,,z])=>[G.originX+x,G.originZ+z])],LAKE_FLOOR-.67,LAKE_FLOOR-.67,'feature'),
  record('lake-platform','Мост и обсерватория на озере','deep',grotto,[...gc(28.5,41.17,1.1),around(G.originX+44,G.originZ,3.63,48)],[LAKE_FLOOR-.02,LAKE_FLOOR+.045],LAKE_FLOOR+6.9,'feature'),
  record('bell-shrine','Навес погребального колокола','court',necro,rects([29.14,32.46,-38.62,-36.98]),N.COURT_FLOOR_Y,N.COURT_FLOOR_Y+4.29,'feature'),
  ...WARDS.map(w=>scenery(w.id,w.name,'exteriorState.js / castle/upperWard.js',w.x,w.z,0,w.scale*w.radius,w.y+w.bottom*w.scale,w.y+w.top*w.scale)),
  ...MOUNTAINS.map(({r,width,base,crown},i)=>{
    const belt=scenery(`ridge-${i+1}`,`Горный пояс ${i+1}`,'castle/mountains.js',0,0,r-width,r+3+MAX_RIDGE_OFFSET,-45,base+crown);
    belt.outline=[r+3,r-width].map(radius=>around(0,0,1,128).map(([x,z])=>{
      const d=radius+ridgeOffset(Math.atan2(x,z));return [x*d,z*d];
    }));
    return belt;
  }),
  scenery('eastern-needle','Восточный утёс и его отроги','castle/mountains.js',105,147,0,75,-21,62),
];
export const LOCATIONS=Object.freeze(rooms);
