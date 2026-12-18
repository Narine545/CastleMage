import { TransformNode } from '@babylonjs/core';
import { getScriptoriumVaultY, samplePointedArch } from '../utils/archMath.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import {
  buildBookStack,
  buildGothicBookcase,
  buildOpenGrimoire,
  buildTrestleTable,
} from './buildFurniture.js';
import {
  SCRIPTORIUM,
  ScriptoriumState,
  getDoorColliders,
  getDoorPoint,
  getLadderZ,
  smooth01,
} from './scriptoriumState.js';

const P = SCRIPTORIUM.portal;
const R = SCRIPTORIUM.room;
const D = SCRIPTORIUM.door;
const L = SCRIPTORIUM.ladder;
const PORTAL_MIN_Z = P.centerZ - P.halfWidth;
const PORTAL_MAX_Z = P.centerZ + P.halfWidth;

const roomVaultY = getScriptoriumVaultY;
const portalCurve = () => samplePointedArch(P.halfWidth, P.springY, P.rise, 12, 0.9)
  .map(([u, y]) => [P.centerZ + u, y]);
const archInNormal = (za, ya, zb, yb) => {
  const dz = zb - za, dy = yb - ya;
  const len = Math.hypot(dz, dy) || 1;
  return [0, -dz / len, dy / len];
};

function addFloorRect(b, minX, maxX, minZ, maxZ) {
  const nx = Math.max(1, Math.ceil((maxX - minX) / 1.15));
  const nz = Math.max(1, Math.ceil((maxZ - minZ) / 1.15));
  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const x0 = minX + (ix / nx) * (maxX - minX), x1 = minX + ((ix + 1) / nx) * (maxX - minX);
      const z0 = minZ + (iz / nz) * (maxZ - minZ), z1 = minZ + ((iz + 1) / nz) * (maxZ - minZ);
      b.floor.addQuad([x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], [0, 1, 0],
        [[x0 / 2.6, z0 / 2.6], [x1 / 2.6, z0 / 2.6], [x1 / 2.6, z1 / 2.6], [x0 / 2.6, z1 / 2.6]]);
    }
  }
}

