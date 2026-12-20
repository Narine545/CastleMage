import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { buildCloisterWell,wellPose,WELL_LOWER_TIME,WELL_RAISE_TIME,WELL_SPLASH,WELL_BUCKET_RIM,WELL_WATER_Y } from '../src/world/buildCloisterWell.js';

test('The bucket submerges fully and both windlass movements dock without a discontinuity',()=>{
  const initial=wellPose('raised'), immersed=wellPose('lowered');
  assert.ok(immersed.bucketY+WELL_BUCKET_RIM<WELL_WATER_Y-.05);
  assert.ok(Math.abs(wellPose('lowering',WELL_SPLASH).bucketY-WELL_WATER_Y)<1e-9);
  assert.deepEqual(wellPose('lowering',WELL_LOWER_TIME),immersed);
  assert.deepEqual(wellPose('raising',0),immersed);
  assert.deepEqual(wellPose('raising',WELL_RAISE_TIME),initial);
});

test('The well waits indefinitely at the bottom and only brings up a full bucket on the next action',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try {
    let age; const sounds=[];
    const well=buildCloisterWell(scene,{cloisterWater:{setFloat:(_,value)=>age=value}});
    const rope=scene.getTransformNodeByName('well-payout');
    const bucket=scene.getTransformNodeByName('well-bucket');
    const contents=scene.getMeshByName('well-bucket-water');
    const audio={playCloisterWell:kind=>sounds.push(kind)};
    assert.equal(well.action.prompt(),'ОПУСТИТЬ ВЕДРО');
    assert.equal(contents.isEnabled(),false);
    well.update(8);well.action.activate({audio});
    assert.equal(well.action.isEnabled(),false);
    well.action.activate({audio});
    well.update(8+WELL_SPLASH+.03);
    assert.ok(age>0 && age<.1);
    assert.equal(sounds.filter(s=>s==='splash').length,1);
    assert.ok(Math.abs(rope.position.y-rope.scaling.y-bucket.position.y-.345)<1e-10);
    well.update(11);well.update(92);
    assert.equal(bucket.position.y,wellPose('lowered').bucketY);
    assert.equal(well.action.isEnabled(),true);
    assert.equal(well.action.prompt(),'ПОДНЯТЬ ВЕДРО');
    assert.equal(contents.isEnabled(),false);
    assert.equal(age,99);
    well.action.activate({audio});
    well.update(93.7);
    assert.equal(contents.isEnabled(),true);
    assert.equal(well.action.isEnabled(),false);
    well.update(96);
    assert.equal(bucket.position.y,wellPose('raised').bucketY);
    assert.equal(contents.isEnabled(),true);
    assert.equal(well.action.prompt(),'ОПУСТИТЬ ВЕДРО');
    assert.equal(well.action.isEnabled(),true);
  } finally {scene.dispose();engine.dispose();}
});

test('A closed main leaves the bucket dry and emits no splash; reopening restores the next fill',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try {
    const sounds=[], audio={playCloisterWell:kind=>sounds.push(kind)};
    const well=buildCloisterWell(scene,{});
    const water=scene.getMeshByName('well-bucket-water');
    well.update(1,false); well.action.activate({audio});
    well.update(1+WELL_SPLASH+.03,false); well.update(4,false);
    well.action.activate({audio}); well.update(8,false);
    assert.equal(water.isEnabled(),false);
    assert.ok(!sounds.includes('splash'));
    well.update(9,true); well.action.activate({audio});
    well.update(9+WELL_SPLASH+.03,true); well.update(12,true);
    well.action.activate({audio}); well.update(16,true);
    assert.equal(water.isEnabled(),true);
    assert.equal(sounds.filter(x=>x==='splash').length,1);
  } finally {scene.dispose();engine.dispose();}
});
