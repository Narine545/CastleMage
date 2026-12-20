import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { buildMagePreview, mageView } from '../src/world/buildMagePreview.js';

test('Mage billboard uses the four directions and only speaks in the front view',()=>{
  assert.deepEqual([[0,-2],[2,0],[-2,0],[0,2]].map(([x,z])=>mageView(x,z)),['idle','left','right','back']);
  const engine=new NullEngine(),scene=new Scene(engine),colliders=[];
  try {
    const mage=buildMagePreview(scene,colliders);
    const sprite=scene.getMeshByName('mage-preview');
    const {x,z}=mage.action;
    const front={x,z:z-2};
    mage.update(10,front);
    assert.equal(sprite.rotation.y,-0);
    assert.equal(sprite.material.name,'mage-preview-idle');
    assert.equal(colliders[0].x,x);
    let speaking=true;
    mage.action.activate({dialogue:data=>{
      assert.equal(data.speaker,'Маг');
      assert.ok(data.lines.length>1);
      return ()=>speaking;
    }});
    mage.update(11,front);
    assert.equal(sprite.material.name,'mage-preview-talk');
    for(const [dx,dz,view] of [[2,0,'left'],[-2,0,'right'],[0,2,'back']]) {
      mage.update(12,{x:x+dx,z:z+dz});
      assert.equal(sprite.material.name,`mage-preview-${view}`);
    }
    speaking=false;
    mage.update(14,front);
    assert.equal(sprite.material.name,'mage-preview-idle');
  } finally { scene.dispose();engine.dispose(); }
});