/** Static architecture is separate so Node tests can audit it without WebGL. */
export function emitScriptoriumShell(b) {
  addFloorRect(b, R.minX, R.maxX, R.minZ, R.maxZ);
  addFloorRect(b, P.outerX, P.innerX, PORTAL_MIN_Z, PORTAL_MAX_Z);

  // Interior stone walls meet the springing line of the pointed barrel vault.
  // Emitted as inward-facing ashlar quads so the separate exterior corrStone
  // curtain walls never share a coplanar face with them.
  const ABYSS_Y = -32.0;
  const wallH = R.springY;
  const wallT = 0.50;
  const roomW = R.maxX - R.minX;
  const uvExt = 2.6;
  const extMinX = R.minX - wallT;
  const extMaxX = R.maxX;
  const extMinZ = R.minZ - wallT;
  const extMaxZ = R.maxZ + wallT;
  const extHalfD = (extMaxZ - extMinZ) * 0.5;
  const extEave = 4.65;
  const extApex = 6.75;
  const extRoofY = (z) => extEave + (extApex - extEave) * (1 - Math.abs(z - R.centerZ) / extHalfD);

  const emitSideWall = (z, facing) => {
    const nx = 6;
    for (let i = 0; i < nx; i++) {
      const x0 = R.minX + (i / nx) * roomW, x1 = R.minX + ((i + 1) / nx) * roomW;
      b.ashlar.addQuad([x0, 0, z], [x1, 0, z], [x1, wallH, z], [x0, wallH, z], facing,
        [[x0 / 2.4, 0], [x1 / 2.4, 0], [x1 / 2.4, wallH / 2.4], [x0 / 2.4, wallH / 2.4]]);
    }
  };
  emitSideWall(R.maxZ, [0, 0, -1]);
  emitSideWall(R.minZ, [0, 0, 1]);

  // West lancet dimensions (pierced through both interior ashlar and exterior corrStone).
  const wz = R.centerZ, halfW = 0.48, sill = 1.55, spring = 3.25, rise = 0.75;
  const wMinZ = wz - halfW, wMaxZ = wz + halfW;
  const glassCurve = samplePointedArch(halfW, spring, rise, 10, 0.95).map(([u, y]) => [wz + u, y]);

  const emitPiercedWestWall = (builder, x, facing, yBot, yTopFn, zMin, zMax, uvScale) => {
    const emitBand = (za, zb, b0, t0, b1, t1) => {
      if (zb - za < 1e-6 || Math.min(t0, t1) - Math.max(b0, b1) < 1e-6) return;
      builder.addQuad([x, b0, za], [x, b1, zb], [x, t1, zb], [x, t0, za], facing,
        [[za / uvScale, b0 / uvScale], [zb / uvScale, b1 / uvScale], [zb / uvScale, t1 / uvScale], [za / uvScale, t0 / uvScale]]);
    };
    const emitCheek = (a, c) => {
      const count = Math.max(1, Math.ceil((c - a) / 0.32));
      for (let i = 0; i < count; i++) {
        const za = a + (i / count) * (c - a), zb = a + ((i + 1) / count) * (c - a);
        emitBand(za, zb, yBot, yTopFn(za), yBot, yTopFn(zb));
      }
    };
    emitCheek(zMin, wMinZ);
    emitCheek(wMaxZ, zMax);
    emitBand(wMinZ, wMaxZ, yBot, sill, yBot, sill);
    for (let i = 0; i < glassCurve.length - 1; i++) {
      const [za, ya] = glassCurve[i], [zb, yb] = glassCurve[i + 1];
      emitBand(za, zb, ya, yTopFn(za), yb, yTopFn(zb));
    }
  };
  emitPiercedWestWall(b.ashlar, R.minX, [1, 0, 0], 0, roomVaultY, R.minZ, R.maxZ, 2.6);

  // East end wall: solid side pieces and a spandrel above the open portal.
  const emitEastSolid = (minZ, maxZ) => {
    const count = Math.max(1, Math.ceil((maxZ - minZ) / 0.28));
    for (let i = 0; i < count; i++) {
      const za = minZ + (i / count) * (maxZ - minZ);
      const zb = minZ + ((i + 1) / count) * (maxZ - minZ);
      const ya = roomVaultY(za), yb = roomVaultY(zb);
      b.ashlar.addQuad([R.maxX, 0, za], [R.maxX, 0, zb], [R.maxX, yb, zb], [R.maxX, ya, za], [-1, 0, 0],
        [[za / 2.6, 0], [zb / 2.6, 0], [zb / 2.6, yb / 2.6], [za / 2.6, ya / 2.6]]);
      // The Hall can see these jambs obliquely through the throat as well.
      // Give them a separate Hall-facing face instead of relying on culling.
      b.ashlar.addQuad([R.maxX + 0.012, 0, za], [R.maxX + 0.012, 0, zb], [R.maxX + 0.012, yb, zb], [R.maxX + 0.012, ya, za], [1, 0, 0],
        [[za / 2.6, 0], [zb / 2.6, 0], [zb / 2.6, yb / 2.6], [za / 2.6, ya / 2.6]]);
    }
  };
  emitEastSolid(R.minZ, PORTAL_MIN_Z);
  emitEastSolid(PORTAL_MAX_Z, R.maxZ);
  const curve = portalCurve();
  for (let i = 0; i < curve.length - 1; i++) {
    const [za, ya] = curve[i], [zb, yb] = curve[i + 1];
    const ta = roomVaultY(za), tb = roomVaultY(zb);
    // Two slightly separated faces serve the library and the throat; no z-fighting.
    b.ashlar.addQuad([R.maxX - 0.012, ya, za], [R.maxX - 0.012, yb, zb], [R.maxX - 0.012, tb, zb], [R.maxX - 0.012, ta, za], [-1, 0, 0],
      [[za / 2.6, ya / 2.6], [zb / 2.6, yb / 2.6], [zb / 2.6, tb / 2.6], [za / 2.6, ta / 2.6]]);
    b.ashlar.addQuad([R.maxX + 0.012, ya, za], [R.maxX + 0.012, yb, zb], [R.maxX + 0.012, tb, zb], [R.maxX + 0.012, ta, za], [1, 0, 0],
      [[za / 2.6, ya / 2.6], [zb / 2.6, yb / 2.6], [zb / 2.6, tb / 2.6], [za / 2.6, ta / 2.6]]);
  }

  // Throat side walls close the connection to Hall 1's thick west wall. The
  // Hall/library walls already close both X ends; emitting those end caps too
  // put large coplanar ashlar surfaces on top of each other (visible z-fighting).
  const throatWallMask = 0b110011; // keep Z faces/top/bottom; omit +X/-X ends
  b.ashlar.addBox((P.outerX + P.innerX) * 0.5, P.springY * 0.5, PORTAL_MAX_Z + 0.25, P.innerX - P.outerX, P.springY, 0.5, 0, 2.2, 0.02, throatWallMask);
  b.ashlar.addBox((P.outerX + P.innerX) * 0.5, P.springY * 0.5, PORTAL_MIN_Z - 0.25, P.innerX - P.outerX, P.springY, 0.5, 0, 2.2, 0.02, throatWallMask);

  // Real jamb reveals and the curved soffit through the 1.5 m wall. The dressed
  // veneer sits 6 mm inside the opening, never coplanar with the structural box.
  for (const [z, facing] of [[PORTAL_MIN_Z + 0.006, [0, 0, 1]], [PORTAL_MAX_Z - 0.006, [0, 0, -1]]]) {
    b.dressed.addQuad([P.outerX, 0, z], [P.innerX, 0, z], [P.innerX, P.springY, z], [P.outerX, P.springY, z], facing,
      [[0, 0], [1.5 / 2.2, 0], [1.5 / 2.2, P.springY / 2.2], [0, P.springY / 2.2]]);
  }
  for (let i = 0; i < curve.length - 1; i++) {
    const [za, ya] = curve[i], [zb, yb] = curve[i + 1];
    // One surface only: a second vaultPlain quad here caused material z-fighting.
    b.dressed.addQuad([P.outerX, ya, za], [P.innerX, ya, za], [P.innerX, yb, zb], [P.outerX, yb, zb], archInNormal(za, ya, zb, yb),
      [[0, i / 12], [1.5 / 2.2, i / 12], [1.5 / 2.2, (i + 1) / 12], [0, (i + 1) / 12]]);
  }

  // Molded archivolts on both faces, including vertical jambs.
  for (const x of [P.innerX + 0.07, P.outerX - 0.07]) {
    const pts = [[x, 0.06, PORTAL_MIN_Z], ...curve.map(([z, y]) => [x, y, z]), [x, 0.06, PORTAL_MAX_Z]];
    // Dressed stone only: a brass outline made the secret entrance conspicuous.
    b.dressed.addSweptTube(pts, 0.105, { sides: 7, uvScaleV: 1.7 });
  }

  // Pointed barrel vault over the library, with transverse stone ribs.
  const roomCurve = samplePointedArch((R.maxZ - R.minZ) * 0.5, R.springY, R.vaultRise, 16, 0.9)
    .map(([u, y]) => [R.centerZ + u, y]);
  const xStations = 12;
  for (let ix = 0; ix < xStations; ix++) {
    const x0 = R.minX + (ix / xStations) * roomW;
    const x1 = R.minX + ((ix + 1) / xStations) * roomW;
    for (let i = 0; i < roomCurve.length - 1; i++) {
      const [za, ya] = roomCurve[i], [zb, yb] = roomCurve[i + 1];
      // Controlled captures showed a blue band from the plain-vault material on
      // the shallow springing course; the established ashlar surface stays continuous.
      b.ashlar.addQuad([x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb], archInNormal(za, ya, zb, yb),
        [[ix / 4, i / 8], [(ix + 1) / 4, i / 8], [(ix + 1) / 4, (i + 1) / 8], [ix / 4, (i + 1) / 8]]);
    }
  }
  for (const x of [R.minX, -10.97, -8.73, R.maxX]) {
    b.dressed.addSweptTube(roomCurve.map(([z, y]) => [x, y - 0.045, z]), 0.095, { sides: 7, uvScaleV: 1.8 });
  }
  b.dressed.addSweptTube([[R.minX, R.springY + R.vaultRise - 0.05, R.centerZ], [R.maxX, R.springY + R.vaultRise - 0.05, R.centerZ]], 0.10, { sides: 7 });
  // Molded springing cornices cover the wall/vault joint; sloped dark seal planes
  // hug the underside of the pitched roof strictly above roomVaultY so nothing
  // protrudes outside, and a separate dark cap closes the throat roof.
  for (const z of [R.minZ + 0.07, R.maxZ - 0.07]) {
    b.dressed.addBox((R.minX + R.maxX) * 0.5, R.springY - 0.02, z, roomW + 0.12, 0.18, 0.18, 0, 1.8, 0.018);
  }
  const sealDrop = 0.12;
  const rSlopeLen0 = Math.hypot(extHalfD, extApex - extEave);
  const sNy = extHalfD / rSlopeLen0, sNz = (extApex - extEave) / rSlopeLen0;
  b.soot.addQuad([extMinX + 0.06, extEave - sealDrop, extMinZ + 0.06], [extMaxX - 0.02, extEave - sealDrop, extMinZ + 0.06],
    [extMaxX - 0.02, extApex - sealDrop, R.centerZ], [extMinX + 0.06, extApex - sealDrop, R.centerZ], [0, -sNy, sNz]);
  b.soot.addQuad([extMinX + 0.06, extApex - sealDrop, R.centerZ], [extMaxX - 0.02, extApex - sealDrop, R.centerZ],
    [extMaxX - 0.02, extEave - sealDrop, extMaxZ - 0.06], [extMinX + 0.06, extEave - sealDrop, extMaxZ - 0.06], [0, -sNy, -sNz]);
  const throatCapY = P.springY + P.rise + 0.22;
  b.soot.addQuad([P.outerX - 0.02, throatCapY, PORTAL_MIN_Z - 0.12], [P.innerX + 0.02, throatCapY, PORTAL_MIN_Z - 0.12],
    [P.innerX + 0.02, throatCapY, PORTAL_MAX_Z + 0.12], [P.outerX - 0.02, throatCapY, PORTAL_MAX_Z + 0.12], [0, -1, 0]);

  // Solid Gothic exterior wing shell (visible from Upper Landing & Great Hall),
  // grounded cleanly to ABYSS_Y = -32.0 with pitched copper roof, buttresses, and
  // a pierced west gable matching Hall 1's keep masonry.
  const extLen = extMaxX - extMinX;
  const roofMat = b.obsCopper || b.corrStone;
  b.corrStone.addQuad([extMinX, ABYSS_Y, extMinZ], [extMaxX, ABYSS_Y, extMinZ], [extMaxX, extEave, extMinZ], [extMinX, extEave, extMinZ], [0, 0, -1],
    [[0, 0], [extLen / uvExt, 0], [extLen / uvExt, 14], [0, 14]]);
  b.corrStone.addQuad([extMaxX, ABYSS_Y, extMaxZ], [extMinX, ABYSS_Y, extMaxZ], [extMinX, extEave, extMaxZ], [extMaxX, extEave, extMaxZ], [0, 0, 1],
    [[0, 0], [extLen / uvExt, 0], [extLen / uvExt, 14], [0, 14]]);
  emitPiercedWestWall(b.corrStone, extMinX, [-1, 0, 0], ABYSS_Y, extRoofY, extMinZ, extMaxZ, uvExt);
  // Hall 1's west keep wall ends at keepN (~8.615 m) where the octagonal apse begins;
  // cap the narrow eastern projection (z = R.maxZ..extMaxZ) so no vertical slit opens
  // and no quad overlaps emitEastSolid's Hall-facing reverse face (z <= R.maxZ).
  b.corrStone.addQuad([extMaxX, ABYSS_Y, R.maxZ], [extMaxX, ABYSS_Y, extMaxZ],
    [extMaxX, extRoofY(extMaxZ), extMaxZ], [extMaxX, extRoofY(R.maxZ), R.maxZ], [1, 0, 0],
    [[0, 0], [(extMaxZ - R.maxZ) / uvExt, 0], [(extMaxZ - R.maxZ) / uvExt, 14], [0, 14]]);

  // Eave cornices, stepped buttresses grounded to the abyss, and pinnacles.
  for (const [z, s] of [[extMinZ, -1], [extMaxZ, 1]]) {
    b.dressed.addBox((extMinX + extMaxX) * 0.5, extEave - 0.08, z + s * 0.10, extLen + 0.28, 0.22, 0.26, 0, 1.8, 0.02);
    // Mid-wall buttress
    b.corrStone.addBox(-10.10, (ABYSS_Y + 4.35) * 0.5, z + s * 0.30, 0.72, 4.35 - ABYSS_Y, 0.56, 0, 2.4, 0.02);
    b.dressed.addBox(-10.10, 4.42, z + s * 0.30, 0.82, 0.16, 0.66, 0, 1.6, 0.02);
    // West corner buttress + spirelet pinnacle
    b.corrStone.addBox(extMinX - 0.18, (ABYSS_Y + 4.65) * 0.5, z + s * 0.18, 0.78, 4.65 - ABYSS_Y, 0.78, 0, 2.4, 0.02);
    b.dressed.addBox(extMinX - 0.18, 4.74, z + s * 0.18, 0.90, 0.18, 0.90, 0, 1.6, 0.02);
    b.dressed.addLathe(extMinX - 0.18, 4.83, z + s * 0.18, [[0.32, 0], [0.24, 0.28], [0.14, 0.72], [0.02, 1.18]], 4, { rotY: Math.PI / 4, smooth: false, capTop: true });
  }

  // Double-pitched patinated copper roof with eaves overhang, soffit closures, and ridge crest.
  const oh = 0.18;
  const rz0 = extMinZ - oh, rz1 = extMaxZ + oh;
  const ry0 = extRoofY(rz0);
  const rx0 = extMinX - 0.16, rx1 = extMaxX + 0.02;
  const rSlopeLen = Math.hypot(R.centerZ - rz0, extApex - ry0);
  const rNz = (extApex - ry0) / rSlopeLen, rNy = (R.centerZ - rz0) / rSlopeLen;
  roofMat.addQuad([rx0, ry0, rz0], [rx1, ry0, rz0], [rx1, extApex, R.centerZ], [rx0, extApex, R.centerZ], [0, rNy, -rNz],
    [[0, 0], [extLen / 2.4, 0], [extLen / 2.4, rSlopeLen / 2.4], [0, rSlopeLen / 2.4]]);
  roofMat.addQuad([rx1, ry0, rz1], [rx0, ry0, rz1], [rx0, extApex, R.centerZ], [rx1, extApex, R.centerZ], [0, rNy, rNz],
    [[0, 0], [extLen / 2.4, 0], [extLen / 2.4, rSlopeLen / 2.4], [0, rSlopeLen / 2.4]]);
  // Underside eaves & west gable overhang soffits (offset 2 cm below roofMat to avoid coplanar faces)
  const rt = 0.025;
  b.dressed.addQuad([rx0, ry0 - rt, rz0], [rx1, ry0 - rt, rz0], [rx1, extEave - rt, extMinZ], [rx0, extEave - rt, extMinZ], [0, -1, 0]);
  b.dressed.addQuad([rx1, ry0 - rt, rz1], [rx0, ry0 - rt, rz1], [rx0, extEave - rt, extMaxZ], [rx1, extEave - rt, extMaxZ], [0, -1, 0]);
  b.dressed.addQuad([rx0, ry0 - rt, rz0], [extMinX, ry0 - rt, rz0], [extMinX, extApex - rt, R.centerZ], [rx0, extApex - rt, R.centerZ], [0, -rNy, rNz]);
  b.dressed.addQuad([extMinX, ry0 - rt, rz1], [rx0, ry0 - rt, rz1], [rx0, extApex - rt, R.centerZ], [extMinX, extApex - rt, R.centerZ], [0, -rNy, -rNz]);
  // Thin vertical eave fascia boards closing the south/north copper roof edge
  b.dressed.addQuad([rx0, ry0 - rt, rz0], [rx1, ry0 - rt, rz0], [rx1, ry0, rz0], [rx0, ry0, rz0], [0, 0, -1]);
  b.dressed.addQuad([rx1, ry0 - rt, rz1], [rx0, ry0 - rt, rz1], [rx0, ry0, rz1], [rx1, ry0, rz1], [0, 0, 1]);
  // West raking gable coping, finial, and brass ridge crest
  b.dressed.addStrut([extMinX - 0.08, ry0 + 0.04, rz0], [extMinX - 0.08, extApex + 0.08, R.centerZ], 0.11, 0.11, 6);
  b.dressed.addStrut([extMinX - 0.08, ry0 + 0.04, rz1], [extMinX - 0.08, extApex + 0.08, R.centerZ], 0.11, 0.11, 6);
  b.dressed.addLathe(extMinX - 0.08, extApex + 0.08, R.centerZ, [[0.14, 0], [0.09, 0.22], [0.16, 0.36], [0.02, 0.68]], 6, { smooth: false, capTop: true });
  b.brass.addStrut([rx0, extApex + 0.05, R.centerZ], [rx1, extApex + 0.05, R.centerZ], 0.045, 0.045, 8);

  // Narrow luminous recessed lancet piercing the 0.50 m west wall: glass at mid-wall
  // (double-sided mats.glass), real dressed-stone jambs/soffit, and zero degenerate tris.
  const wx = (R.minX + extMinX) * 0.5;
  b.dressed.addQuad([extMinX, sill, wMinZ], [R.minX, sill, wMinZ], [R.minX, spring, wMinZ], [extMinX, spring, wMinZ], [0, 0, 1],
    [[0, 0], [wallT / 1.8, 0], [wallT / 1.8, (spring - sill) / 1.8], [0, (spring - sill) / 1.8]]);
  b.dressed.addQuad([R.minX, sill, wMaxZ], [extMinX, sill, wMaxZ], [extMinX, spring, wMaxZ], [R.minX, spring, wMaxZ], [0, 0, -1],
    [[0, 0], [wallT / 1.8, 0], [wallT / 1.8, (spring - sill) / 1.8], [0, (spring - sill) / 1.8]]);
  b.glass.addQuad([wx, sill, wMinZ], [wx, sill, wMaxZ], [wx, spring, wMaxZ], [wx, spring, wMinZ], [1, 0, 0],
    [[0, 0], [1, 0], [1, 0.65], [0, 0.65]]);
  for (let i = 0; i < glassCurve.length - 1; i++) {
    const [za, ya] = glassCurve[i], [zb, yb] = glassCurve[i + 1];
    b.dressed.addQuad([extMinX, ya, za], [R.minX, ya, za], [R.minX, yb, zb], [extMinX, yb, zb], archInNormal(za, ya, zb, yb),
      [[0, i / 10], [wallT / 1.8, i / 10], [wallT / 1.8, (i + 1) / 10], [0, (i + 1) / 10]]);
    const ua = (za - wMinZ) / (halfW * 2), ub = (zb - wMinZ) / (halfW * 2);
    const va = 0.65 + 0.35 * ((ya - spring) / rise), vb = 0.65 + 0.35 * ((yb - spring) / rise);
    if (ya <= spring + 1e-5) {
      b.glass.addTri([wx, spring, za], [wx, yb, zb], [wx, spring, zb], [1, 0, 0], [[ua, 0.65], [ub, vb], [ub, 0.65]]);
    } else if (yb <= spring + 1e-5) {
      b.glass.addTri([wx, ya, za], [wx, spring, zb], [wx, spring, za], [1, 0, 0], [[ua, va], [ub, 0.65], [ua, 0.65]]);
    } else {
      b.glass.addQuad([wx, ya, za], [wx, yb, zb], [wx, spring, zb], [wx, spring, za], [1, 0, 0],
        [[ua, va], [ub, vb], [ub, 0.65], [ua, 0.65]]);
    }
  }
  // Interior archivolt & exterior hood-mould (smooth: false avoids sharp-apex miter pinch)
  for (const fx of [R.minX + 0.05, extMinX - 0.05]) {
    const framePts = [[fx, sill, wMinZ], ...glassCurve.map(([z, y]) => [fx, y, z]), [fx, sill, wMaxZ]];
    b.dressed.addSweptTube(framePts, 0.062, { sides: 6, smooth: false });
    b.dressed.addBox(fx, sill - 0.06, wz, 0.22, 0.14, halfW * 2 + 0.28, 0, 1.5, 0.018);
  }
  b.iron.addStrut([wx + 0.04, sill, wz], [wx + 0.04, spring + rise - 0.04, wz], 0.022, 0.022, 5);
  b.iron.addStrut([wx + 0.04, 2.40, wMinZ], [wx + 0.04, 2.40, wMaxZ], 0.016, 0.016, 5);
}

