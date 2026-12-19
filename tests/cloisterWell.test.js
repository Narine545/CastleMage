import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { buildCloisterWell,wellPose,WELL_DURATION,WELL_SPLASH,WELL_BUCKET_RIM,WELL_WATER_Y } from '../src/world/buildCloisterWell.js';

test('Well pays out rope into water and rewinds to the same resting position',()=>{
  const initial=wellPose(0), immersed=wellPose(2.3);
  assert.ok(immersed.bucketY+WELL_BUCKET_RIM < WELL_WATER_Y-.05 && immersed.drumAngle< -8);
  assert.ok(Math.abs(wellPose(WELL_SPLASH).bucketY-WELL_WATER_Y)<1e-9);
  assert.equal(wellPose(WELL_DURATION).drumAngle,initial.drumAngle);
  assert.equal(wellPose(WELL_DURATION).bucketY,initial.bucketY);
});

test('Well action animates both mechanisms, drives the ripple and can be repeated',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try {
    let age, sounds=[];
    const well=buildCloisterWell(scene,{cloisterWater:{setFloat:(_,value)=>age=value}});
    const crank=scene.getTransformNodeByName('well-crank-and-drum');
    const rope=scene.getTransformNodeByName('well-payout');
    const bucket=scene.getTransformNodeByName('well-bucket');
    const contents=scene.getMeshByName('well-bucket-water');
    assert.equal(contents.isEnabled(),false);
    const audio={playCloisterWell:kind=>sounds.push(kind)};
    well.update(8); well.action.activate({audio});
    assert.equal(well.action.isEnabled(),false);
    for(let i=1;i<=136;i++) well.update(8+i/100);
    assert.ok(age>0 && age<.1);
    assert.equal(sounds.filter(s=>s==='splash').length,1);
    assert.ok(crank.rotation.z< -5);
    assert.ok(Math.abs(rope.position.y-rope.scaling.y-bucket.position.y-.345)<1e-10);
    for(let i=137;i<=230;i++) well.update(8+i/100);
    assert.equal(contents.isEnabled(),false);
    for(let i=231;i<=380;i++) well.update(8+i/100);
    assert.equal(contents.isEnabled(),true);
    for(let i=381;i<=561;i++) well.update(8+i/100);
    assert.equal(contents.isEnabled(),true);
    assert.equal(well.action.isEnabled(),true);
    assert.equal(age,99);
  } finally {scene.dispose();engine.dispose();}
});
