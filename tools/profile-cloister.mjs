// Controlled orientation / visibility A/B. Run against an existing game server.
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
const args=process.argv.slice(2);
const sweep=args.includes('--sweep');
const url=new URL(args.find(x=>!x.startsWith('--'))??'http://localhost:5175');
url.searchParams.set('debug','1');
const browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
  const page=await browser.newPage();
  await page.setViewport({width:800,height:580,deviceScaleFactor:1});
  await page.goto(url.href,{timeout:65000});
  await page.waitForFunction(()=>window.__CM_DEBUG__?.ready,{timeout:70000});
  const results=await page.evaluate(sweep=>{
    const {camera,world,pose}=window.__CM_DEBUG__;
    const scene=camera.getScene(), engine=scene.getEngine(), gl=engine._gl;
    engine.stopRenderLoop();
    const yew=world.meshes.cloisterYew;
    if(!yew) throw Error('Yew batch missing');
    const mirror=world.matLib.mirror;
    if(sweep) {
      const spots=[[-15.8,1.65,-23.3],[-14.15,1.65,-21.55],[-16.5,1.65,-20.5],[-34.5,1.65,-12.2],[-13.72,1.68,-22.09]];
      const angles=[-110,-75,-40,0,30,55,80];
      const rows=[];
      for(const [i,pos] of spots.entries()) for(const yaw of angles) {
        const a=yaw*Math.PI/180;
        pose(pos,[pos[0]+10*Math.sin(a),pos[1]-.45,pos[2]+10*Math.cos(a)]);
        const reflection=world.syncFloorReflection(camera);
        scene.render();
        const {data,length}=scene.getActiveMeshes();
        const largest=data.slice(0,length).filter(m=>m.getTotalIndices()>0)
          .sort((a,b)=>b.getTotalIndices()-a.getTotalIndices()).slice(0,3)
          .map(m=>`${m.name}:${Math.round(m.getTotalIndices()/3000)}k`).join(' ');
        rows.push({spot:i+1,yaw,reflection,triangles:Math.round(scene.getActiveIndices()/3),largest});
      }
      // Exact F7 report from the player, in addition to the angular sweep.
      pose([-13.86,1.65,-22.10],[-6.34,-.79,-15.97]);
      const reflection=world.syncFloorReflection(camera);
      scene.render();
      rows.push({spot:'F7',yaw:Math.round(Math.atan2(7.52,6.13)*180/Math.PI),reflection,triangles:Math.round(scene.getActiveIndices()/3),largest:'exact reported pose'});
      return rows;
    }
    const cases=[
      ['Тис / в сторону оранжереи',[-17.85,1.08,-24.55],true,true],
      ['Тот же ракурс без хвои',[-17.85,1.08,-24.55],false,true],
      ['Тот же ракурс без зеркального прохода',[-17.85,1.08,-24.55],true,false],
      ['Тот же ракурс с отсечением зеркала',[-17.85,1.08,-24.55],true,'auto'],
      ['Взгляд в обратную сторону',[-13.75,1.08,-22.05],true,true],
      ['Обратный ракурс без хвои',[-13.75,1.08,-22.05],false,true],
    ];
    const samples=cases.map(()=>[]);
    const counters=[];
    const reflected=[];
    for(let cycle=0;cycle<8;cycle++) for(let k=0;k<cases.length;k++){
      const i=cycle%2 ? cases.length-1-k : k;
      const [,target,needles,reflection]=cases[i];
      pose([-15.8,1.65,-23.3],target);
      yew.setEnabled(needles);
      const targets=scene.customRenderTargets;
      const index=targets.indexOf(mirror);
      if(reflection==='auto') world.syncFloorReflection(camera);
      else if(reflection && index<0) targets.push(mirror);
      else if(!reflection && index>=0) targets.splice(index,1);
      reflected[i]=targets.includes(mirror);
      gl.finish();
      const start=performance.now();
      scene.render();
      gl.finish();
      if(cycle>=2) samples[i].push(performance.now()-start);
      counters[i]=scene.getActiveIndices()/3;
    }
    return cases.map(([view],i)=>{
      const ms=samples[i].sort((a,b)=>a-b);
      return {view,medianSubmitMs:+((ms[2]+ms[3])/2).toFixed(1),mirror:reflected[i],activeTriangles:Math.round(counters[i]),samples:ms.map(v=>v.toFixed(1)).join(', ')};
    });
  },sweep);
  console.table(results);
} finally {await browser.close();}
