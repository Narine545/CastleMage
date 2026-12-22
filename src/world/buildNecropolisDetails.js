import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Effect } from '@babylonjs/core/Materials/effect.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { addFlameCross } from './buildLightingProps.js';
import { NECROPOLIS as N, NECROPOLIS_CRYPT_FACE_Z, NECROPOLIS_FIRES, NECROPOLIS_RECTS as R } from './necropolisState.js';

const FLOOR = N.COURT_FLOOR_Y;
const PI = Math.PI;
const TILE = 3.1;

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function addFlameAndHalo(flameBuf, haloBuf, x, y, z, scale = 1.0, haloSize = 0.24, seed = 0, r = 1.0, g = 0.66, b = 0.28) {
  const w = 0.056 * scale;
  const h = 0.112 * scale;
  const v0 = flameBuf.positions.length / 3;
  // Reuse the shared castle helper so normal.y carries exact flame height h and color.r carries phase seed
  const proxy = {
    get vertexCount() { return flameBuf.positions.length / 3; },
    positions: flameBuf.positions,
    normals: flameBuf.normals,
    uvs: flameBuf.uvs,
    colors: flameBuf.colors,
    indices: flameBuf.indices,
  };
  addFlameCross(proxy, x, y, z, w, h, (seed * 0.137) % 1.0);
  const hBase = haloBuf.positions.length / 3;
  const cy = y + h * 0.48;
  haloBuf.positions.push(x, cy, z, x, cy, z, x, cy, z, x, cy, z);
  haloBuf.uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
  // haloVertexShader expects normal = (size, phase, flickerAmt)
  for (let k = 0; k < 4; k++) {
    haloBuf.normals.push(haloSize, seed, 0.72);
    haloBuf.colors.push(r, g, b, 0.62);
  }
  haloBuf.indices.push(hBase, hBase + 1, hBase + 2, hBase, hBase + 2, hBase + 3);
  return v0;
}

function addMoteQuad(buf, x, y, z, size, speed, isSpark, phase01, r, g, b) {
  const base = buf.positions.length / 3;
  // dustVertexShader expects normal = (size, speed, isSpark), color = (r, g, b, phase01)
  for (let i = 0; i < 4; i++) {
    buf.positions.push(x, y, z);
    buf.normals.push(size, speed, isSpark);
    buf.colors.push(r, g, b, phase01);
  }
  buf.uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
  buf.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function buildBufferMesh(scene, name, buf, mat, alphaIndex) {
  if (buf.indices.length === 0) return null;
  const mesh = new Mesh(name, scene);
  const vd = new VertexData();
  vd.positions = buf.positions;
  vd.normals = buf.normals;
  vd.uvs = buf.uvs;
  vd.colors = buf.colors;
  vd.indices = buf.indices;
  vd.applyToMesh(mesh);
  mesh.material = mat;
  mesh.alphaIndex = alphaIndex;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.freezeWorldMatrix();
  return mesh;
}

function addBoxCollider(colliders, x0, x1, z0, z1, tag) {
  colliders.push({ type: 'box', minX: x0, maxX: x1, minZ: z0, maxZ: z1, tag: `necro-${tag}` });
}

function addLight(lightDefs, x, y, z, range, r, g, b, base, fl = 0.08, sp = 3.2, phase = x * 0.7 + z * 0.3) {
  lightDefs.push({ x, y, z, range, r, g, b, base, intensity: base, fl, sp, phase });
}

function addFoliageTuft(builder, x, y, z, w, h, rng, cards = 4) {
  const rot0 = rng() * PI;
  for (let i = 0; i < cards; i++) {
    const a = rot0 + (i * PI) / cards + (rng() - 0.5) * 0.25;
    const dx = Math.cos(a) * w * 0.5;
    const dz = Math.sin(a) * w * 0.5;
    const tilt = 0.14 + rng() * 0.16;
    const tx = -Math.sin(a) * h * tilt;
    const tz = Math.cos(a) * h * tilt;
    builder.addQuad(
      [x - dx, y, z - dz],
      [x + dx, y, z + dz],
      [x + dx + tx, y + h, z + dz + tz],
      [x - dx + tx, y + h, z - dz + tz],
      [Math.sin(a) * 0.4, 0.9, -Math.cos(a) * 0.4],
      [[0, 0], [1, 0], [1, 1], [0, 1]],
    );
  }
}

function addYewSprayFan(yewBuilder, origin, dir, length, width, roll = 0) {
  const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const fx = dir[0] / len, fy = dir[1] / len, fz = dir[2] / len;
  // Build side vector perpendicular to forward & world up
  let sx = -fz, sy = 0, sz = fx;
  const sl = Math.hypot(sx, sz);
  if (sl < 0.05) { sx = 1; sz = 0; } else { sx /= sl; sz /= sl; }
  // Apply slight roll
  const ux = fy * sz - fz * sy;
  const uy = fz * sx - fx * sz;
  const uz = fx * sy - fy * sx;
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const rx = sx * cr + ux * sr;
  const ry = sy * cr + uy * sr;
  const rz = sz * cr + uz * sr;
  const nx = fy * rz - fz * ry;
  const ny = Math.abs(fz * rx - fx * rz) * 0.4 + 0.78;
  const nz = fx * ry - fy * rx;
  const hw = width * 0.5;
  const p0 = [origin[0] - rx * hw, origin[1] - ry * hw, origin[2] - rz * hw];
  const p1 = [origin[0] + rx * hw, origin[1] + ry * hw, origin[2] + rz * hw];
  const tipX = origin[0] + fx * length;
  const tipY = origin[1] + fy * length - length * 0.14;
  const tipZ = origin[2] + fz * length;
  const p2 = [tipX + rx * hw * 0.92, tipY + ry * hw * 0.92, tipZ + rz * hw * 0.92];
  const p3 = [tipX - rx * hw * 0.92, tipY - ry * hw * 0.92, tipZ - rz * hw * 0.92];
  const nl = Math.hypot(nx, ny, nz) || 1;
  yewBuilder.addQuad(p0, p1, p2, p3, [nx / nl, ny / nl, nz / nl], [[0, 0], [1, 0], [1, 1], [0, 1]]);
}

function addWeepingYew(bark, yew, x, y, z, height, leanX, leanZ, rng, maxReach = 1.2) {
  // Smooth organic curved trunk anchored deep into grave moss (no faceted angular elbows)
  const segs = 8;
  const pts = [];
  const swSeed = (rng() - 0.5) * 0.16;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    pts.push([
      x + leanX * t + Math.sin(t * PI) * swSeed,
      y - 0.12 + t * height * 0.78,
      z + leanZ * t + Math.sin(t * PI * 1.15) * 0.10,
    ]);
  }
  const trunkR = 0.21 * (height / 6.5);
  bark.addSweptTube(pts, trunkR, {
    sides: 8,
    smooth: true,
    radiusFn: (t) => trunkR * (1.12 - t * 0.68),
  });
  // Compact gnarled roots strictly inside the raised grave bed (never piercing kerb fences or lanterns!)
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * PI) / 5 + rng() * 0.40;
    const reach = 0.34 + rng() * 0.12;
    bark.addSweptTube([
      [x + Math.cos(a) * trunkR * 0.45, y + 0.26, z + Math.sin(a) * trunkR * 0.45],
      [x + Math.cos(a) * (reach * 0.62), y + 0.08, z + Math.sin(a) * (reach * 0.62)],
      [x + Math.cos(a) * reach, y - 0.04, z + Math.sin(a) * reach],
    ], 0.045, {
      sides: 6,
      smooth: true,
      radiusFn: (t) => trunkR * 0.38 * (1 - t * 0.62),
    });
  }
  // Curved swept primary limbs tucked inside the weeping needle canopy
  const branchCount = 14;
  for (let i = 0; i < branchCount; i++) {
    const ht = 0.38 + (i / branchCount) * 0.58;
    const idx = Math.min(segs - 1, Math.floor(ht * segs));
    const base = pts[idx];
    const ang = i * 2.39996 + rng() * 0.32;
    const reach = Math.min(maxReach, (0.95 + (1 - ht) * 0.65) * (height / 6.5));
    const mid = [
      base[0] + Math.cos(ang) * reach * 0.54,
      base[1] + (ht > 0.72 ? 0.14 : 0.04),
      base[2] + Math.sin(ang) * reach * 0.54,
    ];
    const tip = [
      base[0] + Math.cos(ang) * reach * 0.86,
      base[1] + (ht > 0.72 ? 0.18 : -0.14),
      base[2] + Math.sin(ang) * reach * 0.86,
    ];
    bark.addSweptTube([base, mid, tip], trunkR * 0.20, {
      sides: 6,
      smooth: true,
      radiusFn: (t) => trunkR * 0.22 * (1 - t * 0.74),
    });
    // Dense layered evergreen spray fans seated directly along the quadratic limb curve so zero bare branch pokes out
    for (let k = 0; k < 6; k++) {
      const f = 0.18 + (k / 5) * 0.82;
      const u = 1 - f;
      const o = [
        u * u * base[0] + 2 * u * f * mid[0] + f * f * tip[0],
        u * u * base[1] + 2 * u * f * mid[1] + f * f * tip[1] + 0.09,
        u * u * base[2] + 2 * u * f * mid[2] + f * f * tip[2],
      ];
      for (const sideSplay of [-0.42, 0.42]) {
        const sa = ang + sideSplay + (rng() - 0.5) * 0.24;
        addYewSprayFan(
          yew, o,
          [Math.cos(sa) * 0.85, -0.22 - (k % 2) * 0.26 + (ht > 0.78 ? 0.26 : 0), Math.sin(sa) * 0.85],
          0.95 + rng() * 0.36,
          0.84 + rng() * 0.28,
          (rng() - 0.5) * 0.70
        );
      }
    }
    // Weeping evergreen curtains draping gently off limb tips
    for (const sOff of [-0.3, 0, 0.3]) {
      const ca = ang + sOff;
      addYewSprayFan(yew, tip, [Math.cos(ca) * 0.36, -0.92, Math.sin(ca) * 0.36], 1.12 + rng() * 0.38, 0.82 + rng() * 0.20, ca);
    }
  }
  // Lush layered dark crown dome sprays
  const crown = pts[segs];
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6 + rng() * 0.28;
    const yOff = i % 2 === 0 ? -0.14 : -0.52;
    addYewSprayFan(yew, [crown[0], crown[1] + yOff, crown[2]], [Math.cos(a) * 0.68, 0.54 - (i % 3) * 0.16, Math.sin(a) * 0.68], 1.28 + rng() * 0.28, 1.02 + rng() * 0.24, (rng() - 0.5) * 0.55);
  }
  // Inner core evergreen tufts filling gaps around upper trunk
  for (let i = 0; i < 8; i++) {
    const a = i * 2.39996;
    const t = 0.50 + (i / 8) * 0.44;
    const p = pts[Math.min(segs, Math.floor(t * segs))];
    addYewSprayFan(yew, [p[0], p[1], p[2]], [Math.cos(a) * 0.80, -0.15, Math.sin(a) * 0.80], 1.08, 0.96, (rng() - 0.5) * 0.6);
  }
}

