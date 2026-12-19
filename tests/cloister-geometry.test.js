import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { LORE_ENTRIES } from '../src/config.js';
import { WalkController } from '../src/gameplay/controller.js';
import { getFloorHeight, getRoomPolygon, isPointInPolygon, roomVertexAO } from '../src/utils/archMath.js';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { createRng } from '../src/utils/rng.js';
import { buildCloister, computeCloisterRoofStations, CLOISTER_LEDGERS } from '../src/world/buildCloister.js';
import { CLOISTER, isPointInCloister, isPointInCloisterGarth } from '../src/world/cloisterState.js';
import { DungeonSynthAudio } from '../src/audio/dungeonSynth.js';

function makeCloisterBuilders() {
  const keys = [
    'cloisterStone', 'cloisterCarved', 'cloisterFlagstone', 'cloisterGravel', 'cloisterMoss',
    'cloisterSlate', 'cloisterTimber', 'cloisterIron', 'cloisterYew', 'cloisterHerb',
    'cloisterEpitaph', 'cloisterLedger',
    // Forbidden decoration buckets — included to assert ZERO geometry is ever added to them!
    'brass', 'obsCopper', 'wax', 'iron',
  ];
  const b = {};
  for (const k of keys) b[k] = new GeoBuilder(`test_${k}`);
  b.cloisterYew.defaultAoFn = null;
  b.cloisterHerb.defaultAoFn = null;
  return b;
}

test('Open Cloister uses strictly zero brass/copper/wax/candles and populates all 12 unique buckets', () => {
  const src = readFileSync(new URL('../src/world/buildCloister.js', import.meta.url), 'utf8');
  assert.equal(/\bb\.(brass|obsCopper|wax|iron)\b/.test(src), false, 'buildCloister must not reference brass/copper/wax/iron');
  assert.equal(/\bcandleSpots\b/.test(src), false, 'buildCloister must not spawn candles');

  const b = makeCloisterBuilders();
  const colliders = [];
  const lanternAnchors = [];
  const res = buildCloister(null, b, {}, colliders, lanternAnchors, createRng(0x7c105));

  assert.equal(b.brass.positions.length, 0);
  assert.equal(b.obsCopper.positions.length, 0);
  assert.equal(b.wax.positions.length, 0);
  assert.equal(b.iron.positions.length, 0);
  assert.equal(lanternAnchors.length, 2, 'Only NE & SW corner oil-wick lanterns should be lit');
  assert.equal(res.lightDefs.length, 6);

  for (const k of [
    'cloisterStone', 'cloisterCarved', 'cloisterFlagstone', 'cloisterGravel', 'cloisterMoss',
    'cloisterSlate', 'cloisterTimber', 'cloisterIron', 'cloisterYew', 'cloisterHerb',
    'cloisterEpitaph', 'cloisterLedger',
  ]) {
    assert.ok(b[k].indices.length > 0, `Expected non-empty geometry for ${k}`);
  }
});

test('Open Cloister room polygon is simple, CCW, non-intersecting, and stays strictly at y=0', () => {
  const poly = getRoomPolygon();
  let area2 = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % poly.length];
    area2 += ax * bz - bx * az;
  }
  assert.ok(area2 > 0, `Expected positive CCW signed area, got ${area2}`);

  const orient = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    for (let j = i + 2; j < poly.length; j++) {
      if (i === 0 && j === poly.length - 1) continue;
      const c = poly[j], d = poly[(j + 1) % poly.length];
      const o1 = orient(a, b, c), o2 = orient(a, b, d), o3 = orient(c, d, a), o4 = orient(c, d, b);
      const proper = ((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0));
      assert.equal(proper, false, `Polygon edge ${i} intersects edge ${j}`);
    }
  }

  for (const [x, z, expectedGarth] of [
    [-8.2, CLOISTER.CZ, false],
    [-10.2, CLOISTER.CZ, false],
    [CLOISTER.CX, CLOISTER.Z_N - 0.8, false],
    [CLOISTER.CX, CLOISTER.Z_S + 0.8, false],
    [CLOISTER.X_W + 0.9, CLOISTER.CZ, false],
    [CLOISTER.CX + 1.8, CLOISTER.CZ, true],
    [CLOISTER.CX, CLOISTER.CZ + 1.8, true],
  ]) {
    assert.equal(isPointInCloister(x, z), true);
    assert.equal(isPointInCloisterGarth(x, z), expectedGarth);
    assert.equal(isPointInPolygon(x, z, poly), true, `(${x},${z}) must be inside room polygon`);
    assert.equal(getFloorHeight(x, z), 0.0, `(${x},${z}) must not leak West Wing ramp height`);
  }

  // Verify neighboring West Wing ramp at z=-12.2 is unaffected
  assert.ok(getFloorHeight(-18.0, -12.2) > 1.0);
  assert.equal(isPointInCloister(-18.0, -12.2), false);

  // Verify cool slate vertex AO (no warm Great Hall shift inside Cloister at x = -18, z = -22.2)
  const [r, , bl] = roomVertexAO(-18.0, 1.0, -22.2, 0, 1, 0);
  assert.ok(bl > r, `Expected cool moonlight-slate AO inside cloister (r=${r}, b=${bl})`);
});

