import test from 'node:test';
import assert from 'node:assert/strict';
import { DungeonSynthAudio } from '../src/audio/dungeonSynth.js';

test('Fountain proximity stays silent with the water closed, even when entering its zone',()=>{
  const audio=new DungeonSynthAudio();
  audio.setEnvironment(0,-22.20,true);
  assert.ok(audio.fountainProx>.9);
  audio.setEnvironment(-42,-61,false);
  audio.setEnvironment(0,-22.20);
  assert.equal(audio.fountainProx,0);
  audio.setEnvironment(0,-22.20,true);
  assert.ok(audio.fountainProx>.9);
});
