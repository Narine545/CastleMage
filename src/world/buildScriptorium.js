import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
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
  // South fixed rail + physical brass end-stop before the pier; north rail ends
  // at z = 6.55 (just before the northern dais steps begin at z ~ 6.62) with a
  // visible bumper so the ladder is physically bounded to flat stone floor.
  b.brass.addStrut([railX, 3.62, fixed[0][0] + 0.025], [railX, 3.62, fixed[0][1] - 0.025], 0.018, 0.018, 5);
  b.brass.addStrut([railX, 3.62, fixed[1][0] + 0.025], [railX, 3.62, 6.55], 0.018, 0.018, 5);
  for (const bz of [fixed[0][0] + 0.04, 6.55]) {
    b.brass.addStrut([railX - 0.06, 3.62, bz], [railX + 0.02, 3.62, bz], 0.022, 0.022, 6);
    b.iron.addBox(railX, 3.62, bz, 0.06, 0.09, 0.035, 0, 1.0, 0.004);
  }
  for (const bz of [3.55, 4.05, 6.38]) {
    b.brass.addStrut([railX - 0.08, 3.62, bz], [railX, 3.62, bz], 0.012, 0.012, 5);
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

  // Static corbelled oak & wrought-iron display shelf anchored cleanly into the
  // south fixed bookcase face (stays mounted after the copper matrix is taken).
  const M = SCRIPTORIUM.matrix;
  b.wood.addBox(-4.26, 2.84, M.z, 0.24, 0.044, 0.56, 0, 1.4, 0.008);
  b.wood.addBox(-4.155, 2.875, M.z, 0.028, 0.032, 0.56, 0, 1.2, 0.004);
  for (const bz of [M.z - 0.22, M.z + 0.22]) {
    b.iron.addBox(-4.355, 2.71, bz, 0.022, 0.24, 0.036, 0, 1.0, 0.004);
    b.iron.addSweptTube([
      [-4.35, 2.61, bz], [-4.29, 2.71, bz], [-4.22, 2.79, bz], [-4.16, 2.82, bz],
    ], 0.011, { sides: 6 });
    b.brass.addStrut([-4.37, 2.64, bz], [-4.335, 2.64, bz], 0.010, 0.010, 6);
    b.brass.addStrut([-4.37, 2.78, bz], [-4.335, 2.78, bz], 0.010, 0.010, 6);
  }

  // Reusable ornate engraved reddish-copper printing matrix (face toward +X,
  // base resting at local y = 0). Reused beneath the press platen once collected.
  const buildCopperMatrixPlate = (builders, s = 1.0) => {
    const { copper, iron } = builders;
    const cy = 0.20 * s;
    // Heavy dark wrought-iron riveted backing chase & raised outer border
    iron.addBox(0, cy, 0, 0.016 * s, 0.40 * s, 0.34 * s, 0, 1.0, 0.004 * s);
    // Rich burnished metallic copper engraved printing plate (distinct from brass/wood)
    copper.setTint(1.0, 0.90, 0.85);
    copper.addBox(0.010 * s, cy, 0, 0.016 * s, 0.35 * s, 0.29 * s, 0, 0.8, 0.004 * s);
    // Brighter polished rose-copper raised border molding & relief glyph bands
    copper.setTint(1.22, 1.06, 0.96);
    for (const dy of [-0.155, 0.155]) copper.addBox(0.020 * s, cy + dy * s, 0, 0.008 * s, 0.016 * s, 0.27 * s, 0, 0.6, 0.002 * s);
    for (const dz of [-0.125, 0.125]) copper.addBox(0.020 * s, cy, dz * s, 0.008 * s, 0.31 * s, 0.016 * s, 0, 0.6, 0.002 * s);
    // Central raised circular seal medallion with recessed dark-inked groove & 6-point star
    copper.addStrut([0.016 * s, cy, 0], [0.026 * s, cy, 0], 0.082 * s, 0.078 * s, 14);
    iron.addStrut([0.019 * s, cy, 0], [0.0275 * s, cy, 0], 0.064 * s, 0.064 * s, 12);
    copper.addStrut([0.021 * s, cy, 0], [0.030 * s, cy, 0], 0.022 * s, 0.020 * s, 8);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI;
      const dy = Math.sin(a) * 0.060 * s, dz = Math.cos(a) * 0.060 * s;
      copper.addStrut([0.027 * s, cy - dy, -dz], [0.027 * s, cy + dy, dz], 0.006 * s, 0.006 * s, 5);
    }
    // Reverse-cut copperplate script relief bars above & below the seal
    for (const [ry, len] of [[-0.125, 0.20], [-0.102, 0.15], [0.102, 0.17], [0.125, 0.21]]) {
      copper.addBox(0.021 * s, cy + ry * s, 0, 0.007 * s, 0.010 * s, len * s, 0, 0.5, 0.002 * s);
    }
    copper.resetTint();
    // Four hammered corner rivets & twin side lifting lugs
    for (const dy of [-0.17, 0.17]) {
      for (const dz of [-0.14, 0.14]) {
        iron.addStrut([-0.006 * s, cy + dy * s, dz * s], [0.023 * s, cy + dy * s, dz * s], 0.009 * s, 0.008 * s, 6);
      }
    }
    for (const dz of [-0.178, 0.178]) {
      iron.addBox(0, cy, dz * s, 0.024 * s, 0.085 * s, 0.018 * s, 0, 0.6, 0.003 * s);
    }
  };

  // Copper matrix leaning upright against the bookcase face inside the shelf cradle.
  const matrixRoot = new TransformNode('scriptoriumMatrixRoot', scene);
  matrixRoot.position.set(M.x, 2.866, M.z);
  matrixRoot.rotation.z = 0.20; // leans top (+Y) back (-X) onto the bookcase, face toward +X
  const matrixBuilders = localBuilders('scriptoriumMatrix', ['copper', 'iron']);
  buildCopperMatrixPlate(matrixBuilders, 1.0);
  const matrixStats = compileLocal(matrixBuilders, scene, mats, matrixRoot, reflectMeshes);
  dynamicTriangles += matrixStats.triangles; dynamicDrawCalls += matrixStats.drawCalls;
  const matrixMeshes = scene.meshes.filter((m) => m.name.startsWith('scriptoriumMatrix_'));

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

  // Authentic wooden Gutenberg-style common screw press (mechanically coupled:
  // the rotating iron spindle stays buried inside BOTH the platen swivel cup
  // and the head-beam brass nut throughout the entire stroke — zero detachment).
  const press = SCRIPTORIUM.press;
  for (const sx of [-0.64, 0.64]) {
    // Splayed runner foot, heavy vertical cheek, knee braces, and iron foot-shoes
    b.wood.addBox(press.x + sx, 0.07, press.z, 0.26, 0.14, 1.06, 0, 1.4, 0.016);
    b.wood.addBox(press.x + sx, 1.36, press.z, 0.18, 2.48, 0.28, 0, 1.4, 0.020);
    b.iron.addBox(press.x + sx, 0.10, press.z, 0.29, 0.16, 0.34, 0, 1.0, 0.012);
    for (const sz of [-1, 1]) {
      b.wood.addStrut([press.x + sx, 0.14, press.z + sz * 0.44], [press.x + sx, 0.62, press.z + sz * 0.12], 0.055, 0.055, 6);
      b.iron.addBox(press.x + sx, 2.30, press.z + sz * 0.15, 0.21, 0.08, 0.03, 0, 1.0, 0.004);
    }
    // Forged iron hanging tie-straps uniting head beam and cap beam
    b.iron.addBox(press.x + sx * 0.84, 2.46, press.z, 0.035, 0.56, 0.32, 0, 1.0, 0.005);
  }
  // Lower oak cabinet chest & winter (bed support beam)
  b.wood.addBox(press.x, 0.35, press.z, 1.12, 0.46, 0.62, 0, 1.5, 0.018);
  b.wood.addBox(press.x, 0.69, press.z, 1.48, 0.22, 0.78, 0, 1.6, 0.022);
  // Twin iron-shod carriage rails (ribs), oak coffin, imposing stone & parchment sheet
  for (const rx of [-0.42, 0.42]) {
    b.iron.addBox(press.x + rx, 0.83, press.z, 0.07, 0.06, 0.72, 0, 1.0, 0.008);
    // Vertical polished iron guide rods locking the platen against twisting
    b.iron.addStrut([press.x + rx, 0.88, press.z], [press.x + rx, press.headBeamBottom + 0.04, press.z], 0.020, 0.020, 8);
  }
  b.wood.addBox(press.x, 0.90, press.z, 1.04, 0.08, 0.68, 0, 1.4, 0.012);
  b.dressed.setTint(0.52, 0.54, 0.58);
  b.dressed.addBox(press.x, 0.945, press.z, 0.90, 0.022, 0.56, 0, 1.2, 0.004);
  b.dressed.resetTint();
  b.pages.addQuad([press.x - 0.41, 0.958, press.z - 0.25], [press.x + 0.41, 0.958, press.z - 0.25],
    [press.x + 0.41, 0.958, press.z + 0.25], [press.x - 0.41, 0.958, press.z + 0.25], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  // Hinged rear wooden tympan frame with parchment backing
  for (const tx of [-0.44, 0.44]) {
    b.wood.addStrut([press.x + tx, 0.94, press.z - 0.34], [press.x + tx, 1.48, press.z - 0.47], 0.026, 0.026, 6);
    b.brass.addStrut([press.x + tx - 0.04, 0.94, press.z - 0.34], [press.x + tx + 0.04, 0.94, press.z - 0.34], 0.016, 0.016, 6);
  }
  b.wood.addStrut([press.x - 0.44, 1.48, press.z - 0.47], [press.x + 0.44, 1.48, press.z - 0.47], 0.024, 0.024, 6);
  b.pages.addQuad([press.x - 0.40, 0.97, press.z - 0.345], [press.x + 0.40, 0.97, press.z - 0.345],
    [press.x + 0.40, 1.45, press.z - 0.46], [press.x - 0.40, 1.45, press.z - 0.46], [0, 0.24, 0.97], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  b.pages.addQuad([press.x + 0.40, 0.97, press.z - 0.351], [press.x - 0.40, 0.97, press.z - 0.351],
    [press.x - 0.40, 1.45, press.z - 0.466], [press.x + 0.40, 1.45, press.z - 0.466], [0, -0.24, -0.97], [[0, 0], [1, 0], [1, 1], [0, 1]]);

  // Till (intermediate guide shelf, y = 1.54..1.62) built from 4 framing boards
  // leaving a true open 0.24 x 0.24 m square collar for the sliding platen hose.
  const tillY = 1.58;
  b.wood.addBox(press.x - 0.34, tillY, press.z, 0.44, 0.08, 0.28, 0, 1.4, 0.010);
  b.wood.addBox(press.x + 0.34, tillY, press.z, 0.44, 0.08, 0.28, 0, 1.4, 0.010);
  b.wood.addBox(press.x, tillY, press.z - 0.145, 0.28, 0.08, 0.05, 0, 1.4, 0.008);
  b.wood.addBox(press.x, tillY, press.z + 0.145, 0.28, 0.08, 0.05, 0, 1.4, 0.008);

  // Head beam (houses the machined octagonal brass threaded nut) & top cap crown beam
  b.wood.addBox(press.x, (press.headBeamBottom + press.headBeamTop) * 0.5, press.z, 1.54, 0.24, 0.46, 0, 1.6, 0.022);
  b.brass.addLathe(press.x, press.headBeamBottom - 0.10, press.z, [
    [0.105, 0], [0.115, 0.06], [0.155, 0.08], [0.155, 0.12],
  ], 8, { smooth: false, capTop: true });
  b.wood.addBox(press.x, (press.capBeamBottom + press.capBeamTop) * 0.5, press.z, 1.72, 0.18, 0.54, 0, 1.6, 0.022);
  b.brass.addLathe(press.x, press.capBeamTop - 0.01, press.z, [
    [0.115, 0], [0.115, 0.04], [0.090, 0.06], [0.090, 0.10],
  ], 8, { smooth: false, capTop: true });

  // Side oak ink-ball bracket & pair of leather-and-oak dabbers (inside press collider)
  b.wood.addBox(press.x + 0.77, 1.06, press.z + 0.18, 0.14, 0.036, 0.34, 0, 1.2, 0.005);
  for (const iz of [0.10, 0.26]) {
    b.leather.addLathe(press.x + 0.77, 1.08, press.z + iz, [[0.03, 0], [0.058, 0.03], [0.052, 0.07], [0.018, 0.095]], 8, { capTop: true });
    b.wood.addStrut([press.x + 0.77, 1.16, press.z + iz], [press.x + 0.77, 1.28, press.z + iz], 0.014, 0.012, 6);
  }

  // Hanging counterweight pulley (on forged iron clevis bracket behind cap beam),
  // floor shaft collar & descending stone-and-iron counterweight
  const cwX = press.x + 0.76, cwZ = press.z - 0.34, cwPulleyY = 2.62;
  for (const dx of [-0.045, 0.045]) {
    b.iron.addBox(cwX + dx, cwPulleyY + 0.03, press.z - 0.29, 0.018, 0.09, 0.16, 0, 1.0, 0.004);
  }
  b.iron.addStrut([cwX - 0.075, cwPulleyY, cwZ], [cwX + 0.075, cwPulleyY, cwZ], 0.020, 0.020, 6);
  b.brass.addStrut([cwX - 0.02, cwPulleyY, cwZ], [cwX + 0.02, cwPulleyY, cwZ], 0.10, 0.10, 10);
  b.iron.addBox(cwX, 0.012, cwZ, 0.32, 0.024, 0.32, 0, 1.0, 0.006);
  const counterweightNode = new TransformNode('scriptoriumCounterweight', scene);
  counterweightNode.position.set(cwX, 1.16, cwZ);
  const cwBuilders = localBuilders('scriptoriumCW', ['dressed', 'iron', 'brass']);
  cwBuilders.dressed.addLathe(0, -0.22, 0, [[0.105, 0], [0.115, 0.06], [0.115, 0.38], [0.090, 0.44]], 8, { smooth: false, capTop: true });
  cwBuilders.iron.addLathe(0, -0.14, 0, [[0.122, 0], [0.122, 0.04]], 8, { smooth: false, capTop: true });
  cwBuilders.iron.addLathe(0, 0.10, 0, [[0.122, 0], [0.122, 0.04]], 8, { smooth: false, capTop: true });
  cwBuilders.brass.addStrut([0, 0.20, 0], [0, 0.28, 0], 0.022, 0.022, 6);
  const cwStats = compileLocal(cwBuilders, scene, mats, counterweightNode, reflectMeshes);
  dynamicTriangles += cwStats.triangles; dynamicDrawCalls += cwStats.drawCalls;
  const cableBuilders = localBuilders('scriptoriumCWCable', ['iron']);
  cableBuilders.iron.addStrut([0, 0, 0], [0, -1.0, 0], 0.012, 0.012, 5);
  const counterweightCable = cableBuilders.iron.toMesh(scene, mats.iron);
  if (counterweightCable) {
    counterweightCable.position.set(cwX, cwPulleyY, cwZ);
    reflectMeshes.push(counterweightCable);
    dynamicDrawCalls++;
  }
  dynamicTriangles += cableBuilders.iron.triangleCount;

  colliders.push({ type: 'box', minX: press.x - 0.82, maxX: press.x + 0.82, minZ: press.z - 0.58, maxZ: press.z + 0.58, tag: 'scriptorium-press' });

  // Non-rotating guided platen + hose sleeve + brass swivel thrust cup
  const platenNode = new TransformNode('scriptoriumPressPlaten', scene);
  platenNode.position.set(press.x, press.platenRestY, press.z);
  const platenBuilders = localBuilders('scriptoriumPlaten', ['wood', 'iron', 'brass']);
  platenBuilders.wood.addBox(0, 0, 0, 0.94, 0.12, 0.60, 0, 1.2, 0.014);
  platenBuilders.iron.addBox(0, -0.075, 0, 0.86, 0.036, 0.52, 0, 1.0, 0.008);
  for (const bx of [-0.42, 0.42]) {
    platenBuilders.brass.addLathe(bx, -0.07, 0, [[0.044, 0], [0.044, 0.14], [0.036, 0.16]], 8, { capTop: true });
    platenBuilders.iron.addBox(bx * 0.72, 0.065, 0, 0.05, 0.016, 0.58, 0, 0.8, 0.003);
  }
  // Central brass swivel thrust cup receiving the bottom toe of the rotating spindle
  platenBuilders.brass.addLathe(0, 0.058, 0, [[0.115, 0], [0.105, 0.04], [0.088, 0.075]], 10, { capTop: true });
  // Square oak-and-iron hose casing sliding straight inside the till opening
  platenBuilders.wood.addBox(0, 0.36, 0, 0.18, 0.40, 0.18, 0, 1.0, 0.010);
  platenBuilders.iron.addBox(0, 0.18, 0, 0.20, 0.04, 0.20, 0, 0.8, 0.005);
  platenBuilders.iron.addBox(0, 0.54, 0, 0.20, 0.04, 0.20, 0, 0.8, 0.005);
  for (const hx of [-1, 1]) {
    for (const hz of [-1, 1]) {
      platenBuilders.iron.addStrut([hx * 0.26, 0.06, hz * 0.16], [hx * 0.09, 0.20, hz * 0.09], 0.012, 0.012, 5);
    }
  }
  const platenStats = compileLocal(platenBuilders, scene, mats, platenNode, reflectMeshes);
  dynamicTriangles += platenStats.triangles; dynamicDrawCalls += platenStats.drawCalls;

  // Mounted copy of the copper matrix bolted face-down beneath the platen once collected
  const mountedMatrixRoot = new TransformNode('scriptoriumMountedMatrix', scene);
  mountedMatrixRoot.parent = platenNode;
  mountedMatrixRoot.position.set(-0.18, -0.098, 0);
  mountedMatrixRoot.rotation.z = -Math.PI / 2;
  const mountedBuilders = localBuilders('scriptoriumMountedMatrix', ['copper', 'iron']);
  buildCopperMatrixPlate(mountedBuilders, 0.90);
  const mountedStats = compileLocal(mountedBuilders, scene, mats, mountedMatrixRoot, reflectMeshes);
  dynamicTriangles += mountedStats.triangles; dynamicDrawCalls += mountedStats.drawCalls;
  const mountedMatrixMeshes = scene.meshes.filter((m) => m.name.startsWith('scriptoriumMountedMatrix_'));

  // Rigid rotating threaded spindle + press bar: translates IDENTICALLY with
  // platenNode and swings +/-53 deg strictly across the open front (+Z) face.
  const spindleNode = new TransformNode('scriptoriumPressSpindle', scene);
  spindleNode.position.set(press.x, press.platenRestY, press.z);
  const spindleBuilders = localBuilders('scriptoriumSpindle', ['iron', 'brass', 'wood']);
  spindleBuilders.iron.addLathe(0, 0.09, 0, [[0.056, 0], [0.056, 1.66]], 10, { capTop: true });
  spindleBuilders.brass.addLathe(0, 1.74, 0, [[0.068, 0], [0.072, 0.04], [0.036, 0.09], [0.012, 0.12]], 8, { capTop: true });
  const thread = Array.from({ length: 96 }, (_, i) => {
    const t = i / 95, a = t * Math.PI * 19;
    return [Math.cos(a) * 0.068, 0.72 + t * 0.92, Math.sin(a) * 0.068];
  });
  spindleBuilders.brass.addSweptTube(thread, 0.011, { sides: 4 });
  // Hexagonal lever boss (y_local = 0.62 -> always between till 1.62 and head nut 2.08)
  spindleBuilders.iron.addLathe(0, 0.56, 0, [[0.088, 0], [0.088, 0.12]], 6, { smooth: false, capTop: true });
  // Single authentic curved press bar toward +Z with turned oak grip & short rear counterweight
  spindleBuilders.iron.addSweptTube([[0, 0.62, 0.06], [0, 0.62, 0.24], [0.04, 0.60, 0.36]], 0.020, { sides: 6 });
  spindleBuilders.wood.addStrut([0.04, 0.60, 0.36], [0.06, 0.58, 0.52], 0.028, 0.032, 8);
  spindleBuilders.brass.addStrut([0.06, 0.58, 0.51], [0.066, 0.576, 0.55], 0.034, 0.022, 8);
  spindleBuilders.iron.addStrut([0, 0.62, -0.06], [0, 0.62, -0.20], 0.018, 0.018, 6);
  spindleBuilders.brass.addLathe(0, 0.565, -0.21, [[0.025, 0], [0.055, 0.055], [0.025, 0.11]], 8, { capTop: true });
  const spindleStats = compileLocal(spindleBuilders, scene, mats, spindleNode, reflectMeshes);
  dynamicTriangles += spindleStats.triangles; dynamicDrawCalls += spindleStats.drawCalls;
  const leverNode = spindleNode;

  const printBuilders = localBuilders('scriptoriumPrint', ['grimoire']);
  printBuilders.grimoire.addQuad([-0.38, 0, -0.23], [0.38, 0, -0.23], [0.38, 0, 0.23], [-0.38, 0, 0.23], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const printedSheet = printBuilders.grimoire.toMesh(scene, mats.grimoire);
  if (printedSheet) {
    printedSheet.position.set(press.x, 0.964, press.z);
    printedSheet.setEnabled(false);
    reflectMeshes.push(printedSheet);
    dynamicDrawCalls++;
  }
  dynamicTriangles += printBuilders.grimoire.triangleCount;

  // Flush riveted iron floor conduit linking press counterweight to archive winch.
  const a = SCRIPTORIUM.archive;
  const conduitX0 = cwX, conduitX1 = a.x - a.halfWidth - 0.20;
  b.iron.addBox((conduitX0 + conduitX1) * 0.5, 0.009, a.frontZ, Math.abs(conduitX1 - conduitX0), 0.018, 0.14, 0, 1.8, 0.004);
  b.brass.addStrut([conduitX0, 0.020, a.frontZ], [conduitX1, 0.020, a.frontZ], 0.010, 0.010, 5);

  // Monumental fully-enclosed Gothic stone-and-iron Sealed Archive Vault.
  // Solid dwarf walls, 4 profiled corner piers, framed X-braced side grilles,
  // full stone roof canopy with iron cresting (no open top!), and a front
  // portcullis that retracts DOWNWARD flush into a riveted floor slot.
  const cageDepth = a.frontZ - R.minZ;
  const cageMidZ = (R.minZ + a.frontZ) * 0.5;
  for (const sx of [-a.halfWidth, a.halfWidth]) {
    const px = a.x + sx;
    const inS = -Math.sign(sx);
    // Solid dressed-stone dwarf wall + molded coping sill
    b.dressed.addBox(px, 0.26, cageMidZ, 0.26, 0.52, cageDepth, 0, 1.8, 0.016);
    b.dressed.addBox(px, 0.56, cageMidZ, 0.34, 0.08, cageDepth + 0.06, 0, 1.6, 0.010);
    // Front corner pier (stepped base, chamfered shaft, iron band, capital, inner guide channel)
    b.dressed.addBox(px, 0.16, a.frontZ, 0.42, 0.32, 0.44, 0, 1.6, 0.018);
    b.dressed.addBox(px, 1.38, a.frontZ, 0.28, 2.24, 0.30, 0, 1.6, 0.018);
    b.iron.addBox(px, 1.38, a.frontZ, 0.31, 0.06, 0.33, 0, 1.0, 0.004);
    b.dressed.addBox(px, 2.50, a.frontZ, 0.40, 0.18, 0.42, 0, 1.6, 0.016);
    for (const gz of [-0.075, 0.075]) {
      b.iron.addBox(px + inS * 0.145, 1.24, a.frontZ + gz, 0.036, 2.42, 0.036, 0, 1.0, 0.004);
    }
    // Rear engaged stone pilaster against the south wall
    b.dressed.addBox(px, 1.38, R.minZ + 0.13, 0.30, 2.56, 0.26, 0, 1.6, 0.016);
    // Framed wrought-iron side grille (bottom/mid/top rails + vertical bars + X-bracing)
    for (const ry of [0.64, 0.92, 1.52, 2.12, 2.44]) {
      b.iron.addStrut([px, ry, R.minZ + 0.22], [px, ry, a.frontZ - 0.14], 0.022, 0.022, 6);
    }
    const barZs = [2.42, 2.68, 2.94, 3.20, 3.42];
    for (const bz of barZs) {
      b.iron.addStrut([px, 0.60, bz], [px, 2.52, bz], 0.019, 0.019, 6);
      b.brass.addLathe(px, 1.49, bz, [[0.032, 0], [0.032, 0.06]], 6, { capTop: true });
    }
    for (let i = 0; i < barZs.length - 1; i++) {
      const z0 = barZs[i], z1 = barZs[i + 1];
      b.iron.addStrut([px, 0.64, z0], [px, 0.92, z1], 0.012, 0.012, 5);
      b.iron.addStrut([px, 0.92, z0], [px, 0.64, z1], 0.012, 0.012, 5);
      b.iron.addStrut([px, 2.12, z0], [px, 2.44, z1], 0.012, 0.012, 5);
      b.iron.addStrut([px, 2.44, z0], [px, 2.12, z1], 0.012, 0.012, 5);
    }
    colliders.push({ type: 'box', minX: px - 0.17, maxX: px + 0.17, minZ: R.minZ, maxZ: a.frontZ + 0.18, tag: 'scriptorium-archive-side' });
  }
  // 3-sided heavy molded entablature cornice, front frieze, heraldic brass seal & solid roof canopy slab
  b.dressed.addBox(a.x, 2.62, a.frontZ, a.halfWidth * 2 + 0.48, 0.24, 0.38, 0, 1.8, 0.020);
  b.dressed.addBox(a.x, 2.78, cageMidZ + 0.07, a.halfWidth * 2 + 0.56, 0.18, cageDepth + 0.34, 0, 1.8, 0.020);
  b.dressed.addBox(a.x, 2.90, cageMidZ + 0.04, a.halfWidth * 2 + 0.32, 0.10, cageDepth + 0.18, 0, 1.8, 0.016);
  // Central brass seal medallion on front lintel & iron strap brackets
  b.brass.addStrut([a.x, 2.62, a.frontZ + 0.17], [a.x, 2.62, a.frontZ + 0.215], 0.125, 0.105, 12);
  b.iron.addStrut([a.x, 2.62, a.frontZ + 0.195], [a.x, 2.62, a.frontZ + 0.222], 0.075, 0.075, 10);
  // Decorative wrought-iron Gothic cresting finials crowning the front & side roof edges
  for (let cx = a.x - a.halfWidth - 0.10; cx <= a.x + a.halfWidth + 0.12; cx += 0.28) {
    b.iron.addLathe(cx, 2.94, a.frontZ + 0.10, [[0.022, 0], [0.018, 0.14], [0.030, 0.18], [0.006, 0.30]], 4, { rotY: Math.PI / 4, smooth: false, capTop: true });
  }
  b.iron.addStrut([a.x - a.halfWidth - 0.12, 3.06, a.frontZ + 0.10], [a.x + a.halfWidth + 0.12, 3.06, a.frontZ + 0.10], 0.012, 0.012, 5);
  for (const sx of [-a.halfWidth - 0.10, a.halfWidth + 0.10]) {
    for (let cz = R.minZ + 0.24; cz < a.frontZ; cz += 0.32) {
      b.iron.addLathe(a.x + sx, 2.94, cz, [[0.020, 0], [0.016, 0.12], [0.006, 0.26]], 4, { rotY: Math.PI / 4, smooth: false, capTop: true });
    }
    b.iron.addStrut([a.x + sx, 3.06, R.minZ + 0.18], [a.x + sx, 3.06, a.frontZ + 0.10], 0.012, 0.012, 5);
  }

  // Recessed dark floor retraction slot & riveted chamfered iron threshold channel plates
  const openW = (a.halfWidth - 0.13) * 2;
  b.soot.addQuad([a.x - openW * 0.5, 0.005, a.frontZ - 0.06], [a.x + openW * 0.5, 0.005, a.frontZ - 0.06],
    [a.x + openW * 0.5, 0.005, a.frontZ + 0.06], [a.x - openW * 0.5, 0.005, a.frontZ + 0.06], [0, 1, 0]);
  for (const tz of [-0.095, 0.095]) {
    b.iron.addBox(a.x, 0.012, a.frontZ + tz, openW + 0.06, 0.024, 0.068, 0, 1.4, 0.008);
  }
  // Twin rotating geared retraction winch wheels on outer front pier plinths
  const winchNodes = [];
  for (const side of [-1, 1]) {
    const wx = a.x + side * (a.halfWidth + 0.22);
    b.dressed.addBox(wx, 0.10, a.frontZ, 0.22, 0.20, 0.36, 0, 1.2, 0.012);
    b.iron.addStrut([a.x + side * a.halfWidth, 0.28, a.frontZ], [wx + side * 0.08, 0.28, a.frontZ], 0.026, 0.026, 8);
    const wNode = new TransformNode(`scriptoriumWinch_${side < 0 ? 'L' : 'R'}`, scene);
    wNode.position.set(wx, 0.28, a.frontZ);
    const wb = localBuilders(`scriptoriumWinch_${side < 0 ? 'L' : 'R'}`, ['iron', 'brass']);
    wb.iron.addStrut([-0.032, 0, 0], [0.032, 0, 0], 0.15, 0.15, 12);
    wb.brass.addStrut([-0.042, 0, 0], [0.042, 0, 0], 0.065, 0.065, 10);
    for (let t = 0; t < 8; t++) {
      const ang = (t / 8) * Math.PI * 2;
      const ty = Math.sin(ang) * 0.175, tz = Math.cos(ang) * 0.175;
      wb.brass.addStrut([-0.026, ty * 0.72, tz * 0.72], [0.026, ty * 0.72, tz * 0.72], 0.020, 0.020, 6);
      wb.iron.addBox(0, ty, tz, 0.056, 0.032, 0.032, 0, 0.5, 0.004);
    }
    const ws = compileLocal(wb, scene, mats, wNode, reflectMeshes);
    dynamicTriangles += ws.triangles; dynamicDrawCalls += ws.drawCalls;
    winchNodes.push({ node: wNode, dir: side });
  }

  // Downward-retracting heavy wrought-iron portcullis (sinks flush into the floor slot)
  const archiveNode = new TransformNode('scriptoriumArchivePortcullis', scene);
  archiveNode.position.set(a.x, 0, a.frontZ);
  const archiveBuilders = localBuilders('scriptoriumArchive', ['iron', 'brass']);
  const gateBars = [];
  for (let i = 0; i < 8; i++) {
    const gx = -openW * 0.46 + (i / 7) * (openW * 0.92);
    gateBars.push(gx);
    archiveBuilders.iron.addStrut([gx, 0.02, 0], [gx, 2.40, 0], 0.022, 0.022, 6);
    archiveBuilders.brass.addLathe(gx, 1.35, 0, [[0.034, 0], [0.034, 0.06]], 6, { capTop: true });
  }
  for (const gy of [0.42, 1.38, 2.00]) {
    archiveBuilders.iron.addBox(0, gy, 0, openW, 0.048, 0.062, 0, 1.4, 0.006);
  }
  for (let i = 0; i < gateBars.length - 1; i++) {
    archiveBuilders.iron.addStrut([gateBars[i], 2.00, 0], [gateBars[i + 1], 2.38, 0], 0.013, 0.013, 5);
    archiveBuilders.iron.addStrut([gateBars[i], 2.38, 0], [gateBars[i + 1], 2.00, 0], 0.013, 0.013, 5);
  }
  // Heavy flat riveted top cap-bar: when retracted (y = -2.43), seats dead flush
  // at y = -0.025..+0.022 right inside the threshold slot as a walkable plate!
  archiveBuilders.iron.addBox(0, 2.428, 0, openW + 0.02, 0.048, 0.115, 0, 1.4, 0.008);
  archiveBuilders.brass.addBox(0, 2.452, 0, openW - 0.10, 0.010, 0.044, 0, 1.0, 0.002);
  const archiveStats = compileLocal(archiveBuilders, scene, mats, archiveNode, reflectMeshes);
  dynamicTriangles += archiveStats.triangles; dynamicDrawCalls += archiveStats.drawCalls;
  const archiveCollider = { type: 'box', minX: a.x - a.halfWidth, maxX: a.x + a.halfWidth, minZ: a.frontZ - 0.09, maxZ: a.frontZ + 0.09, enabled: true, tag: 'scriptorium-archive-gate' };
  colliders.push(archiveCollider);

  // Carved Gothic relic lectern inside the archive vault (stone plinth, oak shaft,
  // slanted reading desk with solid front book-lip, continuous draped crimson velvet
  // with gold trim, tilted illuminated codex, level wedge candle-stand & angled wax seal).
  const lz = 2.83;
  b.dressed.addLathe(a.x, 0, lz, [[0.38, 0], [0.36, 0.10], [0.28, 0.18], [0.24, 0.24]], 8, { smooth: false, capTop: true });
  b.wood.addLathe(a.x, 0.22, lz, [[0.18, 0], [0.13, 0.12], [0.12, 0.56], [0.22, 0.68], [0.26, 0.72]], 8, { smooth: false, capTop: true });
  b.brass.addLathe(a.x, 0.54, lz, [[0.135, 0], [0.155, 0.025], [0.135, 0.05]], 8, { capTop: true });
  // Slanted oak reading desk facing +Z (tiltX = +0.32 rad)
  const tilt = 0.32, ct = Math.cos(tilt), st = Math.sin(tilt);
  const deskPt = (lx, ly, lzz) => [a.x + lx, 0.99 + ly * ct - lzz * st, lz + ly * st + lzz * ct];
  const nUp = [0, ct, st], nDn = [0, -ct, -st], nFwd = [0, -st, ct], nBack = [0, st, -ct];
  const addTiltedBox = (gb, x0, x1, y0, y1, z0, z1) => {
    gb.addQuad(deskPt(x0, y1, z0), deskPt(x1, y1, z0), deskPt(x1, y1, z1), deskPt(x0, y1, z1), nUp, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    gb.addQuad(deskPt(x0, y0, z1), deskPt(x1, y0, z1), deskPt(x1, y0, z0), deskPt(x0, y0, z0), nDn);
    gb.addQuad(deskPt(x0, y0, z1), deskPt(x1, y0, z1), deskPt(x1, y1, z1), deskPt(x0, y1, z1), nFwd);
    gb.addQuad(deskPt(x0, y0, z0), deskPt(x1, y0, z0), deskPt(x1, y1, z0), deskPt(x0, y1, z0), nBack);
    gb.addQuad(deskPt(x0, y0, z0), deskPt(x0, y0, z1), deskPt(x0, y1, z1), deskPt(x0, y1, z0), [-1, 0, 0]);
    gb.addQuad(deskPt(x1, y0, z1), deskPt(x1, y0, z0), deskPt(x1, y1, z0), deskPt(x1, y1, z1), [1, 0, 0]);
  };
  // Main oak slab (y in [-0.04, 0]) + solid 6-sided front book-stop rail (z in [0.215, 0.245], y in [0, 0.024])
  addTiltedBox(b.wood, -0.35, 0.35, -0.04, 0.0, -0.24, 0.245);
  addTiltedBox(b.wood, -0.35, 0.35, 0.0, 0.024, 0.215, 0.245);
  // Continuous crimson velvet runner draped strictly ABOVE the desk & cleanly over both edges (no clipping!)
  const vw = 0.175;
  const vPts = [
    deskPt(0, -0.055, -0.254),
    deskPt(0, 0.010, -0.252),
    deskPt(0, 0.010, 0.208),
    deskPt(0, 0.032, 0.214),
    deskPt(0, 0.032, 0.254),
    deskPt(0, -0.018, 0.258),
    [a.x, 0.62, lz + 0.268],
  ];
  for (let i = 0; i < vPts.length - 1; i++) {
    const [, y0, z0] = vPts[i], [, y1, z1] = vPts[i + 1];
    const dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dy, dz) || 1;
    // Outward normal for cloth strip advancing in +Z / -Y
    const ny = dz / len, nz = -dy / len;
    b.velvet.addQuad([a.x - vw, y0, z0], [a.x + vw, y0, z0], [a.x + vw, y1, z1], [a.x - vw, y1, z1], [0, ny, nz], [[0, 0], [1, 0], [1, len * 2.5], [0, len * 2.5]]);
    b.velvet.addQuad([a.x + vw, y0 - ny * 0.004, z0 - nz * 0.004], [a.x - vw, y0 - ny * 0.004, z0 - nz * 0.004],
      [a.x - vw, y1 - ny * 0.004, z1 - nz * 0.004], [a.x + vw, y1 - ny * 0.004, z1 - nz * 0.004], [0, -ny, -nz]);
  }
  // Gold hem bar along the bottom of the velvet hanging
  b.brass.addBox(a.x, 0.625, lz + 0.268, vw * 2.02, 0.018, 0.010, 0, 1.0, 0.002);
  // Open illuminated codex resting strictly atop the velvet runner (cover thickness 0.014 -> rests at ly = +0.012)
  const [gx, gy, gz] = deskPt(0, 0.026, -0.005);
  buildOpenGrimoire(b, gx, gy, gz, 0, tilt, 0.56);
  // Round crimson wax seal lying flush along the slanted oak desk (no awkward clipping!)
  const sealCx = 0.255, sealCz = 0.105, sealR = 0.036, sealH = 0.014, sealSegs = 10;
  for (let i = 0; i < sealSegs; i++) {
    const a0 = (i / sealSegs) * Math.PI * 2, a1 = ((i + 1) / sealSegs) * Math.PI * 2;
    const x0 = sealCx + Math.cos(a0) * sealR, z0 = sealCz + Math.sin(a0) * sealR;
    const x1 = sealCx + Math.cos(a1) * sealR, z1 = sealCz + Math.sin(a1) * sealR;
    const am = (a0 + a1) * 0.5;
    const sn = [Math.cos(am), -Math.sin(am) * st, Math.sin(am) * ct];
    const x0i = sealCx + Math.cos(a0) * (sealR * 0.35), z0i = sealCz + Math.sin(a0) * (sealR * 0.35);
    const x1i = sealCx + Math.cos(a1) * (sealR * 0.35), z1i = sealCz + Math.sin(a1) * (sealR * 0.35);
    b.velvet.addQuad(deskPt(x0, 0.001, z0), deskPt(x1, 0.001, z1), deskPt(x1, sealH, z1), deskPt(x0, sealH, z0), sn);
    b.velvet.addQuad(deskPt(x0i, sealH + 0.002, z0i), deskPt(x0, sealH, z0), deskPt(x1, sealH, z1), deskPt(x1i, sealH + 0.002, z1i), nUp);
    b.brass.addQuad(deskPt(x0i * 0.999, sealH + 0.0025, z0i * 0.999), deskPt(sealCx + Math.cos(a0) * 0.004, sealH + 0.003, sealCz + Math.sin(a0) * 0.004),
      deskPt(sealCx + Math.cos(a1) * 0.004, sealH + 0.003, sealCz + Math.sin(a1) * 0.004), deskPt(x1i * 0.999, sealH + 0.0025, z1i * 0.999), nUp);
  }
  // Level wedge oak candle-stand embedded flush into the slanted upper-left corner so the candlestick sits strictly horizontal
  const cwX0 = a.x - 0.315, cwX1 = a.x - 0.195, cwZ0 = lz - 0.20, cwZ1 = lz - 0.075;
  const cwTopY = 1.062;
  const deskYAtZ = (wz) => 0.99 - (wz - lz) * Math.tan(tilt);
  const by0 = deskYAtZ(cwZ0) - 0.008, by1 = deskYAtZ(cwZ1) - 0.008;
  b.wood.addQuad([cwX0, cwTopY, cwZ0], [cwX1, cwTopY, cwZ0], [cwX1, cwTopY, cwZ1], [cwX0, cwTopY, cwZ1], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  b.wood.addQuad([cwX0, by1, cwZ1], [cwX1, by1, cwZ1], [cwX1, cwTopY, cwZ1], [cwX0, cwTopY, cwZ1], [0, 0, 1]);
  b.wood.addQuad([cwX1, by0, cwZ0], [cwX0, by0, cwZ0], [cwX0, cwTopY, cwZ0], [cwX1, cwTopY, cwZ0], [0, 0, -1]);
  b.wood.addQuad([cwX0, by0, cwZ0], [cwX0, by1, cwZ1], [cwX0, cwTopY, cwZ1], [cwX0, cwTopY, cwZ0], [-1, 0, 0]);
  b.wood.addQuad([cwX1, by1, cwZ1], [cwX1, by0, cwZ0], [cwX1, cwTopY, cwZ0], [cwX1, cwTopY, cwZ1], [1, 0, 0]);
  const cMidX = (cwX0 + cwX1) * 0.5, cMidZ = (cwZ0 + cwZ1) * 0.5;
  b.brass.addLathe(cMidX, cwTopY, cMidZ, [[0.048, 0], [0.020, 0.036], [0.016, 0.125], [0.038, 0.145]], 8, { capTop: true });
  candleSpots.push({ x: cMidX, y: cwTopY + 0.145, z: cMidZ, h: 0.15, r: 0.020, halo: 0.22 });
  colliders.push({ type: 'circle', x: a.x, z: lz, r: 0.40, tag: 'scriptorium-archive-lectern' });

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
    const pt = (lx, lz2) => [x + lx * cs + lz2 * sn, y, z - lx * sn + lz2 * cs];
    b.pages.addQuad(pt(-w, -h), pt(w, -h), pt(w, h), pt(-w, h), [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    scrapSpots.push({ x, z, radius });
  }

  const lightDefs = [
    { x: -12.35, y: 3.10, z: R.centerZ, range: 8.0, r: 0.46, g: 0.64, b: 1.0, base: 2.2, fl: 0.03, sp: 1.7, phase: 1.2, intensity: 2.2 },
    { x: press.x + 0.25, y: 2.15, z: press.z + 0.35, range: 7.0, r: 1.0, g: 0.62, b: 0.28, base: 2.0, fl: 0.11, sp: 7.4, phase: 3.1, intensity: 2.0 },
    { x: a.x, y: 1.85, z: 3.05, range: 6.2, r: 0.96, g: 0.72, b: 0.44, base: 0.95, fl: 0.06, sp: 4.2, phase: 5.4, intensity: 0.95 },
  ];

  const toast = (context, message) => context.toast?.(message);
  const addAction = (descriptor) => { actions.push({ type: 'action', y: 1.35, radius: 1.85, minDot: 0.80, isEnabled: () => true, ...descriptor }); };
  const toggleDoor = (context) => {
    const result = state.toggleDoor(context.player);
    if (!result.ok) {
      if (result.reason === 'ladder-in-way') {
        toast(context, 'ШКАФУ МЕШАЕТ ЛЕСТНИЦА · СНАЧАЛА ОТКАТИТЕ ЕЁ В СТОРОНУ');
      } else if (result.reason === 'on-ladder') {
        toast(context, 'СНАЧАЛА СПУСТИТЕСЬ С ЛЕСТНИЦЫ');
      } else {
        toast(context, 'ОТОЙДИТЕ ОТ ШКАФА · СТВОРКА НЕ ДОЛЖНА ЗАДЕТЬ ВАС');
      }
      return result;
    }
    context.audio?.playScriptorium('bookcase');
    toast(context, result.opening ? 'ЗА ШКАФОМ ОТКРЫЛСЯ ТАЙНЫЙ ПРОХОД' : 'КНИЖНЫЙ ШКАФ ВСТАЛ НА МЕСТО');
    return result;
  };
  const doorAim = () => {
    const [x, z] = getDoorPoint(state.door, D.width * 0.5);
    return { x, y: 1.50, z };
  };
  addAction({ id: 'scriptorium-door-outside', x: -3.45, z: P.centerZ - 0.15, radius: 2.15,
    minDot: 0.82, minDot3D: 0.76,
    isEnabled: (pos) => !state.onLadder && (pos?.x === undefined || pos.x > -5.5),
    getAim: doorAim,
    prompt: () => state.doorTarget > 0.5 ? 'ЗАКРЫТЬ КНИЖНЫЙ ШКАФ' : 'СДВИНУТЬ КНИЖНЫЙ ШКАФ', activate: toggleDoor });
  addAction({ id: 'scriptorium-door-inside', x: -7.45, z: P.centerZ, radius: 1.85,
    isEnabled: (pos) => !state.onLadder && (pos?.x === undefined || pos.x < -5.8),
    getAim: doorAim,
    prompt: () => state.doorTarget > 0.5 ? 'ЗАКРЫТЬ ШКАФ ИЗНУТРИ' : 'ОТКРЫТЬ ШКАФ ИЗНУТРИ', activate: toggleDoor });

  // Rolling ladder: slide action tracks the LIVE ladder Z (aimed at lower/mid frame
  // so it never triggers at the empty opposite end of the rail). At northZ (blocking
  // the door) sliding is prioritized at eye level; at southZ (under the matrix) the
  // climb action takes eye level/upper rungs while the base rolls it back.
  addAction({ id: 'scriptorium-ladder', x: L.bottomX + 0.15, z: L.northZ, radius: 2.05,
    isEnabled: () => !state.onLadder,
    getZ: () => getLadderZ(state.ladder),
    getAim: () => ({
      x: L.bottomX + 0.02,
      y: state.ladderTarget < 0.5 ? 1.48 : (state.hasMatrix ? 1.18 : 0.72),
      z: getLadderZ(state.ladder),
    }),
    minDot: 0.80,
    minDot3D: 0.72,
    getPriority: () => (state.ladder < 0.5 ? 0.06 : 0),
    prompt: () => state.ladderTarget > 0.5 ? 'ВЕРНУТЬ ЛЕСТНИЦУ К ШКАФУ' : 'ОТКАТИТЬ ЛЕСТНИЦУ В СТОРОНУ',
    activate: (context) => {
      const result = state.toggleLadder(context.player);
      if (!result.ok) {
        if (result.reason === 'door-open') toast(context, 'СНАЧАЛА ЗАКРОЙТЕ ПОТАЙНОЙ ШКАФ');
        else if (result.reason === 'on-ladder') toast(context, 'СНАЧАЛА СПУСТИТЕСЬ С ЛЕСТНИЦЫ');
        else toast(context, 'ОТОЙДИТЕ ЧУТЬ НАЗАД, ЧТОБЫ ОТКАТИТЬ ЛЕСТНИЦУ');
        return result;
      }
      context.audio?.playScriptorium('ladder');
      toast(context, result.south ? 'ЛЕСТНИЦА ОТКАТИЛАСЬ ПОД ВЕРХНЮЮ ПОЛКУ' : 'ЛЕСТНИЦА ВЕРНУЛАСЬ К ШКАФУ');
      return result;
    } });

  addAction({ id: 'scriptorium-ladder-climb', x: L.bottomX + 0.15, z: L.northZ, radius: 2.05,
    isEnabled: () => !state.onLadder && !state.ladderMoving,
    getZ: () => getLadderZ(state.ladder),
    getAim: () => ({
      x: (L.bottomX + L.topX) * 0.5,
      y: state.ladder > 0.9 ? (state.hasMatrix ? 2.18 : 1.72) : 2.30,
      z: getLadderZ(state.ladder),
    }),
    minDot: 0.80,
    minDot3D: 0.74,
    getPriority: () => (state.ladder > 0.9 && !state.hasMatrix ? 0.04 : 0),
    prompt: () => 'ПОДНЯТЬСЯ ПО ЛЕСТНИЦЕ',
    activate: (context) => {
      const check = state.canClimbLadder();
      if (!check.ok) return check;
      const lzNow = getLadderZ(state.ladder);
      if (context.controller?.mountLadder) {
        context.controller.mountLadder({
          bottomX: L.bottomX,
          topX: L.topX,
          z: lzNow,
          minEyeY: 1.65,
          maxEyeY: 3.04,
          dismountX: L.dismountX,
          autoTarget: 1.0,
          onChange: (on, t) => state.setClimbState(on, t),
          onDismount: () => state.setClimbState(false, 0),
        });
      } else {
        // Headless test fallback without a live WalkController
        state.setClimbState(true, 1.0);
      }
      context.audio?.playScriptorium('ladder');
      return { ok: true, z: lzNow };
    } });

  addAction({ id: 'scriptorium-ladder-dismount', x: L.bottomX, z: L.northZ, radius: 4.0,
    getZ: () => getLadderZ(state.ladder),
    ignoreAim: true,
    priority: -0.5,
    isEnabled: () => state.onLadder,
    prompt: () => 'СПУСТИТЬСЯ С ЛЕСТНИЦЫ',
    activate: (context) => {
      if (context.controller?.dismountLadder) {
        context.controller.dismountLadder(false);
      } else {
        state.setClimbState(false, 0);
      }
      return { ok: true };
    } });

  addAction({ id: 'scriptorium-matrix', x: M.x + 0.55, y: M.y, z: M.z, radius: 1.95,
    aimX: M.x, aimY: M.y, aimZ: M.z,
    minDot: 0.86,
    minDot3D: 0.90,
    priority: 0.14,
    isEnabled: () => !state.hasMatrix,
    prompt: () => (state.onLadder && state.ladder >= 0.95 && state.climbT >= 0.65)
      ? 'ВЗЯТЬ МЕДНУЮ МАТРИЦУ'
      : 'ОСМОТРЕТЬ МЕДНУЮ МАТРИЦУ',
    activate: (context) => {
      const result = state.collectMatrix();
      if (!result.ok) {
        if (result.reason === 'climb-required') toast(context, 'МАТРИЦА СЛИШКОМ ВЫСОКО · ПОДНИМИТЕСЬ ПО ЛЕСТНИЦЕ');
        else toast(context, 'МАТРИЦА СЛИШКОМ ВЫСОКО · ПОДКАТИТЕ ЛЕСТНИЦУ');
        return result;
      }
      context.audio?.playScriptorium('matrix');
      toast(context, 'МЕДНАЯ МАТРИЦА ПОЛУЧЕНА · ОНА ПОДХОДИТ К ПЕЧАТНОМУ СТАНКУ');
      return result;
    } });

  addAction({ id: 'scriptorium-press', x: press.x, y: 1.65, z: press.z + 0.65, radius: 1.85,
    aimX: press.x, aimY: 1.68, aimZ: press.z,
    minDot: 0.78,
    minDot3D: 0.70,
    isEnabled: () => !state.onLadder,
    prompt: () => state.hasMatrix ? 'ЗАПУСТИТЬ ПЕЧАТНЫЙ СТАНОК' : 'ПРОВЕРИТЬ ПЕЧАТНЫЙ СТАНОК',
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

  addAction({ id: 'scriptorium-archive-lock', x: a.x, y: 1.35, z: a.frontZ + 0.48, radius: 1.80,
    aimX: a.x, aimY: 1.35, aimZ: a.frontZ,
    minDot: 0.78,
    isEnabled: () => !state.onLadder && !state.archiveUnlocked,
    prompt: () => 'ПРОВЕРИТЬ ПЕЧАТЬ АРХИВА',
    activate: (context) => { toast(context, 'РЕШЁТКА СВЯЗАНА С ПРОТИВОВЕСОМ ПЕЧАТНОГО СТАНКА'); return { ok: true }; } });

  function bindLore(interactables) {
    boundLore = new Map(interactables.map((item) => [item.id, item]));
    const sealed = boundLore.get('sealed_archive');
    if (sealed) sealed.hidden = true;
    for (const item of interactables) {
      item.isEnabled = () => !state.onLadder;
    }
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
    for (const mesh of matrixMeshes) mesh.setEnabled(!state.hasMatrix);
    for (const mesh of mountedMatrixMeshes) mesh.setEnabled(state.hasMatrix);

    // Mechanically-coupled press: spindle and platen descend together by the exact
    // same offset while the spindle & bar rotate +/-53 deg across the open front.
    const pressDrop = state.pressPlaten * press.stroke;
    const platenY = press.platenRestY - pressDrop;
    platenNode.position.y = platenY;
    spindleNode.position.y = platenY;
    spindleNode.rotation.y = -0.92 + state.pressPlaten * 1.84;
    printedSheet?.setEnabled(state._printed || state.archiveUnlocked);

    // Counterweight descends, cable stretches taut, winches turn, and portcullis
    // retracts smoothly DOWNWARD flush into the riveted iron floor slot.
    const archT = smooth01(state.archive);
    const cwY = 1.16 - archT * 0.92;
    counterweightNode.position.y = cwY;
    if (counterweightCable) {
      counterweightCable.scaling.y = Math.max(0.1, cwPulleyY - (cwY + 0.24));
    }
    for (const w of winchNodes) {
      w.node.rotation.x = archT * Math.PI * 3.0 * w.dir;
    }
    archiveNode.position.y = -archT * a.retractDrop;
    archiveCollider.enabled = state.archive < 0.82;
    const sealed = boundLore.get('sealed_archive');
    if (sealed) sealed.hidden = state.archive < 0.82;
    lightDefs[2].base = 0.95 + archT * 2.0;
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
    matrixRoot,
    archiveNode,
    platenNode,
    spindleNode,
    leverNode,
    counterweightNode,
    winchNodes,
    scrapSpots,
  };
}