test('Open Cloister exterior walls clear every adjacent castle wing and skirt to y=-32', () => {
  const wt = CLOISTER.WALL_T;
  assert.ok(CLOISTER.Z_N + wt < -15.62, 'North exterior must clear Upper Landing (-15.62)');
  assert.ok(CLOISTER.Z_N + wt < -15.44, 'North exterior must clear Corridor south buttress (-15.44)');
  assert.ok(CLOISTER.X_W - wt > -23.42, 'West exterior must clear Great Hall (-23.42)');
  assert.ok(CLOISTER.X_E + wt < -7.74, 'East exterior must clear Conservatory pilaster (-7.74)');

  const b = makeCloisterBuilders();
  buildCloister(null, b, {}, [], [], createRng(0x7c105));
  let minY = Infinity;
  for (let i = 1; i < b.cloisterStone.positions.length; i += 3) {
    if (b.cloisterStone.positions[i] < minY) minY = b.cloisterStone.positions[i];
  }
  assert.ok(minY <= -31.99, `Expected exterior foundation skirts to reach y=-32, got ${minY}`);
});

test('Player can walk from Conservatory across the East throat into the Cloister and reach the well', () => {
  const b = makeCloisterBuilders();
  const colliders = [];
  buildCloister(null, b, {}, colliders, [], createRng(0x7c105));

  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const noop = () => {};
  globalThis.window = { addEventListener: noop, removeEventListener: noop };
  globalThis.document = { addEventListener: noop, removeEventListener: noop, pointerLockElement: null };
  try {
    const camera = { position: { set() {} }, rotation: { x: 0, y: 0, set() {} } };
    const canvas = { addEventListener: noop, requestPointerLock: noop };
    const ctrl = new WalkController(camera, canvas, colliders, noop);
    ctrl.enabled = true;
    ctrl.posX = -6.0;
    ctrl.posZ = CLOISTER.CZ;

    let t = 0;
    const walkUntil = (yaw, done, maxSteps = 220) => {
      for (let i = 0; i < maxSteps && !done(); i++) {
        ctrl.keys.clear();
        ctrl.yaw = yaw;
        ctrl.keys.add('KeyW');
        ctrl.update(t, 0.05);
        t += 0.05;
      }
    };
    // Step straight west (-X) from Conservatory (-6.0) toward the well (-15.4)
    walkUntil(-Math.PI / 2, () => ctrl.posX <= -14.1, 200);
    assert.ok(ctrl.posX < -13.0, `Expected player to reach central well from Conservatory, stopped at x=${ctrl.posX}`);
    assert.ok(ctrl.posX > CLOISTER.WELL_X + CLOISTER.WELL_R, 'Well collider must stop player before entering shaft');

    // Verify player can walk the full covered ambulatory centerline loop (E -> N -> W -> S) past benches & piers
    ctrl.posX = -10.12; ctrl.posZ = CLOISTER.CZ;
    walkUntil(0, () => ctrl.posZ >= -17.72); // North to North-walk centerline
    assert.ok(ctrl.posZ >= -17.80, `Expected NE corner centerline, z=${ctrl.posZ}`);
    walkUntil(-Math.PI / 2, () => ctrl.posX <= -20.68); // West along North ambulatory past both benches
    assert.ok(ctrl.posX <= -20.55, `Expected NW corner along North ambulatory, x=${ctrl.posX}`);
    walkUntil(Math.PI, () => ctrl.posZ <= -22.20); // South along West ambulatory to West memorial niche
    assert.ok(ctrl.posZ <= -22.05, `Expected player to reach West memorial niche walk, z=${ctrl.posZ}`);
    walkUntil(Math.PI, () => ctrl.posZ <= -26.68); // Continue South to SW corner centerline
    assert.ok(ctrl.posZ <= -26.55, `Expected SW corner, z=${ctrl.posZ}`);
    walkUntil(Math.PI / 2, () => ctrl.posX >= -10.20); // East along South viewing loggia back to SE corner
    assert.ok(ctrl.posX >= -10.35, `Expected SE corner along South loggia, x=${ctrl.posX}`);
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
  }
});

