import assert from 'node:assert/strict';
import { ORIGIN, PLAYER_R, SHALLOWS, shoreInset } from '../src/world/hollowShoreState.js';
import { CIRCUIT } from './fixtures/shore-circuit.mjs';

// Used by shots --only 135-portal-circuit. Alignment in the crypt is a QA
// pose; once across the threshold only W, steering and the real capsule move.
export async function checkPortalCircuit(page) {
  await page.evaluate(() => {
    const {camera,controller:c,world:w}=window.__CM_DEBUG__,scene=camera.getScene(),engine=scene.getEngine();
    const loop=engine._activeRenderLoops[0];engine.stopRenderLoop();let time=0;
    const opt=document.querySelector('#opt-floor-reflection'),reflections=opt.checked;
    if(!reflections)opt.click();
    window.__shoreWalk={c,w,scene,
      move(){time+=.033;c.update(time,.033);w.stepPortalCrossing(.033,c,camera);},
      draw(){engine.beginFrame();loop();engine.endFrame();},
      resume(){c.setEnabled(false);if(opt.checked!==reflections)opt.click();engine.runRenderLoop(loop);delete window.__shoreWalk;},
    };
  });
  const forward=async(fn,arg)=>{await page.keyboard.down('w');try{return await page.evaluate(fn,arg);}finally{await page.keyboard.up('w');}};
  const align=(pos,target)=>page.evaluate(({pos,target})=>{const q=window.__shoreWalk;window.__CM_DEBUG__.pose(pos,target);q.c.setEnabled(true);q.draw();},{pos,target});
  const settle=()=>page.evaluate(async()=>{const q=window.__shoreWalk;for(let i=0;i<72;i++)q.move();q.draw();await q.scene.whenReadyAsync();q.draw();});
  async function enter(id,layer){
    assert.equal(await page.evaluate(()=>window.__shoreWalk.w.portalWindow.getActiveDestination().id),id);
    await align([24,-5.55,-49.82],[24,-5.55,-53.10]);
    await forward(()=>{const q=window.__shoreWalk;for(let i=0;i<120&&!q.c.movementLayer;i++)q.move();});
    assert.ok(await page.evaluate(layer=>window.__shoreWalk.c.movementLayer===window.__shoreWalk.w[layer],layer),`missed ${id}`);
    await settle();
  }
  async function leave(yaw){
    await forward(yaw=>{const q=window.__shoreWalk;q.c.yaw=yaw;for(let i=0;i<180&&q.c.movementLayer;i++)q.move();},yaw);
    assert.ok(await page.evaluate(()=>{const {c}=window.__shoreWalk;return !c.movementLayer&&Math.hypot(c.posX-24,c.posZ+49.85)<.08;}),'missed return door');
    await settle();
    assert.ok(await page.evaluate(()=>{const {scene:s}=window.__shoreWalk;return s.getMeshByName('skyDome').isEnabled()&&!s.customRenderTargets.some(r=>/^(shore_|forest_|dusk_)/.test(r.name));}),'foreign sky/target after return');
  }
  async function cycle(id){
    await align([22.58,-5.55,-49.95],[21.25,-5.65,-50.65]);await page.keyboard.press('e');
    assert.equal(await page.evaluate(()=>window.__shoreWalk.w.portalWindow.getActiveDestination().id),id);
  }
  try {
    await enter('hollow_shore','shoreMovementLayer');
    const landfall=await page.evaluate(()=>{const {scene:s,w}=window.__shoreWalk,active=s.getActiveMeshes();return {
      foreign:active.data.slice(0,active.length).map(m=>m.name).filter(n=>!n.startsWith('shore_')&&!n.startsWith('torch-')),
      reflected:s.customRenderTargets.includes(w.hollowShore.mirror),castle:s.customRenderTargets.includes(w.matLib.mirror),
    };});
    assert.deepEqual(landfall,{foreign:[],reflected:true,castle:false});
    assert.ok(await page.evaluate(()=>{const q=window.__shoreWalk,opt=document.querySelector('#opt-floor-reflection');opt.click();q.draw();
      const stopped=!q.scene.customRenderTargets.includes(q.w.hollowShore.mirror);opt.click();q.draw();return stopped&&q.scene.customRenderTargets.includes(q.w.hollowShore.mirror);}), 'water reflection switch');
    // Read the linked WebGL uniforms, not the saved preference: a checkbox
    // can work even if one of the shore materials ignores the new value.
    const haze=await page.evaluate(()=>{
      const q=window.__shoreWalk,opt=document.querySelector('#opt-forest-air'),initial=opt.checked;
      const canvas=q.scene.getEngine().getRenderingCanvas(),gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
      try{return [false,true].map(on=>{
        if(opt.checked!==on)opt.click();q.draw();
        return ['shore_strand','shore_lagoon'].map(n=>{
          const fx=q.scene.getMeshByName(n).subMeshes[0].effect;
          return gl.getUniform(fx.getPipelineContext().program,fx.getUniform('uHaze'));
        });
      });}finally{if(opt.checked!==initial)opt.click();}
    });
    assert.deepEqual(haze,[[0,0],[1,1]],'shore haze on land and water');
    const edge=await forward(()=>{const q=window.__shoreWalk;q.c.yaw=Math.PI;let min=5;for(let i=0;i<410;i++){q.move();min=Math.min(min,q.c.floorY);}return {x:q.c.posX,z:q.c.posZ,min};});
    assert.ok(edge.min>-.39&&Math.abs(shoreInset(edge.x-ORIGIN.x,edge.z-ORIGIN.z)-SHALLOWS-PLAYER_R)<.025,'did not stop at the sounding');
    const path=[[21,2],[22.8,13],[14,19],[6.3,21.5],...CIRCUIT.slice(0,-1)];
    const metres=await forward(path=>{const q=window.__shoreWalk,{c}=q;let length=0;
      for(const [x,z] of path){let gap=Infinity;for(let i=0;i<600&&(gap=Math.hypot(x-c.posX,z-c.posZ))>.4;i++){
        const a=c.posX,b=c.posZ;c.yaw=Math.atan2(x-a,z-b);q.move();length+=Math.hypot(c.posX-a,c.posZ-b);
        if(c.movementLayer!==q.w.shoreMovementLayer)throw Error('unexpected warp');}
        if(gap>.5)throw Error(`stuck at ${c.posX}, ${c.posZ} on way to ${x}, ${z}`);}
      return length;},path.map(([x,z])=>[x+ORIGIN.x,z+ORIGIN.z]));
    assert.ok(metres>240);await leave(Math.PI);
    await cycle('whisper_forest');await enter('whisper_forest','forestMovementLayer');await leave(0);
    await cycle('crimson_verge');await enter('crimson_verge','duskMovementLayer');await leave(0);await cycle('hollow_shore');
    console.log(`Walked ${metres.toFixed(1)} m around the lagoon; three physical round trips and selector E checked.`);
  } finally {await page.evaluate(()=>window.__shoreWalk.resume());}
}
