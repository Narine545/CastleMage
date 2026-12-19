import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { buildBell } from '../src/world/buildBell.js';
import { starCatalogue } from '../src/world/buildExterior.js';

test('Bell interaction drives both pivots and sounds once per contact',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try {
    const bell=buildBell(scene,{});
    const wood=scene.getMeshByName('bell-headstock').getBoundingInfo().boundingBox;
    const bearings=scene.getMeshByName('bell-bearing-caps');
    assert.ok(wood.minimum.x>-.81 && wood.maximum.x<.81);
    assert.equal(bearings.parent,bell.axle.parent);
    assert.notEqual(bearings.parent,bell.axle);
    const knocks=[];
    const audio={playNecropolisBell:amp=>knocks.push(amp)};
    assert.equal(bell.action.isEnabled(),true);
    bell.update(10);bell.action.activate({audio});
    assert.equal(bell.action.isEnabled(),false);
    bell.update(10.4);
    assert.ok(Math.abs(bell.axle.rotation.x)>.2);
    assert.ok(Math.abs(bell.clapper.rotation.x)>.35);
    for(let i=41;i<=601;i++) bell.update(10+i/100);
    assert.ok(knocks.length>=2 && knocks.length<=4,`Expected a short peal, got ${knocks.length} hits`);
    assert.ok(knocks.at(-1)<knocks[0]);
    assert.equal(bell.axle.rotation.x,0);
    assert.equal(bell.clapper.rotation.x,0);
    assert.equal(bell.action.isEnabled(),true);
  } finally {scene.dispose();engine.dispose();}
});

test('Star discs have bounded angular size and equal-area elevation bands',()=>{
  const stars=starCatalogue();
  const bins=Array(10).fill(0);
  for(const {dir,radius} of stars) {
    assert.ok(Math.abs(Math.hypot(...dir)-1)<1e-8);
    assert.ok(radius>.00059&&radius<.002);
    bins[Math.floor(dir[1]*10)]++;
  }
  assert.deepEqual(bins,Array(10).fill(stars.length/10));
  assert.deepEqual(starCatalogue(),stars);
});

test('A second pull can strike while the bell is still swinging',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try {
    const bell=buildBell(scene,{});
    let hits=0;
    const audio={playNecropolisBell:()=>hits++};
    bell.action.activate({audio});
    for(let i=1;i<=22;i++) bell.update(i/100);
    assert.equal(hits,1);
    assert.ok(bell.action.isEnabled());
    const before=[bell.axle.rotation.x,bell.clapper.rotation.x];
    bell.action.activate({audio});
    bell.update(.22);
    assert.deepEqual([bell.axle.rotation.x,bell.clapper.rotation.x],before);
    for(let i=23;i<=55;i++) bell.update(i/100);
    assert.equal(hits,2);
  } finally {scene.dispose();engine.dispose();}
});