function addHangingBanner(bannerBuf, ironBuf, x, yTop, z, width, height, facingX, facingZ, wallOffset = 0.16) {
  // Wrought-iron escutcheon backplate embedded firmly into masonry, arm, diagonal brace & hanging rings
  const sideX = -facingZ;
  const sideZ = facingX;
  const hw = width * 0.5;
  const wallX = x - facingX * wallOffset;
  const wallZ = z - facingZ * wallOffset;
  // Backplate seated flush against (and slightly inside) the masonry wall
  const yaw = Math.atan2(facingX, facingZ);
  ironBuf.addBox(wallX - facingX * 0.01, yTop - 0.10, wallZ - facingZ * 0.01, 0.14, 0.42, 0.055, yaw, 1.0, 0.004);
  // Top horizontal arm penetrating 0.07m inside masonry
  ironBuf.addStrut(
    [wallX - facingX * 0.07, yTop + 0.04, wallZ - facingZ * 0.07],
    [x + facingX * 0.05, yTop + 0.04, z + facingZ * 0.05],
    0.022, 0.020, 6
  );
  // Diagonal wrought-iron brace anchoring arm back down to escutcheon
  ironBuf.addStrut(
    [wallX - facingX * 0.04, yTop - 0.24, wallZ - facingZ * 0.04],
    [x - facingX * 0.02, yTop + 0.02, z - facingZ * 0.02],
    0.016, 0.015, 6
  );
  // Crossbar + finials
  ironBuf.addStrut(
    [x - sideX * (hw + 0.10), yTop + 0.04, z - sideZ * (hw + 0.10)],
    [x + sideX * (hw + 0.10), yTop + 0.04, z + sideZ * (hw + 0.10)],
    0.024, 0.024, 6
  );
  for (const s of [-1, 1]) {
    ironBuf.addLathe(x + sideX * (hw + 0.12) * s, yTop + 0.0, z + sideZ * (hw + 0.12) * s, [[0.034, 0], [0.046, 0.04], [0.014, 0.10]], 6);
    ironBuf.addLathe(x + sideX * (hw * 0.65) * s, yTop - 0.01, z + sideZ * (hw * 0.65) * s, [[0.028, 0], [0.028, 0.07]], 6);
  }
  ironBuf.addLathe(x, yTop - 0.01, z, [[0.028, 0], [0.028, 0.07]], 6);
  // Subdivided swallowtail banner cloth pinned squarely to crossbar rings (top uv.y = 1; bottom sways!)
  const rows = 5;
  for (let r = 0; r < rows; r++) {
    const v0 = 1 - r / rows;
    const v1 = 1 - (r + 1) / rows;
    const y0 = yTop - (r / rows) * height;
    const y1 = yTop - ((r + 1) / rows) * height;
    const u0 = 0.04, u1 = 0.96;
    if (r === rows - 1) {
      const yTip = y1 - height * 0.12;
      bannerBuf.addQuad(
        [x - sideX * hw, y0, z - sideZ * hw],
        [x, y0, z],
        [x, y1 + height * 0.06, z],
        [x - sideX * hw, yTip, z - sideZ * hw],
        [facingX, 0, facingZ],
        [[u0, v0], [0.5, v0], [0.5, 0.04], [u0, 0.0]]
      );
      bannerBuf.addQuad(
        [x, y0, z],
        [x + sideX * hw, y0, z + sideZ * hw],
        [x + sideX * hw, yTip, z + sideZ * hw],
        [x, y1 + height * 0.06, z],
        [facingX, 0, facingZ],
        [[0.5, v0], [u1, v0], [u1, 0.0], [0.5, 0.04]]
      );
    } else {
      bannerBuf.addQuad(
        [x - sideX * hw, y0, z - sideZ * hw],
        [x + sideX * hw, y0, z + sideZ * hw],
        [x + sideX * hw, y1, z + sideZ * hw],
        [x - sideX * hw, y1, z - sideZ * hw],
        [facingX, 0, facingZ],
        [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]
      );
    }
  }
}

function addHangingLantern(ironBuf, waxBuf, flameBuf, haloBuf, lightDefs, x, ceilingY, z, drop, baseLight = 2.6, range = 9.0, phase = 0) {
  const y = ceilingY - drop;
  ironBuf.addStrut([x, ceilingY, z], [x, y + 0.24, z], 0.015, 0.015, 5);
  ironBuf.addLathe(x, ceilingY - 0.06, z, [[0.09, 0], [0.06, 0.07]], 8);
  ironBuf.addLathe(x, y - 0.16, z, [[0.04, 0], [0.14, 0.06], [0.145, 0.10]], 8);
  ironBuf.addLathe(x, y + 0.13, z, [[0.16, 0], [0.125, 0.07], [0.025, 0.13]], 8);
  for (const [dx, dz] of [[0.11, 0.07], [-0.11, 0.07], [0.11, -0.07], [-0.11, -0.07]]) {
    ironBuf.addStrut([x + dx, y - 0.07, z + dz], [x + dx, y + 0.15, z + dz], 0.012, 0.012, 5);
  }
  waxBuf.addLathe(x, y - 0.075, z, [[0.036, 0], [0.032, 0.095]], 8);
  ironBuf.addStrut([x, y + 0.016, z], [x, y + 0.032, z], 0.004, 0.003, 4);
  addFlameAndHalo(flameBuf, haloBuf, x, y + 0.026, z, 0.96, 0.30, phase, 1.0, 0.64, 0.26);
  addLight(lightDefs, x, y + 0.07, z, range, 1.0, 0.62, 0.28, baseLight, 0.10, 4.6, phase);
}

function addWallBracketLantern(ironBuf, waxBuf, flameBuf, haloBuf, lightDefs, x, y, z, wallX, wallZ, baseLight = 2.8, range = 9.0, phase = 0) {
  ironBuf.addSweptTube([[wallX, y + 0.32, wallZ], [(wallX + x) / 2, y + 0.42, (wallZ + z) / 2], [x, y + 0.36, z], [x, y + 0.22, z]], 0.020, { sides: 6 });
  ironBuf.addLathe(x, y - 0.15, z, [[0.04, 0], [0.13, 0.06], [0.135, 0.10]], 8);
  ironBuf.addLathe(x, y + 0.12, z, [[0.15, 0], [0.12, 0.06], [0.022, 0.12]], 8);
  for (const [dx, dz] of [[0.10, 0.065], [-0.10, 0.065], [0.10, -0.065], [-0.10, -0.065]]) {
    ironBuf.addStrut([x + dx, y - 0.07, z + dz], [x + dx, y + 0.14, z + dz], 0.012, 0.012, 5);
  }
  waxBuf.addLathe(x, y - 0.068, z, [[0.034, 0], [0.031, 0.090]], 8);
  ironBuf.addStrut([x, y + 0.018, z], [x, y + 0.034, z], 0.004, 0.003, 4);
  addFlameAndHalo(flameBuf, haloBuf, x, y + 0.028, z, 0.94, 0.28, phase, 1.0, 0.62, 0.24);
  addLight(lightDefs, x, y + 0.06, z, range, 1.0, 0.60, 0.26, baseLight, 0.11, 5.1, phase);
}

