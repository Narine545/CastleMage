import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { buildCloisterWell,wellPose,WELL_LOWER_TIME,WELL_RAISE_TIME,WELL_SPLASH,WELL_BUCKET_RIM,WELL_WATER_Y,WELL_BOTTOM_Y } from '../src/world/buildCloisterWell.js';

test('The deep shaft, payout length and submerged bucket use a common datum',()=>{
  const initial=wellPose('raised'), immersed=wellPose('lowered');
  assert.ok(immersed.bucketY+WELL_BUCKET_RIM<WELL_WATER_Y-.05);
  assert.ok(immersed.bucketY>WELL_BOTTOM_Y+.50);
  assert.ok(initial.bucketY-immersed.bucketY>5);
  assert.ok(Math.abs(wellPose('lowering',WELL_SPLASH).bucketY-WELL_WATER_Y)<1e-9);
  assert.deepEqual(wellPose('lowering',WELL_LOWER_TIME),immersed);
  assert.deepEqual(wellPose('raising',WELL_RAISE_TIME),initial);
});

for(const supplied of [true,false]) test(`Attach, lower, raise and remove the ${supplied?'filled':'dry'} bucket`,()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try {
    const sounds=[],audio={playCloisterWell:kind=>sounds.push(kind)};
    const well=buildCloisterWell(scene,{});
    const bucket=scene.getTransformNodeByName('well-bucket');
    const hook=scene.getTransformNodeByName('well-rope-hook');
    const contents=scene.getMeshByName('well-bucket-water');
    const rest=bucket.position.clone();
    assert.notEqual(rest.x,hook.position.x);
    const press=prompt=>{assert.equal(well.action.prompt(),prompt);well.action.activate({audio});};
    const update=t=>well.update(t,supplied);
    press('ПОДВЕСИТЬ ВЕДРО');
    assert.ok(!well.action.isEnabled());
    update(1);
    assert.equal(bucket.position.x,hook.position.x);
    press('ОПУСТИТЬ ВЕДРО');
    update(1+WELL_SPLASH+.03); update(1+WELL_LOWER_TIME+.05); update(20);
    assert.equal(bucket.position.y,wellPose('lowered').bucketY);
    assert.equal(sounds.filter(s=>s==='splash').length,supplied?1:0);
    assert.ok(!contents.isEnabled());
    press('ПОДНЯТЬ ВЕДРО'); update(20+WELL_RAISE_TIME+.05);
    assert.equal(contents.isEnabled(),supplied);
    press('СНЯТЬ ВЕДРО'); update(32);
    assert.deepEqual(bucket.position,rest);
    assert.equal(contents.isEnabled(),supplied);
    assert.equal(well.action.prompt(),'ПОДВЕСИТЬ ВЕДРО');
  } finally {scene.dispose();engine.dispose();}
});
