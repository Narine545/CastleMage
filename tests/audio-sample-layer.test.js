import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DungeonSynthAudio } from '../src/audio/dungeonSynth.js';
import { SampleLayer, normalizeAudioManifest } from '../src/audio/sampleLayer.js';

const rights = {
  author: 'Test author',
  source: 'https://example.test/source',
  license: 'CC0-1.0',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  checkedAt: '2026-12-18',
};

const manifestWith = (slot) => ({ version: 1, slots: [slot] });
const response = (value, arrayBuffer = false) => ({
  ok: true,
  json: async () => value,
  arrayBuffer: async () => new ArrayBuffer(8),
});

function fakeAudioContext() {
  const sources = [];
  const ctx = {
    currentTime: 1,
    sources,
    decodeAudioData: async () => ({ duration: 1 }),
    createBufferSource: () => {
      const source = {
        playbackRate: { value: 1 },
        connect(node) { return node; },
        start() { this.started = true; },
        disconnect() {},
      };
      sources.push(source);
      return source;
    },
    createGain: () => ({
      gain: { value: 1 },
      connect(node) { return node; },
      disconnect() {},
    }),
  };
  return ctx;
}

test('manifest validation rejects incomplete rights and retains procedural fallback', () => {
  const result = normalizeAudioManifest(manifestWith({
    id: 'sfx.page', kind: 'sfx', src: './audio/page.ogg', enabled: true,
    author: 'A', source: 'S', license: '', licenseUrl: '', checkedAt: '',
  }));
  assert.equal(result.slots[0].enabled, false);
  assert.ok(result.errors.some((error) => error.includes('rights metadata')));

  const invalid = normalizeAudioManifest({ slots: [
    { id: 'bad id', kind: 'sfx' },
    { id: 'sfx.page', kind: 'unknown' },
    { id: 'sfx.page', kind: 'sfx' },
    { id: 'sfx.page', kind: 'sfx' },
  ] });
  assert.ok(invalid.errors.length >= 3);
});

test('sample manifest is not fetched before a user gesture', async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls++;
    return response(manifestWith({ id: 'sfx.page', kind: 'sfx', src: '', enabled: false }));
  };
  const layer = new SampleLayer({ ctx: null }, './audio/manifest.json', { fetchImpl });
  await Promise.resolve();
  assert.equal(calls, 0);
  await layer.unlock();
  assert.equal(calls, 1);
  assert.equal(layer.slots.size, 1);
});

test('an enabled recording loads after unlock and uses its own audio bus', async () => {
  const ctx = fakeAudioContext();
  const engine = { ctx, musicBus: { name: 'music' }, sfxBus: { name: 'sfx' } };
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    if (url === './audio/manifest.json') {
      return response(manifestWith({
        id: 'sfx.page', kind: 'sfx', src: './audio/page.ogg', enabled: true,
        loop: false, gain: 0.5, ...rights,
      }));
    }
    return response(null, true);
  };
  const layer = new SampleLayer(engine, './audio/manifest.json', { fetchImpl });
  await Promise.all([layer.unlock(), layer.unlock()]);
  assert.deepEqual(calls, ['./audio/manifest.json', './audio/page.ogg']);
  assert.equal(layer.buffers.has('sfx.page'), true);
  assert.equal(layer.play('sfx.page'), true);
  assert.equal(ctx.sources.at(-1).started, true);
  assert.equal(layer.play('sfx.missing'), false);
});

test('recorded zone weight is independent for music and SFX and falls back at zero', () => {
  const layer = new SampleLayer({ ctx: null });
  layer.slots.set('music.scriptorium', { id: 'music.scriptorium', kind: 'music', zone: 'scriptorium', enabled: true, loop: true });
  layer.slots.set('ambience.scriptorium', { id: 'ambience.scriptorium', kind: 'sfx', zone: 'scriptorium', enabled: true, loop: true });
  layer.buffers.set('music.scriptorium', {});
  layer.setZone('scriptorium', 0.7);
  assert.equal(layer.getRecordedWeight('scriptorium', 'music'), 0.7);
  assert.equal(layer.getRecordedWeight('scriptorium', 'sfx'), 0);
  layer.setZone('scriptorium', 0);
  assert.equal(layer.getRecordedWeight('scriptorium', 'music'), 0);
});

test('shipped audio manifest is opt-in and contains no unreviewed external recording', () => {
  const manifest = JSON.parse(readFileSync(new URL('../public/audio/manifest.json', import.meta.url), 'utf8'));
  assert.ok(Array.isArray(manifest.slots));
  assert.ok(manifest.slots.length > 0);
  for (const slot of manifest.slots) {
    assert.equal(slot.enabled, false, slot.id);
    assert.equal(slot.src, '', slot.id);
    for (const field of ['author', 'source', 'license', 'licenseUrl', 'checkedAt']) {
      assert.equal(typeof slot[field], 'string', `${slot.id}.${field}`);
    }
  }
});

test('footstep recording slots remain independent for every surface', () => {
  const audio = new DungeonSynthAudio();
  audio.enabled = true;
  audio.ctx = { currentTime: 0 };
  const requested = [];
  audio.samples.play = (id) => { requested.push(id); return true; };
  for (const surface of ['stone', 'flagstone', 'damp', 'marble', 'bridge', 'crypt', true]) {
    audio.playFootstep(false, surface);
  }
  assert.deepEqual(requested, [
    'sfx.footstep.stone', 'sfx.footstep.flagstone', 'sfx.footstep.damp',
    'sfx.footstep.marble', 'sfx.footstep.bridge', 'sfx.footstep.crypt',
    'sfx.footstep.damp',
  ]);
});

test('audio engine retains synthesis when recordings are absent or disabled', () => {
  const audio = new DungeonSynthAudio();
  assert.equal(audio.samples.ready, null);
  audio.setEnvironment(-10, 5.35);
  assert.equal(audio.scriptoriumMix, 1);
  assert.equal(audio.playScriptorium('bookcase'), false);
  assert.equal(audio.getState().recordings.loaded, 0);
});
