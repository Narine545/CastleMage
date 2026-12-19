import assert from 'node:assert/strict';
import test from 'node:test';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { projectIvy } from '../src/world/cloisterIvy.js';

test('Ivy projects to both stone levels, retains the UV scale and skips unsupported gaps',()=>{
  const wall=new GeoBuilder('two-recessed-stones',null),out=new GeoBuilder('ivy-projection',null);
  const cheek=(a,b,z)=>wall.addQuad([a,0,z],[b,0,z],[b,1,z],[a,1,z],[0,0,1]);
  cheek(-.5,-.1,0);cheek(.1,.5,.10);
  projectIvy(out,[wall],{x:0,z:0,top:1,w:1,h:1,n:[0,0,1],gap:.02});
  assert.ok(out.triangleCount>100);
  let raised=false,flush=false;
  for(let i=0;i<out.positions.length;i+=3) {
    const x=out.positions[i],z=out.positions[i+2],u=out.uvs[i/3*2];
    assert.ok(Math.abs(x)>=.10-1e-7);
    if(x<0){assert.ok(Math.abs(z-.02)<1e-7);flush=true;}
    else{assert.ok(Math.abs(z-.12)<1e-7);raised=true;}
    assert.ok(Math.abs(u-(x+.5))<1e-8);
  }
  assert.ok(raised&&flush);
});