function localBuilders(prefix, keys) {
  const result = {};
  for (const key of keys) result[key] = new GeoBuilder(`${prefix}_${key}`, null);
  return result;
}

function compileLocal(builders, scene, mats, parent, reflectMeshes) {
  let triangles = 0, drawCalls = 0;
  for (const [key, builder] of Object.entries(builders)) {
    const mesh = builder.toMesh(scene, mats[key]);
    triangles += builder.triangleCount;
    if (!mesh) continue;
    mesh.parent = parent;
    reflectMeshes.push(mesh);
    drawCalls++;
  }
  return { triangles, drawCalls };
}

function addWritingDesk(b, x, z, rng, candleSpots, colliders) {
  buildTrestleTable(b, x, z, 1.80, 0.74, 0, 0.76);
  // Sloped copying board and a single unbound gathering, not an already-bound book.
  b.wood.addQuad([x - 0.72, 0.80, z - 0.30], [x + 0.72, 0.80, z - 0.30], [x + 0.72, 0.97, z + 0.26], [x - 0.72, 0.97, z + 0.26], [0, 1, 0]);
  b.pages.addQuad([x - 0.58, 0.815, z - 0.25], [x + 0.58, 0.815, z - 0.25], [x + 0.58, 0.982, z + 0.21], [x - 0.58, 0.982, z + 0.21], [0, 1, 0],
    [[0, 0], [1, 0], [1, 1], [0, 1]]);
  for (const sx of [-0.48, 0.48]) {
    b.brass.addLathe(x + sx, 0.82, z - 0.17, [[0.045, 0], [0.052, 0.025], [0.030, 0.09], [0.036, 0.11]], 8);
    b.wax.addSweptTube([[x + sx, 0.91, z - 0.17], [x + sx + 0.08, 1.07, z - 0.12], [x + sx + 0.17, 1.20, z - 0.08]], 0.008, { sides: 4 });
  }
  buildBookStack(b, x + 0.58, 0.78, z + 0.12, 2, rng, 0.15);
  colliders.push({ type: 'box', minX: x - 0.98, maxX: x + 0.98, minZ: z - 0.48, maxZ: z + 0.48, tag: 'scriptorium-desk' });
  candleSpots.push({ x: x - 0.68, y: 0.82, z: z + 0.18, h: 0.20, r: 0.026, halo: 0.26 });
}

