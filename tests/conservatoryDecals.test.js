import test from 'node:test';
import assert from 'node:assert/strict';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { addConservatoryDecals } from '../src/world/conservatoryDecals.js';

test('Gardening cutouts stay flat on the bench and outside the mosaic edging', () => {
  const g=new GeoBuilder('gardening',null);
  addConservatoryDecals(g,6.25,-22.20,.84,-4);
  assert.equal(g.positions.length,5*4*3);
  assert.equal(g.indices.length,5*6);
  for(let i=0;i<g.positions.length;i+=3) {
    const [x,y,z]=g.positions.slice(i,i+3);
    if(i<12) {
      assert.ok(Math.abs(y-.843)<1e-8 && Math.abs(x-6.25)<.525 && Math.abs(z+22.20)<1.325);
    } else {
      assert.equal(y,.003);
      assert.ok(Math.abs(x)>4.51 && Math.abs(x)<7.4 && z>-29 && z<-15.4);
    }
    assert.deepEqual(g.normals.slice(i,i+3).map(n=>n===0?0:n),[0,1,0]);
  }
});