function addCandelabra(ironBuf, waxBuf, flameBuf, haloBuf, lightDefs, x, y, z, height = 1.65, lightBase = 3.2, range = 9.5, phase = 0) {
  // Slender gothic wrought-iron floor candelabra: open scrolled tripod + collar ring + octagonal shaft + fine drip cups
  const stemBase = 0.20;
  // Turned central hub & graceful tapered stem with delicate knop collars (no chunky bell skirt!)
  ironBuf.addLathe(x, y + stemBase, z, [
    [0.018, 0.00], [0.036, 0.02], [0.046, 0.05], [0.032, 0.09],
    [0.020, 0.14], [0.018, height * 0.42 - stemBase],
    [0.034, height * 0.44 - stemBase], [0.040, height * 0.46 - stemBase], [0.032, height * 0.48 - stemBase],
    [0.017, height * 0.50 - stemBase], [0.016, height - 0.24 - stemBase],
    [0.036, height - 0.21 - stemBase], [0.042, height - 0.19 - stemBase], [0.032, height - 0.17 - stemBase],
    [0.016, height - 0.15 - stemBase], [0.015, height - 0.035 - stemBase],
    // Slim forged center drip-pan cup
    [0.048, height - 0.012 - stemBase], [0.058, height + 0.006 - stemBase],
    [0.050, height + 0.010 - stemBase], [0.040, height - 0.004 - stemBase], [0, height - 0.005 - stemBase],
  ], 8);
  // Subtle lower stem finial pendant hanging beneath the tripod hub
  ironBuf.addLathe(x, y + 0.12, z, [[0.006, 0.0], [0.022, 0.04], [0.018, 0.08]], 8);
  // Open 3-legged forged S-scroll tripod seated flat on floor pads + horizontal tie ring
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * PI) / 3 + PI / 6;
    const ca = Math.cos(a), sa = Math.sin(a);
    ironBuf.addSweptTube([
      [x + ca * 0.032, y + 0.28, z + sa * 0.032],
      [x + ca * 0.115, y + 0.20, z + sa * 0.115],
      [x + ca * 0.145, y + 0.10, z + sa * 0.145],
      [x + ca * 0.215, y + 0.018, z + sa * 0.215],
    ], 0.011, { sides: 6, smooth: true });
    // Forged flat foot pad resting squarely on flagstone (y = 0..0.016)
    ironBuf.addLathe(x + ca * 0.215, y, z + sa * 0.215, [[0.030, 0], [0.026, 0.014], [0.014, 0.022]], 8);
  }
  const tieRing = Array.from({ length: 16 }, (_, i) => {
    const t = (i * 2 * PI) / 16;
    return [x + Math.cos(t) * 0.125, y + 0.14, z + Math.sin(t) * 0.125];
  });
  ironBuf.addSweptTube(tieRing, 0.007, { sides: 5, closed: true });
  // Center candle seated squarely inside the top drip pan
  const candles = [[0, 0, height - 0.006, 0.22, 0.024]];
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + PI / 4;
    const ox = Math.cos(a) * 0.21;
    const oz = Math.sin(a) * 0.21;
    // Delicate thin S-curved wrought arm emerging from lower collar straight beneath cup center
    ironBuf.addSweptTube([
      [x + Math.cos(a) * 0.028, y + height - 0.195, z + Math.sin(a) * 0.028],
      [x + ox * 0.40, y + height - 0.235, z + oz * 0.40],
      [x + ox * 0.78, y + height - 0.185, z + oz * 0.78],
      [x + ox * 0.96, y + height - 0.120, z + oz * 0.96],
      [x + ox, y + height - 0.095, z + oz],
    ], 0.0085, { sides: 6, smooth: true });
    // Slim forged bobeche drip-pan cup with turned lower finial drop
    ironBuf.addLathe(x + ox, y + height - 0.095, z + oz, [
      [0.012, -0.014], [0.018, 0], [0.044, 0.012], [0.052, 0.026], [0.045, 0.029], [0.036, 0.014], [0, 0.012],
    ], 8);
    candles.push([ox, oz, height - 0.084, 0.17, 0.021]);
  }
  for (let i = 0; i < candles.length; i++) {
    const [dx, dz, cy, ch, cr] = candles[i];
    waxBuf.addLathe(x + dx, y + cy, z + dz, [
      [cr * 1.15, 0], [cr * 1.04, 0.012], [cr, 0.024], [cr * 0.90, ch], [cr * 0.72, ch - 0.007], [0, ch - 0.009],
    ], 8);
    ironBuf.addStrut([x + dx, y + cy + ch - 0.009, z + dz], [x + dx, y + cy + ch + 0.011, z + dz], 0.003, 0.002, 4);
    addFlameAndHalo(flameBuf, haloBuf, x + dx, y + cy + ch + 0.005, z + dz, 0.84, 0.19, phase + i * 1.37, 1.0, 0.68, 0.30);
  }
  if (lightBase > 0) {
    addLight(lightDefs, x, y + height + 0.25, z, range, 1.0, 0.62, 0.26, lightBase, 0.09, 5.2, phase);
  }
}

function buildSwingingCenser(scene, ironStatic, mats, meshes, idx, x, vaultXCenter, vaultR, vaultH, springY, z, drop, phase) {
  // Compute exact elliptical vault point & inward surface normal so bracket seats flush against masonry
  const dx = x - vaultXCenter;
  const ratio = Math.max(-0.98, Math.min(0.98, dx / vaultR));
  const sinT = Math.sqrt(Math.max(0.01, 1 - ratio * ratio));
  const ceilingY = springY + vaultH * sinT;
  const nx = -dx / (vaultR * vaultR);
  const ny = -(vaultH * sinT) / (vaultH * vaultH);
  const nLen = Math.hypot(nx, ny) || 1;
  const unx = nx / nLen, uny = ny / nLen;
  const tilt = Math.atan2(unx, -uny); // angle aligning local -Y straight down vault inward normal around Z axis

  // Fixed wrought-iron ceiling rose plate + anchor eyelet bolted into the stone vault
  const rose = new GeoBuilder(`necroDet_censerAnchor_${idx}`, null);
  rose.addBox(0, 0, 0, 0.24, 0.045, 0.24, 0, 1.0, 0.008);
  rose.addLathe(0, -0.055, 0, [[0.065, 0], [0.075, 0.025], [0.048, 0.055]], 8);
  const roseMesh = rose.toMesh(scene, mats.necroWroughtIron);
  if (roseMesh) {
    roseMesh.position.set(x, ceilingY + 0.012, z);
    roseMesh.rotation.z = tilt;
    roseMesh.freezeWorldMatrix();
    meshes.push(roseMesh);
  }
  // Vertical iron ring hook seated directly beneath ceiling plate
  ironStatic.addSweptTube([
    [x, ceilingY + 0.02, z],
    [x + unx * 0.04, ceilingY - 0.03, z],
    [x + unx * 0.08, ceilingY - 0.075, z],
    [x, ceilingY - 0.09, z],
  ], 0.011, { sides: 6 });

  // Pivoted swinging assembly hanging directly from the eyelet hook
  const pivot = new TransformNode(`necro_censerPivot_${idx}`, scene);
  pivot.position.set(x, ceilingY - 0.065, z);

  const pIron = new GeoBuilder(`necroDet_censerIron_${idx}`, null);
  const pBronze = new GeoBuilder(`necroDet_censerBronze_${idx}`, null);
  const pEmber = new GeoBuilder(`necroDet_censerEmber_${idx}`, null);

  // Chain rod (with subtle link beads) descending to crown ring
  pIron.addStrut([0, 0, 0], [0, -drop + 0.34, 0], 0.011, 0.011, 5);
  for (let ly = -0.14; ly > -drop + 0.38; ly -= 0.16) {
    pIron.addLathe(0, ly, 0, [[0.018, 0], [0.022, 0.02], [0.018, 0.04]], 6);
  }
  pIron.addLathe(0, -drop + 0.32, 0, [[0.045, 0], [0.052, 0.025], [0.035, 0.055]], 8);
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * PI) / 3;
    pIron.addStrut([0, -drop + 0.33, 0], [Math.cos(a) * 0.16, -drop + 0.10, Math.sin(a) * 0.16], 0.008, 0.008, 5);
  }
  pBronze.addLathe(0, -drop - 0.08, 0, [
    [0.035, 0], [0.16, 0.08], [0.195, 0.16], [0.165, 0.22], [0.125, 0.28], [0.04, 0.36],
  ], 10);
  pEmber.addLathe(0, -drop + 0.15, 0, [[0.115, 0], [0.082, 0.04]], 8);

  for (const [b, m] of [[pIron, mats.necroWroughtIron], [pBronze, mats.necroVerdigrisUrn], [pEmber, mats.ember]]) {
    const mesh = b.toMesh(scene, m);
    if (mesh) {
      mesh.parent = pivot;
      meshes.push(mesh);
    }
  }

  // Soft curling vertical incense plume ribbons rising gently out of the censer lid
  const incMesh = new Mesh(`necroDet_incense_${idx}`, scene);
  const pos = [], nrm = [], uv = [], col = [], indices = [];
  const baseY = -drop + 0.24, plumeH = 1.48, plumeW = 0.62;
  const segY = 5;
  for (let q = 0; q < 2; q++) {
    const ang = q * (PI / 2) + 0.35;
    const tx = Math.cos(ang) * plumeW * 0.5;
    const tz = Math.sin(ang) * plumeW * 0.5;
    const start = pos.length / 3;
    for (let r = 0; r <= segY; r++) {
      const f = r / segY;
      const py = baseY + f * plumeH;
      pos.push(-tx, py, -tz, tx, py, tz);
      nrm.push(0, 0, 1, 0, 0, 1);
      uv.push(0, f, 1, f);
      col.push(phase + q * 0.37, 1, 1, 1, phase + q * 0.37, 1, 1, 1);
    }
    for (let r = 0; r < segY; r++) {
      const b = start + r * 2;
      indices.push(b, b + 1, b + 3, b, b + 3, b + 2);
    }
  }
  const vd = new VertexData();
  vd.positions = pos; vd.normals = nrm; vd.uvs = uv; vd.colors = col; vd.indices = indices;
  vd.applyToMesh(incMesh);
  incMesh.material = mats.necroIncense;
  incMesh.alphaIndex = 5;
  incMesh.isPickable = false;
  incMesh.alwaysSelectAsActiveMesh = true;
  incMesh.parent = pivot;
  meshes.push(incMesh);

  return { pivot, phase };
}

