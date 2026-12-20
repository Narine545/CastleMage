import test from 'node:test';
import assert from 'node:assert/strict';
import {buildLightGrid,encodeWorldLights,LIGHT_CELL} from '../src/rendering/lightGrid.js';
const fixture=(x,y,z,range)=>({x,y,z,range,r:1,g:.53,b:.20,base:5,intensity:5});
function at(grid,wp) {
  const [x,y,z]=wp.map((v,i)=>Math.floor((v-grid.min[i])/LIGHT_CELL));
  const k=(x+grid.dims[0]*(z+grid.dims[2]*y))*grid.stride*4;
  return [...grid.data.subarray(k,k+grid.stride*4)].filter(Boolean);
}
test('Distant rooms retain their local lights regardless of the number near the player',()=>{
  const near=Array.from({length:30},(_,i)=>fixture(i*.06,1,0,6));
  const grid=buildLightGrid([...near,fixture(39,-26,-69,8)]);
  assert.deepEqual(at(grid,[39,-26,-69]),[31]);
  assert.deepEqual(at(grid,[0,1,0]),near.map((_,i)=>i+1));
});
test('A light overlaps every grid cell in its sphere, including across floor boundaries',()=>{
  const light=fixture(-.03,4.92,4.91,1.1);
  const grid=buildLightGrid([light]);
  for(const x of [-.10,.09]) for(const y of [4.82,5.11]) for(const z of [4.83,5.04]) {
    assert.deepEqual(at(grid,[x,y,z]),[1]);
  }
});
test('Packed light atlas preserves a sub-centimetre position and dynamic intensity',()=>{
  const light=fixture(-32.54,-25.8,-79.32,8.17),grid=buildLightGrid([light]);
  const data=encodeWorldLights([light],grid);
  const pos=grid.min.map((n,i)=>n+(data[4+i]*256+data[12+i])*grid.dims[i]*LIGHT_CELL/65535);
  assert.ok(pos.every((v,i)=>Math.abs(v-[light.x,light.y,light.z][i])<.005));
  light.intensity=4.32;encodeWorldLights([light],grid,data);
  assert.ok(Math.abs((data[23]*256+data[28])*128/65535-light.intensity)<.002);
});
