// QA steering marks in local metres, not runtime navigation. The outer road
// can be walked without using the ferry; the cut is crossed on its stone vault.
import {BRIDGE as br,FINGERS,LANDINGS} from '../../src/world/hollow/ferryPlan.js';
import {offset} from '../../src/world/hollow/survey.js';
import {ASCENT,polar,TOWER as T} from '../../src/world/hollow/pilgrimPlan.js';
// Mid-line poses for real W traversal, in either direction. Includes the
// walk through the opening onto the ringing floor, not a teleport to the bell.
export const spiralWalk=[...Array.from({length:32},(_,i)=>polar(T.start+(T.end-T.start)*i/31,4.76)),polar(T.end+.055,4.46),polar(T.end+.055,2.65),[T.x+.14,T.z-1.39],[T.x+.16,T.z+.47],[T.x+.43,T.z+1.55]];
export const walkStations=Array.from({length:Math.ceil(ASCENT.length/.85)+1},(_,i)=>{const f=ASCENT.at(Math.min(ASCENT.length,i*.85));return [f.x,f.z];});
export const PIER=i=>{const {f,end,head,board}=FINGERS[i];return [LANDINGS[i].bank,offset(f,.2,end*5.45),head,board];};
export const TOWER_WALK=[...walkStations,...spiralWalk];
const east=[[6,27],[11,20],[15,15],[20,11],[22,2],[25,-12],[24,-21],[25,-29],[34,-38],[44,-42],[59,-43],[67,-49],[72,-60],[62,-75],[49,-79],[38,-78],[24,-65],[9,-57],[-2,-56],[-12,-53],[-18,-59],[-33,-69],[-47,-86],[-60,-109],[-80,-125],[-91,-127],[-99,-129],[-110,-128],[-115,-120],[-114,-107],[-124,-89],[-135,-72],[-135,-49],[-115,-25],[-100,-35],[-82,-34],[-65,-29],[-53,-25],[-40,-21],[-28,-18]];
const across=[[-28,-19],offset(br,0,-17),offset(br,0,-14),offset(br,0,-5),offset(br,0,5),offset(br,0,14),offset(br,0,17),[-24,-53],[-14,-56],[-2,-55],[13,-51],[23,-43],[26,-27],[26,-14],[22,2],[19,15],[10,22],[3.8,26.1],[2,30.2],[0,31.3]];
export const CIRCUIT=[...east,...across];
