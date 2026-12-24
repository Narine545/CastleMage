import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import '@babylonjs/core/Materials/standardMaterial.js';
import { buildCounterweightTunnel } from '../src/world/buildCounterweightTunnel.js';
import { buildCounterweight } from '../src/world/buildCounterweight.js';
import { CW, counterweightPose } from '../src/world/counterweightState.js';
import { GROTTO as G, LANDING_Y, LAKE_FLOOR, STAIR_RUN, STAIR_RISE, upperHeight, shoreRings, shoreHeight, shoreWalkable } from '../src/world/grottoState.js';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { getFloorHeight, getRoomPolygon, isPointInPolygon } from '../src/utils/archMath.js';

test('Machine bastion joins the real hall contour through the doorway, with two matched stair runs',()=>{
  const p=getRoomPolygon(), inside=(x,z)=>isPointInPolygon(x,z,p);
  const chamber=CW.THROAT_Z+CW.Z_SHIFT;
  for(const z of [-20.9,-21.7,-22.2,-26,chamber-.01,-52]) assert.ok(inside(CW.X,z));
  assert.ok(!inside(CW.X+CW.DOOR_HW+.1,-26));
  assert.equal(getFloorHeight(CW.X,CW.TUNNEL_TOP),0);
  assert.equal(getFloorHeight(CW.X,CW.TUNNEL_BOTTOM),CW.Y_SHIFT);
  assert.equal(getFloorHeight(CW.X,chamber),CW.Y_SHIFT);
  const tunnelRun=(CW.TUNNEL_TOP-CW.TUNNEL_BOTTOM)/CW.TUNNEL_STEPS;
  for(let i=0;i<CW.TUNNEL_STEPS;i++) {
    const y=getFloorHeight(CW.X,CW.TUNNEL_TOP-(i+.5)*tunnelRun);
    assert.ok(Math.abs(y-i*CW.Y_SHIFT/CW.TUNNEL_STEPS)<1e-9);
  }
  for(const sign of [-1,1]) {
    const x=CW.X+sign*5.2;
    assert.equal(getFloorHeight(x,CW.TOP+CW.Z_SHIFT),CW.Y_SHIFT);
    assert.equal(getFloorHeight(x,CW.LANDING+CW.Z_SHIFT),CW.Y_SHIFT-CW.DROP);
    const run=(CW.TOP-CW.LANDING)/CW.STEPS;
    for(let i=0;i<CW.STEPS;i++) assert.ok(Math.abs(getFloorHeight(x,CW.TOP+CW.Z_SHIFT-(i+.5)*run)-CW.Y_SHIFT+i*CW.DROP/CW.STEPS)<1e-9);
  }
});

test('Tunnel landing and jamb are the sole exposed surfaces through the bulkhead',()=>{
  const keys=['cwTunnel','cwRibs','cwTreads','cwOak','cwIron','cwBronze'];
  const b=Object.fromEntries(keys.map(k=>[k,new GeoBuilder(k,null)]));
  buildCounterweightTunnel(b,[],()=>{});
  const close=(a,b)=>Math.abs(a-b)<1e-8;
  const exit=CW.THROAT_Z+CW.Z_SHIFT;
  const shoulders=b.cwTunnel.positions;
  for(let i=0;i<shoulders.length;i+=12) {
    const quad=Array.from({length:4},(_,j)=>shoulders.slice(i+j*3,i+j*3+3));
    const touchesLanding=quad.every(([x,y])=>close(y,CW.Y_SHIFT)&&Math.abs(x-CW.X)<=CW.DOOR_HW+1e-8);
    assert.ok(!touchesLanding,'bulkhead cannot cover the stair landing with a second top face');
    for(const side of [-1,1]) {
      const doubleJamb=quad.every(([x,,z])=>close(x,CW.X+side*CW.DOOR_HW) && z>=exit-1e-8 && z<=exit+.48+1e-8);
      assert.ok(!doubleJamb,'lining must be the only jamb within the bulkhead');
    }
  }
});