test('Cloister lore entries and audio zone isolation are wired', () => {
  const ids = new Set(LORE_ENTRIES.map((e) => e.id));
  assert.ok(ids.has('cloister_well'));
  assert.ok(ids.has('cloister_epitaph'));
  assert.ok(ids.has('cloister_sundial'));
  assert.equal(LORE_ENTRIES.length, 26);

  const audio = new DungeonSynthAudio();
  audio.setEnvironment(-18.0, -22.2);
  assert.ok(audio.cloisterMix > 0.99);
  assert.equal(audio.greatMix, 0);
  assert.equal(audio.consMix, 0);

  audio.setEnvironment(-3.0, -22.2);
  assert.equal(audio.cloisterMix, 0);
  assert.ok(audio.consMix > 0.99);
});

// ---------- Pass 16 regression guards ----------
// Defects from the curator review screenshots: foliage cards detached from boughs,
// coplanar throat overlaps bleeding textures, rafters ignoring bay rhythm, reused
// cross/masonry textures on the epitaph, open windows staring into foreign walls,
// crooked ledger slabs intersecting kerbs and herb cards.

function buildCloisterFixture() {
  const b = makeCloisterBuilders();
  const res = buildCloister(null, b, {}, [], [], createRng(0x7c105));
  return { b, res };
}

function builderTriangles(builder) {
  const tris = [];
  const pos = builder.positions, idx = builder.indices;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, bb = idx[i + 1] * 3, c = idx[i + 2] * 3;
    tris.push([
      [pos[a], pos[a + 1], pos[a + 2]],
      [pos[bb], pos[bb + 1], pos[bb + 2]],
      [pos[c], pos[c + 1], pos[c + 2]],
    ]);
  }
  return tris;
}

function centroid(tri) {
  return [
    (tri[0][0] + tri[1][0] + tri[2][0]) / 3,
    (tri[0][1] + tri[1][1] + tri[2][1]) / 3,
    (tri[0][2] + tri[1][2] + tri[2][2]) / 3,
  ];
}

/** Double-sided Möller–Trumbore; returns nearest positive t or Infinity. */
function raycastTriangles(tris, origin, dir) {
  let best = Infinity;
  for (const [a, b, c] of tris) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const p = [dir[1] * e2[2] - dir[2] * e2[1], dir[2] * e2[0] - dir[0] * e2[2], dir[0] * e2[1] - dir[1] * e2[0]];
    const det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
    if (Math.abs(det) < 1e-9) continue;
    const inv = 1 / det;
    const tv = [origin[0] - a[0], origin[1] - a[1], origin[2] - a[2]];
    const u = (tv[0] * p[0] + tv[1] * p[1] + tv[2] * p[2]) * inv;
    if (u < -1e-6 || u > 1 + 1e-6) continue;
    const q = [tv[1] * e1[2] - tv[2] * e1[1], tv[2] * e1[0] - tv[0] * e1[2], tv[0] * e1[1] - tv[1] * e1[0]];
    const v = (dir[0] * q[0] + dir[1] * q[1] + dir[2] * q[2]) * inv;
    if (v < -1e-6 || u + v > 1 + 1e-6) continue;
    const t = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) * inv;
    if (t > 1e-4 && t < best) best = t;
  }
  return best;
}

