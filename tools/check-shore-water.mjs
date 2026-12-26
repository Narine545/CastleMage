// Opt-in rendered-pixel regression, not a uniform/source-code assertion.
// Read the canvas in the same JS task as the draw (no preserveDrawingBuffer).
import assert from 'node:assert/strict';
export async function checkShoreWater(page,save){
  const run=await page.evaluate(async()=>{
    const d=__CM_DEBUG__,s=d.camera.getScene(),e=s.getEngine(),loop=e._activeRenderLoops[0];if(loop)e.stopRenderLoop();
    const w=d.world.hollowShore,f=w.ferry,cam=d.camera,can=e.getRenderingCanvas(),ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    const width=ctx.canvas.width=Math.min(880,can.width),height=ctx.canvas.height=Math.round(can.height*width/can.width),vp=cam.viewport.toGlobal(width,height),V=cam.position.constructor;
    const render=()=>{s.render();ctx.drawImage(can,0,0,width,height);return ctx.getImageData(0,0,width,height).data;};
    const png=()=>can.toDataURL().split(',')[1];let sea=null;const checks=[],views={};
    try{d.pose([263.8,2.5,-233.9],[260.35,.9,-244.8]);if(loop)loop();else s.render();await s.whenReadyAsync();
      sea=s.getMeshByName('shore_lagoon');const hull=s.getMeshByName('shore_chainFerry'),origin=hull.position.clone();origin.set(260,0,-260);
      const steer=(pos,tgt,t)=>{d.pose(pos,tgt);w.update(t,0,cam,null,true,true);};
      for(const t of [3.63,5.11,8.04]){f.reset();f.update(t);const b=f.boat,x=b.x+origin.x,z=b.z+origin.z;
        steer([x+.043,5.71,z+.19],[x,-.1,z],t);sea.isVisible=true;const on=render();sea.isVisible=false;const off=render();sea.isVisible=true;
        const mat=sea.material,inv=mat._matrices.uInvBoat,miss=inv.clone();miss.m[12]+=500;miss.markAsUpdated();mat.setMatrix('uInvBoat',miss);const unmasked=render();mat.setMatrix('uInvBoat',inv);
        const delta=(a,b,px)=>[0,1,2].reduce((v,j)=>v+Math.abs(a[px+j]-b[px+j]),0)/3;
        const sample=(a,b,inside)=>{let acc=0,total=0,bright=0;
          for(let i=-24;i<=24;i++)for(let j=-8;j<=8;j++){const t=i/34,v=j/8,z=inside?v*(.65-.47*Math.abs(t)**2):(-1.84+v*.18);
            const p=V.Project(new V(t*4.6,.025,z),hull.getWorldMatrix(),s.getTransformMatrix(),vp),ix=Math.round(p.x),iy=Math.round(p.y);if(ix<1||iy<1||ix>=width-1||iy>=height-1)continue;
            const k=delta(a,b,4*(ix+width*iy));total++;acc+=k;if(k>8)bright++;}return {mean:acc/total,affected:bright/total,total};};
        checks.push({t,heel:b.roll,heave:b.y,interior:sample(on,off,true),sea:sample(on,off,false),unmasked:sample(unmasked,off,true)});}
      f.reset();f.summon();f.update(21.33);const b=f.boat,X=b.x+260,Z=b.z-260,A=Math.cos(b.yaw),B=-Math.sin(b.yaw);
      steer([X-6.7*A-4.7*B,5.82,Z-6.7*B+4.7*A],[X-1.7*A,.12,Z-1.7*B],21.33);render();views.wake=png();
      f.reset();steer([285.96,6.39,-296.6],[263,.1,-307],32.6);for(const on of [false,true]){w.update(32.6,0,cam,null,true,on);render();views[on?'fog-on':'fog-off']=png();}
      steer([323.07,3.67,-288.82],[351.1,5.4,-269.9],32.6);w.update(32.6,0,cam,null,true,false);render();views['range-clear']=png();
    }finally{if(sea)sea.isVisible=true;f.reset();if(loop)e.runRenderLoop(loop);}
    return {checks,views};});
  for(const c of run.checks){assert.ok(c.interior.total>400&&c.interior.mean<1.1&&c.interior.affected<.023,`wet bilge: ${JSON.stringify(c)}`);assert.ok(c.sea.mean>8,'negative exterior control');}
  assert.ok(run.checks.some(c=>c.unmasked.mean>3),'test would pass with the dry-volume clip disabled');
  for(const [k,data]of Object.entries(run.views))await save?.(k,Buffer.from(data,'base64'));console.log('Waterline in three rocking poses:',JSON.stringify(run.checks));
}
