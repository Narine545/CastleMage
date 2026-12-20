import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { buildMagePreview } from '../src/world/buildMagePreview.js';

test('Mage billboard faces the viewer and returns to idle after its line',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),colliders=[];
  try {
    const mage=buildMagePreview(scene,colliders);
    const sprite=scene.getMeshByName('mage-preview');
    const camera={x:mage.action.x,z:mage.action.z-2};
    mage.update(10,camera);
    assert.equal(sprite.rotation.y,0);
    assert.equal(sprite.material.name,'mage-preview-idle');
    assert.equal(colliders[0].x,mage.action.x);
    let line='';
    mage.action.activate({toast:text=>line=text});
    mage.update(11,camera);
    assert.match(line,/^МАГ:/);
    assert.equal(sprite.material.name,'mage-preview-talk');
    mage.update(14,{...camera,x:camera.x-2});
    assert.ok(sprite.rotation.y>0);
    assert.equal(sprite.material.name,'mage-preview-idle');
  } finally { scene.dispose();engine.dispose(); }
});
