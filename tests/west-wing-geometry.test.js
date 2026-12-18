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

test('SW Bay 3 sealed oak doors retain their exterior cliff apron below y = 0', () => {
  const bayX = GREAT.CRYPT_XC;
  const exteriorZ = GREAT.Z_S - GREAT.WALL_T;
  const found = quads.some((quad) => {
    if (quad.material !== 'ghStone') return false;
    const b = bounds(quad);
    return near(b.minZ, exteriorZ) && near(b.maxZ, exteriorZ)
      && b.minX <= bayX && b.maxX >= bayX
      && near(b.minY, GREAT.ABYSS_Y) && near(b.maxY, 0);
  });
  assert.ok(found, 'SW Bay 3 sealed double doors lost their y = -32..0 exterior cliff skirt');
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
