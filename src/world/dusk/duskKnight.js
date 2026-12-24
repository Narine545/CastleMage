// The Knight of the Sunset: a battle mage in grey plate who has been waiting for three hundred years.
//
// From afar she stands over her planted greatsword. Come closer and she lifts her head, the ring of red
// stars lights up round it, the sword climbs out of the ground by itself and lies down on her shoulder.
// She looks at whoever talks to her, blinks, speaks with her free hand, and holds out fire on her palm.
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { eased, FaceMorphs, FigurePose, parseFigure } from '../figure/figureRig.js';
import { FIGURE_VTX, figureMesh } from '../figure/figureMesh.js';
import { registerPeopleShaders } from './peopleShaders.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const FAR = 13;                          // metres beyond which the lighter meshes stand in

/** Decides what she does. No renderer in here, so the tests can run it. */
export class KnightActor {
  constructor(figure) {
    this.figure = figure; this.pose = new FigurePose(figure); this.pose.fade('vigil'); this.state = 'vigil'; this.star = 0; this.rune = 0; this.flame = 0; this.act = 0;
    this.face = new FaceMorphs(figure.meshes.get('head')); this.blink = 2; this.gaze = [0, 0]; this.eye = [0, 0]; this.dart = [0, 0, 0]; this.mouth = 0; this.brow = 0;
  }
  go(state, name, options) { this.state = state; this.pose.fade(name, options); }
  /** `cue` comes from the encounter: { awake, gaze, act, id, speaking }; `lookY` is how far above her eyes the visitor's are. */
  update(dt, time, cue, dist = 3, lookY = 0) {
    const p = this.pose, layer = () => p.playing;
    if (cue.awake && this.state === 'vigil') this.go('rise', 'rise', { time: 0.3, loop: false });
    else if (cue.awake && this.state === 'sink') { layer().speed = 1; this.state = 'rise'; }
    else if (!cue.awake && this.state === 'poise') this.go('sink', 'rise', { time: 0.4, at: 3, speed: -0.85, loop: false });
    else if (!cue.awake && this.state === 'rise') { layer().speed = -0.85; this.state = 'sink'; }
    if (this.state === 'rise' && p.done) this.go('poise', 'poise', { time: 0.5 });
    if (this.state === 'sink' && p.done) this.go('vigil', 'vigil', { time: 0.5 });
    if (this.state === 'gesture' && p.done) this.go('poise', 'poise', { time: 0.45 });
    if (cue.id !== this.act && this.state !== 'rise' && this.state !== 'sink' && this.state !== 'vigil') { this.act = cue.id; if (cue.act) this.go('gesture', cue.act, { time: 0.35, loop: false }); }
    p.advance(dt);
    const now = layer(), offer = now.clip.name === 'offer' ? now.t : -1, lift = now.clip.name === 'rise' ? now.t : -1;
    this.star = eased(this.star, cue.awake ? 1 : 0, cue.awake ? 1.1 : 1.6, dt); this.rune = eased(this.rune, lift > 0.12 && lift < 2.3 ? 1 : 0, 5, dt); this.flame = eased(this.flame, offer > 0.75 && offer < 3.5 ? 1 : 0, 4.5, dt);
    // Head first, eyes ahead of it: the eyes land on the visitor, the head follows as far as is comfortable.
    const open = this.state === 'vigil' ? 0 : lift >= 0 ? smooth(0.2, 1.4, lift) : 1, want = [clamp(cue.gaze, -0.95, 0.95) * open, clamp(-Math.atan2(lookY, Math.max(0.8, dist)), -0.4, 0.4) * open];
    this.gaze[0] = eased(this.gaze[0], want[0] * 0.74, 2.6, dt); this.gaze[1] = eased(this.gaze[1], want[1] * 0.6, 2.6, dt);
    if ((this.dart[2] -= dt) < 0) { const r = Math.random; this.dart[0] = (r() - 0.5) * 0.09; this.dart[1] = (r() - 0.5) * 0.05; this.dart[2] = 0.5 + r() * 2.2; }
    this.eye[0] = eased(this.eye[0], clamp(want[0] - this.gaze[0], -0.42, 0.42) + this.dart[0], 16, dt); this.eye[1] = eased(this.eye[1], clamp(want[1] - this.gaze[1], -0.22, 0.22) + this.dart[1] * (0.4 + open), 16, dt);
    const [gy, gp] = this.gaze; p.aim('neck', gp * 0.4, -gy * 0.42, 0); p.aim('head', gp * 0.6, -gy * 0.58, gy * 0.10); for (const e of ['eyeL', 'eyeR']) p.aim(e, this.eye[1], -this.eye[0]);
    // A face at rest is never quite still.
    if ((this.blink -= dt) < -0.17) this.blink = Math.random() < 0.18 ? 0.12 : 2.2 + Math.random() * 3.6; const lid = this.blink < 0 ? Math.sin(clamp(-this.blink / 0.17, 0, 1) * Math.PI) : 0;
    const syllable = cue.speaking ? Math.max(0, Math.sin(time * 17.5) * 0.6 + Math.sin(time * 9.7 + 1.2) * 0.6) : 0; this.mouth = eased(this.mouth, syllable, 18, dt); this.brow = eased(this.brow, cue.speaking ? 0.35 + 0.35 * Math.sin(time * 1.9) : 0, 3, dt);
    const f = this.face; f.set('blink', Math.max(lid, this.state === 'vigil' ? 0.36 : 0.13)); f.set('open', this.mouth * 0.75); f.set('purse', cue.speaking ? clamp(Math.sin(time * 6.1) * 0.7, 0, 1) * 0.5 : 0); f.set('frown', this.state === 'vigil' ? 0.10 : clamp(0.32 - this.brow * 0.6, 0, 1)); f.set('lift', Math.max(0, this.brow) * 0.6); f.set('smile', this.flame * 0.55 + 0.10 * this.star); f.set('squint', 0.30 * this.star);
    p.solve();
  }
}

