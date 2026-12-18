import test from 'node:test';
import assert from 'node:assert/strict';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { getFloorHeight, getRoomPolygon, isPointInPolygon, roomVertexAO } from '../src/utils/archMath.js';
import { LORE_ENTRIES } from '../src/config.js';
import { buildHall } from '../src/world/buildHall.js';
import { buildCorridor } from '../src/world/buildCorridor.js';
import { emitScriptoriumShell } from '../src/world/buildScriptorium.js';
import { SCRIPTORIUM } from '../src/world/scriptoriumState.js';

function captureQuads(emit) {
  const quads = [];
  const builders = new Map();
  const b = new Proxy({}, {
    get(_target, key) {
      if (typeof key !== 'string') return undefined;
      if (!builders.has(key)) {
        const builder = new GeoBuilder(key, null);
        const originalAddQuad = builder.addQuad;
        builder.addQuad = function (p0, p1, p2, p3, facing, uvs, colMul) {
          quads.push({ material: key, points: [p0, p1, p2, p3], facing });
          return originalAddQuad.call(this, p0, p1, p2, p3, facing, uvs, colMul);
        };
        builders.set(key, builder);
      }
      return builders.get(key);
    },
  });
  emit(b);
  return quads.map((quad) => ({ ...quad, bounds: bounds(quad) }));
}

function bounds(quad) {
  const xs = quad.points.map((p) => p[0]);
  const ys = quad.points.map((p) => p[1]);
  const zs = quad.points.map((p) => p[2]);
  return {
    minX: Math.min(...xs), maxX: Math.max(...xs),
    minY: Math.min(...ys), maxY: Math.max(...ys),
    minZ: Math.min(...zs), maxZ: Math.max(...zs),
  };
}

const near = (a, b, epsilon = 1e-5) => Math.abs(a - b) < epsilon;
const spans = (b, axis, value) => b[`min${axis}`] <= value && b[`max${axis}`] >= value;
const hallQuads = captureQuads((b) => buildHall(b, []));
const shellQuads = captureQuads(emitScriptoriumShell);
const corridorQuads = captureQuads((b) => buildCorridor(b, [], [], []));
const portalZ = SCRIPTORIUM.portal.centerZ;

test('walkable polygon connects Hall 1, throat, and Scriptorium without opening the solid wall', () => {
  const polygon = getRoomPolygon();
  const cases = [
    [-4.0, portalZ, true, 'Hall 1'],
    [-5.75, portalZ, true, 'portal throat'],
    [-10.0, portalZ, true, 'Scriptorium'],
    [-12.5, 8.0, true, 'north-west room corner'],
    [-5.75, 7.0, false, 'solid wall north of throat'],
    [-6.0, 4.0, false, 'solid wall south of throat'],
    [-13.5, portalZ, false, 'outside west wall'],
    [0.0, 10.0, true, 'existing apse'],
  ];
  for (const [x, z, expected, label] of cases) {
    assert.equal(isPointInPolygon(x, z, polygon), expected, label);
  }
  assert.equal(getFloorHeight(-10, 8.5), 0);
  assert.equal(getFloorHeight(-5.75, portalZ), 0);
});

test('Hall 1 west wall has no full-height masonry across the walkable portal', () => {
  const crossings = hallQuads.filter((quad) => {
    const b = quad.bounds;
    return quad.material === 'ashlar'
      && near(b.minX, b.maxX) && near(b.minX, SCRIPTORIUM.portal.innerX)
      && spans(b, 'Z', portalZ)
      && b.minY < 0.01 && b.maxY > SCRIPTORIUM.portal.springY;
  });
  assert.deepEqual(crossings, [], 'a solid west-wall quad crosses the new doorway');
});

test('legacy Hall exterior wall cannot visually seal the Scriptorium portal', () => {
  const eyeY = 1.65;
  const crossings = corridorQuads.filter((quad) => {
    const b = quad.bounds;
    return quad.material === 'corrStone'
      && near(b.minX, b.maxX) && near(b.minX, SCRIPTORIUM.room.maxX)
      && spans(b, 'Z', portalZ)
      && b.minY < eyeY && b.maxY > eyeY;
  });
  assert.deepEqual(crossings, [], 'the legacy exterior quad crosses the new walkable opening');

  // The cut is local to the room attachment, not a deletion of the whole shell.
  const retained = corridorQuads.filter((quad) => quad.material === 'corrStone'
    && near(quad.bounds.minX, quad.bounds.maxX)
    && near(quad.bounds.minX, SCRIPTORIUM.room.maxX)
    && spans(quad.bounds, 'Z', portalZ));
  assert.ok(retained.some((quad) => quad.bounds.maxY <= 0.0001), 'missing below-floor exterior closure');
  assert.ok(retained.some((quad) => quad.bounds.minY > SCRIPTORIUM.room.springY), 'missing above-vault exterior closure');
});

