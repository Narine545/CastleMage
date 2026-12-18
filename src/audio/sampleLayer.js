const SLOT_ID = /^[a-z][a-z0-9.-]*\.[a-z0-9.-]+$/i;
const RIGHTS_FIELDS = ['author', 'source', 'license', 'licenseUrl', 'checkedAt'];

/** Validate data at the boundary; invalid/opted-out slots always retain synthesis. */
export function normalizeAudioManifest(value) {
  const errors = [];
  const slots = [];
  const ids = new Set();
  const rawSlots = Array.isArray(value?.slots) ? value.slots : [];
  if (!Array.isArray(value?.slots)) errors.push('manifest.slots must be an array');

  for (const [index, raw] of rawSlots.entries()) {
    const id = typeof raw?.id === 'string' ? raw.id : '';
    if (!SLOT_ID.test(id) || ids.has(id)) {
      errors.push(`slot ${index}: missing, invalid, or duplicate id`);
      continue;
    }
    ids.add(id);
    const kind = raw.kind === 'music' ? 'music' : raw.kind === 'sfx' ? 'sfx' : null;
    if (!kind) {
      errors.push(`${id}: kind must be music or sfx`);
      continue;
    }
    const slot = {
      id,
      kind,
      src: typeof raw.src === 'string' ? raw.src.trim() : '',
      enabled: raw.enabled === true,
      loop: raw.loop === true,
      gain: Math.min(1.5, Math.max(0, Number(raw.gain) || 0)),
      zone: typeof raw.zone === 'string' ? raw.zone : '',
      surface: typeof raw.surface === 'string' ? raw.surface : '',
    };
    for (const field of RIGHTS_FIELDS) slot[field] = typeof raw[field] === 'string' ? raw[field].trim() : '';

    // A file is never enough: enabled recordings need an auditable rights record.
    if (slot.enabled && slot.src && RIGHTS_FIELDS.some((field) => !slot[field])) {
      errors.push(`${id}: enabled recording lacks complete rights metadata; fallback retained`);
      slot.enabled = false;
    }
    if (slot.enabled && slot.src && !/^(?:\.\/|\/|https:\/\/)/.test(slot.src)) {
      errors.push(`${id}: src must be a local audio path or HTTPS URL; fallback retained`);
      slot.enabled = false;
    }
    slots.push(slot);
  }
  return { slots, errors };
}

/**
 * Optional recorded-audio layer. It never owns game rules and never prevents the
 * procedural engine from playing: false from play() means "use the fallback".
 */
export class SampleLayer {
  constructor(engine, manifestUrl = './audio/manifest.json', {
    fetchImpl = typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null,
  } = {}) {
    this.engine = engine;
    this.manifestUrl = manifestUrl;
    // Bind the native browser function: calling window.fetch with SampleLayer as
    // `this` can otherwise raise "Illegal invocation" in some browsers.
    this.fetchImpl = fetchImpl;
    this.slots = new Map();
    this.buffers = new Map();
    this.pending = new Map();
    this.failed = new Set();
    this.loops = new Map();
    this.zoneWeights = new Map();
    this.unlocked = false;
    this.errors = [];
    this.ready = null;
  }

  async _loadManifest() {
    try {
      if (!this.fetchImpl) throw new Error('fetch unavailable');
      const response = await this.fetchImpl(this.manifestUrl);
      if (!response.ok) throw new Error(`manifest HTTP ${response.status}`);
      const normalized = normalizeAudioManifest(await response.json());
      this.errors = normalized.errors;
      for (const slot of normalized.slots) this.slots.set(slot.id, slot);
      if (this.errors.length) console.warn('[audio] manifest entries using fallback:', this.errors);
    } catch (error) {
      this.errors.push(String(error?.message || error));
      console.warn('[audio] manifest unavailable; procedural audio retained:', error?.message || error);
    }
  }

