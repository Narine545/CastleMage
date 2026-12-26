import assert from 'node:assert/strict';
import { ORIGIN } from '../src/world/hollowShoreState.js';
import { FINGERS,FAIRWAY } from '../src/world/hollow/ferryPlan.js';
import { CIRCUIT,TOWER_WALK,PIER } from './fixtures/shore-circuit.mjs';

// Used by shots --only 135-portal-circuit. Alignment in the crypt is a QA
// pose; once across the threshold only W, steering and the real capsule move.
export async function checkPortalCircuit(page, {onLandfall,onDeck,onBell}={}) {
  await page.evaluate(() => {
    const {camera,controller:c,world:w}=window.__CM_DEBUG__,scene=camera.getScene(),engine=scene.getEngine();
    const loop=engine._activeRenderLoops[0];engine.stopRenderLoop();let time=0;
    const opt=document.querySelector('#opt-floor-reflection'),reflections=opt.checked;
    if(!reflections)opt.click();
    window.__shoreWalk={c,w,scene,
      move(){time+=.033;c.update(time,.033);w.stepPortalCrossing(.033,c,camera);
        if(w.hollowShore.ferry.busy)w.hollowShore.ferry.update(.033);},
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
    assert.ok(await page.evaluate(()=>!__CM_DEBUG__.audio.shoreMusic?.timer),'music scheduler followed the player into the crypt');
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
    assert.deepEqual(landfall,{foreign:[],reflected:true,castle:false});await onLandfall?.();
    assert.ok(await page.evaluate(()=>{const q=window.__shoreWalk,opt=document.querySelector('#opt-floor-reflection');opt.click();q.draw();
      const stopped=!q.scene.customRenderTargets.includes(q.w.hollowShore.mirror);opt.click();q.draw();return stopped&&q.scene.customRenderTargets.includes(q.w.hollowShore.mirror);}), 'water reflection switch');
    const baked=await page.evaluate(async()=>{const {w,scene}=__shoreWalk,plate=scene.textures.find(t=>t.name==='shore_tideShadow');
      const pixels=await plate.readPixels();let covered=0;const depths=new Set();for(let i=0;i<pixels.length;i+=128){if(pixels[i]===255)continue;covered++;depths.add(pixels[i]*256+pixels[i+1]);}
      return w.hollowShore.sunlightReady&&!scene.customRenderTargets.includes(plate)&&covered>1500&&depths.size>300;});
    assert.ok(baked,'empty or continuously submitted cast-shadow bake');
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
    const airImage=await page.evaluate(()=>{const q=__shoreWalk,d=__CM_DEBUG__,source=q.scene.getEngine().getRenderingCanvas(),c=document.createElement('canvas');c.width=120;c.height=80;const ctx=c.getContext('2d',{willReadFrequently:true});
      const sample=on=>{q.w.hollowShore.update(17,0,d.camera,null,true,on);q.scene.render();ctx.drawImage(source,0,0,120,80);return ctx.getImageData(0,0,120,80).data;};
      const a=sample(false),b=sample(true);let sum=0,changed=0;for(let i=0;i<a.length;i+=4){const delta=(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3;sum+=delta;if(delta>8)changed++;}q.draw();return {mean:sum/(a.length/4),fraction:changed/(a.length/4)};});
    assert.ok(airImage.mean>4&&airImage.fraction>.16,'imperceptible fog '+JSON.stringify(airImage));console.log('Fixed-eye haze pixel difference',airImage);
    // An analyser on each real mixer bus, after a trusted W at entry. A
    // correct scheduler alone doesn't prove that a musical note reached it.
    const audio=await page.evaluate(async()=>{const a=__CM_DEBUG__.audio,q=__shoreWalk;
      const wait=ms=>new Promise(r=>setTimeout(r,ms));if(!a.enabled||a.ctx.state!=='running')throw Error('locked audio on landfall: '+a.ctx?.state);
      const mus=document.querySelector('#music-vol'),v=mus.value;
      const volume=value=>{mus.value=value;mus.dispatchEvent(new Event('input'));q.draw();};
      const measure=async bus=>{const meter=a.ctx.createAnalyser();meter.fftSize=2048;bus.connect(meter);
        const data=new Float32Array(meter.fftSize);let max=0;for(let i=0;i<9;i++){
          await wait(76);meter.getFloatTimeDomainData(data);max=Math.max(max,Math.sqrt(data.reduce((s,x)=>s+x*x,0)/data.length));}
        bus.disconnect(meter);meter.disconnect();return max;};
      try{volume(60);const on=await measure(a.musicBus);volume(0);await wait(700);const [off,surf]=await Promise.all([measure(a.musicBus),measure(a.sfxBus)]);
        return {on,off,surf,stopped:!a.shoreMusic.timer};}finally{volume(v);}
    });
    assert.ok(audio.on>.008 && audio.off<.00015 && audio.surf>.0003 && audio.stopped,JSON.stringify(audio));
    let metres=0;
    async function walk(path){metres+=await forward(path=>{const q=window.__shoreWalk,{c}=q;let length=0;
      for(const [x,z] of path){let gap=Infinity;for(let i=0;i<620&&(gap=Math.hypot(x-c.posX,z-c.posZ))>.22;i++){
        const a=c.posX,b=c.posZ;c.yaw=Math.atan2(x-a,z-b);q.move();length+=Math.hypot(c.posX-a,c.posZ-b);
        if(c.movementLayer!==q.w.shoreMovementLayer)throw Error('unexpected warp');}
        if(gap>.27)throw Error(`stuck at ${c.posX}, ${c.posZ} on way to ${x}, ${z}`);}
      return length;},path.map(([x,z])=>[x+ORIGIN.x,z+ORIGIN.z]));}
    async function use(id){const prompt=await page.evaluate(id=>{const {w,c,draw}=__shoreWalk,m=w.actions.find(a=>a.id===id);
      const dx=(m.aimX??m.x)-c.posX,dz=(m.aimZ??m.z)-c.posZ,dy=(m.aimY??m.y)-__CM_DEBUG__.camera.position.y;
      c.yaw=Math.atan2(dx,dz);c.pitch=-Math.atan2(dy,Math.hypot(dx,dz));draw();
      const text=typeof m.prompt==='function'?m.prompt():m.prompt,panel=document.querySelector('#proximity');
      if(!panel.classList.contains('visible')||!panel.textContent.includes(text))throw Error('no aimed action: '+id+' / '+panel.textContent);return text;},id);
      await page.keyboard.press('e');return prompt;}
    async function crossing(i){await use('shore_ferry_'+i);
      const advance=async steps=>page.evaluate(steps=>{const q=__shoreWalk,{w,c}=q,f=w.hollowShore.ferry;
        if(c.movementLayer!==f.ride)throw Error('boarding failed');let distance=0;
        for(let k=0;k<steps&&f.busy;k++){const x=c.posX,z=c.posZ;q.move();distance+=Math.hypot(c.posX-x,c.posZ-z);}
        q.draw();return {distance,x:c.posX,z:c.posZ,walks:c.movementLayer===w.shoreMovementLayer};},steps);
      const mid=await advance(568);assert.ok(!mid.walks);await onDeck?.(i);const ride=await advance(590);ride.distance+=mid.distance;
      const [x,z]=FINGERS[1-i].board;assert.ok(ride.walks&&ride.distance>FAIRWAY.length&&Math.hypot(ride.x-x-ORIGIN.x,ride.z-z-ORIGIN.z)<.28,JSON.stringify(ride));}
    // The boat is already at the gate. No summon or objective before taking
    // the first real ride, climbing from the far pier or pulling the rope.
    await walk(PIER(0));await crossing(0);await walk([...PIER(1).toReversed(),...TOWER_WALK]);
    await use('shore_ferry_bell');const ringing=await page.evaluate(()=>{const d=__CM_DEBUG__,w=d.world.hollowShore,s=d.camera.getScene(),gear=n=>s.getTransformNodeByName('shore_'+n);let relative=0,axle=0;
      for(let i=0;i<25;i++){w.update(41+i/60,1/60,d.camera,null,true,true);relative=Math.max(relative,Math.abs(gear('clapperPin').rotation.x));axle=Math.max(axle,Math.abs(gear('bellAxle').rotation.x));}return {relative,axle,height:d.controller.floorY};});
    assert.ok(ringing.relative>=.423&&ringing.axle>.12&&ringing.height>38,JSON.stringify(ringing));await onBell?.();
    await walk([...TOWER_WALK.toReversed(),...PIER(1)]);await crossing(1);await walk([...PIER(0).toReversed(),[3.8,26.1],...CIRCUIT]);
    assert.ok(metres>960);await leave(0);
    await cycle('whisper_forest');await enter('whisper_forest','forestMovementLayer');await leave(0);
    await cycle('crimson_verge');await enter('crimson_verge','duskMovementLayer');await leave(0);await cycle('hollow_shore');
    console.log(`Walked ${metres.toFixed(1)} m on foot; two ferry trips, signal bell, audio bus levels ${JSON.stringify(audio)}, fog/reflections, two real stair climbs (fell and drum), three portal round trips and selector E checked.`);
  } finally {await page.evaluate(()=>window.__shoreWalk.resume());}
}