/**
 * Loads the figure and builds her meshes. `make` is buildDusk's material factory.
 * Everything on the returned object is safe to call before the file has arrived.
 */
export function createKnight(scene, make, { x, y, z, yaw, scale = 0.955, clip }) {
  registerPeopleShaders();
  const state = { ready: false, failed: false, meshes: [], casters: [], castMaterial: null, actor: null, triangles: 0, palm: new Vector3(), flame: 0 }, drag = Vector3.Zero(), faceTex = new Texture('./textures/knight_face.jpg', scene, false, true, Texture.TRILINEAR_SAMPLINGMODE); faceTex.wrapU = faceTex.wrapV = Texture.CLAMP_ADDRESSMODE; faceTex.anisotropicFilteringLevel = 8;
  let near = [], far = [], halo = null, refreshFace = null, refreshes = [];
  const look = [];
  const material = (name, shader, options = {}) => {
    const m = make(`knight_${name}`, shader, { attributes: [...FIGURE_VTX, ...(shader === 'dkHair' ? ['flow'] : [])], uniforms: ['uPal', 'uDrag', 'uStar', 'uRune'], samplers: shader === 'dkSkin' ? ['uFace'] : [], twoSided: true, ...options });
    m.setVector3('uDrag', drag); m.setFloat('uStar', 0); m.setFloat('uRune', 0); if (shader === 'dkSkin') m.setTexture('uFace', faceTex); m.onBindObservable.add(() => m.getEffect().setFloatArray4('uPal', state.actor.pose.palette)); look.push(m); return m;
  };
  state.load = async (makeCaster) => {
    const file = await fetch('./models/knight.glb'); if (!file.ok) throw new Error(`knight.glb: ${file.status}`);
    const figure = parseFigure(await file.arrayBuffer()), actor = state.actor = new KnightActor(figure); Object.assign(actor.pose.root, { x, y, z, yaw, scale }); actor.update(0, 0, { awake: false, gaze: 0, act: null, id: 0, speaking: false });
    const gear = material('gear', 'dkGear'), hair = material('hair', 'dkHair'), skin = material('skin', 'dkSkin'), eye = material('eye', 'dkEye'), star = material('halo', 'dkHalo', { blend: Constants.ALPHA_COMBINE, depthWrite: false });
    const box = new BoundingInfo(new Vector3(x - 1.4, y - 0.3, z - 1.4), new Vector3(x + 1.4, y + 2.6, z + 1.4));
    const add = (part, m, options) => { const r = figureMesh(scene, `dusk_knight_${part}`, figure.meshes.get(part), m, options); r.mesh.setBoundingInfo(box); state.meshes.push(r.mesh); if (options) refreshFace = r.refresh; return r.mesh; };
    actor.face.apply(); near = [add('gear', gear), add('hair', hair), add('eyes', eye)]; far = [add('gear_far', gear), add('hair_far', hair)]; add('sword', gear); add('head', skin, { updatable: actor.face.out }); halo = add('halo', star); halo.alphaIndex = 6;
    state.triangles = near.reduce((n, m) => n + m.getTotalIndices() / 3, 0); const cast = makeCaster('dkCastSkin', FIGURE_VTX.slice(0, 5), clip); cast.onBindObservable.add(() => cast.getEffect().setFloatArray4('uPal', actor.pose.palette));
    state.casters = [far[0], far[1], state.meshes.find((m) => m.name === 'dusk_knight_sword'), state.meshes.find((m) => m.name === 'dusk_knight_head')]; state.castMaterial = cast; state.ready = true;
  };
  /** Per frame. Returns true while she is close enough to be drawn at all. */
  state.update = (dt, time, cue, cam, inView) => {
    if (!state.ready) return false; const a = state.actor, dx = cam.x - x, dz = cam.z - z, dist = Math.hypot(dx, dz), shown = inView && dist < 95; for (const m of state.meshes) m.setEnabled(shown); if (!shown) { state.flame = 0; return false; }
    a.update(dt, time, cue, dist, cam.y - (y + 1.70 * scale)); const close = dist < FAR; for (const m of near) m.isVisible = close; for (const m of far) m.isVisible = !close; halo.isVisible = a.star > 0.01;
    if (close && a.face.apply()) refreshFace(); for (const m of look) { m.setFloat('uStar', a.star); m.setFloat('uRune', a.rune); }
    const h = a.figure.bones[a.figure.index.get('handL')].rest, k = a.figure.bones[a.figure.index.get('middle1L')].rest; a.pose.point('handL', h[0] * 0.35 + k[0] * 0.65, h[1] * 0.35 + k[1] * 0.65, h[2] * 0.35 + k[2] * 0.65, state.palm); state.palm.y += 0.085; state.flame = a.flame; return true;
  };
  return state;
}