test('Pass 16: every yew foliage triangle is rooted on its branch (axis-span sprays)', () => {
  const { b, res } = buildCloisterFixture();
  assert.ok(res.yewBranches.length >= 27, `expected >=27 sprayed branches (3 trees x 9), got ${res.yewBranches.length}`);
  const distSeg = (p, a, c) => {
    const ab = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const denom = (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2) || 1;
    const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / denom));
    return Math.hypot(p[0] - (a[0] + ab[0] * t), p[1] - (a[1] + ab[1] * t), p[2] - (a[2] + ab[2] * t));
  };
  const tris = builderTriangles(b.cloisterYew);
  assert.ok(tris.length >= 150, `expected a full yew canopy, got ${tris.length} tris`);
  let detached = 0;
  for (const tri of tris) {
    let minD = Infinity;
    for (const v of tri) for (const [a, c] of res.yewBranches) minD = Math.min(minD, distSeg(v, a, c));
    if (minD > 0.30) detached++;
  }
  assert.equal(detached, 0, `${detached}/${tris.length} foliage tris hang off their branches`);
});

test('Pass 16: roof carpentry stations mirror the arcade (piers, bifora centers, gate axes)', () => {
  const st = computeCloisterRoofStations();
  const C = CLOISTER;
  const has = (arr, v) => arr.some((s) => Math.abs(s - v) < 1e-6);
  assert.equal(st.nsStructural.length, 7);
  assert.equal(st.ewStructural.length, 7);
  assert.equal(st.ns.length, 11, 'common rafters = 5 interior structural + 6 bay midpoints');
  assert.equal(st.ew.length, 11);
  for (const s of st.nsStructural) {
    assert.ok(has(st.nsStructural, 2 * C.CX - s), `ns structural ${s} lacks mirror about CX`);
    assert.ok(s >= C.GX_W - 1e-9 && s <= C.GX_E + 1e-9, `ns station ${s} outside arcade`);
  }
  for (const s of st.ewStructural) {
    assert.ok(has(st.ewStructural, 2 * C.CZ - s), `ew structural ${s} lacks mirror about CZ`);
    assert.ok(s >= C.GZ_S - 1e-9 && s <= C.GZ_N + 1e-9, `ew station ${s} outside arcade`);
  }
  assert.ok(has(st.nsStructural, C.CX), 'north/south gate axis station');
  assert.ok(has(st.nsStructural, C.CX - C.GATE_NS_HW - 0.19), 'west mid-pier station (tie-beam line)');
  assert.ok(has(st.nsStructural, C.CX + C.GATE_NS_HW + 0.19), 'east mid-pier station (tie-beam line)');
  assert.ok(has(st.ewStructural, C.CZ), 'east/west gate axis station');
  assert.ok(has(st.ewStructural, C.CZ - C.GATE_EW_HW - 0.19), 'south mid-pier station (tie-beam line)');
  assert.ok(has(st.ewStructural, C.CZ + C.GATE_EW_HW + 0.19), 'north mid-pier station (tie-beam line)');
  assert.equal(new Set(st.ns).size, st.ns.length, 'no duplicate rafter stations on N/S slopes');
  assert.equal(new Set(st.ew).size, st.ew.length, 'no duplicate rafter stations on E/W slopes');
  assert.deepEqual(st.ns, [...st.ns].sort((x, y) => x - y), 'ns stations ascending');
  assert.deepEqual(st.ew, [...st.ew].sort((x, y) => x - y), 'ew stations ascending');
});

test('Pass 16: East throat has zero coplanar overlaps (no duplicate skin, no buried thresholds)', () => {
  const { b } = buildCloisterFixture();
  const C = CLOISTER;
  let offenders = 0;
  for (const tri of builderTriangles(b.cloisterStone)) {
    const [cx, cy, cz] = centroid(tri);
    const onSide = Math.abs(Math.abs(cz - C.CZ) - C.THROAT_HW) < 0.02;
    if (onSide && cx > C.X_E - 0.01 && cx < C.X_E + C.WALL_T - 0.01 && cy > 0.1 && cy < 3.0) offenders++;
  }
  assert.equal(offenders, 0, 'inner throat wall must start at the jamb reveal x=-8.44, never duplicate it');
  let minY = Infinity;
  for (const tri of builderTriangles(b.cloisterCarved)) {
    const [cx, cy, cz] = centroid(tri);
    if (!(cx > C.THROAT_X0 && cx < C.THROAT_X1 && Math.abs(cz - C.CZ) < C.THROAT_HW && cy < 0.05)) continue;
    // Only broad floor-level faces matter (threshold strips); tiny colonnette cap fans
    // resting exactly on y=0 at the jambs are legitimate wall-foot geometry.
    const e1 = [tri[1][0] - tri[0][0], tri[1][1] - tri[0][1], tri[1][2] - tri[0][2]];
    const e2 = [tri[2][0] - tri[0][0], tri[2][1] - tri[0][1], tri[2][2] - tri[0][2]];
    const cxp = e1[1] * e2[2] - e1[2] * e2[1], cyp = e1[2] * e2[0] - e1[0] * e2[2], czp = e1[0] * e2[1] - e1[1] * e2[0];
    const area2 = Math.hypot(cxp, cyp, czp);
    if (area2 > 0.10) minY = Math.min(minY, cy);
  }
  assert.ok(minY > 0.004, `throat threshold geometry must sit proud of y=0 flagstones, min centroid y=${minY}`);
});

