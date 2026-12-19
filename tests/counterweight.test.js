import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { buildCounterweight } from '../src/world/buildCounterweight.js';
import { CW, counterweightPose } from '../src/world/counterweightState.js';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { getFloorHeight, getRoomPolygon, isPointInPolygon } from '../src/utils/archMath.js';

test('Machine bastion joins the real hall contour through the doorway, with two matched stair runs',()=>{
  const p=getRoomPolygon(), inside=(x,z)=>isPointInPolygon(x,z,p);
  for(const z of [-20.9,-21.7,-22.2,-26,-42]) assert.ok(inside(CW.X,z));
  assert.ok(!inside(CW.X+CW.DOOR_HW+.1,-21.7));
  for(const sign of [-1,1]) {
    const x=CW.X+sign*5.2;
    assert.equal(getFloorHeight(x,CW.TOP),0);
    assert.equal(getFloorHeight(x,CW.LANDING),-CW.DROP);
    const run=(CW.TOP-CW.LANDING)/CW.STEPS;
    for(let i=0;i<CW.STEPS;i++) assert.ok(Math.abs(getFloorHeight(x,CW.TOP-(i+.5)*run)+i*CW.DROP/CW.STEPS)<1e-9);
  }
});

test('Brake moves carriage and bridge in opposite directions, only opens crossing after seating',()=>{
  const e=new NullEngine(), scene=new Scene(e);
  try {
    const b=Object.fromEntries(['cwWall','cwTreads','cwOak','cwIron','cwBronze','cwBallast'].map(k=>[k,new GeoBuilder(k,null)]));
    const colliders=[], device=buildCounterweight(scene,b,{},colliders,[]);
    const gap=colliders.find(c=>c.tag==='counterweight-undocked');
    const bridge=scene.getTransformNodeByName('cw-lift-deck'), weight=scene.getTransformNodeByName('cw-ballast-carriage');
    const weightStart=weight.position.y;
    assert.ok(gap.enabled);
    assert.equal(bridge.position.y,counterweightPose(0).bridgeY);
    device.update(9);
    device.action.activate();
    assert.equal(device.action.isEnabled(),false);
    device.update(9+CW.SECONDS*.5);
    assert.ok(gap.enabled && bridge.position.y>-CW.DROP-CW.LIFT_TRAVEL && weight.position.y<weightStart);
    device.update(9+CW.SECONDS+.2);
    assert.ok(gap.enabled);
    assert.equal(bridge.position.y,-CW.DROP);
    device.update(9+CW.SECONDS+.6);
    assert.equal(gap.enabled,false);
    assert.ok(Math.abs(weightStart-weight.position.y-CW.LIFT_TRAVEL)<1e-8);
  } finally { scene.dispose(); e.dispose(); }
});
