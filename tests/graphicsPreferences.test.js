import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_GRAPHICS_PREFS,parseGraphicsPreferences,RENDER_SCALES,sceneRenderRatio } from '../src/rendering/graphicsPreferences.js';

test('Graphics options validate booleans and resolution, and survive invalid storage',()=>{
  for(const raw of [null,undefined,'null','false','{broken','[]'])
    assert.deepEqual(parseGraphicsPreferences(raw),DEFAULT_GRAPHICS_PREFS);
  assert.deepEqual(parseGraphicsPreferences('{"contactAO":false,"cloudShadows":"true","fps":true,"unused":true}'),
    {contactAO:false,cloudShadows:true,fps:true,resolution:'auto',frameFit:'fill',renderScale:'100',floorReflection:true,smoothSprites:false,forestAir:true});
  assert.equal(parseGraphicsPreferences('{"resolution":"1080p"}').resolution,'1080p');
  assert.equal(parseGraphicsPreferences('{"frameFit":"fit"}').frameFit,'fit');
  assert.equal(parseGraphicsPreferences('{"frameFit":"stretch"}').frameFit,'fill');
  for(const invalid of [true,'4k',1920,null]) {
    assert.equal(parseGraphicsPreferences(JSON.stringify({resolution:invalid})).resolution,'auto');
  }
});

test('HD scale and floor mirror settings are validated independently of the retro presets',()=>{
  const prefs=parseGraphicsPreferences('{"resolution":"1080p","renderScale":"67","floorReflection":false}');
  assert.equal(prefs.renderScale,'67');
  assert.equal(prefs.floorReflection,false);
  assert.equal(parseGraphicsPreferences('{"smoothSprites":true}').smoothSprites,true);
  assert.equal(parseGraphicsPreferences('{"forestAir":false}').forestAir,false);
  assert.equal(parseGraphicsPreferences('{"renderScale":"constructor","floorReflection":0}').floorReflection,true);
  assert.equal(parseGraphicsPreferences('{"renderScale":"constructor"}').renderScale,'100');
  assert.equal(1080*sceneRenderRatio(1080,0,RENDER_SCALES['67']),720);
  assert.equal(1080*sceneRenderRatio(1080,0,RENDER_SCALES['50']),540);
  assert.equal(1080*sceneRenderRatio(1080,360,RENDER_SCALES['50']),360);
});
