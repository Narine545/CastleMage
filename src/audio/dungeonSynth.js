/**
 * Generative Dual-Wing Web Audio Dungeon Synth & Castle Ambience Engine.
 * Zero external audio files — synthesizes two seamlessly crossfading movements
 * anchored around a shared D tonal center so crossing the South portal mid-chord
 * feels like a natural, nostalgic 1990s cassette modulation:
 *
 * 1. Ночной придел (Hall 1 — Dark Castle Dungeon Synth, D minor / Dorian):
 *    - Detuned dark pipe-organ / choir pad cycling alternating A/B 4-bar progressions
 *    - Deep soft cello octave pedal, tape flutter & algorithmic cathedral reverb
 *    - Slow medieval harp arpeggios, haunting distant flute & deep baroque tower bell
 *    - Spatialized crackling hearth fire & muffled nocturnal wind outside the stone tower
 *
 * 2. Оранжерея Лунной Росы (Hall 2 — Ethereal Forest/Moonlit Synth, D Dorian / F Lydian):
 *    - Dreamy translucent glasshouse pad chords (A/B sections) & slightly brighter tape filter
 *    - Shimmering crystalline music-box / celesta motifs & rolled medieval lute chords
 *    - Higher airy sylvan recorder counter-melody
 *    - Trickling fountain water ambience & delicate crystalline droplets scaled by distance
 */
