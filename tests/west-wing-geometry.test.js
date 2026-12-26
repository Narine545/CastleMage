import test from 'node:test';
import assert from 'node:assert/strict';
import { GeoBuilder } from '../src/utils/geoBuilder.js';
import { buildGreatHall, GREAT } from '../src/world/buildGreatHall.js';

/**
 * Build the west wing without a renderer and retain every emitted quad.
 * This catches architecture regressions that a successful Vite build cannot see.
 */
function emitWestWingQuads() {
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

  let seed = 1;
  const rng = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  buildGreatHall(b, [], [], [], rng);
  return quads;
}

const quads = emitWestWingQuads();
const EPS = 1e-6;
const near = (a, b) => Math.abs(a - b) < EPS;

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

/** A full-height facade quad crossing the centre of a walkable passage. */
function isFullHeightPassageCrossing(quad, axis, plane, cross) {
  const b = bounds(quad);
  if (b.maxY - b.minY <= 10 || !near(b.minY, GREAT.ABYSS_Y)) return false;
  if (axis === 'x') {
    return near(b.minX, b.maxX) && near(b.minX, plane) && b.minZ <= cross && b.maxZ >= cross;
  }
  return near(b.minZ, b.maxZ) && near(b.minZ, plane) && b.minX <= cross && b.maxX >= cross;
}

test('full-height exterior panels never cross the west-wing walkable passages', () => {
  const middleZ = GREAT.Z_MID;
  const cryptX = GREAT.CRYPT_XC;
  const cases = [
    ['west ascending stair doorway', 'x', GREAT.LAND_X0 + 0.62, middleZ],
    ['royal portal', 'x', GREAT.X0 + GREAT.WALL_T, middleZ],
    ['crypt entrance', 'z', GREAT.CRYPT_Z0 + GREAT.WALL_T, cryptX],
    ['upper/lower bastion joint', 'z', 16.0, cryptX],
  ];
  const failures = [];
  for (const [name, axis, plane, cross] of cases) {
    for (const quad of quads) {
      if (isFullHeightPassageCrossing(quad, axis, plane, cross)) {
        failures.push({ name, material: quad.material, bounds: bounds(quad) });
      }
    }
  }
  assert.equal(failures.length, 0, JSON.stringify(failures, null, 2));
});

test('raised window sills retain their exterior aprons', () => {
  const windowX = (GREAT.LAND_X0 + GREAT.LAND_X1) * 0.5;
  const exteriorZ = GREAT.Z_MID + GREAT.LAND_HW + 0.62;
  const sillY = GREAT.LAND_Y + 1.18;
  const found = quads.some((quad) => {
    if (quad.material !== 'ghStone') return false;
    const b = bounds(quad);
    return near(b.minZ, exteriorZ) && near(b.maxZ, exteriorZ)
      && b.minX <= windowX && b.maxX >= windowX
      && near(b.minY, GREAT.ABYSS_Y) && near(b.maxY, sillY)
      && b.maxY - b.minY > 10;
  });
  assert.ok(found, 'the raised upper-landing window lost its exterior sill apron');
});

test('the legitimate sealed top riser is still emitted', () => {
  const stepH = GREAT.LAND_Y / 12;
  const found = quads.some((quad) => {
    if (quad.material !== 'ghStone') return false;
    const b = bounds(quad);
    return near(b.minX, GREAT.STAIR_X1) && near(b.maxX, GREAT.STAIR_X1)
      && b.minZ <= GREAT.Z_MID && b.maxZ >= GREAT.Z_MID
      && near(b.maxY, GREAT.LAND_Y) && near(b.minY, GREAT.LAND_Y - stepH - 0.01);
  });
  assert.ok(found, 'the upper landing no longer has its sealed top riser');
});

test('SW Bay 3 machine portal retains its exterior cliff apron below y = 0', () => {
  const bayX = GREAT.CRYPT_XC;
  const exteriorZ = GREAT.Z_S - GREAT.WALL_T;
  const found = quads.some((quad) => {
    if (quad.material !== 'ghStone') return false;
    const b = bounds(quad);
    return near(b.minZ, exteriorZ) && near(b.maxZ, exteriorZ)
      && b.minX <= bayX && b.maxX >= bayX
      && near(b.minY, GREAT.ABYSS_Y) && near(b.maxY, 0);
  });
  assert.ok(found, 'SW Bay 3 machine portal lost its y = -32..0 exterior cliff skirt');
});

test('upper Crypt bastion closes its exterior +Z step face (y = 0.20..5.45) while keeping the lower passage open', () => {
  const cryptX = GREAT.CRYPT_XC;
  const stepCap = quads.find((quad) => {
    if (quad.material !== 'ghStone') return false;
    const b = bounds(quad);
    return near(b.minZ, 16.0) && near(b.maxZ, 16.0)
      && b.minX <= cryptX && b.maxX >= cryptX
      && near(b.minY, 0.20) && near(b.maxY, 5.45);
  });
  assert.ok(stepCap, 'missing exterior +Z cap for upper Crypt bastion step face (y = 0.20..5.45)');
  const lowerBlocking = quads.filter((quad) => {
    if (quad.material !== 'ghStone') return false;
    const b = bounds(quad);
    return near(b.minZ, 16.0) && near(b.maxZ, 16.0)
      && b.minX <= cryptX && b.maxX >= cryptX
      && b.minY < 0.19;
  });
  assert.deepEqual(lowerBlocking, [], 'a stone quad still crosses the deep Crypt passage below y = 0.20 at z = 16.0');
});