function addUrn(matBuf, x, y, z, scale = 1.0) {
  matBuf.addLathe(x, y, z, [
    [0.11 * scale, 0], [0.10 * scale, 0.05 * scale], [0.06 * scale, 0.11 * scale],
    [0.17 * scale, 0.28 * scale], [0.18 * scale, 0.40 * scale], [0.11 * scale, 0.50 * scale],
    [0.14 * scale, 0.56 * scale], [0.10 * scale, 0.60 * scale], [0.04 * scale, 0.68 * scale],
  ], 10);
}

function addAltarSarcophagus(monument, limestone, urnBronze, brass, x, z) {
  // Base plinth & carved gothic blind-arch chest
  monument.addBox(x, FLOOR + 0.12, z, 2.25, 0.24, 1.06, 0, TILE, 0.03);
  monument.addBox(x, FLOOR + 0.54, z, 1.94, 0.64, 0.84, 0, TILE, 0.03);
  // Corner engaged limestone colonnettes (seated firmly into lower plinth & upper lid)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    limestone.addLathe(x + sx * 0.94, FLOOR + 0.22, z + sz * 0.38, [[0.075, 0], [0.06, 0.06], [0.055, 0.58], [0.088, 0.66]], 8);
  }
  // Smooth warm carved limestone stepped lid (zero street-cobble seams!)
  limestone.addBox(x, FLOOR + 0.93, z, 2.08, 0.14, 0.96, 0, 2.2, 0.025);
  limestone.addBox(x, FLOOR + 1.05, z, 1.66, 0.12, 0.64, 0, 2.0, 0.025);
  // Sculpted knightly funerary sword-cross resting cleanly on the tomb lid (patinated bronze + small brass star medallion)
  const sy = FLOOR + 1.115;
  // Tapered sword blade pointing toward +X with central ridge
  urnBronze.addBox(x + 0.20, sy + 0.015, z, 0.92, 0.028, 0.068, 0, 1.0, 0.005);
  urnBronze.addStrut([x + 0.66, sy + 0.016, z], [x + 0.80, sy + 0.012, z], 0.032, 0.006, 4);
  // Crossguard quillons with flared finials
  urnBronze.addBox(x - 0.24, sy + 0.022, z, 0.065, 0.038, 0.42, 0, 1.0, 0.006);
  for (const s of [-1, 1]) {
    urnBronze.addLathe(x - 0.24, sy + 0.005, z + s * 0.22, [[0.036, 0], [0.044, 0.022], [0.022, 0.042]], 8);
  }
  // Grip & round pommel
  urnBronze.addBox(x - 0.40, sy + 0.020, z, 0.28, 0.032, 0.048, 0, 1.0, 0.005);
  urnBronze.addLathe(x - 0.57, sy + 0.002, z, [[0.056, 0], [0.068, 0.024], [0.042, 0.048]], 10);
  // Subtle inlaid brass astral boss at the crossguard heart
  brass.addLathe(x - 0.24, sy + 0.036, z, [[0.044, 0], [0.038, 0.012], [0.018, 0.018]], 8);
}

function addIronFence(iron, x0, z0, x1, z1, yBase, height = 0.82) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const count = Math.max(2, Math.floor(len / 0.22));
  iron.addStrut([x0, yBase + 0.18, z0], [x1, yBase + 0.18, z1], 0.018, 0.018, 6);
  iron.addStrut([x0, yBase + height - 0.14, z0], [x1, yBase + height - 0.14, z1], 0.018, 0.018, 6);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const px = x0 + (x1 - x0) * t;
    const pz = z0 + (z1 - z0) * t;
    const end = (i === 0 || i === count);
    iron.addStrut([px, yBase, pz], [px, yBase + height + (end ? 0.12 : 0), pz], end ? 0.028 : 0.012, end ? 0.026 : 0.011, 5);
    iron.addLathe(px, yBase + height + (end ? 0.10 : -0.02), pz, [[end ? 0.042 : 0.026, 0], [0.008, end ? 0.14 : 0.10]], 5);
  }
}

function addCelticCross(limestone, x, y, z, yaw = 0, scale = 1.0) {
  // Unified warm-grey fine carved limestone across plinth, shaft, arms, ring & boss (no fragmented arch UVs!)
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const rot = (dx, dy, dz) => [x + dx * c + dz * s, y + dy, z - dx * s + dz * c];
  limestone.addBox(x, y + 0.08 * scale, z, 0.68 * scale, 0.16 * scale, 0.58 * scale, yaw, 1.8, 0.025);
  limestone.addBox(x, y + 0.24 * scale, z, 0.50 * scale, 0.16 * scale, 0.42 * scale, yaw, 1.8, 0.022);
  limestone.addBox(x, y + 1.02 * scale, z, 0.24 * scale, 1.40 * scale, 0.17 * scale, yaw, 1.6, 0.02);
  limestone.addBox(x, y + 1.32 * scale, z, 0.86 * scale, 0.21 * scale, 0.16 * scale, yaw, 1.6, 0.02);
  // Closed Celtic halo ring seated squarely in the exact cross plane (dz = 0) in matching limestone
  const ring = Array.from({ length: 20 }, (_, i) => {
    const t = (i * 2 * PI) / 20;
    return rot(Math.cos(t) * 0.29 * scale, 1.32 * scale + Math.sin(t) * 0.29 * scale, 0);
  });
  limestone.addSweptTube(ring, 0.048 * scale, { sides: 6, closed: true });
  // Small carved stone boss medallion marking the intersection on both faces
  for (const side of [-1, 1]) {
    const [bx, by, bz] = rot(0, 1.32 * scale, side * 0.082 * scale);
    limestone.addBox(bx, by, bz, 0.16 * scale, 0.16 * scale, 0.036 * scale, yaw, 1.0, 0.008);
  }
}

function addHeadstone(epitaph, monument, x, y, z, w, h, yaw = 0) {
  // Match GeoBuilder.addBox rotY sign: [x + dx*c + dz*s, y + dy, z - dx*s + dz*c]
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const d = 0.14;
  monument.addBox(x, y + 0.08, z, w + 0.16, 0.16, d + 0.14, yaw, TILE, 0.02);
  monument.addBox(x, y + 0.16 + h * 0.5, z, w, h, d, yaw, TILE, 0.02);
  // Front & back epitaph relief panels aligned strictly flush with both faces
  for (const side of [-1, 1]) {
    const ox = s * (d * 0.5 + 0.008) * side;
    const oz = c * (d * 0.5 + 0.008) * side;
    const tx = c * (w * 0.45), tz = -s * (w * 0.45);
    epitaph.addQuad(
      [x + ox - tx, y + 0.20, z + oz - tz],
      [x + ox + tx, y + 0.20, z + oz + tz],
      [x + ox + tx, y + 0.16 + h * 0.94, z + oz + tz],
      [x + ox - tx, y + 0.16 + h * 0.94, z + oz - tz],
      [s * side, 0, c * side],
      side > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[1, 0], [0, 0], [0, 1], [1, 1]]
    );
  }
}

