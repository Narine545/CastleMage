import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { buildMagePreview, mageView } from '../src/world/buildMagePreview.js';
import { buildTarin, TARIN } from '../src/world/buildTarin.js';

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

test('Tarin uses directional, idle and dialogue poses and faces the conservatory entry',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),colliders=[];
  try {
    const npc=buildTarin(scene,colliders),mesh=scene.getMeshByName('tarin');
    const {x,z}=TARIN;
    assert.equal(colliders[0].tag,'tarin');
    let line=0,open=false;
    npc.action.activate({dialogue:data=>{
      assert.equal(data.speaker,'Тарин');
      return Object.assign(()=>line,{isOpen:()=>open});
    }});
    const front={x,z:z+2};
    for(const [index,pose] of [[0,'idle'],[1,'talk'],[2,'think']]) {
      line=index;npc.update(0,front);
      assert.equal(mesh.material.name,`tarin-${pose}`);
    }
    line=0;
    for(const [time,pose] of [[8.4,'glance'],[16.4,'rest'],[23.4,'hair'],[28,'idle'],[31,'staffStudy']]) {
      npc.update(time,front);assert.equal(mesh.material.name,`tarin-${pose}`);
    }
    open=true;
    for(const [index,pose] of [[0,'idle'],[1,'talk'],[2,'think'],[3,'explain'],[4,'secret'],[5,'point']]) {
      line=index;npc.update(8.4,{x,z:z-2});
      assert.equal(mesh.material.name,`tarin-${pose}`,'faces player even from behind throughout dialogue');
    }
    line=0;open=false;
    const outgoing=scene.getMeshByName('tarin-outgoing');
    npc.update(29,front,true);
    npc.update(30,{x,z:z-2},true);
    assert.ok(outgoing.isEnabled());
    npc.update(30.16,{x,z:z-2},true);
    assert.ok(outgoing.isEnabled(),"the 180 ms transition is still in progress");
    npc.update(30.2,{x,z:z-2},true);
    assert.equal(outgoing.isEnabled(),false);
    for(const [dx,dz,pose] of [[0,-2,'back'],[-2,0,'left'],[2,0,'right'],[-2,2,'frontLeft'],[2,2,'frontRight']]) {
      npc.update(0,{x:x+dx,z:z+dz});
      assert.equal(mesh.material.name,`tarin-${pose}`);
    }
  } finally {scene.dispose();engine.dispose();}
});
