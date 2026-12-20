import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_GRAPHICS_PREFS,parseGraphicsPreferences } from '../src/rendering/graphicsPreferences.js';

test('Graphics options validate booleans and resolution, and survive invalid storage',()=>{
  for(const raw of [null,undefined,'null','false','{broken','[]'])
    assert.deepEqual(parseGraphicsPreferences(raw),DEFAULT_GRAPHICS_PREFS);
  assert.deepEqual(parseGraphicsPreferences('{"contactAO":false,"cloudShadows":"true","fps":true,"unused":true}'),
    {contactAO:false,cloudShadows:true,fps:true,resolution:'auto'});
  assert.equal(parseGraphicsPreferences('{"resolution":"1080p"}').resolution,'1080p');
  for(const invalid of [true,'4k',1920,null]) {
    assert.equal(parseGraphicsPreferences(JSON.stringify({resolution:invalid})).resolution,'auto');
  }
});