test('Grotto stairs expose exactly 19 flat treads spanning the original rise',()=>{
  assert.equal(upperHeight(G.rampStart-.001),0);
  assert.equal(upperHeight(G.rampEnd),-G.rampDrop);
  for(let i=0;i<G.stairCount;i++) {
    const x=G.rampStart+i*STAIR_RUN;
    const expected=-(i+1)*STAIR_RISE;
    assert.equal(upperHeight(x+.01),expected);
    assert.equal(upperHeight(x+STAIR_RUN-.01),expected);
    assert.ok(STAIR_RISE<.18);
  }
});

test('Grotto shore samples the rendered rock bank and leaves the bridge crossing open',()=>{
  assert.equal(shoreRings.length,8);
  const ring=shoreRings[4];
  assert.ok(ring.length>100);
  assert.ok(Math.max(...ring.map(p=>p[1]))-Math.min(...ring.map(p=>p[1]))>.45);
  for(const [x,h,z] of ring.filter((_,i)=>i%7===0)) assert.ok(Math.abs(shoreHeight(x,z)-h)<1e-6);
  assert.ok(!shoreWalkable(38,2),'open water is not a floor');
  assert.ok(shoreWalkable(38,0),'bridge traverses the lake');
  assert.ok(Math.abs(shoreHeight(38,0)-.045)<1e-8);
});

