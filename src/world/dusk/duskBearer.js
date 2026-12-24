// The Свечница: a thin old woman under a tall hat who guards five candles and steals every other flame.
//
// She is blind, so nothing in her pose looks at you: the candelabrum does the looking. Standing, she lets it
// feel round at arm's length; walking, she carries it before her; hunting, she bends low and scuttles after it.
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { eased, FigurePose } from '../figure/figureRig.js';
import { createStage, fetchFigure } from './duskPeople.js';

/** Wicks in the space of the candelabrum, in the order they are lit. Written by tools/figures/bearer.py. */
export const CANDLE_TIPS = Object.freeze([[0.009, 0.379, 0.0091], [0.0946, 0.26, 0.0383], [-0.0997, 0.285, -0.0321], [0.0518, 0.274, 0.1544], [-0.0498, 0.204, -0.1584]]);
/** Metres per second at which the feet of the walks do not slide. */
export const PACE = Object.freeze({ walk: 1.091, run: 1.121 });
const FAR = 15, FADE = Object.freeze({ stand: 0.55, search: 0.6, walk: 0.4, run: 0.3, take: 0.12, mourn: 1.6 });

/** Turns the encounter's numbers into movement. No renderer in here, so the tests can run it. */
export class BearerActor {
  constructor(figure, scale = 1.03) { this.pose = new FigurePose(figure); this.pose.root.scale = this.scale = scale; this.pose.fade('stand'); this.name = 'stand'; this.held = 0; this.twitch = 4; this.jerk = 0; }
  choose(h) {
    if (h.mode === 'take' || h.strike > 0.05) return 'take';
    if (h.speed > 0.14 && h.gait > 0.12) return h.speed > (this.name === 'run' ? 1.15 : 1.35) ? 'run' : 'walk';
    if (h.mode === 'mourn') return 'mourn';
    return h.reach > (this.name === 'search' ? 0.40 : 0.48) ? 'search' : 'stand';
  }
  update(dt, time, h) {
    const p = this.pose, want = this.choose(h); this.held += dt;
    if (want !== this.name && (this.held > 0.25 || want === 'take')) { this.name = want; this.held = 0; p.fade(want, { time: FADE[want], loop: want !== 'take' }); }
    if (PACE[this.name]) p.playing.speed = Math.max(0.35, h.speed / (PACE[this.name] * this.scale));
    p.advance(dt); Object.assign(p.root, { x: h.wx, y: h.y - 0.01, z: h.wz, yaw: h.yaw });
    // Now and then something passes through her that is not hers.
    if ((this.twitch -= dt) < 0) { this.twitch = 3.5 + Math.random() * 6; this.jerk = (Math.random() < 0.5 ? -1 : 1) * (0.10 + Math.random() * 0.12); } this.jerk = eased(this.jerk, 0, 7, dt);
    const look = -h.look, tilt = 0.26 * h.tilt + this.jerk + 0.02 * Math.sin(time * 0.47); p.aim('spine3', 0, look * 0.30, 0); p.aim('neck', 0, look * 0.30, tilt * 0.4); p.aim('head', 0.03 * Math.sin(time * 0.7), look * 0.40 + this.jerk * 0.5, tilt * 0.6);
    p.solve();
  }
  /** World position of candle `i`. */
  tip(i, out) { return this.pose.point('prop', ...CANDLE_TIPS[i], out); }
  /** Matrix from candelabrum space to the world, in Babylon's order. */
  hand(out) { const M = this.pose.palette, o = this.pose.figure.index.get('prop') * 12; return Matrix.FromValuesToRef(M[o], M[o + 4], M[o + 8], 0, M[o + 1], M[o + 5], M[o + 9], 0, M[o + 2], M[o + 6], M[o + 10], 0, M[o + 3], M[o + 7], M[o + 11], 1, out); }
}

export function createBearer(scene, make, { clip }) {
  const state = { ready: false, meshes: [], casters: [], castMaterial: null, actor: null, triangles: 0, hand: Matrix.Identity(), tip: new Vector3() }, drag = Vector3.Zero(), stage = createStage(scene, make, 'bearer', () => state.actor.pose.palette, drag), at = {};
  let near = [], far = [], shown = null;
  state.load = async (makeCaster) => {
    const f = await fetchFigure('bearer'); state.actor = new BearerActor(f); state.actor.pose.solve(); const rag = stage.material('rag', 'dkRag'), hair = stage.material('hair', 'dkHair');
    near = [stage.mesh(f, 'gear', rag), stage.mesh(f, 'hair', hair)]; far = [stage.mesh(f, 'gear_far', rag), stage.mesh(f, 'hair_far', hair)]; const light = stage.mesh(f, 'light', rag), knife = stage.mesh(f, 'knife', rag);
    state.meshes = stage.meshes; for (const m of state.meshes) m.alwaysSelectAsActiveMesh = true; state.triangles = [...near, light, knife].reduce((n, m) => n + m.getTotalIndices() / 3, 0);
    state.castMaterial = stage.caster(makeCaster, clip); state.casters = [...far, light, knife]; state.ready = true;
  };
  /** `h` is the encounter's record of her, already moved into the world as wx / wz. */
  state.update = (dt, time, h, cam) => {
    if (!state.ready) return false; const d = h ? Math.hypot(h.wx - cam.x, h.wz - cam.z) : 1e3, on = d < 90; if (on !== shown) { shown = on; for (const m of state.meshes) m.setEnabled(on); } if (!on) return false;
    drag.set(-Math.sin(h.yaw) * h.speed * 0.15, 0.02 * h.speed, -Math.cos(h.yaw) * h.speed * 0.15); state.actor.update(dt, time, h); state.actor.hand(state.hand); state.actor.tip(0, at); state.tip.set(at.x, at.y, at.z);
    const close = d < FAR; for (const m of near) m.isVisible = close; for (const m of far) m.isVisible = !close; stage.set('uStar', h.candles / 5); return true;
  };
  return state;
}