/**
 * Build the hidden room, moving furniture, progression actions and local lights.
 * Static geometry enters the shared batches; only moving props get TransformNodes.
 */
export function buildScriptorium(scene, b, mats, colliders, candleSpots, rng) {
  const state = new ScriptoriumState();
  const reflectMeshes = [];
  const actions = [];
  let dynamicTriangles = 0, dynamicDrawCalls = 0;
  let boundLore = new Map();
  emitScriptoriumShell(b);

  // Split the original northern bookcase into two fixed sides and a moving centre.
  // The 15 cm recessed south pocket clears the leaf throughout its outward swing.
  const assemblyMinZ = 3.275, assemblyMaxZ = 7.425;
  const southPocketZ = D.hingeZ - D.width;
  const fixed = [
    [assemblyMinZ, southPocketZ - 0.15],
    [D.hingeZ, assemblyMaxZ],
  ];
  for (const [minZ, maxZ] of fixed) {
    const width = maxZ - minZ;
    const centerZ = (minZ + maxZ) * 0.5;
    buildGothicBookcase(b, D.centerX, centerZ, width, D.height, D.depth, Math.PI / 2, 0, rng);
    colliders.push({ type: 'box', minX: -5.2, maxX: -4.28, minZ, maxZ, tag: 'scriptorium-fixed-bookcase' });
  }
  // Fill the clearance pocket with the same book texture and shelf rhythm as
  // the ordinary cases. Every face stays at X <= -4.965, just behind the
  // leaf's minimum X (-4.96), so this dressing never enters the door sweep.
  const pocketMinZ = fixed[0][1], pocketMaxZ = southPocketZ;
  const pocketZ = (pocketMinZ + pocketMaxZ) * 0.5;
  const pocketW = pocketMaxZ - pocketMinZ;
  const pocketFaceX = D.centerX - D.depth * 0.5 - 0.005;
  b.wood.addBox(pocketFaceX - 0.075, D.height * 0.5, pocketZ,
    0.12, D.height, pocketW, 0, 1.4, 0.012);
  const shelfStart = 0.60, shelfH = D.height - shelfStart - 0.34;
  const rows = Math.max(4, Math.round(shelfH / 0.36)), rowH = shelfH / rows;
  const pocketNorthZ = pocketMaxZ - 0.012, pocketSouthZ = pocketMinZ + 0.012;
  const pocketU = (pocketNorthZ - pocketSouthZ) / (rowH * 3.85);
  b.bookshelf.addQuad(
    [pocketFaceX, shelfStart, pocketNorthZ],
    [pocketFaceX, shelfStart, pocketSouthZ],
    [pocketFaceX, shelfStart + shelfH, pocketSouthZ],
    [pocketFaceX, shelfStart + shelfH, pocketNorthZ],
    [1, 0, 0],
    [[0, 0], [pocketU, 0], [pocketU, rows * 0.25], [0, rows * 0.25]],
  );
  for (let r = 0; r <= rows; r++) {
    b.wood.addBox(pocketFaceX - 0.035, shelfStart + r * rowH, pocketZ,
      0.07, 0.044, pocketW - 0.024, 0, 1.6, 0.008);
  }
  for (const z of [pocketMinZ + 0.0125, pocketMaxZ - 0.0125]) {
    b.wood.addBox(pocketFaceX - 0.025, shelfStart + shelfH * 0.5, z,
      0.05, shelfH, 0.025, 0, 1.8, 0.015);
  }
  const railX = D.hingeX - 0.06;
  for (const [minZ, maxZ] of fixed) {
    b.brass.addStrut([railX, 3.62, minZ + 0.025], [railX, 3.62, maxZ - 0.025], 0.018, 0.018, 5);
  }

  // Moving bookcase, modelled relative to its front northern hinge. Its rail
  // section travels with the leaf instead of cutting through the open door.
  const doorPivot = new TransformNode('scriptoriumBookcasePivot', scene);
  doorPivot.position.set(D.hingeX, 0, D.hingeZ);
  const doorBuilders = localBuilders('scriptoriumDoor', ['wood', 'bookshelf', 'brass', 'leather', 'pages']);
  buildGothicBookcase(doorBuilders, D.centerX - D.hingeX, -D.width * 0.5, D.width, D.height, D.depth, Math.PI / 2, 0, rng);
  doorBuilders.brass.addStrut([railX - D.hingeX, 3.62, -D.width], [railX - D.hingeX, 3.62, 0], 0.018, 0.018, 5);

  // No rune, brass outline or other marker: closed, this must read as the same
  // ordinary bookcase run as the fixed sections on either side.

  const doorStats = compileLocal(doorBuilders, scene, mats, doorPivot, reflectMeshes);
  dynamicTriangles += doorStats.triangles; dynamicDrawCalls += doorStats.drawCalls;
  const doorColliders = getDoorColliders(0);
  colliders.push(...doorColliders);

  // Rolling ladder in local coordinates; only its Z translation changes.
  const ladderNode = new TransformNode('scriptoriumLadder', scene);
  ladderNode.position.z = L.northZ;
  const ladderBuilders = localBuilders('scriptoriumLadder', ['wood', 'brass', 'iron']);
  for (const z of [-L.railHalfWidth, L.railHalfWidth]) {
    ladderBuilders.wood.addStrut([L.bottomX, 0.11, z], [L.topX, L.height, z], 0.028, 0.026, 6);
    // Vertical brass caster wheel rolling along Z (horizontal X axle resting on y = 0).
    ladderBuilders.brass.addStrut([L.bottomX - 0.013, 0.048, z], [L.bottomX + 0.013, 0.048, z], 0.048, 0.048, 12);
    ladderBuilders.iron.addStrut([L.bottomX - 0.025, 0.048, z], [L.bottomX + 0.025, 0.048, z], 0.010, 0.010, 8);
    for (const sx of [-0.020, 0.020]) {
      ladderBuilders.brass.addBox(L.bottomX + sx, 0.078, z, 0.008, 0.076, 0.034, 0, 1.0, 0.002);
    }
    ladderBuilders.brass.addLathe(L.bottomX, 0.095, z, [[0.034, 0], [0.034, 0.055], [0.028, 0.070]], 8);
    // Top iron hook gripping the bookcase brass rolling rail (railX, y = 3.62).
    ladderBuilders.iron.addSweptTube([
      [L.topX + 0.01, L.height - 0.08, z],
      [L.topX - 0.01, 3.68, z],
      [railX - 0.01, 3.68, z],
      [railX - 0.035, 3.635, z],
      [railX - 0.028, 3.585, z],
    ], 0.012, { sides: 6, smooth: false });
  }
  for (let i = 1; i <= 10; i++) {
    const t = i / 11;
    const x = L.bottomX + (L.topX - L.bottomX) * t;
    const y = 0.03 + t * (L.height - 0.03);
    ladderBuilders.wood.addStrut([x, y, -L.railHalfWidth], [x, y, L.railHalfWidth], 0.018, 0.018, 5);
  }
  const ladderStats = compileLocal(ladderBuilders, scene, mats, ladderNode, reflectMeshes);
  dynamicTriangles += ladderStats.triangles; dynamicDrawCalls += ladderStats.drawCalls;
  const ladderCollider = { type: 'circle', x: L.bottomX, z: L.northZ, r: 0.26, tag: 'scriptorium-ladder' };
  colliders.push(ladderCollider);

  // Copper matrix on the high south shelf; visible before it is reachable.
  const matrixBuilders = localBuilders('scriptoriumMatrix', ['brass', 'iron']);
  matrixBuilders.brass.addBox(0, 0, 0, 0.38, 0.045, 0.30, 0, 0.8, 0.012);
  for (let i = 0; i < 4; i++) matrixBuilders.iron.addBox(-0.12 + i * 0.08, 0.028, 0, 0.025, 0.018, 0.20 - i * 0.025, 0, 0.5, 0.003);
  const matrixMesh = matrixBuilders.brass.toMesh(scene, mats.brass);
  const matrixDetail = matrixBuilders.iron.toMesh(scene, mats.iron);
  for (const mesh of [matrixMesh, matrixDetail]) {
    if (!mesh) continue;
    mesh.position.set(-4.10, 3.12, 3.86);
    mesh.rotation.y = Math.PI / 2;
    reflectMeshes.push(mesh);
    dynamicDrawCalls++;
  }
  dynamicTriangles += matrixBuilders.brass.triangleCount + matrixBuilders.iron.triangleCount;

  // Central catalog/reading table with a physically chained reference book.
  buildTrestleTable(b, -9.0, 5.55, 1.85, 0.95, 0, 0.78);
  buildOpenGrimoire(b, -9.0, 0.80, 5.55, 0, 0, 0.66);
  buildBookStack(b, -9.55, 0.78, 5.30, 3, rng, 0.18);
  b.iron.addSweptTube([[-9.48, 0.83, 5.30], [-9.30, 0.68, 5.12], [-9.12, 0.80, 5.18], [-9.05, 0.81, 5.35]], 0.012, { sides: 5 });
  b.brass.addLathe(-9.05, 0.78, 5.35, [[0.045, 0], [0.055, 0.018], [0.035, 0.035]], 8);
  colliders.push({ type: 'box', minX: -10.0, maxX: -8.0, minZ: 5.0, maxZ: 6.10, tag: 'scriptorium-catalog-table' });
  candleSpots.push({ x: -8.55, y: 0.80, z: 5.78, h: 0.24, r: 0.030, halo: 0.30 });

  // Two copying desks along the north wall.
  addWritingDesk(b, -11.25, 7.55, rng, candleSpots, colliders);
  addWritingDesk(b, -8.55, 7.55, rng, candleSpots, colliders);

  // Keep the inside portal and archive front open. The former pair of cases
  // here blocked the cage and made the press approach needlessly cramped.

  // Later-added common press: four posts, bed, screw, moving platen and lever.
  const press = SCRIPTORIUM.press;
  for (const sx of [-0.64, 0.64]) {
    for (const sz of [-0.40, 0.40]) {
      b.wood.addBox(press.x + sx, 1.18, press.z + sz, 0.16, 2.36, 0.16, 0, 1.4, 0.022);
      b.iron.addBox(press.x + sx, 0.10, press.z + sz, 0.24, 0.20, 0.24, 0, 1.0, 0.018);
    }
  }
  b.wood.addBox(press.x, press.topBeamBottom + 0.10, press.z, 1.52, 0.20, 1.02, 0, 1.6, 0.025);
  b.wood.addBox(press.x, 0.72, press.z, 1.42, 0.18, 0.94, 0, 1.6, 0.025);
  b.wood.addBox(press.x, 0.40, press.z, 1.10, 0.48, 0.72, 0, 1.5, 0.02);
  // The screw ends below the top beam; neither the axle nor its thread enters
  // the timber. The compact lever is coupled to the exposed screw beneath it.
  b.iron.addLathe(press.x, 1.48, press.z, [[0.055, 0], [0.055, press.screwTop - 1.48]], 10);
  const thread = Array.from({ length: 70 }, (_, i) => {
    const t = i / 69, a = t * Math.PI * 12;
    return [press.x + Math.cos(a) * 0.072, 1.50 + t * (press.screwTop - 1.50), press.z + Math.sin(a) * 0.072];
  });
  b.brass.addSweptTube(thread, 0.012, { sides: 4 });
  b.pages.addQuad([press.x - 0.46, 0.825, press.z - 0.30], [press.x + 0.46, 0.825, press.z - 0.30],
    [press.x + 0.46, 0.825, press.z + 0.30], [press.x - 0.46, 0.825, press.z + 0.30], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  colliders.push({ type: 'box', minX: press.x - 0.82, maxX: press.x + 0.82, minZ: press.z - 0.58, maxZ: press.z + 0.58, tag: 'scriptorium-press' });

  const platenNode = new TransformNode('scriptoriumPressPlaten', scene);
  platenNode.position.set(press.x, 1.45, press.z);
  const platenBuilders = localBuilders('scriptoriumPlaten', ['wood', 'iron']);
  platenBuilders.wood.addBox(0, 0, 0, 1.08, 0.16, 0.72, 0, 1.2, 0.018);
  platenBuilders.iron.addBox(0, -0.10, 0, 0.94, 0.06, 0.62, 0, 1.0, 0.012);
  const platenStats = compileLocal(platenBuilders, scene, mats, platenNode, reflectMeshes);
  dynamicTriangles += platenStats.triangles; dynamicDrawCalls += platenStats.drawCalls;

  const leverNode = new TransformNode('scriptoriumPressLever', scene);
  leverNode.position.set(press.x, 2.02, press.z);
  const leverBuilders = localBuilders('scriptoriumLever', ['brass', 'iron']);
  // A compact turning lever below the beam: no rim, axle or bearing protrudes
  // through the top timber. The vertical screw turns this lever around Y.
  leverBuilders.iron.addStrut([-0.48, 0, 0], [0.48, 0, 0], 0.026, 0.026, 6);
  for (const x of [-0.48, 0.48]) {
    leverBuilders.brass.addLathe(x, -0.07, 0, [[0.032, 0], [0.032, 0.14], [0.024, 0.16]], 8, { capTop: true });
  }
  leverBuilders.iron.addLathe(0, -0.06, 0, [[0.07, 0], [0.07, 0.12]], 8, { capTop: true });
  const leverStats = compileLocal(leverBuilders, scene, mats, leverNode, reflectMeshes);
  dynamicTriangles += leverStats.triangles; dynamicDrawCalls += leverStats.drawCalls;

  const printBuilders = localBuilders('scriptoriumPrint', ['grimoire']);
  printBuilders.grimoire.addQuad([-0.42, 0, -0.27], [0.42, 0, -0.27], [0.42, 0, 0.27], [-0.42, 0, 0.27], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const printedSheet = printBuilders.grimoire.toMesh(scene, mats.grimoire);
  if (printedSheet) {
    printedSheet.position.set(press.x, 0.84, press.z);
    printedSheet.setEnabled(false);
    reflectMeshes.push(printedSheet);
    dynamicDrawCalls++;
  }
  dynamicTriangles += printBuilders.grimoire.triangleCount;

  // Barred archive on the south wall. The front portcullis rises with the press counterweight.
  const a = SCRIPTORIUM.archive;
  for (const sx of [-a.halfWidth, a.halfWidth]) {
    b.dressed.addBox(a.x + sx, 1.28, a.frontZ, 0.20, 2.56, 0.24, 0, 1.6, 0.02);
    colliders.push({ type: 'box', minX: a.x + sx - 0.12, maxX: a.x + sx + 0.12, minZ: R.minZ, maxZ: a.frontZ + 0.12, tag: 'scriptorium-archive-side' });
    for (let z = R.minZ + 0.25; z < a.frontZ; z += 0.30) {
      b.iron.addStrut([a.x + sx, 0.10, z], [a.x + sx, 2.40, z], 0.018, 0.018, 5);
    }
  }
  b.dressed.addBox(a.x, 2.52, a.frontZ, a.halfWidth * 2 + 0.38, 0.22, 0.28, 0, 1.6, 0.02);
  b.iron.addStrut([a.x - a.halfWidth, 2.30, a.frontZ], [a.x + a.halfWidth, 2.30, a.frontZ], 0.035, 0.035, 6);
  const archiveNode = new TransformNode('scriptoriumArchivePortcullis', scene);
  archiveNode.position.set(a.x, 0, a.frontZ);
  const archiveBuilders = localBuilders('scriptoriumArchive', ['iron', 'brass']);
  for (let x = -a.halfWidth + 0.12; x <= a.halfWidth - 0.08; x += 0.24) {
    archiveBuilders.iron.addStrut([x, 0.05, 0], [x, 2.30, 0], 0.022, 0.022, 5);
    archiveBuilders.brass.addLathe(x, 0.02, 0, [[0.01, 0], [0.035, 0.05], [0.01, 0.11]], 5);
  }
  for (const y of [0.35, 1.15, 2.05]) archiveBuilders.iron.addStrut([-a.halfWidth, y, 0], [a.halfWidth, y, 0], 0.026, 0.026, 6);
  const archiveStats = compileLocal(archiveBuilders, scene, mats, archiveNode, reflectMeshes);
  dynamicTriangles += archiveStats.triangles; dynamicDrawCalls += archiveStats.drawCalls;
  const archiveCollider = { type: 'box', minX: a.x - a.halfWidth, maxX: a.x + a.halfWidth, minZ: a.frontZ - 0.09, maxZ: a.frontZ + 0.09, enabled: true, tag: 'scriptorium-archive-gate' };
  colliders.push(archiveCollider);

  // Sealed reliquary/lectern inside the cage.
  b.wood.addLathe(a.x, 0, 2.83, [[0.38, 0], [0.34, 0.10], [0.16, 0.28], [0.13, 0.72], [0.34, 0.90]], 8, { capTop: true });
  buildOpenGrimoire(b, a.x, 0.93, 2.83, 0, 0, 0.58);
  b.brass.addBox(a.x, 1.02, 2.83, 0.18, 0.08, 0.06, 0, 0.8, 0.012);
  colliders.push({ type: 'circle', x: a.x, z: 2.83, r: 0.40, tag: 'scriptorium-archive-lectern' });

  // Small wind-blown scraps. Rejection sampling keeps every sheet out of
  // furniture, stone piers, the archive and other sheets (no paper under columns).
  const scrapSpots = [];
  const scrapHitsCollider = (x, z, radius, c) => {
    if (c.enabled === false) return false;
    if (c.type === 'circle') return Math.hypot(x - c.x, z - c.z) < radius + c.r + 0.025;
    const cx = Math.max(c.minX, Math.min(c.maxX, x));
    const cz = Math.max(c.minZ, Math.min(c.maxZ, z));
    return Math.hypot(x - cx, z - cz) < radius + 0.025;
  };
  for (let attempt = 0; attempt < 600 && scrapSpots.length < 18; attempt++) {
    const x = rng.range(R.minX + 0.55, R.maxX - 0.55);
    const z = rng.range(R.minZ + 0.55, R.maxZ - 0.55);
    const w = rng.range(0.10, 0.24), h = rng.range(0.14, 0.30), rot = rng.range(0, Math.PI * 2);
    const radius = Math.hypot(w, h);
    if (Math.abs(z - P.centerZ) < 0.65 + radius && x > -10.0) continue;
    if (colliders.some((c) => scrapHitsCollider(x, z, radius, c))) continue;
    if (scrapSpots.some((s) => Math.hypot(x - s.x, z - s.z) < radius + s.radius + 0.035)) continue;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const y = 0.012 + scrapSpots.length * 0.00005;
    const pt = (lx, lz) => [x + lx * cs + lz * sn, y, z - lx * sn + lz * cs];
    b.pages.addQuad(pt(-w, -h), pt(w, -h), pt(w, h), pt(-w, h), [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    scrapSpots.push({ x, z, radius });
  }

  const lightDefs = [
    { x: -12.35, y: 3.10, z: R.centerZ, range: 8.0, r: 0.46, g: 0.64, b: 1.0, base: 2.2, fl: 0.03, sp: 1.7, phase: 1.2, intensity: 2.2 },
    { x: press.x + 0.25, y: 2.15, z: press.z + 0.35, range: 7.0, r: 1.0, g: 0.62, b: 0.28, base: 2.0, fl: 0.11, sp: 7.4, phase: 3.1, intensity: 2.0 },
    { x: a.x, y: 2.10, z: 3.05, range: 6.0, r: 0.56, g: 0.74, b: 0.68, base: 0.65, fl: 0.04, sp: 2.1, phase: 5.4, intensity: 0.65 },
  ];

  const toast = (context, message) => context.toast?.(message);
  const addAction = (descriptor) => { actions.push({ type: 'action', y: 1.20, radius: 1.75, isEnabled: () => true, ...descriptor }); };
  const toggleDoor = (context) => {
    const result = state.toggleDoor(context.player);
    if (!result.ok) {
      toast(context, 'ОТОЙДИТЕ ОТ ШКАФА · СТВОРКА НЕ ДОЛЖНА ЗАДЕТЬ ВАС');
      return result;
    }
    context.audio?.playScriptorium('bookcase');
    toast(context, result.opening ? 'ЗА ШКАФОМ ОТКРЫЛСЯ ТАЙНЫЙ ПРОХОД' : 'КНИЖНЫЙ ШКАФ ВСТАЛ НА МЕСТО');
    return result;
  };
  // Range anchors stay on the safe approaches with their original radii. The
  // visible aim follows the leaf independently, so the nearby matrix cannot
  // steal the prompt when the player is actually looking at the bookcase.
  const doorAim = () => {
    const [x, z] = getDoorPoint(state.door, D.width * 0.5);
    return { x, z };
  };
  addAction({ id: 'scriptorium-door-outside', x: -3.60, z: P.centerZ - 0.30, radius: 1.70,
    getAim: doorAim,
    prompt: () => state.doorTarget > 0.5 ? 'ЗАКРЫТЬ КНИЖНЫЙ ШКАФ' : 'СДВИНУТЬ КНИЖНЫЙ ШКАФ', activate: toggleDoor });
  addAction({ id: 'scriptorium-door-inside', x: -7.45, z: P.centerZ, radius: 1.70,
    getAim: doorAim,
    prompt: () => state.doorTarget > 0.5 ? 'ЗАКРЫТЬ ШКАФ ИЗНУТРИ' : 'ОТКРЫТЬ ШКАФ ИЗНУТРИ', activate: toggleDoor });
  addAction({ id: 'scriptorium-ladder', x: L.bottomX, z: L.northZ, radius: 1.80,
    getZ: () => getLadderZ(state.ladder),
    prompt: () => state.ladderTarget > 0.5 ? 'ВЕРНУТЬ ЛЕСТНИЦУ К СЕВЕРНОЙ ПОЛКЕ' : 'ПЕРЕСТАВИТЬ ЛЕСТНИЦУ К ЮЖНОЙ ПОЛКЕ',
    activate: (context) => {
      const result = state.toggleLadder(context.player);
      if (!result.ok) { toast(context, 'ОТОЙДИТЕ ОТ ЛЕСТНИЦЫ ПЕРЕД ПЕРЕСТАНОВКОЙ'); return result; }
      context.audio?.playScriptorium('ladder');
      toast(context, result.south ? 'ЛЕСТНИЦА ПОДКАТИЛАСЬ К ЮЖНОЙ ПОЛКЕ' : 'ЛЕСТНИЦА ВЕРНУЛАСЬ К СЕВЕРНОЙ ПОЛКЕ');
      return result;
    } });
  addAction({ id: 'scriptorium-matrix', x: -3.72, z: 3.86, radius: 1.85,
    aimX: -4.10, aimZ: 3.86,
    isEnabled: () => !state.hasMatrix,
    prompt: () => 'ВЗЯТЬ МЕДНУЮ МАТРИЦУ',
    activate: (context) => {
      const result = state.collectMatrix();
      if (!result.ok) { toast(context, 'МАТРИЦА СЛИШКОМ ВЫСОКО · ПОДКАТИТЕ ЛЕСТНИЦУ'); return result; }
      context.audio?.playScriptorium('matrix');
      toast(context, 'МЕДНАЯ МАТРИЦА ПОЛУЧЕНА · ОНА ПОДХОДИТ К ПЕЧАТНОМУ СТАНКУ');
      return result;
    } });
  addAction({ id: 'scriptorium-press', x: press.x + 0.92, z: press.z, radius: 1.65,
    prompt: () => state.hasMatrix ? 'ЗАПУСТИТЬ ПЕЧАТНЫЙ СТАНОК' : 'ОСМОТРЕТЬ ПЕЧАТНЫЙ СТАНОК',
    activate: (context) => {
      const result = state.operatePress();
      if (!result.ok) {
        if (result.reason === 'matrix-required') toast(context, 'НЕ ХВАТАЕТ МЕДНОЙ МАТРИЦЫ · ИЩИТЕ ЕЁ НА ВЕРХНЕЙ ПОЛКЕ У ВХОДА');
        return result;
      }
      context.audio?.playScriptorium('press');
      toast(context, 'СТАНОК ЗАПУЩЕН · ПРОТИВОВЕС СВЯЗАН С АРХИВОМ');
      return result;
    } });
  addAction({ id: 'scriptorium-archive-lock', x: a.x, z: a.frontZ + 0.48, radius: 1.70,
    isEnabled: () => !state.archiveUnlocked,
    prompt: () => 'ПРОВЕРИТЬ ПЕЧАТЬ АРХИВА',
    activate: (context) => { toast(context, 'РЕШЁТКА СВЯЗАНА С ПРОТИВОВЕСОМ ПЕЧАТНОГО СТАНКА'); return { ok: true }; } });

  function bindLore(interactables) {
    boundLore = new Map(interactables.map((item) => [item.id, item]));
    const sealed = boundLore.get('sealed_archive');
    if (sealed) sealed.hidden = true;
  }

  function update(dt) {
    const events = state.update(dt);
    doorPivot.rotation.y = D.openAngle * smooth01(state.door);
    const nextDoorColliders = getDoorColliders(state.door);
    for (let i = 0; i < doorColliders.length; i++) {
      doorColliders[i].x = nextDoorColliders[i].x;
      doorColliders[i].z = nextDoorColliders[i].z;
    }
    ladderNode.position.z = getLadderZ(state.ladder);
    ladderCollider.z = ladderNode.position.z;
    for (const mesh of [matrixMesh, matrixDetail]) mesh?.setEnabled(!state.hasMatrix);
    platenNode.position.y = 1.45 - state.pressPlaten * 0.48;
    leverNode.rotation.y = state.pressBusy ? -state.pressTime * 4.2 : 0;
    printedSheet?.setEnabled(state._printed || state.archiveUnlocked);
    archiveNode.position.y = smooth01(state.archive) * 2.55;
    archiveCollider.enabled = state.archive < 0.82;
    const sealed = boundLore.get('sealed_archive');
    if (sealed) sealed.hidden = state.archive < 0.82;
    lightDefs[2].base = 0.65 + smooth01(state.archive) * 2.0;
    return events;
  }

  // Initialise dynamic transforms/colliders before the first rendered frame.
  update(0);

  return {
    state,
    actions,
    lightDefs,
    bindLore,
    update,
    reflectMeshes,
    stats: { dynamicTriangles, dynamicDrawCalls },
    // Exposed for deterministic geometry/state tests and debugging.
    doorPivot,
    ladderNode,
    archiveNode,
    leverNode,
    scrapSpots,
  };
}