function addStoneLanternShrine(monument, slate, iron, wax, flameBuf, haloBuf, lightDefs, x, y, z, phase = 0) {
  monument.addLathe(x, y, z, [[0.34, 0], [0.32, 0.16], [0.18, 0.28], [0.15, 1.15], [0.28, 1.28], [0.30, 1.38]], 6);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + PI / 4;
    iron.addStrut([x + Math.cos(a) * 0.19, y + 1.38, z + Math.sin(a) * 0.19], [x + Math.cos(a) * 0.19, y + 1.78, z + Math.sin(a) * 0.19], 0.016, 0.016, 5);
  }
  slate.addLathe(x, y + 1.74, z, [[0.38, 0], [0.42, 0.06], [0.24, 0.24], [0.10, 0.36], [0.04, 0.48]], 6);
  wax.addLathe(x, y + 1.38, z, [[0.048, 0], [0.042, 0.14]], 8);
  iron.addStrut([x, y + 1.515, z], [x, y + 1.535, z], 0.004, 0.003, 4);
  addFlameAndHalo(flameBuf, haloBuf, x, y + 1.528, z, 1.15, 0.38, phase, 1.0, 0.64, 0.25);
  addLight(lightDefs, x, y + 1.62, z, 11.5, 1.0, 0.60, 0.26, 3.6, 0.09, 4.6, phase);
}

function addIvyDrape(ivyBuilder, x, yTop, z, w, h, nx, nz) {
  const sx = -nz, sz = nx;
  ivyBuilder.addQuad(
    [x - sx * w * 0.5, yTop - h, z - sz * w * 0.5],
    [x + sx * w * 0.5, yTop - h, z + sz * w * 0.5],
    [x + sx * w * 0.5, yTop, z + sz * w * 0.5],
    [x - sx * w * 0.5, yTop, z - sz * w * 0.5],
    [nx, 0.12, nz],
    [[0, 0], [1, 0], [1, 1], [0, 1]]
  );
}

