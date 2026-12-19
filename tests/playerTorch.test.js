import test from 'node:test';
import assert from 'node:assert/strict';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Scene } from '@babylonjs/core/scene.js';
import { buildPlayerTorch } from '../src/world/buildPlayerTorch.js';

test('Portable torch starts dark and follows the player only while lit',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try {
    const camera=new FreeCamera('test-camera',new Vector3(3,4,5),scene);
    const torch=buildPlayerTorch(scene,camera,{});
    assert.equal(torch.update(0),null);
    const flame=scene.getMeshByName('torch-flame');
    assert.equal(flame.isEnabled(),false);
    torch.setEnabled(true);
    assert.equal(flame.isEnabled(),true);
    assert.equal(flame.parent.parent,camera);
    const light=torch.update(1);
    assert.deepEqual([light.x,light.y,light.z],[3,3.84,5]);
    camera.position.set(-46,-10,-54);
    assert.equal(torch.update(2),light);
    assert.deepEqual([light.x,light.y,light.z],[-46,-10.16,-54]);
    torch.setEnabled(false);
    assert.equal(torch.update(3),null);
    assert.equal(flame.isEnabled(),false);
  } finally { scene.dispose();engine.dispose(); }
});