test('Pass 16: north/west/east windows are sealed blind panels; south loggia stays open', () => {
  const { b } = buildCloisterFixture();
  const C = CLOISTER;
  const allTris = [...builderTriangles(b.cloisterCarved), ...builderTriangles(b.cloisterStone)];
  const y = 2.2;
  // Panel skins sit 0.336/0.350 m behind the inner face; scan origins sit 1.2 m inside,
  // so a sealed panel signs at t ~= 1.54 while wall faces sign at 1.20 and proud trim < 1.15.
  const isPanelHit = (t) => t > 1.45 && t < 1.65;
  const nearWall = (pred) => allTris.filter((tri) => pred(...centroid(tri)));
  // Count sealed-bay clusters along a scan, bridging <=0.3 m gaps (central mullions,
  // sub-arch tubes) so one bifora still reads as ONE sealed bay.
  const countClusters = (hits) => {
    let clusters = 0, gap = Infinity;
    for (const hit of hits) {
      if (hit) { if (gap > 3) clusters++; gap = 0; } else gap++;
    }
    return clusters;
  };
  const scanHits = (tris, from, to, originAt, dir) => {
    const hits = [];
    for (let v = from; v <= to; v += 0.1) hits.push(isPanelHit(raycastTriangles(tris, originAt(v), dir)));
    return hits;
  };
  // NORTH outer wall: 3 blind twin bays, sealed from BOTH faces (Upper Landing beyond)
  const northTris = nearWall((cx, cy, cz) => cz > C.Z_N - 0.2 && cz < C.Z_N + C.WALL_T + 0.2 && cy > 0 && cy < 4.6);
  const northIn = countClusters(scanHits(northTris, C.X_W + 0.3, C.X_E - 0.3, (x) => [x, y, C.Z_N - 1.2], [0, 0, 1]));
  assert.equal(northIn, 3, `expected 3 sealed north blind bays from inside, got ${northIn}`);
  const isPanelHitOut = (t) => t > 1.30 && t < 1.55; // outer skin 0.35 m behind exterior face, origin 1.2 m outside
  const northOutHits = [];
  for (let x = C.X_W + 0.3; x <= C.X_E - 0.3; x += 0.1) {
    northOutHits.push(isPanelHitOut(raycastTriangles(northTris, [x, y, C.Z_N + C.WALL_T + 1.2], [0, 0, -1])));
  }
  assert.equal(countClusters(northOutHits), 3, 'north blind panels must also seal from outside');
  // WEST outer wall: 2 blind lancets (Great Hall bastion 1.06 m beyond; center niche excluded by depth)
  const westTris = nearWall((cx, cy, cz) => cx < C.X_W + 0.2 && cx > C.X_W - C.WALL_T - 0.2 && cy > 0 && cy < 4.6);
  const westBays = countClusters(scanHits(westTris, C.Z_S + 0.3, C.Z_N - 0.3, (z) => [C.X_W + 1.2, y, z], [-1, 0, 0]));
  assert.equal(westBays, 2, `expected 2 sealed west blind lancets, got ${westBays}`);
  // EAST outer wall: 2 blind twins flanking the open throat bay (Conservatory 0.76 m beyond)
  const eastTris = nearWall((cx, cy, cz) => cx > C.X_E - 0.2 && cx < C.X_E + C.WALL_T + 0.2 && cy > 0 && cy < 4.6);
  const eastBays = countClusters(scanHits(eastTris, C.Z_S + 0.3, C.Z_N - 0.3, (z) => [C.X_E - 1.2, y, z], [1, 0, 0]));
  assert.equal(eastBays, 2, `expected 2 sealed east blind twins (throat bay stays open), got ${eastBays}`);
  // SOUTH loggia twins remain genuinely OPEN above the abyss: zero panel hits, wide clear exits
  const southTris = nearWall((cx, cy, cz) => cz < C.Z_S + C.WALL_T + 0.2 && cz > C.Z_S - 0.2 && cy > 0 && cy < 4.6);
  let southPanelHits = 0, southOpenHits = 0;
  for (let x = C.X_W + 0.3; x <= C.X_E - 0.3; x += 0.1) {
    const t = raycastTriangles(southTris, [x, y, C.Z_S + 1.2], [0, 0, -1]);
    if (isPanelHit(t)) southPanelHits++;
    if (t === Infinity) southOpenHits++;
  }
  assert.equal(southPanelHits, 0, 'south windows must not be blind — they open to the sky');
  assert.ok(southOpenHits >= 10, `expected wide-open south lights, got ${southOpenHits} clear rays`);
});