test('upper landing closes its SE/NE 0.62 m exterior corner seams and subdivides the curved east cheek', () => {
  for (const zs of [-1, 1]) {
    const extZ = GREAT.Z_MID + zs * (GREAT.LAND_HW + 0.62);
    const cornerCovered = quads.some((quad) => {
      if (quad.material !== 'ghStone') return false;
      const b = bounds(quad);
      return near(b.minZ, extZ) && near(b.maxZ, extZ)
        && b.minX <= GREAT.LAND_X0 + 0.05 && b.maxX >= GREAT.LAND_X0 + 0.61
        && b.maxY >= GREAT.LAND_SPRING + 0.20;
    });
    assert.ok(cornerCovered, `upper landing exterior corner seam open on zs=${zs} between x=${GREAT.LAND_X0} and ${GREAT.LAND_X0 + 0.62}`);
  }
  const eastCurvedCheeks = quads.filter((quad) => {
    if (quad.material !== 'ghStone') return false;
    const b = bounds(quad);
    return near(b.minX, GREAT.LAND_X0) && near(b.maxX, GREAT.LAND_X0)
      && b.minZ >= GREAT.Z_MID - GREAT.LAND_HW - 0.02
      && b.maxZ <= GREAT.Z_MID - GREAT.STAIR_HW + 0.02
      && b.maxY > GREAT.LAND_SPRING + 0.05;
  });
  assert.ok(eastCurvedCheeks.length >= 10, `expected finely subdivided east landing cheek (>=10 strips), got ${eastCurvedCheeks.length}`);
});

test('deep crypt has zero candles and zero lit lanterns, while ascent/landing keep open-caged lit lanterns', () => {
  const b = new Proxy({}, { get: (t, k) => (typeof k === 'string' ? (t[k] ??= new GeoBuilder(k, null)) : undefined) });
  const colliders = [];
  const candles = [];
  const lanterns = [];
  let seed = 1;
  const {brazierSpots}=buildGreatHall(b, colliders, candles, lanterns, () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296));
  const baskets=brazierSpots.filter(f=>f.basket);
  for(const f of baskets)assert.ok(colliders.some(c=>c.tag==='castle-brazier' && c.x===f.x && c.z===f.z));
  assert.ok(baskets.every(f=>f.x>GREAT.DAIS_X0+1 || Math.abs(f.z-GREAT.Z_MID)>GREAT.DAIS_HW+.42),'throne approach');
  assert.ok(candles.every(q=>q.x>GREAT.DAIS_X0),'no candelabrum at the footstool');
  const cryptCandles = candles.filter((c) => c.x < -30 && c.z > GREAT.CRYPT_Z0 - 0.3);
  const cryptLanterns = lanterns.filter((l) => l.lit && l.x < -30 && l.z > GREAT.CRYPT_Z0 - 0.3);
  const ascentLanterns = lanterns.filter((l) => l.lit && l.x < GREAT.STAIR_X0 && l.x > GREAT.LAND_X1);
  assert.equal(cryptCandles.length, 0, 'deep crypt must contain zero candles');
  assert.equal(cryptLanterns.length, 0, 'deep crypt hanging lanterns must be unlit');
  assert.equal(ascentLanterns.length, 3, 'west ascent + upper landing should retain 3 lit hanging lanterns');
  const gateColliders = colliders.filter((c) => c.tag === 'crypt-entrance-gate');
  assert.equal(gateColliders.length, 2, 'crypt entrance gate leaves should register 2 colliders');
});

test('Pass 16: Royal Portal and landing doorway are finished from outside (exterior archivolt + jamb shafts)', () => {
  const westOfPortalFace = (bd) => bd.minX < GREAT.X0 - GREAT.WALL_T + 0.05 && bd.maxX < GREAT.X0 - GREAT.WALL_T + 0.32;
  const portalExterior = quads.filter((q) => {
    if (q.material !== 'dressed') return false;
    const bd = bounds(q);
    return westOfPortalFace(bd) && bd.maxY > GREAT.PORTAL_SPRING
      && bd.minZ > GREAT.Z_MID - 2.3 && bd.maxZ < GREAT.Z_MID + 2.3;
  });
  assert.ok(portalExterior.length >= 6, `expected exterior Royal Portal archivolt quads, got ${portalExterior.length}`);
  const portalJambs = quads.filter((q) => {
    if (q.material !== 'dressed') return false;
    const bd = bounds(q);
    return westOfPortalFace(bd) && bd.maxY - bd.minY > 3.0
      && (Math.abs(bd.minZ - (GREAT.Z_MID - GREAT.PORTAL_HW - 0.10)) < 0.35
        || Math.abs(bd.maxZ - (GREAT.Z_MID + GREAT.PORTAL_HW + 0.10)) < 0.35);
  });
  assert.ok(portalJambs.length >= 2, `expected exterior Royal Portal jamb shafts, got ${portalJambs.length}`);
  const landingJambs = quads.filter((q) => {
    if (q.material !== 'dressed') return false;
    const bd = bounds(q);
    return bd.minX > GREAT.LAND_X0 + 0.45 && bd.maxX < GREAT.LAND_X0 + 0.85
      && bd.maxY - bd.minY > 1.4 && bd.minY > 1.9 && bd.maxY < 5.8;
  });
  assert.ok(landingJambs.length >= 2, `expected exterior landing-door jamb shafts, got ${landingJambs.length}`);
});