  async unlock() {
    this.unlocked = true;
    if (!this.ready) this.ready = this._loadManifest();
    await this.ready;
    await this.preload();
  }

  async preload() {
    if (!this.unlocked || !this.engine.ctx) return;
    const jobs = [];
    for (const slot of this.slots.values()) {
      if (!slot.enabled || !slot.src || this.buffers.has(slot.id) || this.failed.has(slot.id)) continue;
      if (this.pending.has(slot.id)) {
        jobs.push(this.pending.get(slot.id));
        continue;
      }
      const job = this._loadSlot(slot).finally(() => this.pending.delete(slot.id));
      this.pending.set(slot.id, job);
      jobs.push(job);
    }
    await Promise.all(jobs);
  }

  async _loadSlot(slot) {
    try {
      const response = await this.fetchImpl(slot.src);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.arrayBuffer();
      const buffer = await this.engine.ctx.decodeAudioData(data);
      this.buffers.set(slot.id, buffer);
      this.failed.delete(slot.id);
      if (slot.loop && slot.zone) this._syncLoop(slot);
    } catch (error) {
      this.failed.add(slot.id);
      console.warn(`[audio] ${slot.id} failed; procedural fallback retained:`, error?.message || error);
    }
  }

  _bus(slot) {
    return slot.kind === 'music' ? this.engine.musicBus : this.engine.sfxBus;
  }

  _syncLoop(slot) {
    if (!this.unlocked || !slot.enabled || !slot.loop || !slot.zone) return;
    const weight = Math.max(0, Math.min(1, this.zoneWeights.get(slot.zone) || 0));
    const buffer = this.buffers.get(slot.id);
    if (!buffer || !this.engine.ctx) return;
    let voice = this.loops.get(slot.id);
    if (!voice) {
      const source = this.engine.ctx.createBufferSource();
      const gain = this.engine.ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.value = 0.0001;
      source.connect(gain).connect(this._bus(slot));
      source.start();
      voice = { source, gain };
      this.loops.set(slot.id, voice);
    }
    const level = Math.max(0.0001, weight * slot.gain);
    voice.gain.gain.setTargetAtTime(level, this.engine.ctx.currentTime, 0.35);
  }

  setZone(name, weight) {
    this.zoneWeights.set(name, Math.max(0, Math.min(1, weight)));
    for (const slot of this.slots.values()) {
      if (slot.zone === name) this._syncLoop(slot);
    }
  }

  getRecordedWeight(name, kind = null) {
    let recorded = false;
    for (const slot of this.slots.values()) {
      if (slot.zone === name && (!kind || slot.kind === kind) && slot.enabled && slot.loop && this.buffers.has(slot.id)) recorded = true;
    }
    return recorded ? Math.max(0, Math.min(1, this.zoneWeights.get(name) || 0)) : 0;
  }

  /** Returns true only when a real recording actually started. */
  play(id, { gain = 1, rate = 1 } = {}) {
    const slot = this.slots.get(id);
    const buffer = this.buffers.get(id);
    if (!this.unlocked || !slot?.enabled || slot.loop || !buffer || !this.engine.ctx) return false;
    const source = this.engine.ctx.createBufferSource();
    const volume = this.engine.ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = Math.max(0.25, Math.min(4, rate));
    volume.gain.value = Math.max(0, slot.gain * gain);
    source.connect(volume).connect(this._bus(slot));
    source.start();
    source.onended = () => {
      source.disconnect();
      volume.disconnect();
    };
    return true;
  }

  getState() {
    return {
      slots: this.slots.size,
      loaded: this.buffers.size,
      failed: this.failed.size,
      activeLoops: this.loops.size,
      errors: [...this.errors],
    };
  }

  dispose() {
    for (const { source, gain } of this.loops.values()) {
      try { source.stop(); } catch { /* already stopped */ }
      source.disconnect();
      gain.disconnect();
    }
    this.loops.clear();
  }
}
