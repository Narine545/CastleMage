import test from 'node:test';
import assert from 'node:assert/strict';
import { splitSpatialBatches } from '../src/utils/spatialBatches.js';

test('tiling preserves complete triangles and all per-corner attributes, including across seams',()=>{
  const source={positions:[-5,0,1,2,0,1,2,0,2,9,0,2],normals:Array.from({length:12},(_,i)=>i%3===1?1:0),
    uvs:[0,0,.4,0,.4,.8,1,0],colors:Array.from({length:16},(_,i)=>i/16),indices:[0,1,2,1,3,2]};
  const attributes=(data,i)=>[...data.positions.slice(i*3,i*3+3),...data.normals.slice(i*3,i*3+3),...data.uvs.slice(i*2,i*2+2),...data.colors.slice(i*4,i*4+4)];
  const tiles=splitSpatialBatches(source,4);
  assert.deepEqual(tiles.map(t=>t.id),['-1_0','1_0']);
  assert.deepEqual(tiles.flatMap(t=>t.indices.map(i=>attributes(t,i))),source.indices.map(i=>attributes(source,i)));
});
