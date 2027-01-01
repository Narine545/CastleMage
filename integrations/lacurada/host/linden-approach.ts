/** Drop-in for the native main.ts walk slot at Lacurada 9236e25. This is NOT
 * an app entry point. Only the host starts/resets the game and lights its table. */
import { mountLindenHouse, type LindenWalk } from './linden-house';
import { freshWalk, readWalk, saveWalk, type Checkpoint } from './linden-house/checkpoint';
import {
  readWalkGraphics,
  saveWalkGraphics,
  WALK_GRAPHICS_EVENT,
  type WalkGraphics,
} from './arrival/walkGraphics';
import { readPreferences } from './preferences';
import { readSoundMix, type SoundMix } from './audio/soundMix';
const paper = { crisp: 'hd', psx360: 'psx', ps1: '1997' } as const;
const stock = { hd: 'crisp', psx: 'psx360', '1997': 'ps1' } as const;
export class ApproachScene {
  private walk: LindenWalk;
  private value: Checkpoint;
  private abort = new AbortController();
  private done = false;
  constructor(actions: { menu(): void; finished(): void }, reset = false, seed?: number) {
    this.value = reset ? freshWalk(seed) : readWalk();
    if (this.value.complete) this.value = freshWalk(seed);
    if (seed !== undefined) this.value.pendingSeed = seed >>> 0;
    const optics = readWalkGraphics();
    this.walk = mountLindenHouse(document.body, {
      initialPose: this.value,
      startPaused: true,
      initialPreset: paper[optics.preset],
      optics,
      reducedMotion: readPreferences().reducedMotion,
      onMenu: actions.menu,
      onPreset: (id) => saveWalkGraphics({ ...readWalkGraphics(), preset: stock[id] }),
      onCheckpoint: (pose) => {
        if (!this.done) {
          Object.assign(this.value, pose);
          saveWalk(this.value);
        }
      },
      onCellar: () => {
        if (this.done) return;
        this.done = true;
        this.value.complete = true;
        saveWalk(this.value);
        actions.finished();
      },
    });
    this.walk.setMix(readSoundMix());
    saveWalk(this.value);
    window.addEventListener(
      WALK_GRAPHICS_EVENT,
      (e) => {
        const g = (e as CustomEvent<WalkGraphics>).detail;
        this.walk.setOptics(paper[g.preset], g.scale, g.air, g.contactAO);
      },
      { signal: this.abort.signal },
    );
    window.addEventListener(
      'lacurada:preferences',
      () => this.walk.setReduced(readPreferences().reducedMotion),
      { signal: this.abort.signal },
    );
    // Keep all mutable controls and per-frame data out of the production window.
    if (import.meta.env.DEV)
      Object.assign(window, { __lindenWalk: { snapshot: this.walk.snapshot, ready: this.walk.ready } });
  }
  ready() {
    return this.walk.ready;
  }
  restart(seed?: number) {
    this.done = false;
    this.value = freshWalk(seed);
    this.walk.restart(this.value);
    saveWalk(this.value);
  }
  setMix(mix: SoundMix) {
    this.walk.setMix(mix);
  }
  pause(on: boolean) {
    this.walk.pause(on);
  }
  dispose() {
    this.done = true;
    this.abort.abort();
    this.walk.dispose();
    if (import.meta.env.DEV) Reflect.deleteProperty(window, '__lindenWalk');
  }
}
