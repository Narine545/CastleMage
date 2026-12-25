// The ferry is optional: both landings can always be reached on foot. Its
// clock drives hull, lantern, wake and rider, including the steps ashore.
import { ORIGIN,shoreHeight,shoreMovementLayer,smooth } from '../hollowShoreState.js';
import { LANDINGS } from './ferryPlan.js';
const [A,B]=LANDINGS.map(d=>d.berth);
export const CROSS_TIME=18, STEP_TIME=1.34;
const mix=(a,b,t)=>a+(b-a)*t;
export function createFerry(enabled){
  let side=0,trip=null,elapsed=0,along=0,chop=0,rider=null,from=null;
  const boat={x:A[0],z:A[1],y:0,roll:0,speed:0};
  const world=(x,z)=>[ORIGIN.x+x,ORIGIN.z+z];
  function seat(){const deck=[boat.x,.28+boat.y,boat.z];
    if(!rider||!trip)return deck;const t=elapsed-STEP_TIME-CROSS_TIME;
    const bank=LANDINGS[trip.to].bank,out=[bank[0],shoreHeight(...bank),bank[1]];
    return elapsed<STEP_TIME?from.map((n,j)=>mix(n,deck[j],smooth(0,STEP_TIME,elapsed))):deck.map((n,j)=>mix(n,out[j],smooth(0,STEP_TIME,t)));}
  const ride={riding:true,move:()=>{const [x,,z]=seat();return world(x,z);},floor:()=>seat()[1],zone:()=>'БЕРЕГ ПОЛЫХ ЛИКОВ · НА ПЕРЕПРАВЕ'};
  function depart(to,ctrl){if(trip||to===side)return false;
    if(ctrl){from=[ctrl.posX-ORIGIN.x,ctrl.floorY,ctrl.posZ-ORIGIN.z];ctrl.movementLayer=ride;rider=ctrl;}
    elapsed=0;trip={to};return true;
  }
  function land(to){if(rider?.movementLayer===ride){const p=world(...LANDINGS[to].bank);
    rider.movementLayer=shoreMovementLayer;rider.teleport(...p,rider.yaw,shoreMovementLayer,rider.pitch);}
    rider=from=null;side=along=to;trip=null;boat.speed=0;}
  const actions=LANDINGS.map(({bank,berth},i)=>({id:`shore_ferry_${i}`,x:ORIGIN.x+bank[0],z:ORIGIN.z+bank[1],get y(){return shoreHeight(...bank)+.84;},
    aimX:ORIGIN.x+mix(bank[0],berth[0],.43),aimZ:ORIGIN.z+mix(bank[1],berth[1],.43),aimY:.91,radius:4.15,maxDy:2.14,minDot:.56,
    isEnabled:()=>enabled()&&!trip,prompt:()=>side===i?`ПЕРЕПРАВИТЬСЯ · ${LANDINGS[1-i].name}`:'ВЫЗВАТЬ ЛОДКУ',
    activate({controller,toast,audio}={}){if(!this.isEnabled()||!controller||controller.movementLayer?.riding)return;
      const taking=side===i;depart(taking?1-i:i,taking?controller:null);audio?.playFerryLatch?.();toast?.(taking?'ЦЕПЬ ТРОНУЛАСЬ':'ЛОДКА ИДЁТ К ЭТОМУ БЕРЕГУ');},
  }));
  return {boat,actions,ride,get busy(){return !!trip;},get side(){return side;},summon:()=>depart(1,null),
    reset(){land(rider?side:0);chop=elapsed=0;boat.x=LANDINGS[side].berth[0];boat.z=LANDINGS[side].berth[1];},
    update(dt){chop+=dt;if(trip){elapsed+=dt;const u=Math.max(0,Math.min(1,(elapsed-(rider?STEP_TIME:0))/CROSS_TIME));
      along=mix(side,trip.to,u*u*(3-2*u));boat.speed=(trip.to-side)*4*u*(1-u);
      if(elapsed>=CROSS_TIME+(rider?2*STEP_TIME:0))land(trip.to);}
      boat.x=mix(A[0],B[0],along);boat.z=mix(A[1],B[1],along);boat.y=.040*Math.sin(chop*1.36)+.019*Math.sin(chop*2.17);
      boat.roll=.023*Math.sin(.94*chop+.6)+.013*Math.sin(1.73*chop);
    },
  };
}