test('Pass 16: ledger slabs are grid-aligned, clear of kerbs/paths/yews/sundial, with bespoke panels', () => {
  const { b } = buildCloisterFixture();
  const C = CLOISTER;
  assert.equal(CLOISTER_LEDGERS.length, 3);
  assert.ok(b.cloisterLedger.indices.length >= 18, 'dedicated engraved-cross ledger panels must exist');
  assert.ok(b.cloisterEpitaph.indices.length >= 6, 'bespoke epitaph-textured stele panel must exist');
  const yewSpots = [
    [C.GX_W + 1.05, C.GZ_N - 0.88],
    [C.GX_W + 1.25, C.GZ_S + 0.92],
    [C.GX_E - 1.15, C.GZ_N - 0.92],
  ];
  const sundial = [C.CX + 2.38, C.CZ - 2.12];
  const rectDist = (x, z, ex, ez, px, pz) => {
    const dx = Math.max(Math.abs(px - x) - ex, 0);
    const dz = Math.max(Math.abs(pz - z) - ez, 0);
    return Math.hypot(dx, dz);
  };
  const slabExtents = (slab) => {
    const cs = Math.abs(Math.cos(slab.rot)), sn = Math.abs(Math.sin(slab.rot));
    return [(slab.w * cs + slab.d * sn) * 0.5, (slab.w * sn + slab.d * cs) * 0.5];
  };
  for (const slab of CLOISTER_LEDGERS) {
    assert.ok(Math.abs(slab.rot) < 0.05, `slab at ${slab.x},${slab.z} must stay grid-aligned, never crooked`);
    const [ex, ez] = slabExtents(slab);
    assert.ok(slab.x - ex > C.GX_W + 0.28 && slab.x + ex < C.GX_E - 0.28, `slab ${slab.x} must sit fully inside the moss bed`);
    assert.ok(slab.z - ez > C.GZ_S + 0.28 && slab.z + ez < C.GZ_N - 0.28, `slab ${slab.z} must sit fully inside the moss bed`);
    assert.ok(Math.abs(slab.z - C.CZ) - ez > 0.78, `slab ${slab.z} must clear the cross paths/kerbs`);
    assert.ok(Math.abs(slab.x - C.CX) - ex > 0.78, `slab ${slab.x} must clear the cross paths/kerbs`);
    assert.ok(rectDist(slab.x, slab.z, ex, ez, C.WELL_X, C.WELL_Z) > C.WELL_R + 0.30, 'slab must clear the well ring');
    assert.ok(rectDist(slab.x, slab.z, ex, ez, sundial[0], sundial[1]) > 1.0, 'slab must clear the sundial');
    for (const [yx, yz] of yewSpots) {
      assert.ok(rectDist(slab.x, slab.z, ex, ez, yx, yz) > 0.45, `slab at ${slab.x},${slab.z} must clear yew at ${yx},${yz}`);
    }
  }
  // Herb cards never slice through a ledger slab (0.30 m safety margin around each rect)
  const herbTris = builderTriangles(b.cloisterHerb);
  assert.ok(herbTris.length > 0);
  for (const tri of herbTris) {
    const [cx, , cz] = centroid(tri);
    for (const slab of CLOISTER_LEDGERS) {
      const [ex, ez] = slabExtents(slab);
      assert.ok(Math.abs(cx - slab.x) > ex + 0.30 || Math.abs(cz - slab.z) > ez + 0.30,
        `herb foliage at ${cx.toFixed(2)},${cz.toFixed(2)} intersects ledger slab at ${slab.x},${slab.z}`);
    }
  }
});