export class DungeonSynthAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.tapeLP = null;
    this.reverb = null;
    this.dry = null;
    this.windGain = null;
    this.waterGain = null;
    this.padBus = null;
    this.padFilter = null;
    this.enabled = false;
    this.timer = null;
    this.step = 0;
    this.padOscs = [];
    this.padGains = [];
    this.consMix = 0.0;      // 0..1 Hall 2 (Conservatory)
    this.viaMix = 0.0;       // 0..1 Open-air Gothic Viaduct (howling chasm wind + Phrygian choir/horn)
    this.obsMix = 0.0;       // 0..1 Eclipse Observatory (cosmic Lydian shimmer + clockwork escapement)
    this.hearthProx = 0.55;  // 0..1 proximity to Hall 1 fireplace (-4.5, 0)
    this.fountainProx = 0.0; // 0..1 proximity to Conservatory fountain (0, -22.2)
    this.galeGain = null;
  }

  _buildImpulse(ctx, seconds = 4.2, decay = 2.3) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        lp = lp * 0.72 + white * 0.28; // warm dark stone & glass reflections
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
    this.master = master;

    // Gentle warm low-pass for authentic 1990s cassette Dungeon Synth lo-fi character
    // Opens subtly from 2250 Hz (stone chancel) to 3150 Hz (airy glass conservatory)
    const tapeLP = ctx.createBiquadFilter();
    tapeLP.type = 'lowpass';
    tapeLP.frequency.value = 2250;
    this.tapeLP = tapeLP;

    // Cathedral convolution reverb
    const reverb = ctx.createConvolver();
    reverb.buffer = this._buildImpulse(ctx, 4.4, 2.25);
    const revGain = ctx.createGain();
    revGain.gain.value = 0.58;
    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.56;
    this.reverb = reverb;
    this.dry = dryGain;

    dryGain.connect(tapeLP);
    reverb.connect(revGain).connect(tapeLP);
    tapeLP.connect(master).connect(ctx.destination);

    // 1. Slow dark pipe-organ / choir pad (4 voices, detuned pairs, shared tape flutter LFO)
    const flutter = ctx.createOscillator();
    const flutterGain = ctx.createGain();
    flutter.frequency.value = 0.42;
    flutterGain.gain.value = 0.45;
    flutter.connect(flutterGain);
    flutter.start();

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 620;
    this.padFilter = padFilter;
    const padLfo = ctx.createOscillator();
    const padLfoG = ctx.createGain();
    padLfo.frequency.value = 0.055;
    padLfoG.gain.value = 210;
    padLfo.connect(padLfoG).connect(padFilter.frequency);
    padLfo.start();

    const padBus = ctx.createGain();
    padBus.gain.value = 0.14;
    this.padBus = padBus;
    padFilter.connect(padBus);
    padBus.connect(dryGain);
    padBus.connect(reverb);

    const initChord = [73.42, 110.0, 174.61, 220.0]; // Dm (D2, A2, F3, A3)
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

    // Shared looping white/soft noise buffer for wind & trickling fountain ambience
    const noiseLen = ctx.sampleRate * 3;
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) nd[i] = Math.random() * 2 - 1;

    // 2. Muffled nocturnal wind howling softly outside the stone tower
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    const windBP = ctx.createBiquadFilter();
    windBP.type = 'bandpass';
    windBP.frequency.value = 280;
    windBP.Q.value = 2.8;
    const windLfo = ctx.createOscillator();
    const windLfoG = ctx.createGain();
    windLfo.frequency.value = 0.09;
    windLfoG.gain.value = 120;
    windLfo.connect(windLfoG).connect(windBP.frequency);
    windLfo.start();
    const windGain = ctx.createGain();
    windGain.gain.value = 0.062;
    this.windGain = windGain;
    windSrc.connect(windBP).connect(windGain).connect(reverb);
    windSrc.start();

    // 2b. High-altitude whistling chasm gale (swells dramatically when crossing the open-air East Viaduct!)
    const galeGain = ctx.createGain();
    galeGain.gain.value = 0.0001;
    this.galeGain = galeGain;
    for (const [freq, q, lfoHz, lfoAmt, lvl] of [[420, 4.2, 0.13, 190, 0.58], [690, 5.5, 0.07, 240, 0.36]]) {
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
    galeGain.connect(reverb);
    galeGain.connect(dryGain);

    // 3. Soft trickling Moondew Fountain water stream (dual gentle bandpass layers, faded in inside Conservatory)
    const waterGain = ctx.createGain();
    waterGain.gain.value = 0.0001;
    this.waterGain = waterGain;
    for (const [freq, q, lfoHz, lfoAmt, lvl] of [[780, 1.4, 0.31, 180, 0.55], [1620, 2.2, 0.53, 320, 0.40]]) {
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
    waterGain.connect(reverb);
    waterGain.connect(dryGain);

    // 4. Dual-wing harmonic tables (both rotating A/B 4-bar sections around D!)
    // Hall 1 (Chancel): brooding dark-fantasy D minor
    const hallA = [
      [73.42, 110.0, 174.61, 220.0],   // Dm
      [58.27, 116.54, 174.61, 233.08], // Bb
      [98.0, 116.54, 196.0, 293.66],   // Gm
      [82.41, 110.0, 164.81, 207.65],  // A5/E (ancient medieval cadence)
    ];
    const hallB = [
      [87.31, 130.81, 174.61, 261.63], // F
      [65.41, 130.81, 164.81, 261.63], // C
      [73.42, 110.0, 174.61, 293.66],  // Dm (open)
      [55.0, 110.0, 164.81, 220.0],    // Am
    ];
    // Hall 2 (Conservatory): misty nocturnal D Dorian / F Lydian
    const consA = [
      [73.42, 130.81, 174.61, 261.63], // Dm7
      [98.0, 123.47, 164.81, 246.94],  // G6 (Dorian lift!)
      [58.27, 146.83, 174.61, 220.0],  // Bbmaj7
      [65.41, 130.81, 164.81, 220.0],  // C6
    ];
    const consB = [
      [87.31, 130.81, 164.81, 246.94], // Fmaj7(#11)
      [82.41, 123.47, 146.83, 196.0],  // Em7
      [73.42, 130.81, 164.81, 261.63], // Dm9
      [55.0, 110.0, 146.83, 220.0],    // Asus4
    ];

    // Hall 3 / East Wing — Viaduct (cold open-air D Phrygian) & Observatory (cosmic D Lydian/Dorian)
    const viaA = [
      [73.42, 110.0, 146.83, 220.0],   // D5 (hollow open wind fifth)
      [77.78, 116.54, 155.56, 233.08], // Eb5 (haunting Phrygian bII!)
      [65.41, 130.81, 196.0, 261.63],  // C5
      [73.42, 110.0, 164.81, 220.0],   // Dsus2
    ];
    const obsA = [
      [73.42, 110.0, 185.0, 277.18],   // Dmaj7 (radiant nocturnal starlight!)
      [82.41, 123.47, 185.0, 246.94],  // E/D -> Eadd9 (Lydian #4 wonder!)
      [98.0, 146.83, 185.0, 293.66],   // Gmaj7
      [61.74, 110.0, 185.0, 246.94],   // Bm7
    ];
    const obsB = [
      [92.50, 138.59, 185.0, 277.18],  // F#m7 (cosmic drift)
      [73.42, 110.0, 164.81, 293.66],  // Dadd9
      [58.27, 130.81, 174.61, 261.63], // Bbmaj9 (eclipse mystery)
      [55.0, 110.0, 164.81, 277.18],   // Aadd9
    ];

    const hallScale = [293.66, 329.63, 349.23, 440.0, 466.16, 523.25, 587.33, 659.25];
    const consScale = [293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99];
    const viaScale = [293.66, 311.13, 349.23, 440.0, 466.16, 587.33, 622.25, 659.25]; // D Phrygian
    const obsScale = [293.66, 329.63, 369.99, 415.30, 440.0, 493.88, 554.37, 587.33, 739.99, 880.0]; // D Lydian
    const hallArp = [0, 3, 2, 5, 3, 1, 6, 4, 0, 2, 3, 7, 5, 3, 2, 1];
    const consArp = [0, 2, 4, 6, 7, 4, 5, 2, 0, 3, 5, 8, 7, 6, 4, 1];
    const obsArp = [0, 2, 4, 6, 8, 6, 4, 3, 0, 4, 7, 9, 7, 5, 4, 2];

    const tick = () => {
      if (!this.enabled || !this.ctx) return;
      const now = ctx.currentTime;
      const cm = this.consMix;
      const vm = this.viaMix;
      const om = this.obsMix;
      const hm = Math.max(0, 1.0 - cm - vm - om);
      const bar = Math.floor(this.step / 8) % 4;
      const useB = Math.floor(this.step / 32) % 2 === 1;

      if (this.step % 8 === 0) {
        const hallCh = (useB ? hallB : hallA)[bar];
        const consCh = (useB ? consB : consA)[bar];
        const obsCh = (useB ? obsB : obsA)[bar];
        const ch = om > 0.45 ? obsCh : (vm > 0.45 ? viaA[bar] : (cm > 0.5 ? consCh : hallCh));
        for (let i = 0; i < 4; i++) {
          this.padOscs[i][0].frequency.setTargetAtTime(ch[i], now, om > 0.45 ? 1.9 : 1.55);
          this.padOscs[i][1].frequency.setTargetAtTime(ch[i] * (om > 0.45 ? 1.0026 : (cm > 0.5 ? 1.0032 : 1.0045)), now, 1.65);
        }
        // Deep distant baroque tower bell on every 2nd chord in Hall 1
        if (hm > 0.25 && this.step % 16 === 0) {
          this._bell(hallCh[0] * 2, now, 0.036 * hm, 5.4);
        }
        // Soft rolled medieval lute chord on alternate bars in the Conservatory
        if (cm > 0.25 && (bar === 0 || bar === 2)) {
          this._luteChord(consCh.map((f) => f * 2), now, 0.026 * cm);
        }
        // Haunting lone abyss horn / distant bronze watch-bell echoing across the open Viaduct!
        if (vm > 0.25 && this.step % 16 === 0) {
          this._bell(viaA[bar][0] * 2, now, 0.044 * vm, 6.2);
        }
        // Luminous suspended harmonic fifth bell chord inside the Eclipse Observatory dome!
        if (om > 0.25 && (bar === 0 || bar === 2)) {
          this._bell(obsCh[0] * 4, now, 0.028 * om, 5.8);
          this._bell(obsCh[1] * 4, now + 0.22, 0.020 * om, 5.2);
        }
      }

      // Hall 1 voices: sparse medieval harp/celesta pluck & haunting distant flute
      if (hm > 0.15) {
        if (this.step % 2 === 0 && Math.random() < 0.74) {
          const freq = hallScale[hallArp[this.step % hallArp.length]];
          this._pluck(freq, now, 0.055 * hm, 2.8);
        }
        if (this.step % 16 === 4 && Math.random() < 0.68) {
          const f = hallScale[(useB ? [3, 5, 2, 0] : [2, 3, 5, 6])[bar]];
          this._flute(f, now, 0.032 * hm, 3.6);
        }
      }

      // Hall 2 voices: shimmering crystalline celesta music-box & airy sylvan recorder
      if (cm > 0.15) {
        if (Math.random() < (this.step % 2 === 0 ? 0.78 : 0.34)) {
          const idx = consArp[this.step % consArp.length];
          const oct = Math.random() < 0.35 ? 2 : 1;
          this._celesta(consScale[idx] * oct, now, 0.036 * cm, 3.4);
        }
        if ((this.step % 16 === 6 || this.step % 16 === 12) && Math.random() < 0.62) {
          const f = consScale[(useB ? [4, 7, 5, 2] : [2, 5, 7, 8])[bar]];
          this._flute(f * (this.step % 16 === 12 ? 1.5 : 1.0), now, 0.024 * cm, 4.0);
        }
      }

      // Viaduct voices: sparse windswept lone flute notes floating above the gale
      if (vm > 0.15 && (this.step % 8 === 3 || this.step % 16 === 11) && Math.random() < 0.72) {
        const f = viaScale[[0, 1, 3, 5][bar]];
        this._flute(f * (this.step % 16 === 11 ? 1.0 : 0.5), now, 0.030 * vm, 4.4);
      }

      // Observatory voices: shimmering crystalline Lydian glass-harp arpeggios + antique clockwork tick-tock!
      if (om > 0.15) {
        if (Math.random() < 0.80) {
          const idx = obsArp[this.step % obsArp.length];
          const oct = (this.step % 3 === 0) ? 2 : 1;
          this._celesta(obsScale[idx] * oct, now, 0.034 * om, 3.8);
        }
        if (this.step % 16 === 8 && Math.random() < 0.70) {
          const f = obsScale[(useB ? [2, 4, 6, 7] : [0, 3, 4, 7])[bar]];
          this._flute(f * 1.5, now, 0.024 * om, 4.6);
        }
        // Subtle hypnotic brass escapement tick-tock from the Astral Clocktower Rose!
        this._clockTick(now, om, this.step % 2 === 0);
      }

      // Spatialized ambient micro-SFX: fireplace crackle vs. crystalline fountain droplets
      if (this.hearthProx > 0.05 && Math.random() < 0.48 * this.hearthProx) {
        this._crackle(now + Math.random() * 0.6, this.hearthProx);
      }
      if (this.fountainProx > 0.05 && Math.random() < 0.72) {
        this._droplet(now + Math.random() * 0.65, this.fountainProx);
      }

      this.step++;
    };
    this.timer = setInterval(tick, 900);
    tick();
  }

  /**
   * Smoothly crossfade music movement & spatial ambience based on player world (x, z).
   */
  setEnvironment(x, z) {
    // 4-zone smooth blend: Hall 1 / Corridor, Conservatory (South), Viaduct (East bridge), Observatory (far East)
    const sm = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
    const eastGate = sm(13.8, 17.6, x);
    this.obsMix = sm(31.2, 35.2, x);
    this.viaMix = eastGate * (1.0 - this.obsMix);
    this.consMix = sm(-12.0, -15.8, z) * (1.0 - eastGate);
    const corrCenter = Math.max(0, 1 - Math.abs(z + 12.2) / 3.0) * Math.min(1, Math.abs(x) / 8.0) * (1.0 - eastGate);
    const dHearth = Math.hypot(x + 4.5, z);
    this.hearthProx = Math.max(0, 1 - dHearth / 10.5) * Math.max(0, 1 - this.consMix * 0.85 - eastGate);
    const dFountain = Math.hypot(x, z + 22.2);
    this.fountainProx = Math.max(0, 1 - dFountain / 11.5) * this.consMix;

    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    this.tapeLP.frequency.setTargetAtTime(2250 + this.consMix * 920 + corrCenter * 220 + this.viaMix * 1150 + this.obsMix * 1250, now, 0.9);
    this.padFilter.frequency.setTargetAtTime(620 + this.consMix * 240 - corrCenter * 80 - this.viaMix * 60 + this.obsMix * 340, now, 1.1);
    this.windGain.gain.setTargetAtTime(0.062 - this.consMix * 0.022 + corrCenter * 0.014 + this.viaMix * 0.075 - this.obsMix * 0.020, now, 0.8);
    if (this.galeGain) this.galeGain.gain.setTargetAtTime(0.0001 + this.viaMix * 0.052 + this.obsMix * 0.008, now, 0.7);
    this.waterGain.gain.setTargetAtTime(0.0001 + this.fountainProx * 0.048, now, 0.7);
  }

  _pluck(freq, t, vol, dur) {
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
    g.connect(this.reverb);
    g.connect(this.dry);
    o.start(t);
    o2.start(t);
    o.stop(t + dur + 0.05);
    o2.stop(t + dur + 0.05);
  }

  _celesta(freq, t, vol, dur) {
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
    o1.connect(g1).connect(this.reverb);
    o2.connect(g2).connect(this.reverb);
    g1.connect(this.dry);
    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.05);
    o2.stop(t + dur * 0.4);
  }

  _luteChord(freqs, t, vol) {
    freqs.forEach((f, idx) => {
      this._pluck(f, t + idx * 0.085, vol * (1 - idx * 0.12), 2.9);
    });
  }

  _bell(freq, t, vol, dur) {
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
      o.connect(g).connect(this.reverb);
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
    o.connect(g).connect(this.reverb);
    o.start(t);
    vib.start(t);
    o.stop(t + dur + 0.05);
    vib.stop(t + dur + 0.05);
  }

  _crackle(t, prox = 1.0) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(900 + Math.random() * 1400, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime((0.009 + Math.random() * 0.008) * prox, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1100;
    o.connect(hp).connect(g).connect(this.dry);
    o.start(t);
    o.stop(t + 0.025);
  }

  _droplet(t, prox = 1.0) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    const base = 980 + Math.random() * 920;
    o.frequency.setValueAtTime(base, t);
    o.frequency.exponentialRampToValueAtTime(base * 1.48, t + 0.055);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime((0.010 + Math.random() * 0.008) * prox, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
    o.connect(g).connect(this.reverb);
    o.start(t);
    o.stop(t + 0.10);
  }

  async toggle() {
    this._init();
    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    if (this.enabled) {
      await this.ctx.resume();
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0.42, now, 0.55);
    } else {
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0.0001, now, 0.25);
    }
    return this.enabled;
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
    g.gain.exponentialRampToValueAtTime(0.014 * level, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
    o.connect(g).connect(this.reverb);
    g.connect(this.dry);
    o.start(t);
    o.stop(t + 0.05);
  }

  playFootstep(fast = false, surface = 'stone') {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    const isDamp = surface === true || surface === 'damp';
    const isBridge = surface === 'bridge';
    const isMarble = surface === 'marble';
    const f0 = isMarble ? 172 : (isDamp ? 148 : (isBridge ? 128 : 115));
    const f1 = isMarble ? 66 : (isDamp ? 58 : (isBridge ? 46 : 42));
    o.frequency.setValueAtTime(f0 + Math.random() * 28, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + (isMarble ? 0.058 : 0.068));
    const g = ctx.createGain();
    g.gain.setValueAtTime((fast ? 0.052 : 0.034) * (isMarble ? 1.08 : 1.0), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
    o.connect(g).connect(this.reverb);
    g.connect(this.dry);
    o.start(t);
    o.stop(t + 0.10);
  }

  playChime() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.obsMix > 0.45) {
      this._celesta(587.33, t, 0.072, 3.8);
      this._celesta(880.0, t + 0.10, 0.062, 4.0);
      this._celesta(1108.73, t + 0.21, 0.055, 4.4); // C#6 (Lydian starlight!)
    } else if (this.consMix > 0.5) {
      this._celesta(587.33, t, 0.075, 3.4);
      this._celesta(783.99, t + 0.10, 0.06, 3.8);
      this._celesta(1174.66, t + 0.22, 0.05, 4.2);
    } else {
      this._pluck(587.33, t, 0.08, 3.2);
      this._pluck(880.0, t + 0.11, 0.06, 3.6);
      this._pluck(1174.66, t + 0.24, 0.04, 4.0);
    }
  }
}
