import { ShoreMusic } from './shoreScore.js';
import { isPointInHollowShore, shoreMovementLayer } from '../world/hollowShoreState.js';
import { NECROPOLIS, NECROPOLIS_FIRES, NECROPOLIS_RECTS, isPointInNecropolis } from '../world/necropolisState.js';
import { forestAmbience, isPointInForest } from '../world/forestState.js';
import { duskAmbience, isPointInDusk } from '../world/duskState.js';
import { SampleLayer } from './sampleLayer.js';

/**
 * Generative Multi-Wing Web Audio Dungeon Synth & Spatial Ambience Engine.
 * Procedural fallback with opt-in recorded slots — nine seamlessly crossfading zones
 * anchored around a shared D tonal center with two strictly independent buses:
 *
 *  - Music bus (`musicBus`): cassette-filtered (tapeLP) organ/choir pads, harp,
 *    lute, celesta, flute, cathedral bells & Great Hall solemn brass/organ drone.
 *  - Ambient/SFX bus (`sfxBus`): crisp full-bandwidth spatial environment (NO
 *    heavy tape low-pass!) — Moondew Fountain water stream & sparkling droplets,
 *    roaring hearth fire bed & crackles (Hall 1 + twin Great Hall fireplaces),
 *    nocturnal tower wind, howling East Viaduct chasm gale, Observatory antique
 *    clockwork tick-tock, echoing subterranean Crypt drips, 6-surface footsteps,
 *    and lore discovery chimes.
 */