test('portal spandrel has opposite faces for both view directions with back-face culling', () => {
  const faces = hallQuads.filter((quad) => {
    const b = quad.bounds;
    return quad.material === 'ashlar'
      && near(b.minX, b.maxX)
      && spans(b, 'Z', portalZ)
      && b.minY > SCRIPTORIUM.portal.springY - 0.05
      && b.maxY > SCRIPTORIUM.portal.springY + SCRIPTORIUM.portal.rise;
  });
  const inner = faces.find((quad) => near(quad.bounds.minX, SCRIPTORIUM.portal.innerX) && quad.facing?.[0] === 1);
  const outer = faces.find((quad) => near(quad.bounds.minX, SCRIPTORIUM.portal.innerX - 0.04) && quad.facing?.[0] === -1);
  assert.ok(inner, 'missing Hall-facing spandrel');
  assert.ok(outer, 'missing Scriptorium-facing reverse spandrel');
});

test('lower portal jambs have reverse masonry on both sides of the opening', () => {
  const p = SCRIPTORIUM.portal;
  for (const z of [p.centerZ - p.halfWidth - 0.10, p.centerZ + p.halfWidth + 0.10]) {
    const reverse = hallQuads.find((quad) => quad.material === 'ashlar'
      && near(quad.bounds.minX, quad.bounds.maxX)
      && near(quad.bounds.minX, p.innerX - 0.04)
      && quad.facing?.[0] === -1
      && quad.bounds.minY < 0.01
      && quad.bounds.maxY > p.springY
      && spans(quad.bounds, 'Z', z));
    assert.ok(reverse, `missing west-facing lower jamb at Z=${z}`);
  }
});

test('throat boxes do not emit coplanar end caps into the Hall or library walls', () => {
  const p = SCRIPTORIUM.portal;
  const endCaps = shellQuads.filter((quad) => {
    const b = quad.bounds;
    if (quad.material !== 'ashlar' || !near(b.minX, b.maxX)) return false;
    if (!near(b.minX, p.innerX) && !near(b.minX, p.outerX)) return false;
    if (b.minY < -0.0001 || b.maxY > p.springY + 0.0001) return false;
    const south = near(b.minZ, p.centerZ - p.halfWidth - 0.50) && near(b.maxZ, p.centerZ - p.halfWidth);
    const north = near(b.minZ, p.centerZ + p.halfWidth) && near(b.maxZ, p.centerZ + p.halfWidth + 0.50);
    return south || north;
  });
  assert.deepEqual(endCaps, [], 'throat end caps overlap the existing wall planes');
});

test('portal surfaces do not contain coplanar material duplicates', () => {
  const groups = new Map();
  for (const quad of shellQuads) {
    const key = quad.points.map((p) => p.map((v) => v.toFixed(5)).join(',')).sort().join('|');
    if (!groups.has(key)) groups.set(key, new Set());
    groups.get(key).add(quad.material);
  }
  for (const materials of groups.values()) {
    assert.ok(materials.size === 1, `coplanar materials share one surface: ${[...materials].join(', ')}`);
  }
});

test('the throat has a solid roof cap above the pointed soffit', () => {
  const p = SCRIPTORIUM.portal;
  const capY = p.springY + p.rise + 0.22;
  const cap = shellQuads.find((quad) => {
    const b = quad.bounds;
    return quad.material === 'soot' && near(b.minY, capY) && near(b.maxY, capY)
      && b.minX <= p.outerX && b.maxX >= p.innerX
      && b.minZ <= p.centerZ - p.halfWidth && b.maxZ >= p.centerZ + p.halfWidth;
  });
  assert.ok(cap, 'the throat can expose the sky through a roof seam');
});

test('Scriptorium barrel vault uses the continuous ashlar surface with analytic inward normals', () => {
  const barrelQuads = shellQuads.filter((quad) => quad.material === 'ashlar' && quad.facing?.[1] < -0.2
    && quad.bounds.minY >= SCRIPTORIUM.room.springY - 1e-5
    && quad.bounds.minX >= SCRIPTORIUM.room.minX - 1e-5 && quad.bounds.maxX <= SCRIPTORIUM.room.maxX + 1e-5
    && quad.bounds.minZ >= SCRIPTORIUM.room.minZ - 1e-5 && quad.bounds.maxZ <= SCRIPTORIUM.room.maxZ + 1e-5);
  assert.equal(barrelQuads.length, 384);
  const centerZ = SCRIPTORIUM.room.centerZ;
  for (const quad of barrelQuads) {
    assert.ok(quad.bounds.minY >= SCRIPTORIUM.room.springY - 1e-5);
    assert.ok(quad.bounds.minX >= SCRIPTORIUM.room.minX - 1e-5);
    assert.ok(quad.bounds.maxX <= SCRIPTORIUM.room.maxX + 1e-5);
    assert.ok(quad.bounds.minZ >= SCRIPTORIUM.room.minZ - 1e-5);
    assert.ok(quad.bounds.maxZ <= SCRIPTORIUM.room.maxZ + 1e-5);
    // Analytic radial inward normal: south haunch leans +Z, north haunch leans -Z, never constant [0,-1,0].
    const midZ = (quad.bounds.minZ + quad.bounds.maxZ) * 0.5;
    if (midZ < centerZ - 0.05) assert.ok(quad.facing[2] > 0.05, `south vault quad normal lacks +Z lean: ${quad.facing}`);
    if (midZ > centerZ + 0.05) assert.ok(quad.facing[2] < -0.05, `north vault quad normal lacks -Z lean: ${quad.facing}`);
  }
  assert.equal(shellQuads.some((quad) => quad.material === 'vaultPlain'), false);
});

