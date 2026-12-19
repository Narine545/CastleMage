import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_GRAPHICS_PREFS,parseGraphicsPreferences } from '../src/rendering/graphicsPreferences.js';

test('Graphics options accept only boolean overrides and survive invalid storage',()=>{
  for(const raw of [null,undefined,'null','false','{broken','[]'])
    assert.deepEqual(parseGraphicsPreferences(raw),DEFAULT_GRAPHICS_PREFS);
  assert.deepEqual(parseGraphicsPreferences('{"contactAO":false,"cloudShadows":"true","fps":true,"unused":true}'),
    {contactAO:false,cloudShadows:true,fps:true});
});