export function buildNecropolisDetails(scene, mats, colliders) {
  const rng = createRng(0x4e43524f);
  const lightDefs = [];
  const meshes = [];

  const stone = new GeoBuilder('necroDet_stone', null);
  const monument = new GeoBuilder('necroDet_monument', null);
  const limestone = new GeoBuilder('necroDet_limestone', null);
  const slate = new GeoBuilder('necroDet_slate', null);
  const brass = new GeoBuilder('necroDet_brass', null);
  const iron = new GeoBuilder('necroDet_iron', null);
  const urnBronze = new GeoBuilder('necroDet_urnBronze', null);
  const ceramic = new GeoBuilder('necroDet_ceramic', null);
  const wax = new GeoBuilder('necroDet_wax', null);
  const bark = new GeoBuilder('necroDet_bark', null);
  const yew = new GeoBuilder('necroDet_yew', null);
  const moss = new GeoBuilder('necroDet_moss', null);
  const fern = new GeoBuilder('necroDet_fern', null);
  const deadIvy = new GeoBuilder('necroDet_deadIvy', null);
  const withered = new GeoBuilder('necroDet_withered', null);
  const nightFlowers = new GeoBuilder('necroDet_nightFlowers', null);
  const epitaph = new GeoBuilder('necroDet_epitaph', null);
  const ledger = new GeoBuilder('necroDet_ledger', null);
  const banner = new GeoBuilder('necroDet_banner', null);
  const swingingCensers = [];

  const flameBuf = { positions: [], normals: [], uvs: [], colors: [], indices: [] };
  const haloBuf = { positions: [], normals: [], uvs: [], colors: [], indices: [] };
  const moteBuf = { positions: [], normals: [], uvs: [], colors: [], indices: [] };

  // ---------------------------------------------------------------------------
  // 1. TAZED BRASS PROCESSIONAL COMPASS INLAYS (sits cleanly at FLOOR + 0.024)
  // ---------------------------------------------------------------------------
  const cx = 24, cz = -39.6, cy = FLOOR + 0.024;
  for (let i = 0; i < 48; i++) {
    const a0 = (i * PI) / 24, a1 = ((i + 1) * PI) / 24;
    for (const [r0, r1] of [[3.76, 3.88], [4.08, 4.20], [1.16, 1.27]]) {
      brass.addQuad(
        [cx + Math.cos(a0) * r0, cy, cz + Math.sin(a0) * r0],
        [cx + Math.cos(a0) * r1, cy, cz + Math.sin(a0) * r1],
        [cx + Math.cos(a1) * r1, cy, cz + Math.sin(a1) * r1],
        [cx + Math.cos(a1) * r0, cy, cz + Math.sin(a1) * r0],
        [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]
      );
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    const tip = i % 2 === 0 ? 3.74 : 2.98;
    const nx = -Math.sin(a) * 0.06, nz = Math.cos(a) * 0.06;
    brass.addQuad(
      [cx + Math.cos(a) * 0.42 - nx, cy + 0.002, cz + Math.sin(a) * 0.42 - nz],
      [cx + Math.cos(a) * 0.42 + nx, cy + 0.002, cz + Math.sin(a) * 0.42 + nz],
      [cx + Math.cos(a) * tip + nx * 0.16, cy + 0.002, cz + Math.sin(a) * tip + nz * 0.16],
      [cx + Math.cos(a) * tip - nx * 0.16, cy + 0.002, cz + Math.sin(a) * tip - nz * 0.16],
      [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]
    );
  }
  brass.addLathe(cx, FLOOR + 0.015, cz, [[0.44, 0], [0.40, 0.025], [0.22, 0.04], [0.0, 0.045]], 16);

  // ---------------------------------------------------------------------------
  // 2. (Armillary socket pedestal moved to buildKeeperEncounter.js so zero orphan shows when Keeper is absent)
  // ---------------------------------------------------------------------------

  // ---------------------------------------------------------------------------
  // 3. FOUR MOSSY MEMORIAL PLOTS + 3 ANCIENT WEEPING YEW TREES (corner-safe!)
  // ---------------------------------------------------------------------------
  const addGraveBed = (x0, x1, z0, z1, h = 0.24, tag = 'grave-bed') => {
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    stone.addBox(mx, FLOOR + h * 0.5, mz, w, h, d, 0, TILE, 0.03);
    slate.addBox(mx, FLOOR + h + 0.025, mz, w + 0.08, 0.05, d + 0.08, 0, TILE, 0.02);
    // Recessed mossy turf slab inside kerb
    moss.addQuad(
      [x0 + 0.12, FLOOR + h + 0.056, z0 + 0.12],
      [x1 - 0.12, FLOOR + h + 0.056, z0 + 0.12],
      [x1 - 0.12, FLOOR + h + 0.056, z1 - 0.12],
      [x0 + 0.12, FLOOR + h + 0.056, z1 - 0.12],
      [0, 1, 0], [[0, 0], [w * 0.7, 0], [w * 0.7, d * 0.7], [0, d * 0.7]]
    );
    addBoxCollider(colliders, x0, x1, z0, z1, tag);
    return FLOOR + h + 0.056;
  };

  // NW Hero Memorial Plot (frames descent view; stone lantern placed cleanly outside kerb!)
  const nwY = addGraveBed(14.15, 19.65, -33.05, -30.85, 0.26, 'nw-plot');
  addWeepingYew(bark, yew, 15.65, nwY, -31.85, 6.5, 0.32, -0.22, rng, 1.25);
  addCelticCross(limestone, 18.90, nwY, -31.75, 0.16, 1.02);
  addHeadstone(epitaph, monument, 14.70, nwY, -32.25, 0.58, 0.88, -0.15);
  // Carved horizontal ledger slab: stone kerb body + full-UV top relief quad (repeat:false)
  monument.addBox(17.55, nwY + 0.068, -31.95, 0.86, 0.136, 1.44, 0.04, TILE, 0.02);
  {
    const lx = 17.55, lz = -31.95, ly = nwY + 0.141, hw = 0.41, hd = 0.70, lyaw = 0.04;
    const lc = Math.cos(lyaw), ls = Math.sin(lyaw);
    const lpt = (dx, dz) => [lx + dx * lc + dz * ls, ly, lz - dx * ls + dz * lc];
    ledger.addQuad(lpt(-hw, hd), lpt(hw, hd), lpt(hw, -hd), lpt(-hw, -hd), [0, 1, 0], [[1, 1], [0, 1], [0, 0], [1, 0]]);
  }
  addIronFence(iron, 14.25, -33.00, 19.55, -33.00, FLOOR + 0.28, 0.74);
  // Exterior court corner stone lantern clear of fence, tree canopy & walkway
  addStoneLanternShrine(monument, slate, iron, wax, flameBuf, haloBuf, lightDefs, 20.15, FLOOR, -32.70, 0.9);
  addBoxCollider(colliders, 19.80, 20.50, -33.05, -32.35, 'nw-lantern');
  for (const [fx, fz, matB] of [[14.55, -31.25, fern], [15.10, -31.22, nightFlowers], [16.55, -32.68, withered], [16.82, -31.20, fern], [18.38, -32.68, nightFlowers], [19.35, -32.68, withered]]) {
    addFoliageTuft(matB, fx, nwY, fz, 0.44, 0.40, rng, 3);
  }

  // NE Memorial Plot (tree, bare carved obelisk & headstone strictly separated!)
  const neY = addGraveBed(30.25, 33.90, -33.05, -30.85, 0.24, 'ne-plot');
  addWeepingYew(bark, yew, 32.55, neY, -31.85, 5.9, -0.26, -0.20, rng, 1.10);
  // Tall funerary obelisk (clean carved limestone without distracting brass band)
  monument.addLathe(30.85, neY, -31.80, [[0.34, 0], [0.30, 0.24], [0.22, 0.36], [0.18, 2.05], [0.02, 2.48]], 4);
  addHeadstone(epitaph, monument, 33.40, neY, -32.45, 0.54, 0.82, 0.22);
  addIronFence(iron, 30.35, -33.00, 33.80, -33.00, FLOOR + 0.26, 0.72);
  for (const [fx, fz, matB] of [[30.52, -31.20, fern], [31.38, -32.65, nightFlowers], [31.65, -31.22, withered], [33.55, -31.22, nightFlowers]]) {
    addFoliageTuft(matB, fx, neY, fz, 0.44, 0.38, rng, 3);
  }

  // SW Sanctuary Bed (lantern moved cleanly outside iron fence onto courtyard stone!)
  const swY = addGraveBed(14.05, 16.25, -45.75, -43.35, 0.24, 'sw-plot');
  addWeepingYew(bark, yew, 14.80, swY, -45.05, 5.4, 0.22, 0.16, rng, 0.96);
  addHeadstone(epitaph, monument, 15.45, swY, -43.90, 0.52, 0.78, 0.32);
  addIronFence(iron, 16.20, -45.65, 16.20, -43.45, FLOOR + 0.26, 0.64);
  // Exterior court stone lantern seated cleanly on flagstone clear of tree canopy, fence & Keeper patrol
  addStoneLanternShrine(monument, slate, iron, wax, flameBuf, haloBuf, lightDefs, 16.75, FLOOR, -43.20, 2.4);
  addBoxCollider(colliders, 16.40, 17.10, -43.55, -42.85, 'sw-lantern');
  for (const [fx, fz, matB] of [[14.38, -43.75, fern], [15.72, -45.38, nightFlowers], [15.80, -44.70, withered]]) {
    addFoliageTuft(matB, fx, swY, fz, 0.42, 0.38, rng, 3);
  }

  // SE Memorial Bed (urn & Celtic cross generously spaced; bushes pulled well clear of both plinths!)
  const seY = addGraveBed(31.70, 33.95, -45.75, -43.70, 0.24, 'se-plot');
  monument.addLathe(33.30, seY, -44.85, [[0.30, 0], [0.27, 0.14], [0.18, 0.28], [0.16, 1.05], [0.25, 1.18]], 8);
  addUrn(urnBronze, 33.30, seY + 1.18, -44.85, 1.14);
  addCelticCross(limestone, 32.36, seY, -44.82, -0.16, 0.82);
  addIronFence(iron, 31.78, -43.76, 33.85, -43.76, FLOOR + 0.26, 0.64);
  for (const [fx, fz, matB] of [[31.95, -45.52, withered], [32.72, -45.52, nightFlowers], [33.62, -45.52, fern], [32.85, -44.02, nightFlowers]]) {
    addFoliageTuft(matB, fx, seY, fz, 0.38, 0.36, rng, 3);
  }
  addLight(lightDefs, 33.15, seY + 1.85, -44.45, 7.5, 0.68, 0.82, 1.0, 1.4, 0.04, 1.8, 5.3);

  // ---------------------------------------------------------------------------
  // 4. CRYPT INTERIORS (All 5 bays richly dressed & warmly vs coolly lit!)
  // ---------------------------------------------------------------------------
  // Bay 1: West Ossuary / Columbarium with stone pigeonhole dividers & verdigris bronze urns
  monument.addBox(10.85, FLOOR + 1.35, -56.45, 3.2, 2.70, 0.68, 0, TILE, 0.03);
  for (const dx of [-1.42, -0.47, 0.47, 1.42]) {
    slate.addBox(10.85 + dx, FLOOR + 1.38, -56.18, 0.10, 2.48, 0.72, 0, TILE, 0.02);
  }
  for (const sy of [FLOOR + 0.72, FLOOR + 1.42, FLOOR + 2.12]) {
    slate.addBox(10.85, sy, -56.18, 3.36, 0.10, 0.80, 0, TILE, 0.02);
    for (let u = -1; u <= 1; u++) {
      const pick = (u + Math.round(sy * 10)) % 3;
      const matBuf = pick === 0 ? urnBronze : pick === 1 ? monument : slate;
      addUrn(matBuf, 10.85 + u * 0.94, sy + 0.05, -56.14, 0.78 + (u === 0 ? 0.12 : 0));
    }
  }
  monument.addBox(9.20, FLOOR + 0.36, -54.85, 0.95, 0.72, 0.62, 0.06, TILE, 0.025);
  iron.addBox(9.20, FLOOR + 0.36, -54.85, 0.99, 0.06, 0.66, 0.06, 1.0, 0.006);
  addHangingLantern(iron, wax, flameBuf, haloBuf, lightDefs, 10.90, FLOOR + 4.38, -52.20, 1.22, 3.6, 10.5, 1.3);
  addCandelabra(iron, wax, flameBuf, haloBuf, lightDefs, 12.15, FLOOR, -55.10, 1.45, 2.2, 8.5, 2.7);
  addHangingBanner(banner, iron, 8.18, FLOOR + 3.15, -51.60, 1.10, 2.25, 1, 0, 0.18);

  // Bay 2: West Nave Crypt (x = 17.1)
  addAltarSarcophagus(monument, limestone, urnBronze, brass, 17.10, -56.05);
  addCandelabra(iron, wax, flameBuf, haloBuf, lightDefs, 15.55, FLOOR, -54.85, 1.62, 3.0, 9.5, 3.1);
  addHangingLantern(iron, wax, flameBuf, haloBuf, lightDefs, 17.10, FLOOR + 4.63, -51.80, 1.32, 3.4, 10.8, 0.6);
  addHangingBanner(banner, iron, 17.10, FLOOR + 4.10, -56.82, 1.22, 2.38, 0, 1, 0.18);

  // Bay 3: Central Crypt of the Unseen Sky (x = 24.0)
  // Twin tall amber candelabras + swinging bronze censers bolted onto vault rose plates with curling incense wisps!
  addCandelabra(iron, wax, flameBuf, haloBuf, lightDefs, 21.75, FLOOR, -55.95, 1.88, 3.8, 10.5, 0.4);
  addCandelabra(iron, wax, flameBuf, haloBuf, lightDefs, 26.25, FLOOR, -55.95, 1.88, 3.8, 10.5, 4.1);
  swingingCensers.push(buildSwingingCenser(scene, iron, mats, meshes, 0, 21.75, 24.0, 3.25, 2.75, FLOOR + 2.65, -50.65, 1.78, 0.0));
  swingingCensers.push(buildSwingingCenser(scene, iron, mats, meshes, 1, 26.25, 24.0, 3.25, 2.75, FLOOR + 2.65, -50.65, 1.78, 2.15));
  // Centered squarely between the carved relief frame (22.85/25.15) and engaged colonnettes (21.17/26.83), well below vault curve!
  addHangingBanner(banner, iron, 21.95, FLOOR + 3.65, -56.82, 0.88, 1.66, 0, 1, 0.18);
  addHangingBanner(banner, iron, 26.05, FLOOR + 3.65, -56.82, 0.88, 1.66, 0, 1, 0.18);
  // Subtle overhead sapphire bounce pool matching the astral basin below
  addLight(lightDefs, 24.0, FLOOR + 3.65, -52.85, 11.0, 0.34, 0.62, 1.0, 3.2, 0.04, 1.4, 2.0);

  // Bay 4: East Nave Crypt (x = 30.9)
  addAltarSarcophagus(monument, limestone, urnBronze, brass, 30.90, -56.05);
  addCandelabra(iron, wax, flameBuf, haloBuf, lightDefs, 32.45, FLOOR, -54.85, 1.62, 3.0, 9.5, 1.9);
  addHangingLantern(iron, wax, flameBuf, haloBuf, lightDefs, 30.90, FLOOR + 4.63, -51.80, 1.32, 3.4, 10.8, 4.8);
  addHangingBanner(banner, iron, 30.90, FLOOR + 4.10, -56.82, 1.22, 2.38, 0, 1, 0.18);

  // Bay 5: East Ossuary framing existing reliquary screen (x = 37.1, clear of side walls r=1.92)
  addCandelabra(iron, wax, flameBuf, haloBuf, lightDefs, 35.66, FLOOR, -54.78, 1.55, 3.2, 10.0, 5.2);
  addCandelabra(iron, wax, flameBuf, haloBuf, lightDefs, 38.54, FLOOR, -54.78, 1.55, 3.2, 10.0, 0.8);
  for (const ux of [35.45, 38.75]) {
    monument.addLathe(ux, FLOOR, -52.95, [[0.24, 0], [0.22, 0.14], [0.15, 0.24], [0.14, 0.82], [0.22, 0.92]], 8);
    addUrn(urnBronze, ux, FLOOR + 0.92, -52.95, 0.95);
  }
  addHangingLantern(iron, wax, flameBuf, haloBuf, lightDefs, 37.10, FLOOR + 4.38, -52.20, 1.22, 3.6, 10.5, 3.5);
  addHangingBanner(banner, iron, 39.82, FLOOR + 3.15, -51.60, 1.10, 2.25, -1, 0, 0.18);

  // ---------------------------------------------------------------------------
  // 5. WEST & EAST GALLERY SANCTUARY LANTERNS, BENCHES, URNS & IVY
  // ---------------------------------------------------------------------------
  for (const gx of [10.65, 37.35]) {
    for (let i = 0; i < 3; i++) {
      const gz = -33.25 - i * 5.25;
      addHangingLantern(iron, wax, flameBuf, haloBuf, lightDefs, gx, FLOOR + 4.52, gz, 1.22, 2.9, 9.6, gx + i * 1.4);
    }
  }
  // Low stone benches & corner urns clear of every walkable corridor!
  for (const [bx, bz, yaw] of [[8.75, -32.45, 0], [39.15, -32.65, 0]]) {
    monument.addBox(bx, FLOOR + 0.24, bz - 0.52, 0.52, 0.48, 0.22, yaw, TILE, 0.02);
    monument.addBox(bx, FLOOR + 0.24, bz + 0.52, 0.52, 0.48, 0.22, yaw, TILE, 0.02);
    slate.addBox(bx, FLOOR + 0.51, bz, 0.58, 0.10, 1.42, yaw, TILE, 0.02);
    addUrn(ceramic, bx + (bx < 20 ? -0.1 : 0.1), FLOOR, bz + 1.02, 0.88);
  }
  addUrn(urnBronze, 8.65, FLOOR, -45.05, 1.10);
  addUrn(ceramic, 9.05, FLOOR, -45.35, 0.84);
  monument.addBox(39.20, FLOOR + 0.34, -45.10, 0.88, 0.68, 0.96, 0, TILE, 0.025);
  addUrn(urnBronze, 39.20, FLOOR + 0.68, -45.10, 0.96);

  // Bell Shrine warm golden lantern illuminating the cast bronze bell!
  addWallBracketLantern(iron, wax, flameBuf, haloBuf, lightDefs, 29.61, FLOOR + 2.45, -37.25, 29.61, -37.80, 3.8, 10.5, 4.4);
  // Subtle lower-flight stair outer parapet bracket lanterns guiding descent
  addWallBracketLantern(iron, wax, flameBuf, haloBuf, lightDefs, 26.08, N.STAIR_LANDING_Y - 1.2, -25.15, 25.80, -25.15, 3.1, 10.0, 2.2);
  addWallBracketLantern(iron, wax, flameBuf, haloBuf, lightDefs, 28.52, N.STAIR_LANDING_Y - 2.35, -28.05, 28.80, -28.05, 3.1, 10.0, 5.7);

  // ---------------------------------------------------------------------------
  // 6. HERO SWAYING FUNERARY MOURNING BANNERS (all firmly bolted into masonry!)
  // ---------------------------------------------------------------------------
  // Mounted high on the Viaduct bridge buttress columns (north face z = -14.11, width 0.56 m), clear above portal arch!
  addHangingBanner(banner, iron, 20.40, 4.50, -13.95, 0.54, 1.32, 0, 1, 0.16);
  addHangingBanner(banner, iron, 24.40, 4.50, -13.95, 0.54, 1.32, 0, 1, 0.16);
  // Mounted inside the court strictly below COURT_WALL_TOP (FLOOR + 2.85) on north wall face (z = -29.85)
  addHangingBanner(banner, iron, 23.80, FLOOR + 2.52, R.court.z1 - 0.16, 0.88, 1.62, 0, -1, 0.16);
  addHangingBanner(banner, iron, 30.80, FLOOR + 2.52, R.court.z1 - 0.16, 0.88, 1.62, 0, -1, 0.16);
  // Mounted cleanly on upper stepped Central Crypt buttresses (front + 0.46, above lower belt FLOOR + 3.52)
  addHangingBanner(banner, iron, 20.38, FLOOR + 5.45, NECROPOLIS_CRYPT_FACE_Z + 0.62, 0.62, 1.52, 0, 1, 0.16);
  addHangingBanner(banner, iron, 27.62, FLOOR + 5.45, NECROPOLIS_CRYPT_FACE_Z + 0.62, 0.62, 1.52, 0, 1, 0.16);

  // ---------------------------------------------------------------------------
  // 7. ASYMMETRIC ORGANIC GRAVEYARD IVY (no mirrored lone vines across empty arch openings!)
  // ---------------------------------------------------------------------------
  const front = NECROPOLIS_CRYPT_FACE_Z;
  // East crypt corner: lush aged cascading cluster hugging stone buttress & upper parapet
  addIvyDrape(deadIvy, 34.30, FLOOR + 5.65, front + 0.48, 1.38, 2.95, 0, 1);
  addIvyDrape(deadIvy, 33.42, FLOOR + 6.18, front + 0.12, 1.65, 2.05, 0, 1);
  addIvyDrape(deadIvy, 34.86, FLOOR + 3.60, front + 0.12, 1.12, 1.95, 0, 1);
  // West north wall & lower west corner: sparse, distinctly different height & silhouette
  addIvyDrape(deadIvy, 21.35, FLOOR + 2.82, R.lower.z0 - 0.08, 1.85, 2.05, 0, -1);
  addIvyDrape(deadIvy, 8.08, FLOOR + 2.42, -41.15, 1.50, 2.15, 1, 0);
  // Small single weathered tuft low near the east gallery rear wall (far from west match)
  addIvyDrape(deadIvy, 39.92, FLOOR + 2.10, -39.40, 1.35, 1.75, -1, 0);

  // ---------------------------------------------------------------------------
  // 8. BACKLIT SAPPHIRE ROSE OCULUS STAINED GLASS (inside Crypt Gable ring!)
  // ---------------------------------------------------------------------------
  const oculusMesh = new Mesh('necro_oculusGlass', scene);
  const oY = FLOOR + 6.98, oZ = front + 0.064, oR = 0.62;
  const ovd = new VertexData();
  ovd.positions = [
    24 - oR, oY - oR, oZ,
    24 + oR, oY - oR, oZ,
    24 + oR, oY + oR, oZ,
    24 - oR, oY + oR, oZ,
  ];
  ovd.normals = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1];
  ovd.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
  ovd.indices = [0, 1, 2, 0, 2, 3];
  ovd.applyToMesh(oculusMesh);
  oculusMesh.material = mats.necroOculus;
  oculusMesh.alphaIndex = 2;
  oculusMesh.isPickable = false;
  oculusMesh.freezeWorldMatrix();
  meshes.push(oculusMesh);
  // Soft sapphire glow spill right around the exterior rose window
  addLight(lightDefs, 24.0, oY, oZ + 0.65, 8.5, 0.36, 0.62, 1.0, 2.8, 0.03, 1.2, 0.5);

  // ---------------------------------------------------------------------------
  // 9. VOLUMETRIC MOONLIGHT SHAFTS & STAR-BASIN ASTRAL COLUMN
  // ---------------------------------------------------------------------------
  const addShaft = (name, x0, y0, z0, x1, y1, z1, rBot, rTop, mat) => {
    const mesh = new Mesh(name, scene);
    const sides = 14;
    const pos = [], nrm = [], uv = [], idx = [];
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      pos.push(x0 + ca * rBot, y0, z0 + sa * rBot);
      nrm.push(ca, 0.1, sa);
      uv.push(i / sides, 0);
      pos.push(x1 + ca * rTop, y1, z1 + sa * rTop);
      nrm.push(ca, 0.1, sa);
      uv.push(i / sides, 1);
    }
    for (let i = 0; i < sides; i++) {
      const b = i * 2;
      idx.push(b, b + 1, b + 3, b, b + 3, b + 2);
    }
    const vd = new VertexData();
    vd.positions = pos; vd.normals = nrm; vd.uvs = uv; vd.indices = idx;
    vd.applyToMesh(mesh);
    mesh.material = mat;
    mesh.alphaIndex = 5;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.freezeWorldMatrix();
    meshes.push(mesh);
  };
  // Dramatic slanting moonbeams crossing the sunken courtyard!
  addShaft('necro_moonRayA', 21.8, FLOOR + 0.05, -39.4, 14.5, FLOOR + 13.5, -33.2, 3.0, 1.85, mats.necroGodRay);
  addShaft('necro_moonRayB', 26.8, FLOOR + 0.05, -42.5, 32.5, FLOOR + 13.0, -35.8, 2.35, 1.45, mats.necroGodRay);
  // Ethereal sapphire-cyan astral column rising from the Star Basin inside the Crypt!
  addShaft('necro_starColumn', 24.0, FLOOR + 0.34, -52.50, 24.0, FLOOR + 5.05, -52.62, 1.55, 0.90, mats.necroStarBeam);

  // Glowing sapphire astral crystals seated inside the portal's two flanking iron votive bowls
  const pOrbBuf = new GeoBuilder('necro_portalOrbs');
  for (const s of [-1, 1]) {
    const ox = 24.0 + s * 1.88;
    const oz = -52.26;
    pOrbBuf.addLathe(ox, FLOOR + 0.92, oz, [
      [0.015, 0.0], [0.068, 0.055], [0.072, 0.105], [0.036, 0.175], [0.004, 0.225],
    ], 6, { capBottom: true, capTop: true });
    // Soft cold sapphire halo sprite rising right off the crystal core
    const hBase = haloBuf.positions.length / 3;
    const cy = FLOOR + 1.04;
    haloBuf.positions.push(ox, cy, oz, ox, cy, oz, ox, cy, oz, ox, cy, oz);
    haloBuf.uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (let k = 0; k < 4; k++) {
      haloBuf.normals.push(0.46, 1.3 + s * 0.7, 0.38);
      haloBuf.colors.push(0.32, 0.68, 1.0, 0.72);
    }
    haloBuf.indices.push(hBase, hBase + 1, hBase + 2, hBase, hBase + 2, hBase + 3);
  }
  if (!Effect.ShadersStore.necroPortalOrbVertexShader) {
    Effect.ShadersStore.necroPortalOrbVertexShader = `
      precision highp float;
      attribute vec3 position;
      attribute vec3 normal;
      uniform mat4 worldViewProjection;
      varying vec3 vN;
      void main() {
        vN = normalize(normal);
        gl_Position = worldViewProjection * vec4(position, 1.0);
      }`;
    Effect.ShadersStore.necroPortalOrbFragmentShader = `
      precision highp float;
      uniform vec3 uColor;
      varying vec3 vN;
      void main() {
        float rim = 0.58 + 0.42 * abs(vN.y);
        gl_FragColor = vec4(uColor * rim, 1.0);
      }`;
  }
  const pOrbMat = new ShaderMaterial('mat_necroPortalOrb', scene, { vertex: 'necroPortalOrb', fragment: 'necroPortalOrb' }, {
    attributes: ['position', 'normal'],
    uniforms: ['worldViewProjection', 'uColor'],
  });
  pOrbMat.setColor3('uColor', Color3.FromHexString('#74c2ff'));
  const pOrbMesh = pOrbBuf.toMesh(scene, pOrbMat, { freezeWorldMatrix: true });
  pOrbMesh.isPickable = false;
  meshes.push(pOrbMesh);

  // ---------------------------------------------------------------------------
  // 10. LAYERED CREEPING GROUND MIST (smooth FBM animated drift!)
  // ---------------------------------------------------------------------------
  const mistLayers = [
    [24.0, FLOOR + 0.16, -39.5, 22.0, 19.0],
    [24.0, FLOOR + 0.38, -42.2, 18.0, 16.5],
    [24.0, FLOOR + 0.62, -51.6, 8.2, 9.8],
  ];
  mistLayers.forEach(([mx, my, mz, mw, md], i) => {
    const m = new Mesh(`necro_mist_${i}`, scene);
    const vd = new VertexData();
    vd.positions = [
      mx - mw / 2, my, mz - md / 2,
      mx + mw / 2, my, mz - md / 2,
      mx + mw / 2, my, mz + md / 2,
      mx - mw / 2, my, mz + md / 2,
    ];
    vd.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
    vd.indices = [0, 1, 2, 0, 2, 3];
    vd.applyToMesh(m);
    m.material = mats.necroMist;
    m.alphaIndex = 4;
    m.isPickable = false;
    m.alwaysSelectAsActiveMesh = true;
    m.freezeWorldMatrix();
    meshes.push(m);
  });

  // ---------------------------------------------------------------------------
  // 11. GPU ATMOSPHERIC MOTES (brazier embers, soul-wisps, incense & dust!)
  // ---------------------------------------------------------------------------
  // Rising glowing amber sparks off both grand braziers (isSpark = 1.0)
  for (const [bx, bz] of NECROPOLIS_FIRES) {
    for (let i = 0; i < 24; i++) {
      const a = rng() * PI * 2;
      const r = rng() * 0.28;
      addMoteQuad(
        moteBuf,
        bx + Math.cos(a) * r,
        FLOOR + 1.40,
        bz + Math.sin(a) * r,
        0.024 + rng() * 0.026,
        0.24 + rng() * 0.34,
        1.0,
        rng(),
        1.0, 0.56 + rng() * 0.28, 0.16
      );
    }
  }
  // Moonlit silver-blue soul-wisps / fireflies drifting across the court, trees & Star Basin (isSpark = 0.0)
  for (let i = 0; i < 64; i++) {
    const inCrypt = i < 24;
    const mx = inCrypt ? 21.0 + rng() * 6.0 : 14.2 + rng() * 19.6;
    const mz = inCrypt ? -55.8 + rng() * 8.5 : -45.8 + rng() * 14.4;
    const my = FLOOR + (inCrypt ? 0.65 + rng() * 3.8 : 0.55 + rng() * 5.2);
    const tint = inCrypt ? [0.42, 0.72, 1.0] : [0.68, 0.80, 1.0];
    addMoteQuad(moteBuf, mx, my, mz, 0.030 + rng() * 0.034, 0.32 + rng() * 0.55, 0.0, rng(), tint[0], tint[1], tint[2]);
  }
  // (Censer smoke now uses dedicated curling vertical incense ribbons attached to each swinging censer pivot!)
  // Warm floating golden motes in the East/West galleries & outer crypt bays
  for (const [ox, oz] of [[10.9, -52.2], [17.1, -52.0], [30.9, -52.0], [37.1, -52.2], [10.65, -38.6], [37.35, -38.6]]) {
    for (let i = 0; i < 6; i++) {
      addMoteQuad(
        moteBuf,
        ox + (rng() - 0.5) * 2.8,
        FLOOR + 0.9 + rng() * 2.8,
        oz + (rng() - 0.5) * 3.8,
        0.025 + rng() * 0.022,
        0.26 + rng() * 0.35,
        0.0,
        rng(),
        1.0, 0.78, 0.48
      );
    }
  }

  // Compile all GeoBuilders to batched scene meshes
  const pairs = [
    [stone, mats.necroStone],
    [monument, mats.necroMonumentStone],
    [limestone, mats.necroCarvedLimestone],
    [slate, mats.necroSlate],
    [brass, mats.brass],
    [iron, mats.necroWroughtIron],
    [urnBronze, mats.necroVerdigrisUrn],
    [ceramic, mats.necroCeramic],
    [wax, mats.wax],
    [bark, mats.necroBark],
    [yew, mats.cloisterYew],
    [moss, mats.necroGraveMoss],
    [fern, mats.necroFern],
    [deadIvy, mats.necroDeadIvy],
    [withered, mats.necroWitheredShrub],
    [nightFlowers, mats.necroNightFlowers],
    [epitaph, mats.necroEpitaph],
    [ledger, mats.necroLedger],
    [banner, mats.necroBannerTall],
  ];
  for (const [builder, mat] of pairs) {
    const m = builder.toMesh(scene, mat);
    if (m) meshes.push(m);
  }
  const fMesh = buildBufferMesh(scene, 'necroDet_flames', flameBuf, mats.flameCandle, 6);
  const hMesh = buildBufferMesh(scene, 'necroDet_halos', haloBuf, mats.halo, 7);
  const mMesh = buildBufferMesh(scene, 'necroDet_motes', moteBuf, mats.dust, 8);
  if (fMesh) meshes.push(fMesh);
  if (hMesh) meshes.push(hMesh);
  if (mMesh) meshes.push(mMesh);

  // Subtle pendulum sway on the vault-mounted bronze censers from nocturnal crypt draft
  if (swingingCensers.length > 0) {
    const t0 = performance.now();
    scene.onBeforeRenderObservable.add(() => {
      const t = (performance.now() - t0) * 0.001;
      for (const { pivot, phase } of swingingCensers) {
        pivot.rotation.z = Math.sin(t * 0.86 + phase) * 0.048 + Math.sin(t * 1.62 + phase * 1.7) * 0.014;
        pivot.rotation.x = Math.cos(t * 0.64 + phase * 1.3) * 0.024;
      }
    });
  }

  // Sanity log reference
  void Color3;
  return { meshes, lightDefs };
}