test('Brake moves carriage and bridge in opposite directions, only opens crossing after seating',()=>{
  const e=new NullEngine(), scene=new Scene(e);
  try {
    const b=Object.fromEntries(['castleFooting','cwSumpJet','cwPipeBronze','cwPipeIron','cwCisternStone','cwSumpWater','cwGrate','cwServiceMasonry','cwWorkTraces','cwGuide','cwService','cwTunnel','cwRibs','cwWall','cwTreads','cwOak','cwIron','cwBronze','cwBallast'].map(k=>[k,new GeoBuilder(k,null)]));
    const supply={enabled:true};
    const colliders=[], device=buildCounterweight(scene,b,{grottoSchist:scene.defaultMaterial},colliders,[],supply);
    const decals=b.cwWorkTraces.positions;
    const deckY=CW.Y_SHIFT-CW.DROP;
    assert.equal(decals.length,48,'four static quads share the work-trace material');
    for(let i=0;i<36;i+=3) {
      const [x,y,z]=decals.slice(i,i+3);
      assert.ok(Math.abs(y-deckY-.003)<1e-8);
      assert.ok(x>CW.X-CW.HW && x<CW.X-CW.INNER);
      assert.ok(z>CW.END+CW.Z_SHIFT && z<CW.LANDING+CW.Z_SHIFT);
    }
    for(let i=36;i<48;i+=3) {
      const [x,y,z]=decals.slice(i,i+3);
      assert.ok(Math.abs(z-(-42.25+.273+CW.Z_SHIFT))<1e-8);
      assert.ok(Math.abs(x-(CW.X-6.2))<.255 && y>deckY+.24 && y<deckY+.58);
    }
    const gap=colliders.find(c=>c.tag==='counterweight-undocked');
    const bridge=scene.getTransformNodeByName('cw-lift-deck'), weight=scene.getTransformNodeByName('cw-ballast-carriage');
    const deckLines=scene.transformNodes.filter(n=>n.name==='cw-running-line'&&Math.abs(Math.abs(n.position.x-CW.X)-3.12)<1e-6);
    const checkAnchors=()=>{
      const eye=scene.getMeshByName('cw-cable-deck-anchors');
      assert.equal(eye.parent,bridge);
      assert.equal(deckLines.length,2);
      for(const line of deckLines) {
        assert.ok(Math.abs(line.position.y-line.scaling.y-bridge.position.y-.26)<1e-8);
        assert.ok(Math.abs(line.position.z-bridge.position.z)<1e-8);
      }
    };
    const weightStart=weight.position.y;
    checkAnchors();
    assert.ok(gap.enabled);
    assert.equal(bridge.position.y,counterweightPose(0).bridgeY);
    device.update(9);
    device.action.activate();
    assert.equal(device.action.isEnabled(),false);
    device.update(9+CW.SECONDS*.5);
    checkAnchors();
    assert.ok(gap.enabled && bridge.position.y>-CW.DROP-CW.LIFT_TRAVEL && weight.position.y<weightStart);
    device.update(9+CW.SECONDS+.2);
    assert.ok(gap.enabled);
    assert.equal(bridge.position.y,-CW.DROP);
    device.update(9+CW.SECONDS+.6);
    assert.equal(gap.enabled,false);
    assert.ok(Math.abs(weightStart-weight.position.y-CW.LIFT_TRAVEL)<1e-8);
    const ride=device.actions.find(a=>a.id==='counterweight_ride');
    const player={x:CW.X+2.1,z:ride.z-.18};
    const controller={posX:player.x,posZ:player.z};
    assert.ok(ride.isEnabled(player));
    ride.activate({player,controller});
    assert.ok(controller.movementLayer.riding);
    device.update(9+2*CW.SECONDS+1.3);
    assert.equal(bridge.position.y,-CW.DROP-CW.LIFT_TRAVEL);
    assert.ok(gap.enabled);
    checkAnchors();
    assert.equal(controller.movementLayer.floor(),-CW.DROP-CW.LIFT_TRAVEL+CW.Y_SHIFT);
    assert.equal(controller.movementLayer.riding,undefined);
    const layer=controller.movementLayer;
    const entry=device.actions.find(a=>a.id==='counterweight_service_entry');
    const hinge=scene.getTransformNodeByName('cw-service-door-hinge');
    const threshold=CW.END+CW.Z_SHIFT+.28;
    const visitor={posX:CW.X,posZ:threshold+.04};
    assert.ok(layer.move(CW.X,threshold-.04,visitor)[1]>=threshold);
    assert.ok(entry.isEnabled());
    entry.activate();
    assert.ok(!entry.isEnabled());
    device.update(9+2*CW.SECONDS+1.65);
    assert.ok(layer.move(CW.X,threshold-.04,visitor)[1]>=threshold);
    device.update(9+2*CW.SECONDS+2.10);
    assert.ok(hinge.rotation.y>1.48);
    const walk=(dx,dz,n)=>{for(let i=0;i<n;i++) [visitor.posX,visitor.posZ]=layer.move(visitor.posX+dx,visitor.posZ+dz,visitor);};
    walk(0,-.08,60); walk(.08,0,54);
    assert.ok(visitor.posX>CW.X+4 && visitor.posZ<CW.Z_SHIFT-48);
    assert.deepEqual(layer.move(visitor.posX,-58.0,visitor),[visitor.posX,visitor.posZ]);
    walk(-.08,0,54); walk(0,.08,60);
    assert.ok(visitor.posZ>threshold);
    // Complete the service loop at walking increments without teleporting:
    // main gallery -> pump junction -> return gallery -> original valve bend.
    visitor.posX=CW.X; visitor.posZ=CW.Z_SHIFT-48.80;
    walk(.08,0,265);
    assert.ok(visitor.posX>CW.X+21);
    walk(0,-.08,130);
    assert.ok(visitor.posZ<CW.Z_SHIFT-59);
    walk(-.08,0,265);
    assert.ok(Math.abs(visitor.posX-CW.X)<.01);
    walk(0,.08,130);
    assert.ok(Math.abs(visitor.posZ-(CW.Z_SHIFT-48.80))<.01);
    const basinApproach={posX:CW.X+13,posZ:CW.Z_SHIFT-50.55};
    assert.deepEqual(layer.move(CW.X+13,CW.Z_SHIFT-51.06,basinApproach),[basinApproach.posX,basinApproach.posZ]);
    assert.equal(b.cwGrate.indices.length,24);
    assert.equal(b.cwSumpWater.indices.length,6);
    const valve=device.actions.find(a=>a.id==='counterweight_water_main');
    assert.ok(valve.isEnabled());
    valve.activate();
    assert.equal(supply.enabled,false);
    assert.equal(valve.prompt(),'ОТКРЫТЬ ПОДАЧУ ВОДЫ');
    valve.activate();
    assert.equal(supply.enabled,true);
    // Press toward the floor-level drop pipe instead of ghosting through it.
    const pipeX=CW.X+4.10, pipeZ=CW.Z_SHIFT-49.43;
    const outside={posX:pipeX,posZ:pipeZ+.55};
    assert.deepEqual(layer.move(pipeX,pipeZ,outside),[outside.posX,outside.posZ]);
    assert.equal(layer.zone(CW.X,CW.Z_SHIFT-48),'ТЕХНИЧЕСКИЕ ТОННЕЛИ');

    // The original door can close from the service side; movement there
    // remains available, but the closed threshold cannot be crossed.
    const serviceTime=9+2*CW.SECONDS+2.10;
    entry.activate({player:{x:CW.X,z:CW.END+CW.Z_SHIFT-2.95}});
    device.update(serviceTime+.85);
    assert.equal(hinge.rotation.y,0);
    const side={posX:CW.X,posZ:CW.END+CW.Z_SHIFT-1.6};
    assert.ok(layer.move(side.posX+.10,side.posZ,side)[0]>side.posX);
    assert.equal(layer.move(side.posX,CW.END+CW.Z_SHIFT-.5,side)[1],side.posZ);
    entry.activate();
    device.update(serviceTime+1.70);
    ride.activate({player,controller});
    device.update(9+3*CW.SECONDS+4.65);
    assert.equal(controller.movementLayer,null);
    assert.equal(gap.enabled,false);
    device.action.activate();
    device.update(9+4*CW.SECONDS+5.55);
    assert.equal(bridge.position.y,-CW.DROP-CW.LIFT_TRAVEL);
    assert.ok(device.action.isEnabled());

    let time=9+4*CW.SECONDS+5.55;
    const door=device.actions.find(a=>a.id==='grotto-service-door');
    const slider=scene.getTransformNodeByName('grotto-sliding-door');
    const closed=slider.position.clone();
    const lift=device.actions.find(a=>a.id==='grotto-lift-travel');
    const callLake=device.actions.find(a=>a.id==='grotto-lift-call-lake');
    const c={posX:G.originX-1,posZ:G.originZ,movementLayer:layer};
    const step=(dx,dz,n)=>{
      for(let i=0;i<n;i++) [c.posX,c.posZ]=c.movementLayer.move(c.posX+dx,c.posZ+dz,c);
    };
    const sounds=[];
    const ctx=()=>({controller:c,player:{x:c.posX,z:c.posZ},audio:{playCounterweight:kind=>sounds.push(kind)}});
    step(.05,0,36);
    assert.ok(c.posX<G.originX);
    door.activate(ctx());device.update(time+=1);
    assert.equal(slider.position.x,closed.x,'leaf stays on the same runner, in front of the wall');
    assert.ok(slider.position.z+G.half<closed.z-G.half,'the whole leaf clears the aperture');
    const panelApproach={posX:G.originX-.85,posZ:slider.position.z};
    assert.equal(layer.move(panelApproach.posX+.27,panelApproach.posZ,panelApproach)[0],panelApproach.posX,'parked leaf remains solid');
    step(.05,0,60);
    assert.ok(c.posX>G.originX+2);
    door.activate(ctx());device.update(time+=1);
    step(-.05,0,90);
    assert.ok(c.posX>=G.originX,'locked door keeps the sides separate');
    step(.05,0,28);
    door.activate(ctx());device.update(time+=1);
    step(.05,0,410);
    assert.ok(c.posX>G.originX+21&&c.posX<G.originX+23.60);
    assert.equal(layer.floor(c.posX),LANDING_Y);
    const upperGrille=scene.getTransformNodeByName('grotto-gate-0-1');
    const lowerGrille=scene.getTransformNodeByName('grotto-gate-1-1');
    const winch=scene.getTransformNodeByName('grotto-winch-drum');
    const carButton=scene.getTransformNodeByName('grotto-car-button');
    const callTop=device.actions.find(a=>a.id==='grotto-lift-call-tunnel');
    const button=scene.getTransformNodeByName('grotto-call-button-0');
    const idleButtonX=button.position.x;
    const idleCarX=carButton.position.x;
    const guide=scene.getTransformNodeByName('grotto-guide-roller');
    callTop.activate(ctx());device.update(time+=.12);
    assert.deepEqual(sounds.slice(-2),['button','seat']);
    assert.ok(button.position.x<idleButtonX-.04,'top lens sinks into its mounting ring');
    assert.equal(button.getChildMeshes().filter(m=>m.isEnabled())[0].name,'grotto-call-lens-amber');
    device.update(time+=.6);
    assert.equal(button.position.x,idleButtonX);
    assert.equal(button.getChildMeshes().filter(m=>m.isEnabled())[0].name,'grotto-call-lens-blue');
    const hingeY=upperGrille.position.y;
    assert.ok(Math.abs(upperGrille.rotation.y)>1,'upper leaves are open while docked');
    assert.equal(Math.abs(lowerGrille.rotation.y),0);
    assert.ok(lift.isEnabled(ctx().player));lift.activate(ctx());
    assert.equal(c.movementLayer.riding,true);
    device.update(time+=.12);
    assert.ok(carButton.position.x<idleCarX-.04,'cab uses the same recessed plunger stroke');
    device.update(time+=.44);
    assert.equal(c.movementLayer.floor(),LANDING_Y,'upper grille closes before the platform moves');
    assert.equal(Math.abs(upperGrille.rotation.y),0);
    assert.equal(carButton.getChildMeshes().find(m=>m.isEnabled()).name,'grotto-call-lens-amber');
    device.update(time+=4.14);
    assert.ok(c.movementLayer.floor()<LANDING_Y&&c.movementLayer.floor()>LAKE_FLOOR);
    assert.ok(Math.abs(winch.rotation.z)>1);
    assert.ok(Math.abs(guide.rotation.x)>1,'guide wheel rolls as the cab moves');
    assert.equal(upperGrille.position.y,hingeY,'hinge fixed to masonry, never translates upward');
    assert.equal(Math.abs(lowerGrille.rotation.y),0,'unseated destination stays shut');
    device.update(time+=5.3);
    assert.equal(c.movementLayer.floor(),LAKE_FLOOR);
    assert.ok(Math.abs(lowerGrille.rotation.y)>1,'lower leaves open only at the dock');
    const bank={posX:G.originX+27.4,posZ:G.originZ,movementLayer:c.movementLayer};
    for(let i=0;i<100;i++) [bank.posX,bank.posZ]=bank.movementLayer.move(bank.posX,bank.posZ-.05,bank);
    assert.ok(bank.posZ>G.originZ-3.7&&bank.posZ<G.originZ-.65,'a grounded crystal cluster stops the player before its core');
    step(.05,0,455);
    assert.ok(c.posX>G.originX+44&&c.posX<G.originX+47.38,`shore x=${c.posX-G.originX}`);
    step(.05,0,110);
    assert.ok(c.posX<G.originX+47.38,'cannot step off the platform into the lake');
    step(-.05,0,488);
    assert.ok(lift.isEnabled(ctx().player));lift.activate(ctx());
    device.update(time+=10);
    assert.equal(c.movementLayer,layer);
    assert.equal(layer.floor(c.posX),LANDING_Y);
    assert.ok(callLake.isEnabled());
    callLake.activate();device.update(time+=10);
    const absent={posX:G.originX+19.67,posZ:G.originZ};
    assert.equal(layer.move(absent.posX+.30,absent.posZ,absent)[0],absent.posX,'empty upper shaft is blocked');

  } finally { scene.dispose(); e.dispose(); }
});
