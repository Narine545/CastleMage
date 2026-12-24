// The Свечница of «Алый Предел»: rules without a renderer.
//
// She has no eyes, only a sense for flame. With the torch out a pilgrim may stand beside her unharmed;
// with it lit she comes, never running, a little faster with every breath, straight through the water of
// the bowl. She does not kill. She takes the fire for one more of her candles and leaves the pilgrim at
// the feet of the knight. Give the bowl three fires and it shines by itself, and she has nothing left to seek.
import { ARCADE, arcadeCentre, DUSK, DUSK_ORIGIN, duskFloorLocal, duskTerrain, resolveDuskLocal } from '../world/duskState.js';

const OX = DUSK_ORIGIN.x, OZ = DUSK_ORIGIN.z, AX = DUSK.ARCADE_X, P = DUSK.POOL;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const turn = (a) => { const t = Math.PI * 2; return ((a + Math.PI) % t + t) % t - Math.PI; };
const ease = (v, to, rate, dt) => v + (to - v) * (1 - Math.exp(-rate * dt));

export const OFFERINGS = 3;
export const DUSK_RULES = Object.freeze({ sight: 24, reach: 1.25, notice: 1.0, take: 1.15, vigil: 0.78, chase: [1.55, 3.05], ramp: 6.5, wade: 0.62, brush: 1.35, wick: 1.7 });
/** Her round: [x, z, seconds she stands there]. */
export const VIGIL = Object.freeze([[-14.4, -108.5, 0], [-14.4, -124.0, 3.5], [-8.6, -131.0, 0], [-4.6, -113.0, 0], [0.6, -109.0, 5], [8.8, -115.0, 0], [14.6, -121.5, 4], [14.0, -128.5, 0], [6.2, -129.5, 0], [0.6, -132.6, 4.5], [-8.4, -126.2, 0], [-8.8, -103.4, 2.5]].map(Object.freeze));
/** Where she stops for good: knee-deep, facing the mourner. */
const REST = Object.freeze([1.15, -119.1]);

const wing = (x) => (x < -AX ? -1 : x > AX ? 1 : 0);
/** Next point to walk to: the arcades can only be crossed through their bays. */
export function duskSteer(x, z, tx, tz) {
  const a = wing(x), b = wing(tx); if (a === b) return [tx, tz];
  const s = a || b, line = s * AX, out = a ? -s : s;
  let best = null, cost = Infinity;
  for (let i = 0; i < ARCADE.count; i++) { const c = arcadeCentre(i), d = Math.hypot(line - x, c - z) + Math.hypot(line - tx, c - tz); if (d < cost) { cost = d; best = c; } }
  // Line up with the bay first, then walk square through it.
  return Math.abs(z - best) < 0.7 && Math.abs(x - line) < 1.9 ? [line + out * 1.7, best] : [line - out * 1.25, best];
}
export const inDuskCourt = (x, z) => z - OZ < DUSK.TERRACE.z0 + 0.3 && z - OZ > DUSK.TERRACE.z1 - 0.4 && Math.abs(x - OX) < DUSK.OUTER_X;

const KNIGHT = Object.freeze({
  first: ['Погаси огонь, прежде чем подняться по лестнице.', 'Во дворе ходит женщина со свечами. Глаз у неё нет, но пламя она слышит лучше, чем ты свои шаги.', 'Меч? Он не против неё. Я держусь за него, чтобы не лечь в траву рядом с остальными.'],
  sun: ['Солнце садится уже триста лет. Кто-то очень попросил его подождать.', 'Все, кто ушёл к замку, обещали вернуться до темноты. Темноты нет. Значит, они ещё не опоздали.', 'Мечи в траве принадлежат тем, кто устал ждать.'],
  bowl: ['Каменный человек во дворе плачет в чашу. Раньше она светила сама, и свечи были не нужны.', 'Отдай ей огонь. Трижды. Вода каждый раз будет гасить факел, а Свечница каждый раз будет слышать, как ты зажигаешь новый.', 'Воды она не боится. Она пойдёт прямо через неё.'],
  carried: ['Она принесла тебя на руках и уложила в лилии. Так бережно, что мне стало завидно.', 'Огонь она оставила себе. У неё теперь на одну свечу больше.', 'Зажжёшь снова, услышит снова. Дай ей пройти мимо, а потом поднимайся к чаше.'],
  fed: ['Я вижу свет над двором. Не красный. Триста лет я не видела другого.', 'Она погасила свечи? Сама?', 'Тогда и мне однажды можно будет опустить меч. Не сегодня. Но сегодня я впервые об этом подумал.'],
  after: ['Замок? Нет, до него не дойти. Он отступает на шаг с каждым твоим шагом.', 'Постой на балконе. Оттуда кажется, что тебя там ждут.'],
});
/** Lines about fire are said with fire on her palm. */
const GESTURE = new Map([[KNIGHT.first, ['offer', 'tell', null]], [KNIGHT.bowl, ['tell', 'offer', 'tell']], [KNIGHT.carried, ['tell', 'offer', 'tell']], [KNIGHT.fed, ['tell', null, 'tell']]]);
const BEARER = Object.freeze(['Не зажигай.', 'Я собирала огонь, чтобы им было видно дорогу, когда стемнеет. Свеча за свечой. А темнота всё не приходила.', 'Теперь вода светит сама. Мне больше не нужно ничего нести.', 'Постоим немного. Так я его лучше вижу.']);