test('Scriptorium has a grounded exterior shell, pitched copper roof, and recessed pierced west lancet', () => {
  const r = SCRIPTORIUM.room;
  const extMinX = r.minX - 0.50;
  const extMinZ = r.minZ - 0.50;
  const extMaxZ = r.maxZ + 0.50;
  // Exterior walls descend to the abyss floor (y = -32) on N, S, and W.
  assert.ok(shellQuads.some((q) => q.material === 'corrStone' && near(q.bounds.minZ, extMinZ) && near(q.bounds.maxZ, extMinZ) && q.bounds.minY <= -31.9), 'missing south exterior skirt');
  assert.ok(shellQuads.some((q) => q.material === 'corrStone' && near(q.bounds.minZ, extMaxZ) && near(q.bounds.maxZ, extMaxZ) && q.bounds.minY <= -31.9), 'missing north exterior skirt');
  assert.ok(shellQuads.some((q) => q.material === 'corrStone' && near(q.bounds.minX, extMinX) && near(q.bounds.maxX, extMinX) && q.bounds.minY <= -31.9), 'missing west exterior skirt');
  // NE return closes the projection north of Hall 1's keep corner (~8.615 m).
  assert.ok(shellQuads.some((q) => q.material === 'corrStone' && q.facing?.[0] === 1 && q.bounds.maxZ >= extMaxZ - 1e-4 && q.bounds.minY <= -31.9), 'missing NE exterior return cap');
  // Double-pitched exterior copper roof sits strictly above the vault apex (5.8 m).
  const roofQuads = shellQuads.filter((q) => q.material === 'obsCopper');
  assert.ok(roofQuads.length >= 2, 'missing exterior pitched roof slopes');
  assert.ok(Math.max(...roofQuads.map((q) => q.bounds.maxY)) > r.springY + r.vaultRise + 0.5, 'roof apex does not clear vault');
  // Pierced west lancet: neither interior ashlar nor exterior corrStone crosses the glazing center, and glass sits mid-wall.
  const winY = 2.4;
  assert.equal(shellQuads.some((q) => q.material === 'ashlar' && near(q.bounds.minX, r.minX) && near(q.bounds.maxX, r.minX) && spans(q.bounds, 'Z', r.centerZ) && q.bounds.minY < winY && q.bounds.maxY > winY), false, 'interior west wall blocks the lancet opening');
  assert.equal(shellQuads.some((q) => q.material === 'corrStone' && near(q.bounds.minX, extMinX) && near(q.bounds.maxX, extMinX) && spans(q.bounds, 'Z', r.centerZ) && q.bounds.minY < winY && q.bounds.maxY > winY), false, 'exterior west wall blocks the lancet opening');
  assert.ok(shellQuads.some((q) => q.material === 'glass' && near(q.bounds.minX, (r.minX + extMinX) * 0.5, 0.02) && spans(q.bounds, 'Z', r.centerZ)), 'missing mid-wall recessed west lancet glass');
});

test('Scriptorium shell floors cover both sides of the connection and keep its east opening clear', () => {
  for (const [x, z, label] of [[-10, portalZ, 'room'], [-5.75, portalZ, 'throat']]) {
    const found = shellQuads.some((quad) => quad.material === 'floor'
      && near(quad.bounds.minY, 0) && near(quad.bounds.maxY, 0)
      && spans(quad.bounds, 'X', x) && spans(quad.bounds, 'Z', z));
    assert.ok(found, `missing ${label} floor`);
  }
  const crossings = shellQuads.filter((quad) => {
    const b = quad.bounds;
    return quad.material === 'ashlar'
      && near(b.minX, b.maxX) && near(b.minX, SCRIPTORIUM.room.maxX)
      && spans(b, 'Z', portalZ)
      && b.minY < 0.01 && b.maxY > SCRIPTORIUM.portal.springY;
  });
  assert.deepEqual(crossings, [], 'the library east wall seals its own portal');
});

test('Hall 1 west mezzanine AO does not bleed into the Scriptorium, and lore metadata has no prototype placeholders', () => {
  const inside = roomVertexAO(-9.8, 3.9, 5.35);
  const deeper = roomVertexAO(-11.5, 3.9, 5.35);
  const underHallMezz = roomVertexAO(-4.5, 3.9, 5.35);
  assert.ok(inside[0] > 0.90, `Scriptorium interior unexpectedly darkened by Hall 1 mezzanine AO: ${inside}`);
  assert.deepEqual(inside, deeper);
  assert.ok(underHallMezz[0] < 0.85, `Hall 1 west mezzanine AO stopped shading under the gallery: ${underHallMezz}`);
  for (const entry of LORE_ENTRIES) {
    assert.ok(!/прототип|внешние ассеты/i.test(entry.meta), `draft meta wording left in ${entry.id}: ${entry.meta}`);
  }
});
