/** «Липовая бумага»: 16 three-beat measures; stopped, not merely hidden, upon
 * arrival at the table. No samples/network. Music starts only on explicit opt-in. */
const roots = [50, 50, 53, 48, 50, 55, 48, 45, 50, 53, 55, 48, 46, 48, 45, 50];
const tune = [
  69, 72, 74, 0, 72, 69, 67, 65, 69, 0, 72, 76, 74, 72, 69, 0, 67, 72, 74, 77, 76, 72, 69, 67, 65, 69, 72, 0,
  67, 65, 64, 62,
];
export class LindenScore {
  private ctx?: AudioContext;
  private bus?: GainNode;
  private timer?: number;
  private next = 0;
  private beat = 0;
  room = 0;
  private mix = { music: 0.35, effects: 0.5 };
  setMix(mix: { music: number; effects: number }) {
    this.mix = { ...mix };
  }
  async start() {
    if (this.ctx) return;
    const ctx = (this.ctx = new AudioContext()),
      bus = (this.bus = ctx.createGain());
    bus.gain.value = 0.0001;
    bus.connect(ctx.destination);
    try {
      await ctx.resume();
    } catch (e) {
      this.stop();
      throw e;
    }
    if (this.ctx !== ctx) return;
    bus.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.8);
    this.next = ctx.currentTime + 0.1;
    this.beat = 0;
    this.tick();
    this.timer = window.setInterval(() => this.tick(), 180);
  }
  private note(
    n: number,
    t: number,
    d: number,
    amp: number,
    tone: OscillatorType,
    cut: number,
    attack: number,
    effect = false,
  ) {
    const ctx = this.ctx!,
      o = ctx.createOscillator(),
      g = ctx.createGain(),
      f = ctx.createBiquadFilter();
    o.type = tone;
    o.frequency.value = 440 * 2 ** ((n - 69) / 12);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cut, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(170, cut * 0.53), t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(
      Math.max(0.0001, amp * (effect ? this.mix.effects / 0.5 : this.mix.music / 0.35)),
      t + attack,
    );
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(f);
    f.connect(g);
    g.connect(this.bus!);
    o.start(t);
    o.stop(t + d + 0.025);
    o.onended = () => {
      o.disconnect();
      f.disconnect();
      g.disconnect();
    };
  }
  private tick() {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const dt = 60 / 72;
    if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.7) {
      const i = this.beat % 48,
        bar = Math.floor(i / 3),
        phase = i % 3,
        t = this.next,
        root = roots[bar];
      if (phase === 0) {
        this.note(root - 12, t, dt * 3.7, 0.21, 'triangle', 490, 0.42);
        this.note(root + 7, t + 0.026, dt * 3.1, 0.082, 'sawtooth', 435, 0.67);
      }
      if (phase !== 1) {
        const n = tune[bar * 2 + (phase === 2 ? 1 : 0)];
        if (n && !(this.room === 2 && phase === 2)) {
          this.note(n, t + 0.06, dt * 1.77, 0.12, 'triangle', this.room ? 1250 : 1830, 0.034);
          this.note(n + 12, t + 0.082, dt * 0.92, 0.032, 'sine', 2500, 0.025);
          this.note(n, t + 0.36, dt * 1.1, 0.037, 'sine', 1000, 0.092);
        }
      }
      if (this.room === 1 && phase === 1)
        this.note(root + 12, t + 0.09, dt * 0.84, 0.076, 'triangle', 1000, 0.035);
      this.beat++;
      this.next += dt;
    }
  }
  touch(door: boolean) {
    if (this.ctx?.state === 'running')
      this.note(
        door ? 55 : 62,
        this.ctx.currentTime + 0.015,
        door ? 0.51 : 0.35,
        0.105,
        'triangle',
        door ? 411 : 880,
        0.015,
        true,
      );
  }
  stop() {
    if (this.timer !== undefined) clearInterval(this.timer);
    this.timer = undefined;
    const c = this.ctx;
    this.ctx = undefined;
    this.bus = undefined;
    if (c) void c.close().catch(() => {});
  }
}
