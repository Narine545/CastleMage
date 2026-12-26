// Opt-in real-scene regression. Drive the actual controller into furniture;
// compare rendered pixels with and without hearth illumination at one time.
import assert from 'node:assert/strict';
export async function checkHubFittings(page,save){
  const result=await page.evaluate(async()=>{
    const d=__CM_DEBUG__,w=d.world,c=d.controller,cam=d.camera,s=cam.getScene(),e=s.getEngine(),can=e.getRenderingCanvas();
    const loop=e._activeRenderLoops[0];if(loop)e.stopRenderLoop();
    const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    const W=ctx.canvas.width=can.width,H=ctx.canvas.height=can.height;
    const pixels=()=>{s.render();ctx.drawImage(can,0,0,W,H);return ctx.getImageData(0,0,W,H).data;};
    const pics={},hearth=[],travel=[],contacts=[],arc=[];let metres=0,dT=0;
    function place(x,z){c.setEnabled(true);c.setAttractMode(false);if(!c.teleport(x,z,0))throw Error(`obstructed test start ${x} ${z}`);}
    function walk(x,z,stop=false){
      c.velX=c.velZ=0;c.keys.add('KeyW');const n=Math.ceil(Math.hypot(c.posX-x,c.posZ-z)*60/2.55)+85;
      for(let i=0;i<n;i++){
        const X=c.posX,Z=c.posZ;if(Math.hypot(X-x,Z-z)<.04)break;
        c.yaw=Math.atan2(x-X,z-Z);c.update(dT+=1/60,1/60);metres+=Math.hypot(c.posX-X,c.posZ-Z);
      }
      c.keys.delete('KeyW');c.velX=c.velZ=0;
      if(!stop&&Math.hypot(c.posX-x,c.posZ-z)>.08)throw Error(`blocked route to ${x},${z} at ${c.posX},${c.posZ}`);
      return [c.posX,c.posZ,c.floorY];
    }
    function touch(label,sx,sz,tx,tz,expected){place(sx,sz);const actual=walk(tx,tz,true);contacts.push({label,actual,expected});}
    const snap=async(eye,aim,t)=>{d.pose(eye,aim);w.update(t,0,cam.position,0,null);s.render();await s.whenReadyAsync();};
    const delta=(a,b)=>{let sum=0,max=0,n=0;for(let y=Math.floor(H*.29);y<H*.72;y+=2)for(let x=Math.floor(W*.30);x<W*.70;x+=2){
      const i=4*(x+W*y);let d=0;for(let k=0;k<3;k++)d+=Math.abs(a[i+k]-b[i+k]);sum+=d/3;max=Math.max(max,d/3);n++;}return {mean:sum/n,max};};
    try{
      place(16.70,-12.20);for(const v of [[31,-12.20],[22.4,-12.20],[22.4,-6.6],[22.4,-12.2],[22.4,-21.15],[27.3,-21.15],[27.3,-31.05],[27.3,-34.2],[27.3,-31.05],[27.3,-21.15],[22.4,-21.15],[22.4,-12.2]])travel.push(walk(...v));
      const rim=.374*.89;
      for(const side of [-1,1])touch('viaduct-'+side,28.4,-12.2,28.4,-12.2+side*1.43,[28.4,-12.2+side*(1.43-rim-.42)]);
      touch('reported altar tomb',30.9,-53.56,30.9,-56.05,[30.9,-55.10]);touch('west altar tomb',17.1,-53.56,17.1,-56.05,[17.1,-55.10]);
      touch('court bench',11,-32.45,8.75,-32.45,[9.46,-32.45]);touch('urn pedestal',37.1,-52.95,35.45,-52.95,[36.11,-52.95]);
      touch('altar candelabrum',32.45,-53.05,32.45,-54.85,[32.45,-54.85+.263+.42]);
      place(30.90,-49.12);for(const v of [[30.9,-53.55],[31.7,-54.7],[31.75,-53.3],[30.9,-49.12]])walk(...v);
      // Deliberately ungate the source for a negative control. A dark or
      // unlit photo alone proves nothing. Hold all other light, fog and time.
      for(const [label,eye,aim,source,inside] of [
        ['great-n-in',[-38.85,1.77,-7.20],[-39.92,1.12,-2.63],-3.52,true],
        ['great-n-out',[-35.88,2.35,-.24],[-37.34,1.85,-1.79],-3.52,false],
        ['great-s-in',[-40.64,1.77,-17.6],[-39.92,1.12,-21.9],-20.88,true],
        ['great-s-out',[-43.92,2.35,-23.92],[-42.49,1.85,-22.7],-20.88,false],
        ['nave-in',[-1.7,1.7,.72],[-4.48,.92,0],0,true],
        ['nave-out',[-8.8,1.5,.82],[-6.5,1.4,0],0,false],
      ]){
        await snap(eye,aim,12);const l=w.lights.find(l=>l.hearth&&l.z===source),room=l.room,base=l.intensity;
        const draw=(mult,id)=>{l.intensity=base*mult;l.room=id;w.matLib.updateFrame(12,cam.position,null);return pixels();};
        const off=draw(0,room),on=draw(1,room);pics[label]=can.toDataURL().split(',')[1];const cut=draw(1,0);
        hearth.push({label,inside,normal:delta(off,on),unbounded:delta(off,cut)});draw(1,room);
      }
      // Compare both sides of the same physical swing. Isolate just the
      // burning wick (not the mesh bounds or JS light position) in the glass.
      const lamp=w.pendants.lights.find(l=>l.lamp.group==='viaduct'&&Math.abs(l.x-28.4)<.5),a=lamp.lamp;
      const wick=w.pendants.meshes.find(m=>m.name==='viaduct-pendantWick');
      const ts=Array.from({length:201},(_,j)=>{w.pendants.update(j*.036);return [j*.036,lamp.z];}).sort((a,b)=>a[1]-b[1]);
      for(const [k,item] of [ts[0],ts.at(-1)].entries()){
        const t=item[0];await snap([a.x-1.9,a.y+.025,a.z],[a.x,a.y+.048,a.z],t);
        const V=cam.position.constructor,vp=cam.viewport.toGlobal(W,H),q=V.Project(new V(lamp.x,lamp.y,lamp.z),wick.getWorldMatrix(),s.getTransformMatrix(),vp);
        const on=pixels();pics[`chain-${k}`]=can.toDataURL().split(',')[1];wick.isVisible=false;const off=pixels();wick.isVisible=true;
        let u=0,v=0,mass=0,n=0;
        for(let y=Math.max(0,q.y-H*.10|0);y<Math.min(H,q.y+H*.10);y++)for(let x=Math.max(0,q.x-W*.075|0);x<Math.min(W,q.x+W*.075);x++){
          const i=4*(x+y*W),dm=Math.abs(on[i]-off[i])+Math.abs(on[i+1]-off[i+1])+Math.abs(on[i+2]-off[i+2]);
          if(dm>8){u+=dm*x;v+=dm*y;mass+=dm;n++;}
        }
        arc.push({t,n,measured:[u/mass,v/mass],projected:[q.x,q.y],light:[lamp.x,lamp.y,lamp.z],pivot:[a.x,a.jointY,a.z]});
      }
    }finally{c.keys.clear();d.pose([-.25,1.65,-4.95],[0,2.8,8.8]);if(loop)e.runRenderLoop(loop);}
    return {contacts,travel,hearth,arc,metres,pics};
  });
  const {pics,...r}=result;
  console.log('Hub controls',JSON.stringify(r));
  for(const [k,v] of Object.entries(pics))await save?.(k,Buffer.from(v,'base64'));
  for(const {label,actual,expected} of r.contacts)assert.ok(Math.hypot(actual[0]-expected[0],actual[1]-expected[1])<.045,label);
  assert.ok(r.travel[2][2]>.46&&r.travel[7][2]<-7.1&&r.metres>90);
  for(const h of r.hearth){assert.ok(h.unbounded.mean>.015,`insensitive sample ${h.label}`);assert.ok(h.inside?h.normal.mean>.5:h.normal.mean<.008,JSON.stringify(h));}
  for(const q of r.arc)assert.ok(q.n>12&&Math.hypot(q.measured[0]-q.projected[0],q.measured[1]-q.projected[1])<12,JSON.stringify(q));
  assert.ok(Math.abs(r.arc[0].measured[0]-r.arc[1].measured[0])>20,'wick did not move with cage');return r;
}