export class DungeonSynthAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.tapeLP = null;
    this.musicRev = null;
    this.musicDry = null;
    this.sfxRev = null;
    this.sfxDry = null;
    this.windGain = null;
    this.galeGain = null;
    this.waterGain = null;
    this.hearthBedGain = null;
    this.cryptWindGain = null;
    this.scriptoriumAirGain = null;
    this.forestGain = null;
    this.padBus = null;
    this.padFilter = null;

    this.enabled = false;
    this.musicVol = 0.60;
    this.sfxVol = 0.90;
    this.timer = null;
    this.step = 0;
    this.padOscs = [];
    this.padGains = [];

    // Continuous 0..1 zone & emitter weights
    this.consMix = 0.0;      // Conservatory (South)
    this.viaMix = 0.0;       // Open-air East Viaduct
    this.obsMix = 0.0;       // Eclipse Observatory (far East)
    this.greatMix = 0.0;     // Great Hall of Ash & Oaths (West)
    this.cryptMix = 0.0;     // Sunken Crypt stairwell (NW of Great Hall)
    this.scriptoriumMix = 0.0; // Hidden Scriptorium & Library (west of Hall 1)
    this.cloisterMix = 0.0;  // Open-Air Cloister (west of Conservatory)
    this.shoreMix = 0;
    this.necroMix = 0.0;     // Lower Necropolis exterior stair & open grave court
    this.necroFireProx = 0.0; // Nearest warm cemetery brazier
    this.forestMix = 0.0;    // «Шепчущий Бор» beyond the star portal
    this.forestWater = 0.0;  // Forest brook & spring proximity
    this.forestChapel = 0.0; // Closeness of the ruined chapel
    this.forestHush = 0.0;   // 0 = torch lit, 1 = the wood is listening
    this.duskMix = 0.0;      // «Алый Предел»
    this.duskCourt = 0.0;    // Inside the ruined court, where the march falls silent
    this.duskWater = 0.0;
    this.duskHeat = 0.0;     // 0..1: the Свечница follows a flame
    this.duskGlow = 0.0;     // 0..1: how much fire the bowl has been given
    this.hearthProx = 0.55;  // Nearest hearth or cemetery brazier proximity
    this.waterSupplyEnabled = true;
    this.fountainProx = 0.0; // Conservatory fountain proximity (0, -22.2)
    this._lastX = 0;
    this._lastZ = 0;

    // Optional recordings are opt-in; empty/failed slots always retain synthesis.
    this.samples = new SampleLayer(this);
  }

  _buildImpulse(ctx, seconds = 4.2, decay = 2.3, damp = 0.72) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        lp = lp * damp + white * (1 - damp);
        data[i] = lp * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  _init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);
    this.master = master;

    // --- Independent Bus 1: Music (warm 1990s cassette Dungeon Synth LP + deep reverb) ---
    const musicBus = ctx.createGain();
    musicBus.gain.value = this.musicVol;
    musicBus.connect(master);
    this.musicBus = musicBus;

    const tapeLP = ctx.createBiquadFilter();
    tapeLP.type = 'lowpass';
    tapeLP.frequency.value = 2250;
    tapeLP.connect(musicBus);
    this.tapeLP = tapeLP;

    const musicRev = ctx.createConvolver();
    musicRev.buffer = this._buildImpulse(ctx, 4.6, 2.2, 0.74);
    const mRevG = ctx.createGain();
    mRevG.gain.value = 0.56;
    const musicDry = ctx.createGain();
    musicDry.gain.value = 0.52;
    musicRev.connect(mRevG).connect(tapeLP);
    musicDry.connect(tapeLP);
    this.musicRev = musicRev;
    this.musicDry = musicDry;
    this.shoreMusic=new ShoreMusic(ctx,musicDry,musicRev);

    // --- Independent Bus 2: Ambient & SFX (full crisp bandwidth, NO tapeLP muddying water/fire!) ---
    const sfxBus = ctx.createGain();
    sfxBus.gain.value = this.sfxVol;
    const effectsBoost = 1.55;
    const effectsOutput = ctx.createGain();
    effectsOutput.gain.value = effectsBoost;
    sfxBus.connect(effectsOutput).connect(master);
    this.sfxBus = sfxBus;

    const sfxRev = ctx.createConvolver();
    sfxRev.buffer = this._buildImpulse(ctx, 3.1, 2.45, 0.50);
    const sRevG = ctx.createGain();
    sRevG.gain.value = 0.42;
    const sfxDry = ctx.createGain();
    sfxDry.gain.value = 0.88;
    sfxRev.connect(sRevG).connect(sfxBus);
    sfxDry.connect(sfxBus);
    this.sfxRev = sfxRev;
    this.sfxDry = sfxDry;

    // 1. Slow dark pipe-organ / choir pad (routed strictly to musicBus)
    const flutter = ctx.createOscillator();
    const flutterGain = ctx.createGain();
    flutter.frequency.value = 0.42;
    flutterGain.gain.value = 0.45;
    flutter.connect(flutterGain);
    flutter.start();

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 590;
    this.padFilter = padFilter;
    const padLfo = ctx.createOscillator();
    const padLfoG = ctx.createGain();
    padLfo.frequency.value = 0.055;
    padLfoG.gain.value = 195;
    padLfo.connect(padLfoG).connect(padFilter.frequency);
    padLfo.start();

    const padBus = ctx.createGain();
    padBus.gain.value = 0.125;
    this.padBus = padBus;
    padFilter.connect(padBus);
    padBus.connect(musicDry);
    padBus.connect(musicRev);

    const initChord = [73.42, 110.0, 174.61, 220.0]; // Dm
    for (let i = 0; i < 4; i++) {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = i === 0 ? 'triangle' : 'sawtooth';
      o2.type = 'triangle';
      o1.frequency.value = initChord[i];
      o2.frequency.value = initChord[i] * 1.004;
      flutterGain.connect(o1.frequency);
      flutterGain.connect(o2.frequency);
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.36 : 0.18;
      o1.connect(g);
      o2.connect(g);
      g.connect(padFilter);
      o1.start();
      o2.start();
      this.padOscs.push([o1, o2]);
      this.padGains.push(g);
    }

    // Shared looping noise buffer for all spatial ambient beds
    const noiseLen = ctx.sampleRate * 3;
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) nd[i] = Math.random() * 2 - 1;

    // 2. Nocturnal wind outside the stone tower (sfxBus)
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    const windBP = ctx.createBiquadFilter();
    windBP.type = 'bandpass';
    windBP.frequency.value = 280;
    windBP.Q.value = 2.6;
    const windLfo = ctx.createOscillator();
    const windLfoG = ctx.createGain();
    windLfo.frequency.value = 0.09;
    windLfoG.gain.value = 120;
    windLfo.connect(windLfoG).connect(windBP.frequency);
    windLfo.start();
    const windGain = ctx.createGain();
    windGain.gain.value = 0.085;
    this.windGain = windGain;
    windSrc.connect(windBP).connect(windGain);
    windGain.connect(sfxRev);
    windGain.connect(sfxDry);
    windSrc.start();

    // 2b. High-altitude whistling chasm gale on open-air East Viaduct (sfxBus)
    const galeGain = ctx.createGain();
    galeGain.gain.value = 0.0001;
    this.galeGain = galeGain;
    for (const [freq, q, lfoHz, lfoAmt, lvl] of [[420, 3.8, 0.13, 190, 0.58], [740, 5.2, 0.07, 250, 0.38]]) {
      const gs = ctx.createBufferSource();
      gs.buffer = noiseBuf;
      gs.loop = true;
      const gbp = ctx.createBiquadFilter();
      gbp.type = 'bandpass';
      gbp.frequency.value = freq;
      gbp.Q.value = q;
      const glfo = ctx.createOscillator();
      const glg = ctx.createGain();
      glfo.frequency.value = lfoHz;
      glg.gain.value = lfoAmt;
      glfo.connect(glg).connect(gbp.frequency);
      glfo.start();
      const gg = ctx.createGain();
      gg.gain.value = lvl;
      gs.connect(gbp).connect(gg).connect(galeGain);
      gs.start();
    }
    galeGain.connect(sfxRev);
    galeGain.connect(sfxDry);

    // 3. Rich, crisp Moondew Fountain water stream (3 layered bandpass streams -> sfxBus!)
    const waterGain = ctx.createGain();
    waterGain.gain.value = 0.0001;
    this.waterGain = waterGain;
    for (const [freq, q, lfoHz, lfoAmt, lvl] of [
      [520, 1.1, 0.24, 140, 0.48],   // warm basin splash body
      [1380, 1.6, 0.41, 290, 0.46],  // rushing stream
      [2950, 2.0, 0.67, 460, 0.30],  // crisp sparkling spray shimmer
    ]) {
      const ws = ctx.createBufferSource();
      ws.buffer = noiseBuf;
      ws.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq;
      bp.Q.value = q;
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = lfoHz;
      lg.gain.value = lfoAmt;
      lfo.connect(lg).connect(bp.frequency);
      lfo.start();
      const g = ctx.createGain();
      g.gain.value = lvl;
      ws.connect(bp).connect(g).connect(waterGain);
      ws.start();
    }
    // Preserve fountain loudness while lifting the other effects.
    const fountainTrim = ctx.createGain();
    fountainTrim.gain.value = 1 / effectsBoost;
    waterGain.connect(fountainTrim);
    fountainTrim.connect(sfxDry);
    fountainTrim.connect(sfxRev);

    // 4. Warm roaring fireplace hearth bed (Hall 1 + twin Great Hall roaring hearths -> sfxBus!)
    const hearthBedGain = ctx.createGain();
    hearthBedGain.gain.value = 0.0001;
    this.hearthBedGain = hearthBedGain;
    for (const [type, freq, q, lfoHz, lfoAmt, lvl] of [
      ['lowpass', 175, 1.2, 2.8, 58, 0.72],  // deep warm chimney flame roar
      ['bandpass', 580, 1.4, 4.1, 180, 0.24], // lapping flame hiss
    ]) {
      const hs = ctx.createBufferSource();
      hs.buffer = noiseBuf;
      hs.loop = true;
      const hf = ctx.createBiquadFilter();
      hf.type = type;
      hf.frequency.value = freq;
      hf.Q.value = q;
      const hlfo = ctx.createOscillator();
      const hlg = ctx.createGain();
      hlfo.frequency.value = lfoHz;
      hlg.gain.value = lfoAmt;
      hlfo.connect(hlg).connect(hf.frequency);
      hlfo.start();
      const hg = ctx.createGain();
      hg.gain.value = lvl;
      hs.connect(hf).connect(hg).connect(hearthBedGain);
      hs.start();
    }
    hearthBedGain.connect(sfxDry);
    hearthBedGain.connect(sfxRev);

    // 5. Hollow subterranean draft in the Sunken Crypt stairwell (sfxBus)
    const cryptWindGain = ctx.createGain();
    cryptWindGain.gain.value = 0.0001;
    this.cryptWindGain = cryptWindGain;
    const cs = ctx.createBufferSource();
    cs.buffer = noiseBuf;
    cs.loop = true;
    const cbp = ctx.createBiquadFilter();
    cbp.type = 'bandpass';
    cbp.frequency.value = 148;
    cbp.Q.value = 5.0;
    const clfo = ctx.createOscillator();
    const clg = ctx.createGain();
    clfo.frequency.value = 0.06;
    clg.gain.value = 42;
    clfo.connect(clg).connect(cbp.frequency);
    clfo.start();
    cs.connect(cbp).connect(cryptWindGain).connect(sfxRev);
    cs.start();

    // 5b. Close, dry air and faint parchment-room resonance in the hidden Scriptorium.
    const scriptoriumAirGain = ctx.createGain();
    scriptoriumAirGain.gain.value = 0.0001;
    this.scriptoriumAirGain = scriptoriumAirGain;
    const saSrc = ctx.createBufferSource();
    saSrc.buffer = noiseBuf;
    saSrc.loop = true;
    const saFilter = ctx.createBiquadFilter();
    saFilter.type = 'bandpass';
    saFilter.frequency.value = 610;
    saFilter.Q.value = 0.72;
    saSrc.connect(saFilter).connect(scriptoriumAirGain);
    scriptoriumAirGain.connect(sfxDry);
    scriptoriumAirGain.connect(sfxRev);
    saSrc.start();

    // 7. Old-growth canopy: trunk rumble, a slow pine sough and high needle hiss.
    // The gust period matches the visible gust that crosses the crowns (0.62 rad/s).
    this.noiseBuf = noiseBuf;
    const forestGain = ctx.createGain();
    forestGain.gain.value = 0.0001;
    this.forestGain = forestGain;
    for (const [type, freq, q, lfoHz, lfoAmt, base, swell] of [
      ['lowpass', 150, 0.7, 0.0987, 40, 0.42, 0.16],
      ['bandpass', 520, 0.8, 0.0987, 210, 0.26, 0.20],
      ['bandpass', 2300, 0.5, 0.0613, 620, 0.055, 0.045],
    ]) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      src.playbackRate.value = 0.86 + lfoHz;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const level = ctx.createGain();
      level.gain.value = base;
      const gust = ctx.createOscillator();
      const toFreq = ctx.createGain();
      const toLevel = ctx.createGain();
      gust.frequency.value = lfoHz;
      toFreq.gain.value = lfoAmt;
      toLevel.gain.value = swell;
      gust.connect(toFreq).connect(filter.frequency);
      gust.connect(toLevel).connect(level.gain);
      gust.start();
      src.connect(filter).connect(level).connect(forestGain);
      src.start();
    }
    forestGain.connect(sfxDry);
    forestGain.connect(sfxRev);

    // --- Harmonic tables across all 8 zones (shared D tonal center) ---
    const hallA = [
      [73.42, 110.0, 174.61, 220.0],   // Dm
      [58.27, 116.54, 174.61, 233.08], // Bb
      [98.0, 116.54, 196.0, 293.66],   // Gm
      [82.41, 110.0, 164.81, 207.65],  // A/E
    ];
    const hallB = [
      [87.31, 130.81, 174.61, 261.63], // F
      [65.41, 130.81, 164.81, 261.63], // C
      [73.42, 110.0, 174.61, 293.66],  // Dm
      [55.0, 110.0, 164.81, 220.0],    // Am
    ];
    const consA = [
      [73.42, 130.81, 174.61, 261.63], // Dm7
      [98.0, 123.47, 164.81, 246.94],  // G6
      [58.27, 146.83, 174.61, 220.0],  // Bbmaj7
      [65.41, 130.81, 164.81, 220.0],  // C6
    ];
    const consB = [
      [87.31, 130.81, 164.81, 246.94], // Fmaj7(#11)
      [82.41, 123.47, 146.83, 196.0],  // Em7
      [73.42, 130.81, 164.81, 261.63], // Dm9
      [55.0, 110.0, 146.83, 220.0],    // Asus4
    ];
    const viaA = [
      [73.42, 110.0, 146.83, 220.0],   // D5
      [77.78, 116.54, 155.56, 233.08], // Eb5
      [65.41, 130.81, 196.0, 261.63],  // C5
      [73.42, 110.0, 164.81, 220.0],   // Dsus2
    ];
    const obsA = [
      [73.42, 110.0, 185.0, 277.18],   // Dmaj7
      [82.41, 123.47, 185.0, 246.94],  // Eadd9
      [98.0, 146.83, 185.0, 293.66],   // Gmaj7
      [61.74, 110.0, 185.0, 246.94],   // Bm7
    ];
    const obsB = [
      [92.50, 138.59, 185.0, 277.18],  // F#m7
      [73.42, 110.0, 164.81, 293.66],  // Dadd9
      [58.27, 130.81, 174.61, 261.63], // Bbmaj9
      [55.0, 110.0, 164.81, 277.18],   // Aadd9
    ];
    // Great Hall of Ash & Oaths: solemn feudal royal pipe-organ fifths & minor cathedral cadence
    const greatA = [
      [73.42, 110.0, 146.83, 220.0],   // D5 solemn throne chord
      [65.41, 98.0, 130.81, 196.0],    // C5 medieval modal drop
      [58.27, 87.31, 116.54, 174.61],  // Bb5 heavy processional
      [55.0, 82.41, 110.0, 164.81],    // A5 ancient oath cadence
    ];
    const greatB = [
      [73.42, 110.0, 174.61, 220.0],   // Dm
      [87.31, 130.81, 174.61, 261.63], // F
      [65.41, 98.0, 164.81, 196.0],    // C
      [73.42, 110.0, 146.83, 220.0],   // D5
    ];
    const cryptA = [
      [36.71, 73.42, 110.0, 146.83],   // Deep sub-octave hollow D drone
      [36.71, 77.78, 110.0, 146.83],   // Eerie minor-second crypt suspension
      [36.71, 73.42, 110.0, 146.83],
      [36.71, 69.30, 110.0, 146.83],
    ];
    const necroA = [
      [55.00, 110.0, 146.83, 220.0],   // open, wind-borne D minor
      [58.27, 110.0, 164.81, 233.08],  // Bb suspension over the grave court
      [55.00, 123.47, 146.83, 220.0],  // unresolved B suspension
      [49.00, 110.0, 146.83, 196.0],   // low G modal cadence
    ];

    // Whispering wood: hollow fifths with an open ninth; the cadence never settles.
    const forestA = [
      [73.42, 110.0, 146.83, 164.81],  // Dsus2
      [65.41, 98.0, 146.83, 164.81],   // Cadd9
      [58.27, 87.31, 130.81, 174.61],  // Bb9 (no third)
      [55.00, 82.41, 123.47, 146.83],  // A7sus / Dorian B
    ];

    // Crimson verge: the slow processional every dungeon-synth tape dreams of, D minor with a true leading note.
    const duskA = [[73.42, 110.0, 174.61, 220.0], [58.27, 116.54, 174.61, 233.08], [49.00, 98.0, 146.83, 233.08], [55.00, 110.0, 164.81, 277.18]];
    const duskB = [[87.31, 130.81, 174.61, 261.63], [65.41, 130.81, 164.81, 196.0], [58.27, 116.54, 146.83, 233.08], [55.00, 110.0, 146.83, 220.0]];

    const hallScale = [293.66, 329.63, 349.23, 440.0, 466.16, 523.25, 587.33, 659.25];
    const consScale = [293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99];
    const viaScale = [293.66, 311.13, 349.23, 440.0, 466.16, 587.33, 622.25, 659.25];
    const obsScale = [293.66, 329.63, 369.99, 415.30, 440.0, 493.88, 554.37, 587.33, 739.99, 880.0];
    const greatScale = [146.83, 174.61, 220.0, 261.63, 293.66, 329.63, 349.23, 440.0]; // solemn baritone D minor
    const hallArp = [0, 3, 2, 5, 3, 1, 6, 4, 0, 2, 3, 7, 5, 3, 2, 1];
    const consArp = [0, 2, 4, 6, 7, 4, 5, 2, 0, 3, 5, 8, 7, 6, 4, 1];
    const obsArp = [0, 2, 4, 6, 8, 6, 4, 3, 0, 4, 7, 9, 7, 5, 4, 2];

    const tick = () => {
      if (!this.enabled || !this.ctx) return;
      const now = ctx.currentTime;
      const cm = this.consMix;
      const vm = this.viaMix;
      const om = this.obsMix;
      const gm = this.greatMix;
      const crm = this.cryptMix;
      const sm = this.scriptoriumMix;
      const clm = this.cloisterMix;
      const nm = this.necroMix;
      const fm = this.forestMix;
      const dm = this.duskMix;
      const hm = Math.max(0, 1.0 - cm - vm - om - gm - crm - sm - clm - nm - fm - dm - this.shoreMix);
      const bar = Math.floor(this.step / 8) % 4;
      const useB = Math.floor(this.step / 32) % 2 === 1;

      if (this.step % 8 === 0) {
        let ch = (useB ? hallB : hallA)[bar];
        let detune = 1.0045;
        let glide = 1.55;
        if (dm > 0.45) {
          ch = (useB ? duskB : duskA)[bar];
          detune = 1.0065;
          glide = 1.7;
        } else if (fm > 0.45) {
          ch = forestA[bar];
          detune = 1.0055;
          glide = 3.2;
        } else if (nm > 0.45) {
          ch = necroA[bar];
          detune = 1.005;
          glide = 2.8;
        } else if (clm > 0.45) {
          const cloisterA = [
            [73.42, 110.0, 146.83, 174.61],
            [65.41, 98.0, 146.83, 164.81],
            [58.27, 110.0, 130.81, 174.61],
            [55.00, 110.0, 130.81, 164.81],
          ];
          ch = cloisterA[bar];
          detune = 1.0048;
          glide = 2.6;
        } else if (crm > 0.45) { ch = cryptA[bar]; detune = 1.006; glide = 2.4; }
        else if (gm > 0.45) { ch = (useB ? greatB : greatA)[bar]; detune = 1.0038; glide = 1.95; }
        else if (om > 0.45) { ch = (useB ? obsB : obsA)[bar]; detune = 1.0026; glide = 1.9; }
        else if (vm > 0.45) { ch = viaA[bar]; detune = 1.004; }
        else if (cm > 0.5) { ch = (useB ? consB : consA)[bar]; detune = 1.0032; }
        else if (sm > 0.45) { ch = [73.42, 110.0, 146.83, 174.61]; detune = 1.005; glide = 2.2; }

        for (let i = 0; i < 4; i++) {
          this.padOscs[i][0].frequency.setTargetAtTime(ch[i], now, glide);
          this.padOscs[i][1].frequency.setTargetAtTime(ch[i] * detune, now, glide + 0.1);
        }
        // Hall 1 tower bell
        if (hm > 0.25 && this.step % 16 === 0) {
          this._bell(ch[0] * 2, now, 0.036 * hm, 5.4);
        }
        // Conservatory rolled lute chord
        if (cm > 0.25 && (bar === 0 || bar === 2)) {
          this._luteChord(ch.map((f) => f * 2), now, 0.025 * cm);
        }
        // Viaduct lone bronze watch-bell
        if (vm > 0.25 && this.step % 16 === 0) {
          this._bell(viaA[bar][0] * 2, now, 0.042 * vm, 6.2);
        }
        // Lower Necropolis: a very distant, low bell beyond the open court.
        if (nm > 0.25 && this.step % 24 === 0) {
          this._bell(146.83, now + 0.32, 0.018 * nm, 7.8, true);
        }
        // Observatory fifth bell chord
        if (om > 0.25 && (bar === 0 || bar === 2)) {
          this._bell(ch[0] * 4, now, 0.026 * om, 5.8);
          this._bell(ch[1] * 4, now + 0.22, 0.019 * om, 5.2);
        }
        // Great Hall deep ceremonial double-bell & rolled solemn lute fifth
        if (gm > 0.25 && this.step % 16 === 0) {
          this._bell(ch[0] * 2, now, 0.046 * gm, 6.4);
          this._bell(ch[1] * 2, now + 0.45, 0.024 * gm, 5.2);
        }
        if (gm > 0.25 && (bar === 0 || bar === 2)) {
          this._luteChord([ch[0] * 2, ch[1] * 2, ch[2] * 2], now + 0.12, 0.028 * gm);
        }
      }

      // Hall 1 voices
      if (hm > 0.15) {
        if (this.step % 2 === 0 && Math.random() < 0.72) {
          this._pluck(hallScale[hallArp[this.step % hallArp.length]], now, 0.048 * hm, 2.8);
        }
        if (this.step % 16 === 4 && Math.random() < 0.66) {
          this._flute(hallScale[(useB ? [3, 5, 2, 0] : [2, 3, 5, 6])[bar]], now, 0.028 * hm, 3.6);
        }
      }

      // Conservatory voices
      if (cm > 0.15) {
        if (Math.random() < (this.step % 2 === 0 ? 0.72 : 0.30)) {
          const idx = consArp[this.step % consArp.length];
          this._celesta(consScale[idx] * (Math.random() < 0.32 ? 2 : 1), now, 0.030 * cm, 3.4);
        }
        if ((this.step % 16 === 6 || this.step % 16 === 12) && Math.random() < 0.58) {
          const f = consScale[(useB ? [4, 7, 5, 2] : [2, 5, 7, 8])[bar]];
          this._flute(f * (this.step % 16 === 12 ? 1.5 : 1.0), now, 0.021 * cm, 4.0);
        }
      }

      // Scriptorium: sparse, old-sounding celesta and a distant copying-desk tap.
      if (sm > 0.15 && this.samples.getRecordedWeight('scriptorium', 'music') < 0.08) {
        if (this.step % 4 === 2 && Math.random() < 0.58) {
          const notes = [293.66, 349.23, 440.0, 523.25, 587.33];
          this._celesta(notes[(this.step / 2 | 0) % notes.length], now, 0.026 * sm, 3.8, false);
        }
        if (this.step % 16 === 11 && Math.random() < 0.42) {
          this._pluck(146.83, now, 0.022 * sm, 1.8, true);
        }
      }

      // Viaduct lone flute
      if (vm > 0.15 && (this.step % 8 === 3 || this.step % 16 === 11) && Math.random() < 0.70) {
        const f = viaScale[[0, 1, 3, 5][bar]];
        this._flute(f * (this.step % 16 === 11 ? 1.0 : 0.5), now, 0.028 * vm, 4.4);
      }

      // Observatory celesta + antique clockwork escapement tick (tick -> sfxBus!)
      if (om > 0.15) {
        if (Math.random() < 0.76) {
          const idx = obsArp[this.step % obsArp.length];
          this._celesta(obsScale[idx] * (this.step % 3 === 0 ? 2 : 1), now, 0.030 * om, 3.8);
        }
        if (this.step % 16 === 8 && Math.random() < 0.68) {
          const f = obsScale[(useB ? [2, 4, 6, 7] : [0, 3, 4, 7])[bar]];
          this._flute(f * 1.5, now, 0.022 * om, 4.6);
        }
        this._clockTick(now, om, this.step % 2 === 0);
      }

      // Great Hall: sparse stately baritone harp/lute & distant solemn horn-like low flute
      if (gm > 0.15) {
        if (this.step % 4 === 0 && Math.random() < 0.78) {
          const f = greatScale[[0, 2, 4, 2, 1, 4, 6, 4][Math.floor(this.step / 4) % 8]];
          this._pluck(f * 2, now, 0.044 * gm, 3.4);
        }
        if (this.step % 16 === 8 && Math.random() < 0.74) {
          const f = greatScale[(useB ? [4, 2, 3, 0] : [4, 3, 1, 2])[bar]];
          this._flute(f * 1.0, now, 0.032 * gm, 4.6);
        }
      }

      if (fm > 0.15) this._forestTick(now, fm, bar, useB);
      if (dm > 0.15) this._duskTick(now, dm, bar, useB, (useB ? duskB : duskA)[bar]);

      // --- Spatialized ambient micro-SFX (strictly on sfxBus!) ---
      if (this.hearthProx > 0.04 && Math.random() < 0.65 * this.hearthProx + 0.12) {
        this._crackle(now + Math.random() * 0.55, this.hearthProx);
        if (this.hearthProx > 0.55 && Math.random() < 0.45) {
          this._crackle(now + 0.25 + Math.random() * 0.55, this.hearthProx * 0.8);
        }
      }
      if (this.fountainProx > 0.04) {
        if (Math.random() < 0.86) this._droplet(now + Math.random() * 0.6, this.fountainProx);
        if (this.fountainProx > 0.45 && Math.random() < 0.58) {
          this._droplet(now + 0.22 + Math.random() * 0.55, this.fountainProx * 0.78);
        }
      }
      if (crm > 0.15 && Math.random() < 0.52 * crm) {
        this._cryptDrip(now + Math.random() * 0.7, crm);
      }
      if (clm > 0.25 && Math.random() < 0.22 * clm) {
        this._cryptDrip(now + Math.random() * 0.8, clm * 0.42);
      }

      this.step++;
    };
    this.timer = setInterval(tick, 900);
    this.setEnvironment(this._lastX, this._lastZ);
    tick();
  }

  /**
   * Smoothly crossfade music movement & spatial ambience based on player world (x, z).
   */
  setEnvironment(x, z, waterSupplyEnabled=this.waterSupplyEnabled) {
    this.waterSupplyEnabled=waterSupplyEnabled;
    this._lastX = x;
    this._lastZ = z;
    const sm = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
    const inRect = (px, pz, minX, maxX, minZ, maxZ) =>
      sm(minX - 0.45, minX + 0.45, px) * (1 - sm(maxX - 0.45, maxX + 0.45, px)) *
      sm(minZ - 0.45, minZ + 0.45, pz) * (1 - sm(maxZ - 0.45, maxZ + 0.45, pz));
    const cloisterYard = inRect(x, z, -21.80, -9.00, -27.80, -16.60);
    const cloisterThroat = inRect(x, z, -9.00, -7.40, -23.58, -20.82);
    this.cloisterMix = Math.max(cloisterYard, cloisterThroat);
    const noCloister = 1.0 - this.cloisterMix;

    this.necroMix = isPointInNecropolis(x, z) ? 1 : Math.max(
      ...Object.values(NECROPOLIS_RECTS).map(({ x0, x1, z0, z1 }) => inRect(x, z, x0, x1, z0, z1)),
    );
    this.necroMix *= 1 - sm(NECROPOLIS.STAIR_TOP_Z, NECROPOLIS.STAIR_TOP_Z + 0.45, z);
    const noNecro = 1.0 - this.necroMix;

    // The wood lies far beyond the castle's west wing: none of its rooms may leak in.
    this.forestMix = isPointInForest(x, z) ? 1 : 0;
    this.duskMix = isPointInDusk(x, z) ? 1 : 0;
    const verge = this.duskMix ? duskAmbience(x, z) : null;
    this.duskCourt = verge?.court ?? 0;
    this.duskWater = verge?.water ?? 0;
    const duskWind = verge?.wind ?? 0;
    this.shoreMix = Number(isPointInHollowShore(x,z));
    const height = this.shoreMix ? shoreMovementLayer.floor(x,z) : 0;
    const shoreSurf = this.shoreMix * (1-sm(.3,3.1,height));
    const castleMix = 1.0 - this.forestMix - this.duskMix - this.shoreMix;
    const wood = this.forestMix ? forestAmbience(x, z) : null;
    this.forestWater = wood?.water ?? 0;
    this.forestChapel = wood?.chapel ?? 0;

    const eastGate = sm(13.8, 17.6, x) * castleMix;
    const westGate = (1.0 - sm(-24.5, -15.6, x)) * noCloister * castleMix;
    this.obsMix = sm(31.2, 35.2, x) * noNecro * castleMix;
    this.viaMix = eastGate * (1.0 - this.obsMix) * noNecro;
    const inCrypt = westGate * sm(-3.8, 0.8, z) * sm(-56.5, -53.2, x) * (1.0 - sm(-39.0, -36.2, x));
    this.cryptMix = inCrypt;
    this.greatMix = westGate * (1.0 - inCrypt);
    this.consMix = sm(-11.8, -15.6, z) * (1.0 - eastGate) * (1.0 - westGate) * noCloister * noNecro * castleMix;

    const scriptoriumRoom = inRect(x, z, -13.2, -6.5, 2.1, 8.6);
    const scriptoriumThroat = inRect(x, z, -6.5, -5.0, 4.45, 6.25);
    this.scriptoriumMix = Math.max(scriptoriumRoom, scriptoriumThroat);
    this.samples.setZone('scriptorium', this.scriptoriumMix);
    const recordedMusic = this.samples.getRecordedWeight('scriptorium', 'music');
    const recordedAmbience = this.samples.getRecordedWeight('scriptorium', 'sfx');

    const corrCenter = Math.max(0, 1 - Math.abs(z + 12.2) / 3.0) * Math.min(1, Math.abs(x) / 8.0) * (1.0 - eastGate) * (1.0 - westGate) * noCloister;

    // Hearth emitters: Hall 1 (-4.5, 0) + Great Hall North (-39.92, -3.6) & South (-39.92, -20.8)
    const pHallH = Math.max(0, 1 - Math.hypot(x + 4.5, z) / 11.5) * Math.max(0, 1 - this.consMix * 0.85 - eastGate - westGate - this.cloisterMix);
    const pGhN = Math.max(0, 1 - Math.hypot(x + 39.92, z + 3.6) / 14.5) * this.greatMix;
    const pGhS = Math.max(0, 1 - Math.hypot(x + 39.92, z + 20.8) / 14.5) * this.greatMix;
    const dNecroBrazier = Math.min(...NECROPOLIS_FIRES.map(([fx, fz]) => Math.hypot(x - fx, z - fz)));
    this.necroFireProx = Math.max(0, 1 - dNecroBrazier / 5.5) * this.necroMix;
    this.hearthProx = Math.min(1, Math.max(pHallH, pGhN, pGhS, this.necroFireProx));

    // Conservatory fountain (0, -22.2) — gently muffled when stepping into the Cloister
    const dFountain = Math.hypot(x, z + 22.2);
    this.fountainProx = (waterSupplyEnabled ? 1 : 0) * Math.max(0, 1 - dFountain / 13.5) * Math.max(this.consMix, sm(-14.2, -16.2, z) * (1 - westGate) * (1 - eastGate)) * (1 - this.cloisterMix * 0.82);

    this.shoreMusic?.set(!!this.shoreMix&&this.enabled&&this.musicVol>0,sm(0,24,height));
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    this.tapeLP.frequency.setTargetAtTime(
      2200 + this.consMix * 900 + corrCenter * 200 + this.viaMix * 1050 + this.obsMix * 1200 + this.necroMix * 620 + this.forestMix * 260 + this.duskMix * 700 - this.greatMix * 180 - this.cryptMix * 950 - this.cloisterMix * 380,
      now, 0.9,
    );
    this.padFilter.frequency.setTargetAtTime(
      590 + this.consMix * 220 - corrCenter * 70 - this.viaMix * 55 + this.obsMix * 310 + this.necroMix * 120 - this.forestMix * 60 + this.duskMix * 260 + this.greatMix * 95 - this.cryptMix * 280 - this.cloisterMix * 190,
      now, 1.1,
    );
    this.padBus.gain.setTargetAtTime(
      (0.125 + this.greatMix * 0.025 + this.duskMix * (0.030 - 0.045 * this.duskCourt) - this.cryptMix * 0.03 - this.cloisterMix * 0.042) * (1 - this.scriptoriumMix * 0.45) * (1 - recordedMusic) * (1-this.shoreMix),
      now, 1.0,
    );
    this.windGain.gain.setTargetAtTime(
      0.082 - this.consMix * 0.028 + corrCenter * 0.018 + this.viaMix * 0.095 + this.necroMix * 0.065 - this.obsMix * 0.025 - this.forestMix * 0.045 + this.duskMix * (duskWind * 0.075 - this.duskCourt * 0.03) - this.greatMix * 0.018 - this.cryptMix * 0.055 + this.cloisterMix * 0.042,
      now, 0.75,
    );
    this.galeGain.gain.setTargetAtTime(0.0001 + this.viaMix * 0.095 + this.obsMix * 0.012 + duskWind * 0.085, now, 0.65);
    this.waterGain.gain.setTargetAtTime(this.fountainProx * 0.175 + this.forestWater * 0.085 + this.duskWater * 0.075 + shoreSurf * .088, now, 0.55);
    this.forestGain.gain.setTargetAtTime(0.0001 + this.forestMix * 0.17 * (1 - this.forestHush * 0.45), now, 1.1);
    this.hearthBedGain.gain.setTargetAtTime(0.0001 + this.hearthProx * 0.125, now, 0.55);
    this.cryptWindGain.gain.setTargetAtTime(0.0001 + this.cryptMix * 0.11, now, 0.75);
    this.scriptoriumAirGain.gain.setTargetAtTime(0.0001 + this.scriptoriumMix * 0.032 * (1 - recordedAmbience), now, 0.65);
  }

  /** 0..1 from the renderer: with the torch out the wind drops and the needles begin to speak. */
  setForestHush(hush) { this.forestHush = Math.min(1, Math.max(0, Number(hush) || 0)); }

  /** From the encounter: how close the Свечница is to a flame, and how bright the bowl has grown. */
  setDuskMood(heat, glow) { this.duskHeat = Math.min(1, Math.max(0, Number(heat) || 0)); this.duskGlow = Math.min(1, Math.max(0, Number(glow) || 0)); }

  playFerryLatch(){if(!this.enabled||!this.ctx||!this.shoreMix||this.sfxVol<=.001)return;
    const t=this.ctx.currentTime;this._creak(t,.75,.06,127);this._noiseBurst(t+.32,.34,.041,730);}

  // A physical signal on the effects bus, not part of the music slider.
  // The small answering bell is distant and a fifth above the big casting.
  playFerrySignal(){if(!this.ctx||!this.enabled||!this.shoreMix||this.sfxVol<=.001)return;const t=this.ctx.currentTime;
    this._bell(164.81,t+.26,.17,4.1,true);this._bell(164.81,t+.98,.065,3.1,true);
    this._bell(246.94,t+2.64,.057,3.45,true);this._bell(329.63,t+3.16,.029,2.4,true);}

  /** One 0.9 s step of the crimson verge: a march in the meadow, a music box in the court. */
  _duskTick(now, dm, bar, useB, ch) {
    const step = this.step, k = step % 32, court = this.duskCourt, open = 1 - court * 0.82, heat = this.duskHeat;
    const theme = useB
      ? { 0: 440.0, 3: 523.25, 4: 349.23, 8: 392.0, 11: 329.63, 12: 261.63, 16: 293.66, 19: 349.23, 20: 466.16, 24: 440.0, 27: 392.0, 28: 293.66 }
      : { 0: 293.66, 3: 349.23, 4: 440.0, 8: 466.16, 11: 440.0, 12: 349.23, 16: 392.0, 19: 466.16, 20: 392.0, 24: 440.0, 27: 329.63, 28: 277.18 };
    const note = theme[k];
    if (note) {
      const long = theme[k + 1] || theme[k + 3] ? 2.9 : 4.2;
      this._horn(note, now, 0.030 * dm * open, long);
      if (!useB) this._horn(note / 2, now + 0.03, 0.017 * dm * open, long);
      // In the court the same tune comes back as a music box somebody else winds.
      if (court > 0.3) this._celesta(note * 2, now + 0.12, 0.019 * court * dm * (1 - heat * 0.7), 4.6);
    }
    if (step % 2 === 0 && open > 0.4) this._pluck(ch[[0, 2, 1, 3][(step / 2) % 4]] * 2, now, 0.026 * dm * open, 2.6);
    if (step % 8 === 0) this._drum(now, 0.13 * dm * (0.35 + 0.65 * open), 62);
    if (step % 8 === 5) this._drum(now + 0.45, 0.07 * dm * open, 74);
    if (step % 32 === 30) this._bell(110.0, now + 0.2, 0.030 * dm, 9.0, true);
    // She has heard a flame: two notes that refuse to agree.
    if (heat > 0.02) { this._drum(now, 0.10 + 0.10 * heat, 48); this._drum(now + 0.28, 0.06 + 0.06 * heat, 44); if (step % 2 === 0) this._horn(step % 4 ? 155.56 : 146.83, now, 0.020 + 0.026 * heat, 1.9); }
    if (this.duskGlow > 0.05 && Math.random() < 0.5 * this.duskGlow) this._celesta([587.33, 698.46, 880.0, 1174.66][Math.floor(Math.random() * 4)], now + Math.random() * 0.8, 0.016 * this.duskGlow * (0.3 + 0.7 * court) * dm, 5.5);

    if (this.duskWater > 0.1 && Math.random() < 0.8) this._droplet(now + Math.random() * 0.7, this.duskWater * 0.7);
    if (court < 0.4 && Math.random() < 0.075) this._crow(now + Math.random() * 0.5, 0.020 * dm);
    if (court > 0.3 && Math.random() < 0.16) this._whisper(now + Math.random() * 0.5, 0.026 * court * dm);
    if (court < 0.4 && Math.random() < 0.05) this._bell(330 + Math.random() * 120, now, 0.0045 * dm, 2.2, true);          // a blade rings in the grass
  }

  /** The cheap brass patch of an old workstation: two sour saws behind a closing filter. */
  _horn(freq, t, vol, dur) {
    if (vol <= 0.0005) return;
    const ctx = this.ctx, lp = ctx.createBiquadFilter(), g = ctx.createGain(); lp.type = 'lowpass'; lp.Q.value = 0.7;
    lp.frequency.setValueAtTime(freq * 1.6, t); lp.frequency.linearRampToValueAtTime(freq * 4.2, t + 0.35); lp.frequency.linearRampToValueAtTime(freq * 2.0, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.16); g.gain.setTargetAtTime(vol * 0.62, t + 0.3, 0.6); g.gain.setTargetAtTime(0.0001, t + dur * 0.72, dur * 0.10);
    for (const cents of [-7, 6]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq; o.detune.value = cents; o.connect(lp); o.start(t); o.stop(t + dur + 0.4); }
    lp.connect(g); g.connect(this.musicRev); g.connect(this.musicDry);
  }

  /** Skin drum heard through a wall. */
  _drum(t, vol, freq) {
    if (vol <= 0.0005) return;
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(freq * 1.7, t); o.frequency.exponentialRampToValueAtTime(freq, t + 0.09);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g); g.connect(this.musicRev); g.connect(this.musicDry); o.start(t); o.stop(t + 0.95);
  }

  _crow(t, vol) {
    const ctx = this.ctx, out = this._placed((Math.random() - 0.5) * 1.7), n = 2 + Math.floor(Math.random() * 3), base = 520 + Math.random() * 120;
    for (let i = 0; i < n; i++) {
      const at = t + i * (0.34 + Math.random() * 0.08), o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; f.type = 'bandpass'; f.frequency.value = 1350; f.Q.value = 2.2;
      o.frequency.setValueAtTime(base, at); o.frequency.linearRampToValueAtTime(base * 1.12, at + 0.06); o.frequency.linearRampToValueAtTime(base * 0.72, at + 0.24);
      g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.03); g.gain.linearRampToValueAtTime(0.0001, at + 0.25); o.connect(f).connect(g).connect(out); o.start(at); o.stop(at + 0.27);
    }
  }

  /** One-shots of the encounter with the Свечница. */
  playDusk(kind) {
    if (!this.enabled || !this.ctx || this.sfxVol <= 0.001) return;
    const t = this.ctx.currentTime;
    if (kind === 'notice') { this._whisper(t, 0.12); this._celesta(233.08, t, 0.07, 3.2, true); this._celesta(246.94, t + 0.05, 0.06, 3.0, true); }
    else if (kind === 'brush') this._whisper(t, 0.09);
    else if (kind === 'take') { this._noiseBurst(t, 0.85, 0.12, 620, 'lowpass'); this._bell(77.78, t + 0.1, 0.13, 6.0, true); this._whisper(t + 0.2, 0.13); }
    else if (kind === 'offer') { this._noiseBurst(t, 0.75, 0.13, 3200, 'highpass'); this._noiseBurst(t + 0.05, 0.35, 0.09, 800, 'lowpass'); [293.66, 440.0, 587.33].forEach((f, i) => this._celesta(f, t + 0.35 + i * 0.22, 0.06, 5.0, true)); }
    else if (kind === 'wick') { this._noiseBurst(t, 0.22, 0.05, 2600, 'highpass'); this._celesta(440, t + 0.1, 0.035, 4.0, true); }
    else if (kind === 'rest') [293.66, 369.99, 440.0, 587.33].forEach((f, i) => this._bell(f, t + i * 0.4, 0.06, 8.0, true));
  }

  /** One 0.9 s musical step of the forest: long silences are part of the score. */
  _forestTick(now, fm, bar, useB) {
    const step = this.step, hush = this.forestHush;
    // Psaltery: a falling three-note cell that keeps losing its last note.
    const cells = [[440.0, 349.23, 293.66], [392.0, 329.63, 261.63], [349.23, 293.66, 233.08], [329.63, 293.66, 246.94]];
    const k = step % 8;
    if ((k === 0 || k === 1 || k === 3) && Math.random() < (k === 3 ? 0.55 : 0.82)) {
      this._pluck(cells[bar][k === 3 ? 2 : k], now + Math.random() * 0.04, 0.036 * fm, 4.2);
    }
    // Lone wooden flute answering from somewhere between the trunks.
    if (step % 32 === (useB ? 20 : 12)) {
      const call = useB ? [293.66, 349.23, 329.63] : [440.0, 392.0, 293.66];
      call.forEach((f, i) => this._flute(f, now + i * 1.35, (0.027 - i * 0.004) * fm, 3.4 + i * 0.8));
    }
    // A bell nobody rings, louder on the way up to the chapel.
    if (step % 40 === 26) this._bell(146.83, now + 0.2, (0.007 + 0.022 * this.forestChapel) * fm, 9.5, true);
    if (hush > 0.6 && step % 16 === 9) this._celesta([587.33, 659.25, 523.25, 493.88][bar], now, 0.014 * hush * fm, 5.5);

    // Sparse life. Nothing repeats on a beat.
    if (Math.random() < 0.035) this._owl(now + Math.random() * 0.5, 0.020 * fm);
    if (Math.random() < 0.045) this._creak(now + Math.random() * 0.4, 1.4 + Math.random(), 0.010 * fm, 58 + Math.random() * 26);
    if (Math.random() < 0.055) this._noiseBurst(now + Math.random() * 0.7, 0.035, 0.022 * fm, 1500 + Math.random() * 1100);
    if (this.forestWater > 0.12 && Math.random() < 0.5) this._droplet(now + Math.random() * 0.7, this.forestWater * 0.42);
    if (hush > 0.35 && Math.random() < 0.10 + 0.24 * hush) this._whisper(now + Math.random() * 0.5, 0.034 * hush * fm);
  }

  /** Output for a sound placed somewhere around the listener. */
  _placed(pan) {
    const ctx = this.ctx;
    if (!ctx.createStereoPanner) return this.sfxRev;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    p.connect(this.sfxDry);
    p.connect(this.sfxRev);
    return p;
  }

  /** Breath shaped into syllables: two moving formants, no voice underneath. */
  _whisper(t, vol) {
    if (vol <= 0.0005 || !this.noiseBuf) return;
    const ctx = this.ctx;
    const count = 4 + Math.floor(Math.random() * 6);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.0001, t);
    const formants = [[900, 5.5, 1.0], [2500, 6.5, 0.8], [5200, 2.0, 0.22]].map(([f, q, level]) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(f, t);
      filter.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = level;
      src.connect(filter).connect(g).connect(envelope);
      return [filter, f];
    });
    let at = t;
    for (let i = 0; i < count; i++) {
      const len = 0.09 + Math.random() * 0.16;
      for (const [filter, f] of formants) filter.frequency.linearRampToValueAtTime(f * (0.66 + Math.random() * 0.75), at + len * 0.5);
      envelope.gain.linearRampToValueAtTime(vol * (0.45 + Math.random() * 0.55) * (1 - (i / count) * 0.5), at + len * 0.35);
      envelope.gain.linearRampToValueAtTime(vol * 0.05, at + len);
      at += len + (Math.random() < 0.22 ? 0.16 : 0.015);
    }
    envelope.gain.linearRampToValueAtTime(0.0001, at + 0.12);
    const pan = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.6);
    envelope.connect(this._placed(pan));
    src.start(t, Math.random() * 2);
    src.stop(at + 0.16);
  }

  /** Tawny owl far off: one long call, a pause, then a trembling reply. */
  _owl(t, vol) {
    const ctx = this.ctx;
    const base = 330 + Math.random() * 40;
    const out = this._placed((Math.random() - 0.5) * 1.8);
    for (const [at, dur, bend, level] of [[0, 0.62, 0.95, 0.8], [1.9, 0.16, 1.0, 0.5], [2.25, 1.15, 0.90, 1.0]]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(base * 0.93, t + at);
      o.frequency.linearRampToValueAtTime(base, t + at + dur * 0.22);
      o.frequency.linearRampToValueAtTime(base * bend, t + at + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + at);
      g.gain.linearRampToValueAtTime(vol * level, t + at + dur * 0.28);
      g.gain.linearRampToValueAtTime(0.0001, t + at + dur);
      if (dur > 1) {
        const tremor = ctx.createOscillator();
        const depth = ctx.createGain();
        tremor.frequency.value = 9.5;
        depth.gain.value = vol * 0.28;
        tremor.connect(depth).connect(g.gain);
        tremor.start(t + at + 0.3);
        tremor.stop(t + at + dur - 0.18);
      }
      o.connect(g).connect(out);
      o.start(t + at);
      o.stop(t + at + dur + 0.02);
    }
  }

  _pluck(freq, t, vol, dur, toSfx = false) {
    if (vol <= 0.0005) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o.type = 'triangle';
    o2.type = 'sine';
    o.frequency.setValueAtTime(freq, t);
    o2.frequency.setValueAtTime(freq * 2, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    o.connect(g);
    o2.connect(g2).connect(g);
    g.connect(toSfx ? this.sfxRev : this.musicRev);
    g.connect(toSfx ? this.sfxDry : this.musicDry);
    o.start(t);
    o2.start(t);
    o.stop(t + dur + 0.05);
    o2.stop(t + dur + 0.05);
  }

  _celesta(freq, t, vol, dur, toSfx = false) {
    if (vol <= 0.0005) return;
    const ctx = this.ctx;
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o1.type = 'sine';
    o2.type = 'sine';
    o1.frequency.setValueAtTime(freq, t);
    o2.frequency.setValueAtTime(freq * 3.0, t);
    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, t);
    g1.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g1.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.exponentialRampToValueAtTime(vol * 0.22, t + 0.008);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.35);
    o1.connect(g1).connect(toSfx ? this.sfxRev : this.musicRev);
    o2.connect(g2).connect(toSfx ? this.sfxRev : this.musicRev);
    g1.connect(toSfx ? this.sfxDry : this.musicDry);
    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.05);
    o2.stop(t + dur * 0.4);
  }

  _luteChord(freqs, t, vol) {
    freqs.forEach((f, idx) => {
      this._pluck(f, t + idx * 0.085, vol * (1 - idx * 0.12), 2.9, false);
    });
  }

  _bell(freq, t, vol, dur, toSfx = false) {
    if (vol <= 0.0005) return;
    const ctx = this.ctx;
    for (const [ratio, amp, dec] of [[1.0, 1.0, 1.0], [2.0, 0.38, 0.72], [2.42, 0.16, 0.48]]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq * ratio, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * amp, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur * dec);
      o.connect(g).connect(toSfx ? this.sfxRev : this.musicRev);
      if (toSfx) g.connect(this.sfxDry);
      o.start(t);
      o.stop(t + dur * dec + 0.06);
    }
  }

  _flute(freq, t, vol, dur) {
    if (vol <= 0.0005) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq * 0.992, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.45);
    const vib = ctx.createOscillator();
    const vg = ctx.createGain();
    vib.frequency.value = 4.6;
    vg.gain.value = 2.0;
    vib.connect(vg).connect(o.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.72);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.musicRev);
    o.start(t);
    vib.start(t);
    o.stop(t + dur + 0.05);
    vib.stop(t + dur + 0.05);
  }

  _crackle(t, prox = 1.0) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(950 + Math.random() * 1900, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime((0.022 + Math.random() * 0.020) * prox, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.020);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1200;
    o.connect(hp).connect(g).connect(this.sfxDry);
    o.start(t);
    o.stop(t + 0.028);
  }

  _droplet(t, prox = 1.0) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    const base = 1050 + Math.random() * 1150;
    o.frequency.setValueAtTime(base, t);
    o.frequency.exponentialRampToValueAtTime(base * 1.56, t + 0.052);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime((0.024 + Math.random() * 0.018) * prox, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g);
    g.connect(this.sfxDry);
    g.connect(this.sfxRev);
    o.start(t);
    o.stop(t + 0.11);
  }

  _cryptDrip(t, prox = 1.0) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    const base = 540 + Math.random() * 380;
    o.frequency.setValueAtTime(base, t);
    o.frequency.exponentialRampToValueAtTime(base * 1.92, t + 0.075);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.036 * prox, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g).connect(this.sfxRev);
    o.start(t);
    o.stop(t + 0.16);
  }

  _clockTick(t, level, isTick) {
    if (level <= 0.05) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(isTick ? 1180 : 940, t);
    o.frequency.exponentialRampToValueAtTime(isTick ? 420 : 340, t + 0.028);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.026 * level, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.044);
    o.connect(g);
    g.connect(this.sfxRev);
    g.connect(this.sfxDry);
    o.start(t);
    o.stop(t + 0.055);
  }

  _applyBusGains(tc = 0.08) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(Math.max(0.0, this.musicVol), now, tc);
    this.sfxBus.gain.setTargetAtTime(Math.max(0.0, this.sfxVol), now, tc);
  }

  setMusicVolume(vol, autoEnable = false) {
    this.musicVol = Math.min(1, Math.max(0, Number(vol) || 0));
    if (autoEnable && !this.enabled && this.musicVol > 0) {
      this._init();
      this.enabled = true;
      this.ctx.resume?.().catch(() => {});
      this.samples.unlock().catch(() => {});
      this.master.gain.setTargetAtTime(0.46, this.ctx.currentTime, 0.25);
    }
    this._applyBusGains(0.06);
  }

  setSfxVolume(vol, autoEnable = false) {
    this.sfxVol = Math.min(1, Math.max(0, Number(vol) || 0));
    if (autoEnable && !this.enabled && this.sfxVol > 0) {
      this._init();
      this.enabled = true;
      this.ctx.resume?.().catch(() => {});
      this.samples.unlock().catch(() => {});
      this.master.gain.setTargetAtTime(0.46, this.ctx.currentTime, 0.25);
    }
    this._applyBusGains(0.06);
  }

  getState() {
    return { enabled: this.enabled, musicVol: this.musicVol, sfxVol: this.sfxVol, recordings: this.samples.getState() };
  }

  async toggle() {
    this._init();
    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    if (this.enabled) {
      if (this.musicVol === 0 && this.sfxVol === 0) {
        this.musicVol = 0.60;
        this.sfxVol = 0.90;
      }
      this._applyBusGains(0.05);
      await this.ctx.resume();
      this.samples.unlock().catch(() => {});
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0.46, now, 0.45);
      this.setEnvironment(this._lastX, this._lastZ);
    } else {
      this.shoreMusic?.set(false);
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0.0001, now, 0.22);
    }
    return this.enabled;
  }

  playFootstep(fast = false, surface = 'stone') {
    if (!this.enabled || !this.ctx || this.sfxVol <= 0.001) return;
    const isLitter = surface === 'litter';
    const normalizedSurface = surface === true || isLitter ? 'damp' : surface;
    const sampleSurface = ['stone', 'flagstone', 'damp', 'marble', 'bridge', 'crypt'].includes(normalizedSurface) ? normalizedSurface : 'stone';
    // Each surface has its own opt-in slot; an enabled stone recording must not
    // silently replace the crypt, marble, or bridge synthesis as well.
    if (this.samples.play(`sfx.footstep.${sampleSurface}`, { gain: fast ? 1.15 : 0.85, rate: 0.94 + Math.random() * 0.12 })) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    const isDamp = surface === true || surface === 'damp' || isLitter;
    if (isLitter) {
      // Needles and twigs give under the boot, then spring back.
      this._noiseBurst(t, 0.075, fast ? 0.034 : 0.022, 1250 + Math.random() * 500);
      this._noiseBurst(t + 0.05 + Math.random() * 0.03, 0.11, fast ? 0.017 : 0.011, 3100 + Math.random() * 900, 'highpass');
    }
    const isBridge = surface === 'bridge';
    const isMarble = surface === 'marble';
    const isFlag = surface === 'flagstone';
    const isCrypt = surface === 'crypt';
    const f0 = isMarble ? 174 : (isCrypt ? 96 : (isFlag ? 108 : (isDamp ? 150 : (isBridge ? 128 : 115))));
    const f1 = isMarble ? 66 : (isCrypt ? 34 : (isFlag ? 38 : (isDamp ? 58 : (isBridge ? 46 : 42))));
    o.frequency.setValueAtTime(f0 + Math.random() * 26, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + (isMarble ? 0.058 : 0.072));
    const g = ctx.createGain();
    g.gain.setValueAtTime((fast ? 0.078 : 0.052) * (isMarble ? 1.08 : (isCrypt ? 1.15 : 1.0)), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (isCrypt ? 0.11 : 0.088));
    o.connect(g);
    g.connect(this.sfxRev);
    g.connect(this.sfxDry);
    o.start(t);
    o.stop(t + 0.13);
  }

  _noiseBurst(t, duration, volume, frequency = 900, type = 'bandpass') {
    const ctx = this.ctx;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0001, volume), t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    source.connect(filter).connect(gain);
    gain.connect(this.sfxDry);
    gain.connect(this.sfxRev);
    source.start(t);
  }

  _creak(t, duration = 0.8, volume = 0.035, base = 115) {
    const ctx = this.ctx;
    const oscillator = ctx.createOscillator();
    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(base, t);
    oscillator.frequency.exponentialRampToValueAtTime(base * 0.58, t + duration);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 720;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    oscillator.connect(filter).connect(gain);
    gain.connect(this.sfxDry);
    gain.connect(this.sfxRev);
    oscillator.start(t);
    oscillator.stop(t + duration + 0.03);
  }

  /** One-shot mechanism cue with an optional recorded replacement. */
  playScriptorium(cue) {
    if (!this.enabled || !this.ctx || this.sfxVol <= 0.001) return false;
    const id = cue === 'page' ? 'sfx.page' : `sfx.${cue}`;
    if (this.samples.play(id)) return true;
    const t = this.ctx.currentTime;
    if (cue === 'bookcase') {
      this._creak(t, 1.25, 0.042, 92);
      this._noiseBurst(t + 0.85, 0.18, 0.055, 180, 'lowpass');
    } else if (cue === 'ladder') {
      this._creak(t, 0.55, 0.026, 180);
      this._noiseBurst(t + 0.42, 0.09, 0.065, 420);
    } else if (cue === 'matrix') {
      this._celesta(440, t, 0.052, 2.2, true);
      this._celesta(659.25, t + 0.12, 0.038, 2.8, true);
    } else if (cue === 'press') {
      this._creak(t, 0.85, 0.038, 72);
      this._noiseBurst(t + 0.64, 0.16, 0.11, 150, 'lowpass');
      this._noiseBurst(t + 1.18, 0.10, 0.065, 620);
    } else if (cue === 'page') {
      this._noiseBurst(t, 0.32, 0.042, 1800, 'highpass');
    } else if (cue === 'archive') {
      this._creak(t, 1.65, 0.052, 58);
      this._noiseBurst(t + 0.18, 1.25, 0.048, 260);
      this._noiseBurst(t + 1.42, 0.16, 0.09, 120, 'lowpass');
    }
    return false;
  }

  playCounterweight(kind) {
    if (!this.enabled || !this.ctx || this.sfxVol <= .001) return;
    const t=this.ctx.currentTime;
    if (kind==='button') {
      this._noiseBurst(t,.061,.145,1750,'bandpass');
      this._noiseBurst(t+.022,.108,.11,490,'lowpass');
    } else if (kind==='seat') {
      this._noiseBurst(t,.24,.09,190,'lowpass');
      this._bell(69,t,.044,1.4,true);
    } else if(kind==='release') {
      this._noiseBurst(t,.13,.067,1550,'bandpass');
      this._noiseBurst(t+.11,.46,.043,320,'lowpass');
    } else {
      this._noiseBurst(t,.35,.041,255,'lowpass');
      for(let i=0;i<3;i++) this._noiseBurst(t+i*.092,.041,.03,2200+i*240,'bandpass');
    }
  }

  playCloisterWell(kind) {
    if(!this.enabled || !this.ctx || this.sfxVol<=.001) return;
    const t=this.ctx.currentTime;
    if(kind==='splash') {
      this._noiseBurst(t,.39,.097,880,'lowpass');
      this._noiseBurst(t+.08,.24,.037,2250,'bandpass');
    } else {
      this._noiseBurst(t,.19,.040,420,'bandpass');
      this._noiseBurst(t+.09,.085,.023,1500,'bandpass');
    }
  }

  playNecropolisBell(strength = 1) {
    if (!this.enabled || !this.ctx || this.sfxVol <= 0.001) return;
    const t=this.ctx.currentTime;
    const amp=Math.max(.1,Math.min(1,strength));
    this._noiseBurst(t,.09,.073*amp,2350,'bandpass');
    this._bell(92.5,t,.15*amp,6.9,true);
    this._bell(244.7,t,.029*amp,2.3,true);
  }

  playChime() {
    if (!this.enabled || !this.ctx || this.sfxVol <= 0.001) return;
    if (this.samples.play('sfx.chime')) return;
    const t = this.ctx.currentTime;
    if (this.obsMix > 0.45) {
      this._celesta(587.33, t, 0.068, 3.6, true);
      this._celesta(880.0, t + 0.10, 0.058, 3.8, true);
      this._celesta(1108.73, t + 0.21, 0.050, 4.2, true);
    } else if (this.forestMix > 0.5) {
      this._bell(293.66, t, 0.040, 5.2, true);
      this._celesta(440.0, t + 0.16, 0.050, 4.4, true);
      this._celesta(659.25, t + 0.38, 0.040, 5.0, true);
    } else if (this.consMix > 0.5) {
      this._celesta(587.33, t, 0.070, 3.4, true);
      this._celesta(783.99, t + 0.10, 0.056, 3.8, true);
      this._celesta(1174.66, t + 0.22, 0.046, 4.2, true);
    } else if (this.greatMix > 0.45 || this.cryptMix > 0.45 || this.cloisterMix > 0.45) {
      this._pluck(293.66, t, 0.075, 3.4, true);
      this._pluck(440.0, t + 0.12, 0.064, 3.8, true);
      this._pluck(587.33, t + 0.25, 0.054, 4.2, true);
    } else {
      this._pluck(587.33, t, 0.076, 3.2, true);
      this._pluck(880.0, t + 0.11, 0.058, 3.6, true);
      this._pluck(1174.66, t + 0.24, 0.042, 4.0, true);
    }
  }
}