export function createDuskEncounter() {
  const s = { mode: 'vigil', x: VIGIL[0][0], z: VIGIL[0][1], yaw: Math.PI, speed: 0, stride: 0, gait: 0, reach: 0, strike: 0, look: 0, tilt: 0, candles: 3, candleGoal: 3, wading: 0, y: DUSK.TERRACE.y, leg: 1, wait: 0, clock: 0, heat: 0, stuck: 0, seek: [0, 0] };
  const k = { awake: false, gaze: 0, act: null, id: 0, speaking: false }; let voice = null, plan = null, line = 0;
  let offerings = 0, thefts = 0, glow = 0, talk = 0, saidFed = false, carried = false, caught = false, near = false;
  const events = [], say = (e) => events.push(e);
  const pose = { knight: k, bearer: s };
  const enter = (mode) => { s.mode = mode; s.clock = 0; };

  function walk(tx, tz, speed, dt) {
    tz = clamp(tz, DUSK.TERRACE.z1 + 1.3, DUSK.TERRACE.z0 - 1.3); tx = clamp(tx, -DUSK.OUTER_X + 1, DUSK.OUTER_X - 1);
    const [wx, wz] = duskSteer(s.x, s.z, tx, tz), dx = wx - s.x, dz = wz - s.z, d = Math.hypot(dx, dz), left = Math.hypot(tx - s.x, tz - s.z);
    const deep = clamp((P.y - duskFloorLocal(s.x, s.z)) / 0.8, 0, 1); s.wading = ease(s.wading, deep, 5, dt);
    s.speed = ease(s.speed, left > 0.25 ? speed * (1 - (1 - DUSK_RULES.wade) * deep) : 0, 3.2, dt);
    if (d > 0.02 && left > 0.25) {
      s.yaw += clamp(turn(Math.atan2(dx, dz) - s.yaw), -2.6 * dt, 2.6 * dt);
      const side = s.stuck > 0.5 ? 1.1 : 0, a = Math.atan2(dx, dz) + side, step = Math.min(s.speed * dt, d);
      const [nx, nz] = resolveDuskLocal(s.x + Math.sin(a) * step, s.z + Math.cos(a) * step, s.x, s.z, { radius: 0.34, wade: true });
      const went = Math.hypot(nx - s.x, nz - s.z); s.stuck = went < step * 0.35 ? s.stuck + dt : Math.max(0, s.stuck - dt * 0.6); s.x = nx; s.z = nz;
      s.stride += went * 5.6; s.gait = ease(s.gait, clamp(s.speed / 1.4, 0, 1), 6, dt);
    } else s.gait = ease(s.gait, 0, 6, dt);
    s.y = Math.max(duskFloorLocal(s.x, s.z), P.y - 0.55);   // she stands in the bowl to her knees, whatever its depth
    return left;
  }
  const face = (x, z, rate, dt) => { s.yaw += clamp(turn(Math.atan2(x - s.x, z - s.z) - s.yaw), -rate * dt, rate * dt); };

  /** One step. `player` is { x, z } in the world; `lit` tells whether the torch burns. */
  function update(dt, player, lit) {
    const px = player.x - OX, pz = player.z - OZ, d = Math.hypot(px - s.x, pz - s.z), court = inDuskCourt(player.x, player.z);
    const fire = lit && court && d < DUSK_RULES.sight, R = DUSK_RULES; s.clock += dt;
    let reach = 0, tilt = 0, look = 0, strike = 0;
    if (s.mode === 'vigil') {
      const [x, z, stay] = VIGIL[s.leg];
      if (fire) { enter('notice'); say('notice'); }
      // Without a flame to follow she only feels that somebody is standing there.
      else if (d < R.brush) { walk(s.x, s.z, 0, dt); tilt = 1; look = clamp(turn(Math.atan2(px - s.x, pz - s.z) - s.yaw), -0.9, 0.9); if (!near) { near = true; say('brush'); } if (s.clock > 6) { s.clock = 0; s.wait = 0; } else s.wait = 1.2; }
      else {
        if (d > R.brush + 0.8) near = false;
        if (s.wait > 0) { s.wait -= dt; walk(s.x, s.z, 0, dt); reach = stay ? 0.55 : 0; look = 0.45 * Math.sin(s.clock * 0.7); if (s.wait <= 0) s.leg = (s.leg + 1) % VIGIL.length; }
        else if (walk(x, z, R.vigil, dt) < 0.4) { s.wait = Math.max(0.05, stay); s.clock = 0; }
      }
    } else if (s.mode === 'notice') {
      walk(s.x, s.z, 0, dt); face(px, pz, 3.4, dt); tilt = 1; reach = 0.4 * Math.min(1, s.clock);
      s.seek = [px, pz]; s.heat = 0; if (s.clock > R.notice) enter(fire ? 'chase' : 'seek');
    } else if (s.mode === 'chase') {
      if (fire) s.seek = [px, pz]; else enter('seek');
      s.heat = Math.min(1, s.heat + dt / R.ramp); reach = 0.75 + 0.25 * s.heat; tilt = 0.35;
      walk(s.seek[0], s.seek[1], R.chase[0] + (R.chase[1] - R.chase[0]) * s.heat, dt);
      if (fire && Math.hypot(px - s.x, pz - s.z) < R.reach) { enter('take'); say('take'); }
    } else if (s.mode === 'seek') {
      reach = 0.6; if (fire) { enter('chase'); say('notice'); }
      else if (walk(s.seek[0], s.seek[1], 1.35, dt) < 0.6 || s.clock > 14) enter('linger');
    } else if (s.mode === 'linger') {
      walk(s.x, s.z, 0, dt); reach = 0.7; look = 0.75 * Math.sin(s.clock * 1.1); tilt = 0.5;
      if (fire) { enter('chase'); say('notice'); } else if (s.clock > 4.6) { enter('vigil'); s.leg = VIGIL.reduce((b, v, i) => (Math.hypot(v[0] - s.x, v[1] - s.z) < Math.hypot(VIGIL[b][0] - s.x, VIGIL[b][1] - s.z) ? i : b), 0); s.wait = 0; }
    } else if (s.mode === 'take') {
      walk(s.x, s.z, 0, dt); face(px, pz, 6, dt); reach = 1; strike = Math.sin(Math.min(1, s.clock / R.take) * Math.PI);
      if (s.clock > R.take && !caught) { caught = true; thefts++; carried = true; s.candleGoal = Math.min(5, s.candleGoal + 1); say('mercy'); }
    } else if (s.mode === 'mourn') {
      const left = walk(...REST, 0.9, dt); near = false;
      if (left < 0.45 || s.clock > 40) { face(DUSK.MOURNER.x, DUSK.MOURNER.z, 1.2, dt); reach = 0.35; tilt = 0.3; if (s.candleGoal > 0 && s.clock > R.wick) { s.clock = 0; s.candleGoal--; say('wick'); if (!s.candleGoal) say('rest'); } } else s.clock = Math.min(s.clock, 39);
    }
    s.reach = ease(s.reach, reach, 3.4, dt); s.tilt = ease(s.tilt, tilt, 3, dt); s.look = ease(s.look, look, 2.4, dt); s.strike = ease(s.strike, strike, 9, dt);
    s.candles = ease(s.candles, s.candleGoal, 2.6, dt); if (Math.abs(s.candles - s.candleGoal) < 0.01) s.candles = s.candleGoal;
    glow = ease(glow, offerings / OFFERINGS, 0.9, dt);
    // The knight wakes when somebody comes near, keeps her eyes on them, and speaks with her free hand.
    const kx = DUSK.KNIGHT.x, kz = DUSK.KNIGHT.z, kd = Math.hypot(player.x - kx, player.z - kz), a = turn(Math.atan2(player.x - kx, player.z - kz) - DUSK.KNIGHT.yaw), open = voice?.isOpen?.() ?? false;
    k.awake = kd < (k.awake ? 11 : 8) && Math.abs(player.y === undefined ? 0 : player.y - 1.65 - duskTerrain(DUSK.KNIGHT.x - OX, DUSK.KNIGHT.z - OZ)) < 5; k.gaze = Math.abs(a) < 1.9 ? clamp(a, -1.1, 1.1) : 0;
    const said = open ? voice() : 0; k.speaking = said > 0; if (said && said !== line) { line = said; k.act = plan?.[said - 1] ?? 'tell'; k.id++; } else if (!open) line = 0;
    return pose;
  }

  const actions = [
    {
      id: 'dusk-knight', x: DUSK.KNIGHT.x, y: duskTerrain(DUSK.KNIGHT.x - OX, DUSK.KNIGHT.z - OZ) + 1.62, z: DUSK.KNIGHT.z, radius: 2.7, maxDy: 1.6, minDot: 0.78, priority: 0.2,
      prompt: () => 'ПОГОВОРИТЬ С РЫЦАРЕМ',
      activate: (ctx) => {
        let lines;
        if (offerings >= OFFERINGS) { lines = saidFed ? KNIGHT.after : KNIGHT.fed; saidFed = true; }
        else if (carried) { lines = KNIGHT.carried; carried = false; talk = Math.max(talk, 1); }
        else { lines = [KNIGHT.first, KNIGHT.sun, KNIGHT.bowl][Math.min(2, talk)]; talk = (talk + 1) % 3 || 1; }
        plan = GESTURE.get(lines) ?? null; line = 0; voice = ctx?.dialogue?.({ speaker: 'РЫЦАРЬ ЗАКАТА', lines, x: DUSK.KNIGHT.x, z: DUSK.KNIGHT.z }) ?? null; return { ok: true };
      },
    },
    {
      id: 'dusk-bowl', x: OX + P.x, y: P.y + 0.2, z: OZ + P.z, radius: 7.6, maxDy: 2.6, minDot: 0.72, minDot3D: 0.66, priority: 0.1, needsFire: true,
      isEnabled: () => offerings < OFFERINGS && s.mode !== 'take',
      prompt: () => (offerings ? `ОТДАТЬ ОГОНЬ ЧАШЕ · ${offerings} ИЗ ${OFFERINGS}` : 'ОТДАТЬ ОГОНЬ ЧАШЕ'),
      activate: (ctx) => {
        if (!ctx?.torchLit) { ctx?.toast?.('ЧАША ТЕМНА · ЕЙ НУЖЕН ЗАЖЖЁННЫЙ ФАКЕЛ'); return { ok: false }; }
        offerings++; ctx.douseTorch?.(); ctx.audio?.playDusk?.('offer');
        s.seek = [clamp(ctx.player.x - OX, -10, 10), clamp(ctx.player.z - OZ, -130, -104)];
        if (offerings === OFFERINGS) { enter('mourn'); ctx.toast?.('ЧАША СВЕТИТ САМА · СВЕЧНИЦА ОСТАНОВИЛАСЬ'); }
        else { enter('seek'); ctx.toast?.(offerings === 1 ? 'ВОДА ПРИНЯЛА ОГОНЬ И ПОГАСИЛА ФАКЕЛ' : 'ЧАША ПОЧТИ ПРОСНУЛАСЬ'); }
        return { ok: true, offerings };
      },
    },
    {
      id: 'dusk-bearer', x: OX + REST[0], y: P.y + 0.9, z: OZ + REST[1], radius: 7.8, maxDy: 2.6, minDot: 0.84, priority: 0.3,
      isEnabled: () => s.mode === 'mourn' && s.candleGoal === 0,
      prompt: () => 'ПОСТОЯТЬ СО СВЕЧНИЦЕЙ',
      activate: (ctx) => { ctx?.dialogue?.({ speaker: 'СВЕЧНИЦА', lines: BEARER, x: ctx.player?.x ?? OX, z: ctx.player?.z ?? OZ }); return { ok: true }; },
    },
  ];

  return {
    update, actions, state: s,
    get glow() { return glow; }, get offerings() { return offerings; }, get thefts() { return thefts; },
    /** True once per theft: the caller carries the pilgrim to DUSK.MERCY. */
    takeCaught() { if (!caught) return false; caught = false; s.wait = 2; s.leg = 6; [s.x, s.z] = [VIGIL[5][0], VIGIL[5][1]]; enter('vigil'); return true; },
    drain() { return events.splice(0); },
  };
}
