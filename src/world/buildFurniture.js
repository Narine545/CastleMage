import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { ARCH } from '../config.js';
import { samplePointedArch } from '../utils/archMath.js';
import { GeoBuilder } from '../utils/geoBuilder.js';

const BOOK_LEATHER_TINTS = [
  [0.58, 0.16, 0.19], // aged oxblood crimson
  [0.18, 0.34, 0.24], // deep forest emerald
  [0.18, 0.25, 0.44], // midnight sapphire
  [0.44, 0.26, 0.15], // walnut chestnut calfskin
  [0.36, 0.18, 0.36], // dark royal plum
  [0.56, 0.40, 0.24], // worn saddle tan
];

/**
 * Helper: single handcrafted medieval leather-bound tome with overhanging covers,
 * ribbed spine with raised gold brass bands, and inset striated cream parchment pages.
 * `standing = false`: lying flat; spine on local -X, fore-edge on +X, covers on ±Y.
 * `standing = true`: upright; spine facing local +Z (out into room), top pages on +Y.
 */
function addLeatherBook(b, cx, cy, cz, bw, bh, bd, rotY, tint, standing = false) {
  const cs = Math.cos(rotY), sn = Math.sin(rotY);
  const xf = (lx, ly, lz) => [cx + lx * cs + lz * sn, cy + ly, cz - lx * sn + lz * cs];

  b.leather.setTint(tint[0], tint[1], tint[2]);
  if (!standing) {
    const cov = Math.max(0.0055, bh * 0.16);
    const spineW = Math.max(0.011, bh * 0.28);
    const inset = 0.012;
    // Bottom & top overhanging leather cover boards
    b.leather.addBox(...xf(0, -bh * 0.5 + cov * 0.5, 0), bw, cov, bd, rotY, 0.9, 0.0018);
    b.leather.addBox(...xf(0, bh * 0.5 - cov * 0.5, 0), bw, cov, bd, rotY, 0.9, 0.0018);
    // Solid rounded-edge leather spine along -X
    b.leather.addBox(...xf(-bw * 0.5 + spineW * 0.5, 0, 0), spineW, bh, bd, rotY, 0.9, 0.0025);
    // Striated cream parchment page block recessed between the overhanging covers
    const pw = Math.max(0.02, bw - spineW * 0.7 - inset);
    const ph = Math.max(0.008, bh - cov * 1.9);
    const pd = Math.max(0.02, bd - inset * 2);
    b.pages.addBox(...xf(-bw * 0.5 + spineW * 0.7 + pw * 0.5, 0, 0), pw, ph, pd, rotY, 0.18, 0.001);
    // Raised gilded brass spine bands & subtle corner bosses
    const bands = bh > 0.044 ? 4 : 3;
    for (let i = 0; i < bands; i++) {
      const f = -0.34 + (i / (bands - 1)) * 0.68;
      b.brass.addBox(...xf(-bw * 0.5 + spineW * 0.35, 0, f * bd), spineW * 0.78, bh + 0.003, 0.007, rotY, 0.5, 0);
    }
    if (bw > 0.24) {
      for (const sz of [-1, 1]) {
        b.brass.addBox(...xf(bw * 0.5 - 0.018, bh * 0.5 - cov * 0.3, sz * (bd * 0.5 - 0.018)), 0.024, cov + 0.002, 0.024, rotY, 0.5, 0);
      }
    }
  } else {
    const cov = Math.max(0.0045, bw * 0.18);
    const spineD = Math.max(0.010, bw * 0.32);
    const inset = 0.008;
    // Left & right slim leather covers (standing along ±X)
    b.leather.addBox(...xf(-bw * 0.5 + cov * 0.5, 0, 0), cov, bh, bd, rotY, 0.8, 0.001);
    b.leather.addBox(...xf(bw * 0.5 - cov * 0.5, 0, 0), cov, bh, bd, rotY, 0.8, 0.001);
    // Spine facing +Z (out from shelf)
    b.leather.addBox(...xf(0, 0, bd * 0.5 - spineD * 0.5), bw, bh, spineD, rotY, 0.8, 0.0018);
    // Striated cream parchment page block recessed cleanly beneath top edge & behind spine
    const pw = Math.max(0.008, bw - cov * 1.9);
    const ph = Math.max(0.03, bh - inset * 2);
    const pd = Math.max(0.02, bd - spineD * 0.7 - inset);
    b.pages.addBox(...xf(0, 0, bd * 0.5 - spineD * 0.7 - pd * 0.5), pw, ph, pd, rotY, 0.16, 0.001);
    // 3 delicate gilded horizontal spine bands
    for (const f of [-0.30, 0.0, 0.30]) {
      b.brass.addBox(...xf(0, f * bh, bd * 0.5 - 0.002), bw + 0.002, 0.006, 0.007, rotY, 0.4, 0);
    }
  }
  b.leather.resetTint();
}

/**
 * Helper: build a carved Gothic bookcase with 1:1 row-aligned bookshelf backdrop
 * and subtle scale-matched leather-bound books slightly pulled forward on the shelves.
 */
export function buildGothicBookcase(b, cx, cz, width, height, depth, rotY, yBase, rng) {
  const cs = Math.cos(rotY), sn = Math.sin(rotY);
  const xf = (lx, ly, lz) => [cx + lx * cs + lz * sn, yBase + ly, cz - lx * sn + lz * cs];
  const fwd = [sn, 0, cs]; // local +Z in world space
  const hw = width * 0.5, hd = depth * 0.5;

  // Molded base cabinet plinth
  const baseH = 0.56;
  const pBase = xf(0, baseH * 0.5, 0);
  b.wood.addBox(pBase[0], pBase[1], pBase[2], width + 0.08, baseH, depth + 0.06, rotY, 1.8, 0.025);
  const pTrim = xf(0, baseH, 0.02);
  b.wood.addBox(pTrim[0], pTrim[1], pTrim[2], width + 0.14, 0.08, depth + 0.12, rotY, 1.8, 0.02);

  // Textured dense-books backdrop panel recessed behind shelf front edge (1:1 aligned with 4 rows in bookshelf.avif!)
  const shelfStart = baseH + 0.04;
  const shelfH = height - shelfStart - 0.34;
  const rows = Math.max(4, Math.round(shelfH / 0.36));
  const rowH = shelfH / rows;
  const backdropZ = hd - 0.13;
  const p0 = xf(-hw + 0.08, shelfStart, backdropZ);
  const p1 = xf(hw - 0.08, shelfStart, backdropZ);
  const p2 = xf(hw - 0.08, shelfStart + shelfH, backdropZ);
  const p3 = xf(-hw + 0.08, shelfStart + shelfH, backdropZ);
  // bookshelf.avif (512x256) contains exactly 4 uniform rows -> vRep = rows / 4 matches every shelf 1:1!
  const uRep = (width - 0.16) / (rowH * 3.85);
  const vRep = rows * 0.25;
  b.bookshelf.addQuad(p0, p1, p2, p3, fwd, [[0, 0], [uRep, 0], [uRep, vRep], [0, vRep]]);

  // A freestanding/secret bookcase is visible from behind when its leaf opens.
  // Close the centre with solid oak and give the rear the same recessed book
  // rhythm as the front; a single front-only quad left the shelves see-through.
  const core = xf(0, shelfStart + shelfH * 0.5, 0);
  b.wood.addBox(core[0], core[1], core[2], width - 0.12, shelfH + 0.04, 0.05, rotY, 1.8, 0.006);
  const r0 = xf(-hw + 0.08, shelfStart, -backdropZ);
  const r1 = xf(hw - 0.08, shelfStart, -backdropZ);
  const r2 = xf(hw - 0.08, shelfStart + shelfH, -backdropZ);
  const r3 = xf(-hw + 0.08, shelfStart + shelfH, -backdropZ);
  b.bookshelf.addQuad(r0, r1, r2, r3, [-sn, 0, -cs], [[0, 0], [uRep, 0], [uRep, vRep], [0, vRep]]);

  // Vertical side cheeks + middle fluted Gothic pilaster dividers
  const bays = width > 2.2 ? 3 : 2;
  const bayW = width / bays;
  for (let i = 0; i <= bays; i++) {
    const lx = -hw + i * bayW;
    const isOuter = i === 0 || i === bays;
    const pp = xf(lx, shelfStart + shelfH * 0.5, 0);
    b.wood.addBox(pp[0], pp[1], pp[2], isOuter ? 0.14 : 0.09, shelfH + 0.06, depth + 0.04, rotY, 1.8, 0.015);
    // Small decorative carved Gothic pointed arch valance at top of each bay
    if (i < bays) {
      const mx = lx + bayW * 0.5;
      const aPts = samplePointedArch(bayW * 0.44, shelfStart + shelfH - 0.22, 0.20, 5, 1.0)
        .map(([u, y]) => xf(mx + u, y, hd + 0.01));
      b.wood.addSweptTube(aPts, 0.028, { sides: 5 });
    }
  }

  // Horizontal thick oak shelves + sparse, scale-matched slightly pulled-out 3D leather books (strictly inside bay & shelf!)
  const shelfThick = 0.044;
  const shelfFrontZ = hd + 0.01;
  for (let r = 0; r < rows; r++) {
    const sy = shelfStart + r * rowH;
    const sp = xf(0, sy, 0.01);
    b.wood.addBox(sp[0], sp[1], sp[2], width - 0.06, shelfThick, depth + 0.02, rotY, 1.6, 0.008);

    // Clear vertical height inside this shelf compartment
    const clearH = rowH - shelfThick;
    for (let bi = 0; bi < bays; bi++) {
      // Only pull out 0–2 slim books per bay so the richly illustrated bookshelf.avif stays crisp & dominant
      const count = rng() < 0.35 ? 0 : rng() < 0.72 ? 1 : 2;
      const bayMinX = -hw + bi * bayW + (bi === 0 ? 0.12 : 0.09);
      const bayMaxX = -hw + (bi + 1) * bayW - (bi === bays - 1 ? 0.12 : 0.09);
      const usedX = [];
      for (let k = 0; k < count; k++) {
        const bw = 0.028 + rng() * 0.016; // exact match to printed ~3.5 cm spines!
        const bh = clearH * (0.64 + rng() * 0.16);
        const bd = 0.14 + rng() * 0.03;
        const lx = bayMinX + rng() * Math.max(0.05, bayMaxX - bayMinX);
        if (usedX.some((ux) => Math.abs(ux - lx) < bw + 0.05)) continue;
        usedX.push(lx);
        // Spine protrudes gently 2.5–5.5 cm ahead of backdrop, staying well behind the front shelf lip!
        const spineZ = Math.min(shelfFrontZ - 0.035, backdropZ + 0.03 + rng() * 0.045);
        const bp = xf(lx, sy + shelfThick * 0.5 + bh * 0.5, spineZ - bd * 0.5);
        addLeatherBook(b, bp[0], bp[1], bp[2], bw, bh, bd, rotY + (rng() - 0.5) * 0.06, rng.pick(BOOK_LEATHER_TINTS), true);
      }
    }
  }

  // Heavy overhanging stepped Gothic cornice crown molding
  const c1 = xf(0, height - 0.26, 0.04);
  b.wood.addBox(c1[0], c1[1], c1[2], width + 0.14, 0.16, depth + 0.14, rotY, 1.8, 0.02);
  const c2 = xf(0, height - 0.11, 0.09);
  b.wood.addBox(c2[0], c2[1], c2[2], width + 0.24, 0.14, depth + 0.24, rotY, 1.8, 0.03);
  const cBrass = xf(0, height - 0.18, hd + 0.12);
  b.brass.addBox(cBrass[0], cBrass[1], cBrass[2], width + 0.14, 0.028, 0.028, rotY, 1.6, 0);
}

/**
 * Helper: sculpted high-back Gothic carved oak & crimson velvet armchair.
 */
function buildGothicArmchair(b, cx, cz, rotY) {
  const cs = Math.cos(rotY), sn = Math.sin(rotY);
  const xf = (lx, ly, lz) => [cx + lx * cs + lz * sn, ly, cz - lx * sn + lz * cs];

  // 4 turned oak legs (front to armrests, back rising tall into pointed Gothic finials!)
  for (const sx of [-0.30, 0.30]) {
    const fl = xf(sx, 0, 0.28);
    b.wood.addLathe(fl[0], 0, fl[2], [[0.04, 0], [0.03, 0.14], [0.048, 0.28], [0.032, 0.44], [0.042, 0.68]], 6, { smooth: true });
    const bl = xf(sx, 0, -0.28);
    b.wood.addLathe(bl[0], 0, bl[2], [[0.042, 0], [0.035, 0.44], [0.038, 1.38], [0.055, 1.48], [0.015, 1.62]], 6, { smooth: true });
    b.brass.addLathe(bl[0], 1.56, bl[2], [[0.02, 0], [0.032, 0.05], [0.008, 0.10]], 6);
    // Curved armrest + H-stretcher rails
    b.wood.addSweptTube([xf(sx, 0.68, 0.34), xf(sx, 0.70, 0.0), xf(sx, 0.72, -0.28)], 0.034, { sides: 6 });
    b.wood.addStrut(xf(sx, 0.18, 0.28), xf(sx, 0.18, -0.28), 0.022, 0.022, 5);
  }
  b.wood.addStrut(xf(-0.30, 0.18, 0), xf(0.30, 0.18, 0), 0.024, 0.024, 5);

  // Carved seat frame & plush velvet cushion
  const sp = xf(0, 0.42, 0);
  b.wood.addBox(sp[0], sp[1], sp[2], 0.68, 0.10, 0.64, rotY, 1.2, 0.02);
  const cp = xf(0, 0.50, 0.02);
  b.velvet.addBox(cp[0], cp[1], cp[2], 0.56, 0.10, 0.54, rotY, 0.8, 0.035);

  // Tall pointed Gothic backrest panel with carved crest arch & upholstered cushion
  const bp = xf(0, 0.96, -0.26);
  b.wood.addBox(bp[0], bp[1], bp[2], 0.64, 0.92, 0.07, rotY, 1.2, 0.015);
  const vbp = xf(0, 0.96, -0.21);
  b.velvet.addBox(vbp[0], vbp[1], vbp[2], 0.48, 0.74, 0.06, rotY, 0.8, 0.025);
  // Pointed Gothic gable crown
  const arch = samplePointedArch(0.31, 1.36, 0.24, 5, 1.0).map(([u, y]) => xf(u, y, -0.26));
  b.wood.addSweptTube(arch, 0.036, { sides: 6 });
}

/**
 * Helper: heavy carved oak scholar's trestle table with Gothic shaped legs & stretcher.
 */
export function buildTrestleTable(b, cx, cz, len, wid, rotY, h = 0.78) {
  const cs = Math.cos(rotY), sn = Math.sin(rotY);
  const xf = (lx, ly, lz) => [cx + lx * cs + lz * sn, ly, cz - lx * sn + lz * cs];

  // Thick chamfered plank tabletop & carved apron
  b.wood.addBox(cx, h - 0.04, cz, len, 0.08, wid, rotY, 1.8, 0.022);
  b.wood.addBox(cx, h - 0.11, cz, len - 0.16, 0.09, wid - 0.14, rotY, 1.6, 0.015);

  // Shaped trestle end standards with wide sleigh feet
  for (const sx of [-len * 0.36, len * 0.36]) {
    const fp = xf(sx, 0.055, 0);
    b.wood.addBox(fp[0], fp[1], fp[2], 0.18, 0.11, wid - 0.08, rotY, 1.4, 0.025);
    const col = xf(sx, 0, 0);
    b.wood.addLathe(col[0], 0.08, col[2], [
      [0.14, 0], [0.08, 0.16], [0.13, 0.34], [0.085, 0.50], [0.15, h - 0.16],
    ], 8, { scaleX: 0.72, scaleZ: 1.55, smooth: true });
    // Diagonal carved brackets to tabletop
    for (const sz of [-wid * 0.28, wid * 0.28]) {
      b.wood.addStrut(xf(sx, 0.42, 0), xf(sx, h - 0.10, sz), 0.032, 0.032, 5);
    }
  }
  // Heavy wedged lower stretcher beam
  const st = xf(0, 0.24, 0);
  b.wood.addBox(st[0], st[1], st[2], len * 0.84, 0.09, 0.11, rotY, 1.6, 0.015);

  // Draped crimson velvet runner cloth across center of table
  const rc = xf(0, h + 0.006, 0);
  b.velvet.addBox(rc[0], rc[1], rc[2], len * 0.34, 0.012, wid + 0.04, rotY, 0.8, 0.004);
  for (const sz of [-(wid * 0.5 + 0.018), wid * 0.5 + 0.018]) {
    const dp = xf(0, h - 0.14, sz);
    b.velvet.addBox(dp[0], dp[1], dp[2], len * 0.34, 0.28, 0.014, rotY, 0.8, 0.004);
    const gp = xf(0, h - 0.275, sz);
    b.brass.addBox(gp[0], gp[1], gp[2], len * 0.34, 0.018, 0.018, rotY, 1.0, 0);
  }
}

/**
 * Helper: sculpted stack of antique leather-bound books (real covers, striated pages & gold spine bands!).
 */
export function buildBookStack(b, cx, y, cz, count, rng, rotBase = 0) {
  let cy = y;
  for (let i = 0; i < count; i++) {
    const bw = 0.20 + rng() * 0.07 - i * 0.014;
    const bd = 0.27 + rng() * 0.07 - i * 0.014;
    const bh = 0.036 + rng() * 0.020;
    const rot = rotBase + (rng() - 0.5) * 0.38;
    const ox = (rng() - 0.5) * 0.016;
    const oz = (rng() - 0.5) * 0.016;
    addLeatherBook(b, cx + ox, cy + bh * 0.5, cz + oz, bw, bh, bd, rot, BOOK_LEATHER_TINTS[(i * 2 + Math.floor(rng() * 6)) % BOOK_LEATHER_TINTS.length], false);
    cy += bh;
  }
}

/**
 * Helper: architectural Gothic canopied stone lantern tabernacle / reliquary pier.
 * Replaces the shelved procedural humanoid statues with crisp, authentic Gothic stonework,
 * 4 slender corner colonnettes, pointed trefoil-style archivolts, a suspended open-caged
 * brass sanctuary lantern, and a steeply pitched crocketed spire pinnacle (zero human anatomy!).
 */
function buildGothicLanternTabernacle(b, cx, cz, rotY, lanternAnchors) {
  const cs = Math.cos(rotY), sn = Math.sin(rotY);
  const xf = (lx, ly, lz) => [cx + lx * cs + lz * sn, ly, cz - lx * sn + lz * cs];

  // 1. Molded octagonal stone plinth seated flush on floor (y = 0..1.04) with brass upper molding
  b.dressed.addLathe(cx, 0, cz, [
    [0.44, 0], [0.44, 0.14], [0.38, 0.22], [0.34, 0.30], [0.32, 0.84],
    [0.39, 0.92], [0.43, 1.00], [0.39, 1.04],
  ], 8, { rotY: Math.PI / 8, smooth: false, capTop: true });
  b.brass.addLathe(cx, 0.94, cz, [
    [0.40, 0], [0.44, 0.025], [0.44, 0.052], [0.40, 0.068],
  ], 8, { rotY: Math.PI / 8, smooth: false, capTop: false, capBottom: false });

  // 2. Sculpted central incense-censer pedestal resting cleanly atop the plinth (y = 1.04..1.52)
  b.statue.setTint(0.88, 0.90, 0.95);
  b.statue.addLathe(cx, 1.04, cz, [
    [0.24, 0], [0.22, 0.06], [0.13, 0.14], [0.10, 0.30], [0.17, 0.40], [0.19, 0.46], [0.15, 0.48],
  ], 8, { smooth: false, capTop: true });
  b.brass.addLathe(cx, 1.48, cz, [
    [0.16, 0], [0.20, 0.025], [0.19, 0.05], [0.14, 0.055],
  ], 8, { smooth: false, capTop: false, capBottom: false });

  // 3. Four slender corner Gothic colonnettes framing the open sanctuary lantern bay (y = 1.04..2.34)
  const colR = 0.255;
  const corners = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const [px, , pz] = xf(Math.cos(a) * colR, 0, Math.sin(a) * colR);
    corners.push([px, pz]);
    b.statue.addLathe(px, 1.04, pz, [
      [0.068, 0], [0.068, 0.07], [0.044, 0.14], [0.038, 1.14], [0.064, 1.24], [0.072, 1.30],
    ], 8, { smooth: false, capTop: true });
    // Brass mid-shaft annulet ring
    b.brass.addLathe(px, 1.66, pz, [
      [0.040, 0], [0.054, 0.018], [0.040, 0.036],
    ], 8, { smooth: false, capTop: false, capBottom: false });
  }

  // 4. Four pointed Gothic canopy archivolts spanning between the colonnettes (y = 2.24..2.62)
  for (let i = 0; i < 4; i++) {
    const c0 = corners[i], c1 = corners[(i + 1) % 4];
    const mx = (c0[0] + c1[0]) * 0.5, mz = (c0[1] + c1[1]) * 0.5;
    const dx = c1[0] - c0[0], dz = c1[1] - c0[1];
    const spanHW = Math.hypot(dx, dz) * 0.5;
    const ux = dx / (spanHW * 2), uz = dz / (spanHW * 2);
    const archPts = samplePointedArch(spanHW, 2.24, 0.36, 8, 0.92).map(([u, y]) => [mx + ux * u, y, mz + uz * u]);
    b.statue.addSweptTube(archPts, 0.038, { sides: 6 });
    const brassPts = samplePointedArch(spanHW * 0.92, 2.24, 0.31, 8, 0.92).map(([u, y]) => [mx + ux * u, y, mz + uz * u]);
    b.brass.addSweptTube(brassPts, 0.014, { sides: 5 });
  }

  // 5. Molded octagonal canopy cornice & soaring crocketed Gothic spire pinnacle (y = 2.52..3.66)
  b.statue.addLathe(cx, 2.50, cz, [
    [0.34, 0], [0.40, 0.07], [0.42, 0.14], [0.35, 0.22],
    [0.24, 0.50], [0.14, 0.80], [0.055, 1.06], [0.02, 1.16],
  ], 8, { rotY: Math.PI / 8, smooth: false, capTop: true });
  b.statue.resetTint();
  b.brass.addLathe(cx, 2.56, cz, [
    [0.39, 0], [0.435, 0.025], [0.435, 0.055], [0.39, 0.072],
  ], 8, { rotY: Math.PI / 8, smooth: false, capTop: false, capBottom: false });
  // 4 slender brass corner spirelets rising from the canopy cornice corners
  for (const [px, pz] of corners) {
    b.brass.addLathe(px, 2.62, pz, [[0.036, 0], [0.022, 0.18], [0.008, 0.36]], 6, { smooth: false });
  }
  // Ornate brass fleur-de-lis / diamond cross finial atop spire (y = 3.64..3.94)
  b.brass.addLathe(cx, 3.64, cz, [[0.016, 0], [0.048, 0.08], [0.014, 0.16], [0.032, 0.24], [0.006, 0.32]], 6, { smooth: false });

  // 6. Suspended open-caged hexagonal brass-and-iron sanctuary lantern hanging inside the tabernacle (y = 1.66..2.32)
  const lBot = 1.72, lTop = 2.18, lR = 0.115;
  b.brass.addStrut([cx, 2.52, cz], [cx, lTop + 0.14, cz], 0.012, 0.012, 5); // suspension rod
  b.iron.addLathe(cx, lBot - 0.06, cz, [[0.012, 0], [0.048, 0.04], [lR, 0.06], [lR * 0.9, 0.09]], 6, { smooth: false, capTop: true });
  b.iron.addLathe(cx, lTop, cz, [[lR * 1.18, 0], [lR * 0.72, 0.08], [0.028, 0.14]], 6, { smooth: false, capTop: true });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.brass.addStrut(
      [cx + Math.cos(a) * lR * 0.92, lBot + 0.01, cz + Math.sin(a) * lR * 0.92],
      [cx + Math.cos(a) * lR * 1.06, lTop + 0.01, cz + Math.sin(a) * lR * 1.06],
      0.009, 0.009, 4
    );
  }
  b.wax.addLathe(cx, lBot + 0.03, cz, [[0.036, 0], [0.038, 0.12], [0.028, 0.16]], 7);
  lanternAnchors.push([cx, lBot + 0.28, cz]);
}

/**
 * Helper: curved open illuminated grimoire (arched parabolic parchment pages, NOT flat boxes!).
 */
export function buildOpenGrimoire(b, cx, y, cz, rotY, tiltX = 0.28, scale = 1.0) {
  const cs = Math.cos(rotY), sn = Math.sin(rotY);
  const ct = Math.cos(tiltX), st = Math.sin(tiltX);
  const xf = (lx, ly, lz) => {
    const ty = ly * ct - lz * st;
    const tz = ly * st + lz * ct;
    return [cx + (lx * cs + tz * sn) * scale, y + ty * scale, cz + (-lx * sn + tz * cs) * scale];
  };
  // Complete 6-sided tilted dark-espresso leather cover board via xf (contrasts crisply over crimson velvet drape!)
  b.leather.setTint(0.32, 0.22, 0.19);
  const cTop = [sn * st, ct, cs * st];
  const cBot = [-cTop[0], -cTop[1], -cTop[2]];
  const cFront = [-sn * ct, st, -cs * ct];
  const cBack = [-cFront[0], -cFront[1], -cFront[2]];
  const cRight = [cs, 0, -sn];
  const cLeft = [-cs, 0, sn];
  b.leather.addQuad(xf(-0.36, 0.0, -0.25), xf(0.36, 0.0, -0.25), xf(0.36, 0.0, 0.25), xf(-0.36, 0.0, 0.25), cTop, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  b.leather.addQuad(xf(-0.36, -0.024, 0.25), xf(0.36, -0.024, 0.25), xf(0.36, -0.024, -0.25), xf(-0.36, -0.024, -0.25), cBot);
  b.leather.addQuad(xf(-0.36, -0.024, -0.25), xf(0.36, -0.024, -0.25), xf(0.36, 0.0, -0.25), xf(-0.36, 0.0, -0.25), cFront);
  b.leather.addQuad(xf(0.36, -0.024, 0.25), xf(-0.36, -0.024, 0.25), xf(-0.36, 0.0, 0.25), xf(0.36, 0.0, 0.25), cBack);
  b.leather.addQuad(xf(-0.36, -0.024, 0.25), xf(-0.36, -0.024, -0.25), xf(-0.36, 0.0, -0.25), xf(-0.36, 0.0, 0.25), cLeft);
  b.leather.addQuad(xf(0.36, -0.024, -0.25), xf(0.36, -0.024, 0.25), xf(0.36, 0.0, 0.25), xf(0.36, 0.0, -0.25), cRight);
  b.leather.resetTint();
  // Curved arching left & right page leaves (6 strip segments per page!)
  const segs = 6;
  for (const side of [-1, 1]) {
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const x0 = side * (0.01 + t0 * 0.31);
      const x1 = side * (0.01 + t1 * 0.31);
      const arch0 = Math.sin(t0 * Math.PI) * 0.036 + 0.018;
      const arch1 = Math.sin(t1 * Math.PI) * 0.036 + 0.018;
      const u0 = side < 0 ? 1 - t0 : t0;
      const u1 = side < 0 ? 1 - t1 : t1;
      const p0 = xf(x0, arch0, -0.21);
      const p1 = xf(x1, arch1, -0.21);
      const p2 = xf(x1, arch1, 0.21);
      const p3 = xf(x0, arch0, 0.21);
      b.grimoire.addQuad(p0, p1, p2, p3, [sn * st, ct, cs * st], [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
    }
  }
}

/**
 * Helper: sculpted glowing alchemical glass flask & brass hourglass.
 */
function buildAlchemyClutter(b, cx, y, cz, rotY) {
  const cs = Math.cos(rotY), sn = Math.sin(rotY);
  const xf = (lx, ly, lz) => [cx + lx * cs + lz * sn, y + ly, cz - lx * sn + lz * cs];

  // Unrolled illuminated star-map scroll
  const mp = xf(-0.08, 0.012, 0.0);
  b.starmap.addQuad(xf(-0.48, 0.014, -0.32), xf(0.32, 0.014, -0.32), xf(0.32, 0.014, 0.32), xf(-0.48, 0.014, 0.32),
    [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  for (const lx of [-0.48, 0.32]) {
    b.grimoire.addStrut(xf(lx, 0.036, -0.34), xf(lx, 0.036, 0.34), 0.026, 0.026, 7);
    b.brass.addStrut(xf(lx, 0.036, -0.37), xf(lx, 0.036, -0.33), 0.032, 0.032, 7);
    b.brass.addStrut(xf(lx, 0.036, 0.33), xf(lx, 0.036, 0.37), 0.032, 0.032, 7);
  }
  void mp;

  // Glowing emerald & amethyst potion phials
  const g1 = xf(0.54, 0, -0.18);
  b.potionGreen.addLathe(g1[0], g1[1], g1[2], [[0.04, 0], [0.075, 0.05], [0.072, 0.11], [0.026, 0.16], [0.022, 0.22], [0.032, 0.23]], 8, { smooth: true });
  b.wood.addLathe(g1[0], g1[1] + 0.22, g1[2], [[0.020, 0], [0.024, 0.04]], 6, { capTop: true });

  const v1 = xf(0.66, 0, -0.02);
  b.potionViolet.addLathe(v1[0], v1[1], v1[2], [[0.05, 0], [0.062, 0.03], [0.028, 0.15], [0.020, 0.21], [0.028, 0.22]], 6, { smooth: false });
  b.wood.addLathe(v1[0], v1[1] + 0.21, v1[2], [[0.018, 0], [0.022, 0.035]], 6, { capTop: true });

  const g2 = xf(0.49, 0, 0.08);
  b.potionGreen.addLathe(g2[0], g2[1], g2[2], [[0.032, 0], [0.052, 0.04], [0.02, 0.11], [0.022, 0.15]], 7, { smooth: true });

  // Framed brass hourglass (positioned cleanly in front-right clear space, well away from book stack!)
  const hg = xf(-0.68, 0, 0.24);
  b.brass.addLathe(hg[0], hg[1], hg[2], [[0.082, 0], [0.084, 0.016], [0.072, 0.028], [0.056, 0.036]], 10, { smooth: false });
  b.brass.addLathe(hg[0], hg[1] + 0.264, hg[2], [[0.056, 0], [0.072, 0.008], [0.084, 0.020], [0.082, 0.036]], 10, { smooth: false });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const px = hg[0] + Math.cos(a) * 0.068, pz = hg[2] + Math.sin(a) * 0.068;
    b.brass.addStrut([px, hg[1] + 0.018, pz], [px, hg[1] + 0.282, pz], 0.007, 0.007, 5);
  }
  b.wax.setTint(0.92, 0.80, 0.56);
  b.wax.addLathe(hg[0], hg[1] + 0.034, hg[2], [
    [0.050, 0], [0.048, 0.052], [0.010, 0.116], [0.048, 0.180], [0.050, 0.232],
  ], 10, { smooth: true });
  b.wax.resetTint();

  // Brass inkwell & curved quill feather
  const iw = xf(0.38, 0, 0.24);
  b.brass.addLathe(iw[0], iw[1], iw[2], [[0.04, 0], [0.045, 0.02], [0.028, 0.055], [0.032, 0.065]], 7);
  b.wax.addSweptTube([
    [iw[0], iw[1] + 0.05, iw[2]],
    [iw[0] + 0.06, iw[1] + 0.16, iw[2] - 0.04],
    [iw[0] + 0.15, iw[1] + 0.26, iw[2] - 0.08],
  ], 0.010, { sides: 4 });
}

/**
 * Helper: hanging embroidered velvet banner with forged-iron mounting brackets, brass crossbar,
 * spear finials, hanging rings, and a continuous shared-vertex cloth grid (zero horizontal seams!).
 * `mountMode`: 'twin' (flat gallery fascia) or 'center' (branching Y-bracket bolted to a stone pier).
 */
function buildHangingBanner(b, x, topY, z, width, height, rotY, bracketDepth = 0.34, mountMode = 'twin') {
  const cs = Math.cos(rotY), sn = Math.sin(rotY);
  const xf = (lx, ly, lz) => [x + lx * cs + lz * sn, topY + ly, z - lx * sn + lz * cs];
  const fwd = [sn, 0, cs];
  const hw = width * 0.5;
  const rodY = 0.04;

  // Forged-iron mounting brackets connecting the wall/pier/fascia (lz = -bracketDepth) to the brass rod (lz = 0)
  if (bracketDepth > 0.02) {
    if (mountMode === 'center') {
      // Single heavy escutcheon plate bolted onto the stone pier shaft + branching Y-arms + lower scroll strut
      const plate = xf(0, rodY - 0.03, -bracketDepth);
      b.iron.addBox(plate[0], plate[1], plate[2], 0.14, 0.24, 0.04, rotY, 0.8, 0.01);
      b.brass.addLathe(...xf(0, rodY - 0.02, -bracketDepth + 0.022), [[0.012, 0], [0.024, 0.015], [0.01, 0.03]], 6);
      // Central projecting spine arm + scrolled lower knee brace
      const splitZ = -bracketDepth * 0.38;
      b.iron.addStrut(xf(0, rodY, -bracketDepth), xf(0, rodY, splitZ), 0.022, 0.018, 6);
      b.iron.addSweptTube([
        xf(0, rodY - 0.22, -bracketDepth),
        xf(0, rodY - 0.12, -bracketDepth * 0.58),
        xf(0, rodY - 0.01, splitZ),
      ], 0.015, { sides: 5 });
      // Branching wrought-iron arms cradling the brass rod at ±hw * 0.58
      for (const s of [-1, 1]) {
        b.iron.addSweptTube([
          xf(0, rodY, splitZ),
          xf(s * hw * 0.34, rodY, splitZ * 0.45),
          xf(s * hw * 0.58, rodY, 0),
        ], 0.015, { sides: 5 });
      }
    } else {
      // Twin iron wall-mount brackets bolted onto flat gallery fascia beam
      for (const s of [-1, 1]) {
        const bx = s * hw * 0.64;
        const plate = xf(bx, rodY - 0.02, -bracketDepth);
        b.iron.addBox(plate[0], plate[1], plate[2], 0.09, 0.18, 0.035, rotY, 0.8, 0.008);
        b.iron.addStrut(xf(bx, rodY, -bracketDepth), xf(bx, rodY, 0.01), 0.016, 0.014, 6);
        // Short diagonal scroll brace under arm
        b.iron.addSweptTube([
          xf(bx, rodY - 0.12, -bracketDepth),
          xf(bx, rodY - 0.07, -bracketDepth * 0.5),
          xf(bx, rodY - 0.005, -0.02),
        ], 0.011, { sides: 5 });
      }
    }
  }

  // Brass hanging crossbar, end collars & spear finials
  const rodHalf = hw + 0.10;
  b.brass.addStrut(xf(-rodHalf, rodY, 0), xf(rodHalf, rodY, 0), 0.022, 0.022, 8);
  for (const s of [-1, 1]) {
    const fp = xf(s * (rodHalf + 0.025), rodY, 0);
    b.brass.addLathe(fp[0], fp[1] - 0.04, fp[2], [[0.014, 0], [0.042, 0.04], [0.014, 0.08]], 7);
  }
  // 5 brass suspension rings gripping the crossbar and top hem of the cloth
  const ringCount = 5;
  for (let i = 0; i < ringCount; i++) {
    const rx = -hw + 0.04 + (i / (ringCount - 1)) * (width - 0.08);
    const rPts = Array.from({ length: 10 }, (_, k) => {
      const a = (k / 10) * Math.PI * 2;
      return xf(rx, rodY - 0.008 + Math.sin(a) * 0.034, Math.cos(a) * 0.034);
    });
    b.brass.addSweptTube(rPts, 0.008, { sides: 5, closed: true });
  }

  // Continuous shared-vertex cloth grid (uniform normal `fwd` -> zero seams during vertex sway!)
  const rows = 10;
  const cols = 4;
  const base = b.banner.vertexCount;
  const stride = cols + 1;
  for (let r = 0; r <= rows; r++) {
    const rt = r / rows; // 0 at top hem -> 1 at bottom hem
    const ly = -rt * height;
    const v = 1.0 - rt;
    // Gentle continuous vertical gravity drape (exact 0 at top rod, zero step between rows)
    const vFold = Math.sin(rt * Math.PI * 2.2) * 0.008 * rt;
    for (let c = 0; c <= cols; c++) {
      const ct = c / cols;
      const lx = (ct - 0.5) * width;
      const hFold = Math.sin(ct * Math.PI * 2.0) * 0.006 * rt;
      const p = xf(lx, ly, vFold + hFold);
      b.banner.addVertex(p[0], p[1], p[2], fwd[0], fwd[1], fwd[2], ct, v);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i0 = base + r * stride + c;
      const i1 = i0 + 1;
      const i2 = i0 + stride + 1;
      const i3 = i0 + stride;
      b.banner.pushTri(i0, i1, i2, fwd);
      b.banner.pushTri(i0, i2, i3, fwd);
    }
  }
}

/**
 * Helper: flat wall-mounted embroidered tapestry on a brass rod with finials & brackets (no sway).
 */
function buildWallTapestry(b, x, yBot, yTop, z, width, rotY) {
  const cs = Math.cos(rotY), sn = Math.sin(rotY);
  const xf = (lx, y, lz) => [x + lx * cs + lz * sn, y, z - lx * sn + lz * cs];
  const fwd = [sn, 0, cs];
  const hw = width * 0.5;
  b.tapestry.addQuad(xf(-hw, yBot, 0.045), xf(hw, yBot, 0.045), xf(hw, yTop, 0.045), xf(-hw, yTop, 0.045),
    fwd, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  b.brass.addStrut(xf(-hw - 0.08, yTop + 0.025, 0.05), xf(hw + 0.08, yTop + 0.025, 0.05), 0.018, 0.018, 6);
  for (const s of [-1, 1]) {
    b.iron.addStrut(xf(s * (hw - 0.08), yTop + 0.025, 0.0), xf(s * (hw - 0.08), yTop + 0.025, 0.055), 0.012, 0.012, 5);
    const fp = xf(s * (hw + 0.10), yTop + 0.025, 0.05);
    b.brass.addLathe(fp[0], fp[1] - 0.032, fp[2], [[0.01, 0], [0.034, 0.032], [0.01, 0.064]], 6);
  }
}

/**
 * Build ALL rich furniture, focal monuments, statues, rugs, banners, organ, and animated arcane props!
 */
export function buildFurniture(scene, b, mats, colliders, rng) {
  const hw = ARCH.NAVE_HALF_W;
  const animated = {
    armillaryRings: [],
    moonOrbit: null,
    starCore: null,
    runeRing: null,
    clockHandHour: null,
    clockHandMin: null,
    scryingWater: null,
  };
  const candleSpots = [];   // { x, y, z, h, r, halo }
  const lanternAnchors = [];

  // ---------------------------------------------------------------------------
  // 1. MONUMENTAL CARVED GOTHIC FIREPLACE / HEARTH (West center bay, z = 0)
  // ---------------------------------------------------------------------------
  const fx = -hw;
  const fDepth = 1.05; // projects from x = -5.0 to -3.95
  const fHW = 1.58;    // total width 3.16m
  const openHW = 1.02;
  const openSpring = 1.38;
  const openRise = 0.62;
  const openCurve = samplePointedArch(openHW, openSpring, openRise, 8, 0.55); // Tudor/Gothic arch!

  // Raised chamfered hearthstone slab
  b.dressed.addBox(fx + fDepth * 0.5 + 0.25, 0.055, 0, fDepth + 0.62, 0.11, fHW * 2 + 0.42, 0, 1.8, 0.03);
  // Left & right massive projecting stone chimney jamb piers
  for (const s of [-1, 1]) {
    const jW = fHW - openHW;
    const jz = s * (openHW + jW * 0.5);
    b.ashlar.addBox(fx + fDepth * 0.5, 1.32, jz, fDepth, 2.52, jW, 0, 2.0, 0.03);
    // Engaged sculpted jamb colonnette + corbel supporting mantelpiece!
    b.dressed.addLathe(fx + fDepth + 0.02, 0.11, s * (openHW + 0.10), [
      [0.14, 0], [0.14, 0.18], [0.095, 0.28], [0.095, openSpring - 0.14], [0.16, openSpring + 0.04],
    ], 8, { smooth: true });
    b.dressed.addLathe(fx + fDepth + 0.16, 1.98, s * (openHW + 0.28), [
      [0.06, 0], [0.16, 0.18], [0.22, 0.40], [0.26, 0.54],
    ], 6, { smooth: false });
  }
  // Spandrel above pointed Tudor firebox arch (y = curve -> 2.58)
  const frontX = fx + fDepth;
  const backX = fx + 0.06; // flush against West wall (-hw) since dado is split around fireplace!
  const sideZ = openHW - 0.018; // flush 1.8 cm inside jamb inner face (1.02) — zero gap, zero Z-fighting!
  const zScale = sideZ / openHW;
  b.soot.setTint(0.68, 0.62, 0.60);
  for (let i = 0; i < openCurve.length - 1; i++) {
    const [za, ya] = openCurve[i], [zb, yb] = openCurve[i + 1];
    b.dressed.addQuad([frontX, ya, za], [frontX, yb, zb], [frontX, 2.58, zb], [frontX, 2.58, za], [1, 0, 0]);
    // Arched soot soffit shares exact `sideZ` boundary with the vertical side soot liners (zero slit!)
    const sza = za * zScale, szb = zb * zScale;
    const midZ = (sza + szb) * 0.5;
    const segLen = Math.hypot(szb - sza, yb - ya);
    const vA = i * (segLen / 0.85), vB = (i + 1) * (segLen / 0.85);
    b.soot.addQuad(
      [frontX - 0.005, ya, sza], [backX - 0.01, ya, sza], [backX - 0.01, yb, szb], [frontX - 0.005, yb, szb],
      [0, -0.92, -Math.sign(midZ || 0.01) * 0.39],
      [[0, vA], [(frontX - backX) / 0.95, vA], [(frontX - backX) / 0.95, vB], [0, vB]]
    );
  }
  // Molded Tudor arch keystone & hood archivolt
  const fArchPts = openCurve.map(([z, y]) => [frontX + 0.05, y, z]);
  b.dressed.addSweptTube(fArchPts, 0.095, { sides: 6 });
  b.dressed.addBox(frontX + 0.08, openSpring + openRise + 0.06, 0, 0.16, 0.28, 0.22, 0, 1.0, 0.02);

  // Flush, completely watertight soot-darkened firebox interior + embossed dark iron fireback
  const fbTopY = openSpring + openRise + 0.08;
  b.soot.addQuad(
    [backX, 0.09, -sideZ - 0.01], [backX, 0.09, sideZ + 0.01],
    [backX, fbTopY, sideZ + 0.01], [backX, fbTopY, -sideZ - 0.01],
    [1, 0, 0],
    [[0, 0], [(sideZ * 2) / 0.95, 0], [(sideZ * 2) / 0.95, (fbTopY - 0.09) / 0.85], [0, (fbTopY - 0.09) / 0.85]]
  );
  for (const s of [-1, 1]) {
    const sz = s * sideZ;
    // Straight flush vertical firebox cheeks meeting backX, frontX, hearthstone & arch soffit with zero gap
    b.soot.addQuad(
      [frontX - 0.005, 0.09, sz], [backX - 0.01, 0.09, sz],
      [backX - 0.01, openSpring + 0.01, sz], [frontX - 0.005, openSpring + 0.01, sz],
      [0, 0, -s],
      [[0, 0], [(frontX - backX) / 0.95, 0], [(frontX - backX) / 0.95, (openSpring - 0.08) / 0.85], [0, (openSpring - 0.08) / 0.85]]
    );
    // Solid stone return jamb fillet bridging sideZ -> openHW at front edge so jamb chamfer never leaks bright stone
    b.soot.addQuad(
      [frontX - 0.005, 0.09, s * (openHW + 0.02)], [frontX - 0.005, 0.09, sz],
      [frontX - 0.005, openSpring + 0.01, sz], [frontX - 0.005, openSpring + 0.01, s * (openHW + 0.02)],
      [1, 0, 0]
    );
  }
  b.soot.resetTint();
  b.iron.addBox(backX + 0.04, 0.68, 0, 0.06, 1.02, 1.05, 0, 1.0, 0.015);
  // Wrought-iron andirons (fire-dogs) with brass finials & iron grate bars
  for (const s of [-0.52, 0.52]) {
    b.iron.addLathe(fx + 0.78, 0.11, s, [[0.09, 0], [0.05, 0.10], [0.035, 0.44], [0.065, 0.52], [0.03, 0.58]], 6);
    b.brass.addLathe(fx + 0.78, 0.68, s, [[0.02, 0], [0.055, 0.05], [0.015, 0.11]], 6);
    b.iron.addStrut([fx + 0.78, 0.20, s], [fx + 0.26, 0.20, s], 0.025, 0.025, 5);
  }
  for (let i = -3; i <= 3; i++) {
    b.iron.addStrut([fx + 0.72, 0.22, i * 0.15], [fx + 0.28, 0.22, i * 0.15], 0.014, 0.014, 4);
  }
  // Stacked sculpted glowing-ember oak logs! (in ember builder)
  const logSpecs = [
    [[fx + 0.52, 0.29, -0.46], [fx + 0.44, 0.29, 0.48], 0.095],
    [[fx + 0.60, 0.30, -0.36], [fx + 0.36, 0.32, 0.38], 0.085],
    [[fx + 0.42, 0.32, -0.42], [fx + 0.58, 0.42, 0.28], 0.08],
    [[fx + 0.54, 0.42, -0.28], [fx + 0.42, 0.48, 0.32], 0.072],
    [[fx + 0.46, 0.28, 0.0], [fx + 0.52, 0.56, -0.08], 0.068],
  ];
  for (const [la, lb, lr] of logSpecs) b.ember.addStrut(la, lb, lr, lr * 0.85, 7, 1.0);
  // Glowing coal bed mound
  b.ember.addLathe(fx + 0.50, 0.14, 0, [[0.58, 0], [0.46, 0.08], [0.18, 0.12], [0.02, 0.13]], 10, { scaleX: 0.48, scaleZ: 1.05 });

  // Heavy projecting carved stone mantelpiece + frieze band + tapering chimney hood
  b.dressed.addBox(fx + fDepth * 0.5 + 0.18, 2.66, 0, fDepth + 0.48, 0.18, fHW * 2 + 0.38, 0, 1.8, 0.03);
  b.frieze.addQuad([frontX + 0.02, 2.15, -fHW + 0.1], [frontX + 0.02, 2.15, fHW - 0.1],
    [frontX + 0.02, 2.55, fHW - 0.1], [frontX + 0.02, 2.55, -fHW + 0.1], [1, 0, 0], [[0, 0], [3, 0], [3, 1], [0, 1]]);
  // Chimney breast rising gracefully up into gallery deck (y = 2.75 -> 4.35) & slender flue above (4.35 -> 10.1)
  b.ashlar.addBox(fx + 0.46, 3.55, 0, 0.92, 1.62, 2.72, 0, 2.2, 0.04);
  b.ashlar.addBox(fx + 0.38, 7.25, 0, 0.76, 5.8, 1.85, 0, 2.4, 0.04);

  // Antique moonlit-spire oil painting in slim stepped gilded/oak frame, framed cleanly
  // between mantelpiece (y = 2.75) and West gallery corbel/joist underside (y = 3.827)!
  // Exact frame bounds: y in [2.830, 3.750] (+8.0cm above mantel, -7.7cm below joists!)
  const px = fx + 0.945, py = 3.29, pW = 1.48, pH = 0.80, fw = 0.060;
  b.painting.addQuad([px, py - pH * 0.5, -pW * 0.5], [px, py - pH * 0.5, pW * 0.5],
    [px, py + pH * 0.5, pW * 0.5], [px, py + pH * 0.5, -pW * 0.5], [1, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  // Recessed dark-oak outer backing rabbet seated flush into chimney breast (x = -4.08)
  b.wood.addBox(px - 0.014, py, 0, 0.045, pH + fw * 2 + 0.02, pW + fw * 2 + 0.02, 0, 1.0, 0.012);
  // Crisp gilded brass inner frame bars
  b.brass.addBox(px + 0.008, py + pH * 0.5 + fw * 0.5, 0, 0.055, fw, pW + fw * 2, 0, 1.0, 0.014);
  b.brass.addBox(px + 0.008, py - pH * 0.5 - fw * 0.5, 0, 0.055, fw, pW + fw * 2, 0, 1.0, 0.014);
  b.brass.addBox(px + 0.008, py, -pW * 0.5 - fw * 0.5, 0.055, pH, fw, 0, 1.0, 0.014);
  b.brass.addBox(px + 0.008, py, pW * 0.5 + fw * 0.5, 0.055, pH, fw, 0, 1.0, 0.014);

  // Mantlepiece candles & antique brass chalice + stacked tomes (kept clear of painting corners)
  const my = 2.75;
  for (const [mz, ch] of [[-1.32, 0.28], [-1.14, 0.18], [-1.22, 0.12], [1.18, 0.30], [1.34, 0.20], [1.05, 0.14]]) {
    const mx = fx + fDepth + 0.14;
    b.brass.addLathe(mx, my, mz, [[0.06, 0], [0.065, 0.015], [0.025, 0.03]], 7);
    candleSpots.push({ x: mx, y: my + 0.03, z: mz, h: ch, r: 0.032, halo: 0.26 });
  }
  buildBookStack(b, fx + fDepth + 0.10, my, -0.88, 3, rng, 0.2);
  b.brass.addLathe(fx + fDepth + 0.12, my, 0.88, [[0.06, 0], [0.02, 0.05], [0.025, 0.12], [0.075, 0.19], [0.08, 0.24]], 8);
  colliders.push({ type: 'box', minX: -5.2, maxX: fx + fDepth + 0.52, minZ: -fHW - 0.12, maxZ: fHW + 0.12 });

  // High-back Gothic velvet armchairs & octagonal fireside side table angled toward the hearth!
  buildGothicArmchair(b, -2.55, -1.62, -Math.PI * 0.32);
  buildGothicArmchair(b, -2.55, 1.62, -Math.PI * 0.68);
  colliders.push({ type: 'circle', x: -2.55, z: -1.62, r: 0.52 });
  colliders.push({ type: 'circle', x: -2.55, z: 1.62, r: 0.52 });
  // Small octagonal side table with open hearthside journal, goblet & candle (Lore #3!)
  const stx = -2.28, stz = -0.78;
  b.wood.addLathe(stx, 0, stz, [[0.24, 0], [0.22, 0.06], [0.07, 0.14], [0.055, 0.54], [0.16, 0.62], [0.34, 0.66], [0.34, 0.70]], 8, { smooth: false, capTop: true });
  buildOpenGrimoire(b, stx, 0.71, stz, Math.PI * 0.25, 0.0, 0.42);
  b.brass.addLathe(stx - 0.14, 0.70, stz + 0.14, [[0.045, 0], [0.015, 0.04], [0.048, 0.12]], 7);
  candleSpots.push({ x: stx + 0.15, y: 0.70, z: stz - 0.12, h: 0.19, r: 0.028, halo: 0.24 });
  colliders.push({ type: 'circle', x: stx, z: stz, r: 0.40 });

  // ---------------------------------------------------------------------------
  // 2. TWO-TIER CARVED GOTHIC BOOKCASES (West NW & SW bays + Upper Gallery!)
  // ---------------------------------------------------------------------------
  // Ground-floor NW bookcase/door and rolling ladder are assembled in
  // buildScriptorium.js so their geometry and colliders can move together.
  // Ground-floor SW bay (z = -2.7..-5.8, centered at -4.35, leaving space for spiral stairs at -7.05!)
  buildGothicBookcase(b, -hw + 0.34, -4.35, 2.55, 3.88, 0.60, Math.PI / 2, 0.0, rng);
  colliders.push({ type: 'box', minX: -5.2, maxX: -hw + 0.72, minZ: -5.75, maxZ: -2.95 });

  // Upper mezzanine gallery bookcases (NW & SW bays, yBase = ARCH.GAL_Y!)
  buildGothicBookcase(b, -hw + 0.32, 5.35, 4.05, 2.95, 0.54, Math.PI / 2, ARCH.GAL_Y, rng);
  buildGothicBookcase(b, -hw + 0.32, -5.25, 4.05, 2.95, 0.54, Math.PI / 2, ARCH.GAL_Y, rng);
  // Warm flanking tapestries mounted flat on upper gallery wall beside chimney flue (no wall-clipping sway)
  for (const tz of [-1.92, 1.92]) {
    buildWallTapestry(b, -hw, ARCH.GAL_Y + 0.65, ARCH.GAL_Y + 2.05, tz, 1.56, Math.PI / 2);
  }

  // ---------------------------------------------------------------------------
  // 3. SCHOLAR'S ALCHEMICAL & CARTOGRAPHY TABLES (NE & SW bays)
  // ---------------------------------------------------------------------------
  // NE Alchemist's Table (Lore #4!): placed in the clear NE bay beneath the blue
  // stained-glass window (matching its lore!), well clear of the central red carpet
  // runner (|x| <= 1.025), right brass meridian bar (x = 1.22), and the NW secret bookcase.
  const atx = 2.60, atz = 4.85;
  buildTrestleTable(b, atx, atz, 2.25, 0.98, -Math.PI / 2);
  buildAlchemyClutter(b, atx, 0.78, atz, -Math.PI / 2);
  buildBookStack(b, atx + 0.22, 0.78, atz - 0.86, 4, rng, 0.3);
  // Small brass tri-candelabrum on table corner (window side)
  const tcx = atx + 0.20, tcz = atz + 0.82;
  b.brass.addLathe(tcx, 0.78, tcz, [[0.10, 0], [0.025, 0.08], [0.02, 0.30], [0.05, 0.34]], 8);
  for (const dz of [-0.14, 0, 0.14]) {
    b.brass.addSweptTube([[tcx, 0.98, tcz], [tcx, 1.06, tcz + dz], [tcx, 1.12 + (dz === 0 ? 0.06 : 0), tcz + dz]], 0.012, { sides: 5 });
    candleSpots.push({ x: tcx, y: 1.12 + (dz === 0 ? 0.06 : 0), z: tcz + dz, h: 0.18 + (dz === 0 ? 0.05 : 0), r: 0.024, halo: 0.24 });
  }
  colliders.push({ type: 'box', minX: atx - 0.62, maxX: atx + 0.62, minZ: atz - 1.25, maxZ: atz + 1.25, tag: 'alchemy-table' });

  // SW Study Table with antique celestial globe & stacked tomes (verified non-overlapping layout!)
  const wtx = -2.75, wtz = -4.25;
  buildTrestleTable(b, wtx, wtz, 1.95, 0.92, Math.PI / 2);
  buildBookStack(b, wtx - 0.16, 0.78, wtz + 0.62, 3, rng, -0.2);
  buildBookStack(b, wtx + 0.22, 0.78, wtz + 0.56, 2, rng, 0.65);
  buildOpenGrimoire(b, wtx + 0.04, 0.79, wtz + 0.02, Math.PI * 0.45, 0.0, 0.56);
  // Antique tilted celestial globe in brass meridian cradle!
  const gx = wtx - 0.06, gz = wtz - 0.62;
  b.wood.addLathe(gx, 0.78, gz, [[0.14, 0], [0.11, 0.05], [0.04, 0.12], [0.04, 0.22]], 8);
  const gMer = Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2;
    return [gx + Math.cos(a) * 0.24, 1.22 + Math.sin(a) * 0.24, gz];
  });
  b.brass.addSweptTube(gMer, 0.015, { sides: 5, closed: true });
  b.starmap.addLathe(gx, 1.22 - 0.19, gz, Array.from({ length: 11 }, (_, i) => {
    const a = (i / 10) * Math.PI;
    return [Math.max(0.004, Math.sin(a) * 0.195), (1 - Math.cos(a)) * 0.195];
  }), 12, { smooth: true });
  // Carved oak study stool tucked beside SW table
  b.wood.addLathe(wtx + 0.78, 0, wtz + 0.05, [[0.20, 0], [0.08, 0.08], [0.07, 0.42], [0.22, 0.46], [0.22, 0.52]], 8, { smooth: false, capTop: true });
  colliders.push({ type: 'box', minX: wtx - 0.60, maxX: wtx + 0.60, minZ: wtz - 1.10, maxZ: wtz + 1.10 });

  // ---------------------------------------------------------------------------
  // 4. GRAND CARVED GOTHIC LECTERN & ILLUMINATED GRIMOIRE (Dais, z = 7.65, Lore #1!)
  // ---------------------------------------------------------------------------
  const dy = ARCH.DAIS_Y;
  const lcx = 0, lcz = 7.65;
  b.wood.addLathe(lcx, dy, lcz, [
    [0.52, 0], [0.50, 0.10], [0.36, 0.18], [0.18, 0.30], [0.12, 0.48],
    [0.16, 0.72], [0.11, 0.96], [0.28, 1.14], [0.38, 1.22],
  ], 8, { rotY: Math.PI / 8, smooth: false });
  // 3 brass clawed feet & shaft collars
  b.brass.addLathe(lcx, dy + 0.69, lcz, [[0.16, 0], [0.19, 0.04], [0.16, 0.08]], 8);
  // Sloped carved desk board (tilted toward reader on -Z!) & crimson antependium drape
  const slT = 0.22;
  const slPt = (lx, ly, lz) => [lcx + lx, dy + 1.28 + ly * Math.cos(slT) + lz * Math.sin(slT), lcz - ly * Math.sin(slT) + lz * Math.cos(slT)];
  b.wood.addQuad(slPt(-0.52, 0.03, -0.34), slPt(0.52, 0.03, -0.34), slPt(0.52, 0.03, 0.34), slPt(-0.52, 0.03, 0.34), [0, 0.97, -0.22], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  b.wood.addQuad(slPt(-0.52, -0.04, 0.34), slPt(0.52, -0.04, 0.34), slPt(0.52, -0.04, -0.34), slPt(-0.52, -0.04, -0.34), [0, -0.97, 0.22], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  b.wood.addQuad(slPt(-0.52, -0.04, -0.34), slPt(0.52, -0.04, -0.34), slPt(0.52, 0.03, -0.34), slPt(-0.52, 0.03, -0.34), [0, 0, -1]);
  b.wood.addQuad(slPt(0.52, -0.04, 0.34), slPt(-0.52, -0.04, 0.34), slPt(-0.52, 0.03, 0.34), slPt(0.52, 0.03, 0.34), [0, 0, 1]);
  b.wood.addQuad(slPt(-0.52, -0.04, 0.34), slPt(-0.52, -0.04, -0.34), slPt(-0.52, 0.03, -0.34), slPt(-0.52, 0.03, 0.34), [-1, 0, 0]);
  b.wood.addQuad(slPt(0.52, -0.04, -0.34), slPt(0.52, -0.04, 0.34), slPt(0.52, 0.03, 0.34), slPt(0.52, 0.03, -0.34), [1, 0, 0]);
  // Continuous solid-backed crimson velvet antependium runner wrapping smoothly from the back desk edge,
  // across the sloped oak top, cleanly over the rounded front lip (zero air gap!), and straight down to the brass hem!
  {
    const hwD = 0.34;
    const th = 0.016; // cloth thickness
    // Helper: local desk top & front lip coordinates mapped to world (y, z) + outward normal (ny, nz)
    const nTop = [Math.cos(slT), -Math.sin(slT)];
    const backLip = slPt(0, 0.036, 0.342);
    const frontLip = slPt(0, 0.036, -0.338);
    // Curve over front lip around center (frontLipY - 0.022*nTopY, frontLipZ - 0.022*nTopZ)
    const pivotY = frontLip[1] - 0.020 * nTop[0];
    const pivotZ = frontLip[2] - 0.020 * nTop[1];
    const rBack = 0.024; // strictly > th (0.016) so outer & inner concentric rear arcs never cross!
    const bPivotY = backLip[1] - rBack * nTop[0];
    const bPivotZ = backLip[2] - rBack * nTop[1];
    const prof = [{ y: bPivotY - 0.045, z: bPivotZ + rBack, ny: 0, nz: 1 }];
    for (let k = 0; k <= 3; k++) {
      const a = Math.PI * 0.5 + (k / 3) * (-slT - Math.PI * 0.5);
      const ny = Math.cos(a), nz = Math.sin(a);
      prof.push({ y: bPivotY + ny * rBack, z: bPivotZ + nz * rBack, ny, nz });
    }
    prof.push({ y: frontLip[1], z: frontLip[2], ny: nTop[0], nz: nTop[1] });
    // 5-step smooth rounded bend over front desk lip from desk-top normal (-slT) to straight-forward (-Z)
    const aStart = -slT;
    const aEnd = -Math.PI * 0.5;
    for (let k = 1; k <= 5; k++) {
      const a = aStart + (k / 5) * (aEnd - aStart);
      const ny = Math.cos(a), nz = Math.sin(a);
      prof.push({ y: pivotY + ny * 0.020, z: pivotZ + nz * 0.020, ny, nz });
    }
    const hangZ = pivotZ - 0.020;
    const hemY = dy + 0.64;
    prof.push({ y: dy + 0.96, z: hangZ + 0.004, ny: 0, nz: -1 }); // subtle natural cloth drape
    prof.push({ y: hemY, z: hangZ, ny: 0, nz: -1 });

    // Extrude continuous solid velvet strip along `prof` (outer face, inner face, left & right edges, end caps)
    let vAcc = 0;
    for (let i = 0; i < prof.length - 1; i++) {
      const p0 = prof[i], p1 = prof[i + 1];
      const segL = Math.hypot(p1.y - p0.y, p1.z - p0.z);
      const v0 = vAcc, v1 = vAcc + segL * 1.1;
      vAcc = v1;
      const o0L = [lcx - hwD, p0.y, p0.z], o0R = [lcx + hwD, p0.y, p0.z];
      const o1L = [lcx - hwD, p1.y, p1.z], o1R = [lcx + hwD, p1.y, p1.z];
      const i0L = [lcx - hwD, p0.y - p0.ny * th, p0.z - p0.nz * th];
      const i0R = [lcx + hwD, p0.y - p0.ny * th, p0.z - p0.nz * th];
      const i1L = [lcx - hwD, p1.y - p1.ny * th, p1.z - p1.nz * th];
      const i1R = [lcx + hwD, p1.y - p1.ny * th, p1.z - p1.nz * th];
      const nOut = [0, (p0.ny + p1.ny) * 0.5, (p0.nz + p1.nz) * 0.5];
      const nIn = [0, -nOut[1], -nOut[2]];
      b.velvet.addQuad(o0L, o0R, o1R, o1L, nOut, [[0, v0], [1, v0], [1, v1], [0, v1]]);
      b.velvet.addQuad(i0R, i0L, i1L, i1R, nIn, [[1, v0], [0, v0], [0, v1], [1, v1]]);
      b.velvet.addQuad(i0L, o0L, o1L, i1L, [-1, 0, 0]);
      b.velvet.addQuad(o0R, i0R, i1R, o1R, [1, 0, 0]);
    }
    // Cap bottom & tucked rear hem
    const pf = prof[0], pl = prof[prof.length - 1];
    b.velvet.addQuad(
      [lcx - hwD, pf.y, pf.z], [lcx + hwD, pf.y, pf.z],
      [lcx + hwD, pf.y - pf.ny * th, pf.z - pf.nz * th], [lcx - hwD, pf.y - pf.ny * th, pf.z - pf.nz * th],
      [0, -1, 0]
    );
    b.velvet.addQuad(
      [lcx + hwD, pl.y, pl.z], [lcx - hwD, pl.y, pl.z],
      [lcx - hwD, pl.y - pl.ny * th, pl.z - pl.nz * th], [lcx + hwD, pl.y - pl.ny * th, pl.z - pl.nz * th],
      [0, -1, 0]
    );
    // Weighted gilded brass hem bar + 7 sculpted gold fringe tassels flush on the bottom of the hanging cloth
    const barZ = hangZ + th * 0.5;
    b.brass.addBox(lcx, hemY - 0.012, barZ, hwD * 2 + 0.03, 0.028, th + 0.018, 0, 1.0, 0.006);
    for (let ti = 0; ti < 7; ti++) {
      const tx = lcx + ((ti / 6) * 2 - 1) * (hwD - 0.04);
      b.brass.addLathe(tx, hemY - 0.072, barZ, [[0.008, 0], [0.018, 0.018], [0.009, 0.048]], 6);
    }
    // Slim gold braid side border strips running cleanly down the hanging front panel
    for (const sx of [-1, 1]) {
      b.brass.addBox(lcx + sx * (hwD - 0.028), (pivotY + hemY) * 0.5, hangZ - 0.004, 0.022, pivotY - hemY - 0.01, 0.008, 0, 1.0, 0);
    }
    // Slim carved brass book-stop lip ridge along the sloped front edge
    b.brass.addStrut(slPt(-0.46, 0.048, -0.305), slPt(0.46, 0.048, -0.305), 0.012, 0.012, 6);
  }
  // Illuminated curved open folio resting squarely atop the continuous velvet runner
  buildOpenGrimoire(b, lcx, dy + 1.344, lcz, 0, -slT, 1.08);
  // Flanking slender brass votive candle stands beside lectern
  for (const sx of [-0.88, 0.88]) {
    b.brass.addLathe(sx, dy, lcz + 0.22, [[0.22, 0], [0.14, 0.09], [0.04, 0.18], [0.035, 1.16], [0.13, 1.24], [0.14, 1.28]], 8);
    candleSpots.push({ x: sx, y: dy + 1.28, z: lcz + 0.22, h: 0.34, r: 0.038, halo: 0.36 });
  }
  colliders.push({ type: 'circle', x: lcx, z: lcz, r: 0.72 });

  // ---------------------------------------------------------------------------
  // 5. GREAT ROTATING BRASS ARMILLARY SPHERE / ARCANE ORRERY (Dais, z = 9.75!)
  // ---------------------------------------------------------------------------
  const ax = 0, az = 9.75;
  // Carved octagonal stone pedestal with gilded frieze band
  b.dressed.addLathe(ax, dy, az, [
    [0.88, 0], [0.88, 0.16], [0.74, 0.24], [0.68, 0.36], [0.56, 0.44],
    [0.52, 1.12], [0.64, 1.22], [0.72, 1.34], [0.66, 1.40],
  ], 8, { rotY: Math.PI / 8, smooth: false, capTop: true });
  b.brass.addLathe(ax, dy + 1.24, az, [[0.69, 0], [0.73, 0.04], [0.69, 0.08]], 8, { rotY: Math.PI / 8 });
  // 4 scrolled brass cradle brackets supporting the outer horizon ring
  const orbY = dy + 2.68;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    b.brass.addSweptTube([
      [ax + Math.cos(a) * 0.46, dy + 1.38, az + Math.sin(a) * 0.46],
      [ax + Math.cos(a) * 1.02, dy + 1.88, az + Math.sin(a) * 1.02],
      [ax + Math.cos(a) * 1.16, orbY, az + Math.sin(a) * 1.16],
    ], 0.036, { sides: 6 });
  }
  // Static outer engraved brass horizon ring
  const horPts = Array.from({ length: 36 }, (_, i) => {
    const a = (i / 36) * Math.PI * 2;
    return [ax + Math.cos(a) * 1.16, orbY, az + Math.sin(a) * 1.16];
  });
  b.brass.addSweptTube(horPts, 0.048, { sides: 6, closed: true });
  // Tilted central brass polar axis finial rod
  b.brass.addStrut([ax - 0.52, orbY - 1.08, az], [ax + 0.52, orbY + 1.08, az], 0.022, 0.022, 6);
  // 4 separate animated counter-rotating celestial rings!
  const ringConfigs = [
    { r: 1.02, thick: 0.044, mat: mats.brass, speed: [0.16, 0.08, 0.0], init: [0.4, 0.0, 0.3] },
    { r: 0.86, thick: 0.036, mat: mats.brass, speed: [-0.11, 0.24, 0.06], init: [1.1, 0.5, 0.2] },
    { r: 0.70, thick: 0.030, mat: mats.iron, speed: [0.09, -0.18, 0.21], init: [0.2, 1.3, 0.8] },
    { r: 0.52, thick: 0.025, mat: mats.brass, speed: [-0.28, 0.14, -0.19], init: [0.7, 0.2, 1.2] },
  ];
  ringConfigs.forEach((rc, idx) => {
    const gb = new GeoBuilder(`armillaryRing_${idx}`, null);
    const pts = Array.from({ length: 32 }, (_, i) => {
      const a = (i / 32) * Math.PI * 2;
      return [Math.cos(a) * rc.r, Math.sin(a) * rc.r, 0];
    });
    gb.addSweptTube(pts, rc.thick, { sides: 6, closed: true });
    // Small degree notch beads on outer brass ring
    if (idx === 0) {
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6;
        gb.addLathe(Math.cos(a) * rc.r, Math.sin(a) * rc.r - 0.04, 0, [[0.01, 0], [0.058, 0.04], [0.01, 0.08]], 5);
      }
    }
    const mesh = gb.toMesh(scene, rc.mat);
    mesh.position.set(ax, orbY, az);
    mesh.rotation.set(...rc.init);
    animated.armillaryRings.push({ mesh, speed: rc.speed });
  });
  // Orbiting brass moonlet
  const moonPivot = new TransformNode('moonOrbit', scene);
  moonPivot.position.set(ax, orbY, az);
  moonPivot.rotation.z = 0.42;
  const moonGb = new GeoBuilder('moonlet', null);
  moonGb.addLathe(0.62, -0.075, 0, Array.from({ length: 9 }, (_, i) => {
    const a = (i / 8) * Math.PI;
    return [Math.max(0.005, Math.sin(a) * 0.075), (1 - Math.cos(a)) * 0.075];
  }), 10, { smooth: true });
  const moonMesh = moonGb.toMesh(scene, mats.pewter);
  moonMesh.parent = moonPivot;
  animated.moonOrbit = moonPivot;

  // Radiant pulsing sealed star-heart at center!
  const starGb = new GeoBuilder('sealedStar', null);
  starGb.addLathe(0, -0.20, 0, Array.from({ length: 11 }, (_, i) => {
    const a = (i / 10) * Math.PI;
    return [Math.max(0.004, Math.sin(a) * 0.20), (1 - Math.cos(a)) * 0.20];
  }), 12, { smooth: true });
  const starMesh = starGb.toMesh(scene, mats.arcaneStar);
  starMesh.position.set(ax, orbY, az);
  animated.starCore = starMesh;

  // Translucent rotating inscribed zodiac rune halo ring hovering flat around the armillary!
  const runeGb = new GeoBuilder('runeRing', null);
  const rr = 1.48;
  runeGb.addQuad([-rr, 0, -rr], [rr, 0, -rr], [rr, 0, rr], [-rr, 0, rr], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const runeMesh = runeGb.toMesh(scene, mats.runeRing);
  runeMesh.position.set(ax, orbY + 0.02, az);
  runeMesh.rotation.z = 0.14;
  animated.runeRing = runeMesh;
  colliders.push({ type: 'circle', x: ax, z: az, r: 1.05 });

  // ---------------------------------------------------------------------------
  // 6. VINTAGE BRASS REFRACTING TELESCOPE ON TRIPOD (East center bay, Lore #2!)
  // ---------------------------------------------------------------------------
  const tx = 2.95, tz = -0.15;
  const tHeadY = 1.48;
  // Turned brass tripod hub & 3 splayed mahogany legs with brass ferrules
  b.brass.addLathe(tx, tHeadY - 0.14, tz, [[0.09, 0], [0.13, 0.06], [0.11, 0.14], [0.06, 0.22]], 8);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.35;
    const fx2 = tx + Math.cos(a) * 0.62, fz2 = tz + Math.sin(a) * 0.62;
    b.wood.addStrut([fx2, 0.08, fz2], [tx + Math.cos(a) * 0.08, tHeadY - 0.08, tz + Math.sin(a) * 0.08], 0.026, 0.036, 6);
    b.brass.addStrut([fx2, 0.0, fz2], [fx2, 0.12, fz2], 0.016, 0.028, 6);
    // Stabilizing stretcher chains/struts
    b.brass.addStrut([tx, 0.56, tz], [tx + Math.cos(a) * 0.42, 0.56, tz + Math.sin(a) * 0.42], 0.012, 0.012, 4);
  }
  // Long tapered brass optical tube aimed upward-East through the moonlit window!
  const aim = [0.80, 0.48, 0.36]; // length ~1
  const tBack = [tx - aim[0] * 0.62, tHeadY + 0.12 - aim[1] * 0.62, tz - aim[2] * 0.62];
  const tFront = [tx + aim[0] * 1.18, tHeadY + 0.12 + aim[1] * 1.18, tz + aim[2] * 1.18];
  b.brass.addStrut(tBack, tFront, 0.055, 0.105, 10);
  // Dew shield collar, flush gleaming objective lens & eyepiece (100% solid, no hollow open rim)
  const tDew = [tFront[0] + aim[0] * 0.24, tFront[1] + aim[1] * 0.24, tFront[2] + aim[2] * 0.24];
  const tLensA = [tDew[0] - aim[0] * 0.012, tDew[1] - aim[1] * 0.012, tDew[2] - aim[2] * 0.012];
  const tLensB = [tDew[0] + aim[0] * 0.008, tDew[1] + aim[1] * 0.008, tDew[2] + aim[2] * 0.008];
  b.brass.addStrut(tFront, tDew, 0.118, 0.122, 10);
  b.pewter.setTint(0.26, 0.44, 0.78);
  b.pewter.addStrut(tLensA, tLensB, 0.104, 0.098, 10);
  b.pewter.resetTint();
  const tEye = [tBack[0] - aim[0] * 0.18, tBack[1] - aim[1] * 0.18, tBack[2] - aim[2] * 0.18];
  b.iron.addStrut(tEye, tBack, 0.028, 0.036, 8);
  // Finder scope mounted above main tube
  b.brass.addStrut([tBack[0], tBack[1] + 0.16, tBack[2]], [tx + aim[0] * 0.2, tHeadY + 0.36, tz + aim[2] * 0.2], 0.022, 0.026, 6);
  colliders.push({ type: 'circle', x: tx, z: tz, r: 0.68 });

  // ---------------------------------------------------------------------------
  // 7. ARCHITECTURAL GOTHIC CANOPIED LANTERN TABERNACLES (East piers z = -2.7, +2.7)
  // (Procedural humanoid statues shelved — replaced with authentic sculpted Gothic stone lantern shrines!)
  // ---------------------------------------------------------------------------
  buildGothicLanternTabernacle(b, hw - 1.12, -2.7, -Math.PI / 2, lanternAnchors);
  buildGothicLanternTabernacle(b, hw - 1.12, 2.7, -Math.PI / 2, lanternAnchors);
  colliders.push({ type: 'circle', x: hw - 1.12, z: -2.7, r: 0.54 });
  colliders.push({ type: 'circle', x: hw - 1.12, z: 2.7, r: 0.54 });

  // ---------------------------------------------------------------------------
  // 8. MONOLITHIC STONE SCRYING BASIN FONT (South-East corner, Lore #5!)
  // ---------------------------------------------------------------------------
  const bx = 3.45, bz = -6.45;
  b.statue.setTint(0.86, 0.90, 0.98);
  b.statue.addLathe(bx, 0, bz, [
    [0.58, 0], [0.56, 0.12], [0.38, 0.22], [0.24, 0.38], [0.22, 0.72],
    [0.36, 0.84], [0.68, 0.96], [0.76, 1.08], [0.72, 1.14], [0.62, 1.14], [0.58, 1.02],
  ], 20, { smooth: true });
  b.statue.resetTint();
  // Outer molded 20-sided brass rim hugging the stone lip tightly & tucked into solid stone on both ends (zero gap!)
  b.brass.addLathe(bx, 0, bz, [
    [0.735, 1.055], [0.778, 1.078], [0.784, 1.118], [0.744, 1.146], [0.692, 1.146], [0.692, 1.132],
  ], 20, { smooth: true, capTop: false, capBottom: false });
  // Inner slender 20-sided brass rim collar framing the starry water bowl
  b.brass.addLathe(bx, 0, bz, [
    [0.642, 1.132], [0.642, 1.146], [0.612, 1.146], [0.604, 1.120], [0.622, 1.110],
  ], 20, { smooth: true, capTop: false, capBottom: false });
  // Exact 20-sided starry rippling scrying water disc matching addLathe's [cos(a), sin(a)] vertices!
  const wGb = new GeoBuilder('scryingWater', null);
  const wr = 0.608;
  for (let i = 0; i < 20; i++) {
    const a0 = (i / 20) * Math.PI * 2, a1 = ((i + 1) / 20) * Math.PI * 2;
    wGb.addTri(
      [0, 0, 0],
      [Math.cos(a1) * wr, 0, Math.sin(a1) * wr],
      [Math.cos(a0) * wr, 0, Math.sin(a0) * wr],
      [0, 1, 0],
      [[0.5, 0.5], [0.5 + 0.5 * Math.cos(a1), 0.5 + 0.5 * Math.sin(a1)], [0.5 + 0.5 * Math.cos(a0), 0.5 + 0.5 * Math.sin(a0)]]
    );
  }
  const waterMesh = wGb.toMesh(scene, mats.scryingWater);
  waterMesh.position.set(bx, 1.08, bz);
  waterMesh.alphaIndex = 1; // draw strictly before candle flames (alphaIndex = 6) so flames never vanish!
  animated.scryingWater = waterMesh;
  // Pair of votive candles seated in tiny brass saucers dead-center on flat stone ledge facets
  for (const [segIdx, ch] of [[8, 0.16], [2, 0.12]]) {
    const aMid = ((segIdx + 0.5) / 20) * Math.PI * 2;
    const rLedge = 0.667 * Math.cos(Math.PI / 20); // exact apothem midpoint between r=0.642 and r=0.692!
    const cx2 = bx + Math.cos(aMid) * rLedge;
    const cz2 = bz + Math.sin(aMid) * rLedge;
    b.brass.addLathe(cx2, 1.146, cz2, [[0.028, 0], [0.034, 0.010], [0.026, 0.015]], 8);
    candleSpots.push({ x: cx2, y: 1.161, z: cz2, h: ch, r: 0.022, halo: 0.22 });
  }
  colliders.push({ type: 'circle', x: bx, z: bz, r: 0.80 });

  // ---------------------------------------------------------------------------
  // 9. WINDOW-SEAT BOOKS & CANDLES (East recessed window sills)
  // ---------------------------------------------------------------------------
  for (const [wz, off] of [[-5.4, 0.72], [0.0, -0.78], [5.4, 0.68]]) {
    buildBookStack(b, hw + 0.34, 1.38, wz + off, 3, rng, 0.4);
    candleSpots.push({ x: hw + 0.36, y: 1.38, z: wz - off * 0.9, h: 0.22, r: 0.028, halo: 0.26 });
  }

  // ---------------------------------------------------------------------------
  // 10. WOVEN RUGS (Hearth rug + South & North aisle runners!)
  // ---------------------------------------------------------------------------
  const addRug = (cx, y, cz, w, d, rot90 = false) => {
    const hw2 = w * 0.5, hd2 = d * 0.5;
    const uvs = rot90
      ? [[0, 0], [0, 1], [1, 1], [1, 0]]
      : [[0, 0], [1, 0], [1, 1], [0, 1]];
    b.rug.addQuad([cx - hw2, y, cz - hd2], [cx + hw2, y, cz - hd2], [cx + hw2, y, cz + hd2], [cx - hw2, y, cz + hd2], [0, 1, 0], uvs);
  };
  // Hearth rug centered before fireplace (rug.avif is ~1.83:1 horizontal, oriented along Z via rot90!)
  addRug(-2.95, 0.015, 0.0, 2.05, 3.65, true);
  // Central nave runners leading toward compass rose & dais (leaving compass rose unobstructed!)
  addRug(0, 0.014, -4.65, 2.05, 4.35, true);
  addRug(0, 0.014, 4.15, 2.05, 3.75, true);

  // ---------------------------------------------------------------------------
  // 11. SWAYING EMBROIDERED VELVET BANNERS (Properly bracket-mounted, verified clearance!)
  // ---------------------------------------------------------------------------
  // Apse corner piers (±4.84, 8.10): angled diagonally inward (±135°), bolted via branching pier Y-brackets
  // Positioned 0.94m inward from pier center, bottom at y = 5.47m (cleanly above West gallery handrail at 5.37m!)
  buildHangingBanner(b, -4.175, 6.95, 7.435, 0.74, 1.48, (3 * Math.PI) / 4, 0.56, 'center');
  buildHangingBanner(b, 4.175, 6.95, 7.435, 0.74, 1.48, (-3 * Math.PI) / 4, 0.56, 'center');
  // East nave piers (4.84, ±2.70): bolted cleanly onto West shaft face (x = 4.44), 0.46m inward clearance
  buildHangingBanner(b, 3.96, 6.55, -2.7, 0.82, 1.62, -Math.PI / 2, 0.48, 'center');
  buildHangingBanner(b, 3.96, 6.55, 2.7, 0.82, 1.62, -Math.PI / 2, 0.48, 'center');
  // South choir gallery fascia (front face z = -6.45): shifted symmetrically OFF supporting oak columns (x = ±2.05)
  // Centered in the open bays beside each column, bolted flush with twin iron brackets to the fascia beam!
  buildHangingBanner(b, -2.76, 4.24, ARCH.SOUTH_Z + ARCH.GAL_DEPTH + 0.38, 0.68, 1.34, 0, 0.25, 'twin');
  buildHangingBanner(b, 2.76, 4.24, ARCH.SOUTH_Z + ARCH.GAL_DEPTH + 0.38, 0.68, 1.34, 0, 0.25, 'twin');

  // ---------------------------------------------------------------------------
  // 12. SOUTH CHOIR GALLERY: PIPE ORGAN & ASTRONOMICAL GOTHIC CLOCK (Dungeon Synth homage!)
  // Every element of the organ case & clock drum is anchored flush back into ARCH.SOUTH_Z (-8.10)!
  // ---------------------------------------------------------------------------
  const wallZ = ARCH.SOUTH_Z; // -8.10
  const oz = wallZ + 0.36;    // -7.74
  const oy = ARCH.GAL_Y;      // 4.35
  // Carved dark oak Gothic organ lower wind-chest case seated flush against South wall (-8.12 .. -7.42)
  b.wood.addBox(0, oy + 0.95, wallZ + 0.34, 5.56, 1.9, 0.72, 0, 2.0, 0.03);
  // Molded cornice ledge crowning the lower organ chest
  b.wood.addBox(0, oy + 1.90, wallZ + 0.38, 5.72, 0.14, 0.78, 0, 1.6, 0.02);
  b.brass.addBox(0, oy + 1.96, wallZ + 0.74, 5.52, 0.035, 0.04, 0, 1.0, 0);
  for (const s of [-1, 1]) {
    // Solid dark-oak back-paneling screen behind each pipe tower, flush to South wall (-8.12 .. -7.80)
    b.wood.addBox(s * 2.22, oy + 3.12, wallZ + 0.15, 1.30, 2.48, 0.34, 0, 1.8, 0.02);
    // Outer vertical oak framing cheek pilaster linking lower chest to tower cornice
    b.wood.addBox(s * 2.82, oy + 3.12, wallZ + 0.35, 0.18, 2.48, 0.72, 0, 1.4, 0.015);
    // Tall pointed pipe towers
    for (let i = 0; i < 7; i++) {
      const px2 = s * (1.72 + i * 0.165);
      const archFrac = 1 - Math.abs(i - 3) / 3.2;
      const ph = 1.95 + archFrac * 2.15;
      b.pewter.addLathe(px2, oy + 1.85, oz + 0.10, [
        [0.015, 0], [0.058, 0.28], [0.058, ph], [0.068, ph + 0.06],
      ], 7, { smooth: true });
    }
    // Pipe-tower crown cornice extended flush back to South wall (-8.12 .. -7.36)
    b.wood.addBox(s * 2.22, oy + 4.38, wallZ + 0.36, 1.40, 0.24, 0.76, 0, 1.4, 0.02);
    // Pointed finial spires crowning the organ towers
    b.wood.addLathe(s * 2.22, oy + 4.50, oz + 0.04, [[0.18, 0], [0.09, 0.45], [0.01, 0.95]], 6);
    b.brass.addLathe(s * 2.22, oy + 5.42, oz + 0.04, [[0.015, 0], [0.045, 0.06], [0.01, 0.16]], 6);
  }
  // Monumental Astronomical Gothic Clock in a SOLID carved oak drum & Gothic tower housing
  // anchored directly into the South wall (wallZ = -8.10) AND seated down onto the organ chest (oy + 1.90)!
  const clkY = oy + 3.65, clkZ = oz + 0.26, clkR = 1.42; // clkY = 8.00, clkZ = -7.48
  const drumBackZ = wallZ - 0.02;  // embedded 2 cm into South wall masonry (zero air gap!)
  const drumFrontZ = clkZ - 0.015; // -7.495, just behind dial face (-7.48)
  const drumMidZ = (drumBackZ + drumFrontZ) * 0.5;
  const drumDepth = drumFrontZ - drumBackZ;
  // Central vertical oak pedestal/housing trunk supporting the clock case directly on the organ chest
  b.wood.addBox(0, oy + 2.98, drumMidZ - 0.02, 3.16, 2.18, drumDepth - 0.04, 0, 2.0, 0.025);
  // Decorative recessed brass Gothic arch accent on the lower clock pedestal below the circular dial
  b.brass.addBox(0, oy + 2.22, drumFrontZ - 0.03, 2.25, 0.045, 0.035, 0, 1.0, 0);
  // Twin tall vertical oak flanking pilasters tying the clock housing cleanly into the left/right pipe towers
  for (const s of [-1, 1]) {
    b.wood.addBox(s * 1.56, oy + 3.26, drumMidZ + 0.02, 0.24, 2.74, drumDepth + 0.04, 0, 1.5, 0.02);
    b.brass.addBox(s * 1.56, oy + 4.56, drumMidZ + 0.04, 0.30, 0.08, drumDepth + 0.08, 0, 1.0, 0.01);
    b.wood.addLathe(s * 1.56, oy + 4.62, oz + 0.06, [[0.14, 0], [0.07, 0.38], [0.01, 0.72]], 6);
    b.brass.addLathe(s * 1.56, oy + 5.32, oz + 0.06, [[0.014, 0], [0.036, 0.05], [0.008, 0.14]], 6);
  }
  // Horizontal cylindrical 28-sided carved dark-oak clock drum (flush from South wall to bezel!)
  const drumSegs = 28;
  const drumR = clkR + 0.15;
  for (let i = 0; i < drumSegs; i++) {
    const a0 = (i / drumSegs) * Math.PI * 2;
    const a1 = ((i + 1) / drumSegs) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const nOut = [(c0 + c1) * 0.5, (s0 + s1) * 0.5, 0];
    // Outer barrel wall
    b.wood.addQuad(
      [c0 * drumR, clkY + s0 * drumR, drumBackZ],
      [c1 * drumR, clkY + s1 * drumR, drumBackZ],
      [c1 * drumR, clkY + s1 * drumR, drumFrontZ],
      [c0 * drumR, clkY + s0 * drumR, drumFrontZ],
      nOut, [[i * 0.3, 0], [(i + 1) * 0.3, 0], [(i + 1) * 0.3, 0.8], [i * 0.3, 0.8]]
    );
    // Solid front oak backing disc directly behind the alpha-tested astronomical clock dial
    b.wood.addTri(
      [0, clkY, drumFrontZ],
      [c0 * drumR, clkY + s0 * drumR, drumFrontZ],
      [c1 * drumR, clkY + s1 * drumR, drumFrontZ],
      [0, 0, 1]
    );
  }
  // Pointed Gothic triangular oak gable hood crowning the clock drum, solid back to South wall!
  const gBaseY = oy + 4.58; // 8.93
  const gApexY = oy + 5.72; // 10.07 (comfortably below South vault apex 11.2!)
  const gHW = 1.62;
  // Solid front & sloped roof sides of the gable hood (flush to drumBackZ = -8.12)
  b.wood.addTri([-gHW, gBaseY, drumFrontZ - 0.04], [gHW, gBaseY, drumFrontZ - 0.04], [0, gApexY, drumFrontZ - 0.04], [0, 0, 1]);
  for (const s of [-1, 1]) {
    b.wood.addQuad(
      [s * gHW, gBaseY, drumBackZ], [0, gApexY, drumBackZ],
      [0, gApexY, drumFrontZ + 0.02], [s * gHW, gBaseY, drumFrontZ + 0.02],
      [s * 0.6, 0.8, 0]
    );
    b.brass.addStrut([s * (gHW + 0.02), gBaseY, drumFrontZ + 0.02], [0, gApexY + 0.04, drumFrontZ + 0.02], 0.036, 0.036, 6);
  }
  // Central crowning oak & brass finial atop the clock gable
  b.wood.addLathe(0, gApexY - 0.04, oz + 0.02, [[0.14, 0], [0.06, 0.34], [0.01, 0.62]], 6);
  b.brass.addLathe(0, gApexY + 0.56, oz + 0.02, [[0.016, 0], [0.045, 0.06], [0.008, 0.16]], 6);

  // Astronomical Clock Dial, stepped oak + gilded brass bezel rings & central boss
  b.clock.addQuad([-clkR, clkY - clkR, clkZ], [clkR, clkY - clkR, clkZ],
    [clkR, clkY + clkR, clkZ], [-clkR, clkY + clkR, clkZ], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const clkRingOuter = Array.from({ length: drumSegs }, (_, i) => {
    const a = (i / drumSegs) * Math.PI * 2;
    return [Math.cos(a) * (clkR + 0.12), clkY + Math.sin(a) * (clkR + 0.12), clkZ + 0.005];
  });
  b.wood.addSweptTube(clkRingOuter, 0.065, { sides: 6, closed: true });
  const clkRing = Array.from({ length: drumSegs }, (_, i) => {
    const a = (i / drumSegs) * Math.PI * 2;
    return [Math.cos(a) * clkR, clkY + Math.sin(a) * clkR, clkZ + 0.025];
  });
  b.brass.addSweptTube(clkRing, 0.065, { sides: 6, closed: true });
  b.brass.addLathe(0, clkY - 0.08, clkZ + 0.06, [[0.02, 0], [0.11, 0.08], [0.02, 0.16]], 8, { smooth: false });
  // Animated golden clock hands separated in Z so they never Z-fight
  const makeHand = (name, len, wid, zOff) => {
    const gb = new GeoBuilder(name, null);
    gb.addBox(0, len * 0.42, 0, wid, len, 0.022, 0, 0.5, 0.004);
    const m = gb.toMesh(scene, mats.brass);
    m.position.set(0, clkY, clkZ + zOff);
    return m;
  };
  animated.clockHandHour = makeHand('clockHour', 0.78, 0.072, 0.052);
  animated.clockHandMin = makeHand('clockMin', 1.12, 0.045, 0.082);

  // Tapestry on South-East wall behind scrying basin (mounted on brass rod with brackets)
  buildWallTapestry(b, 3.45, 1.55, 3.35, ARCH.SOUTH_Z, 2.0, 0);

  // ---------------------------------------------------------------------------
  // 13. TWIN 7-BRANCH STANDING CANDELABRA (Flanking the Apse Dais!)
  // ---------------------------------------------------------------------------
  for (const sx of [-2.42, 2.42]) {
    const cz2 = 8.92;
    // Tripod scrolled wrought-iron base & fluted stem with brass knops
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      b.iron.addSweptTube([
        [sx + Math.cos(a) * 0.44, dy, cz2 + Math.sin(a) * 0.44],
        [sx + Math.cos(a) * 0.28, dy + 0.24, cz2 + Math.sin(a) * 0.28],
        [sx, dy + 0.36, cz2],
      ], 0.036, { sides: 6 });
    }
    b.iron.addLathe(sx, dy + 0.18, cz2, [[0.14, 0], [0.06, 0.18], [0.045, 2.08], [0.16, 2.22]], 8);
    b.brass.addLathe(sx, dy + 1.22, cz2, [[0.06, 0], [0.12, 0.07], [0.06, 0.14]], 8);
    // 6 radial curving S-arms + 1 tall central spike
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const ar = 0.38;
      const ax2 = sx + Math.cos(a) * ar, az2 = cz2 + Math.sin(a) * ar;
      const ay2 = dy + 2.34 + (i % 2) * 0.08;
      b.brass.addSweptTube([
        [sx, dy + 1.98, cz2],
        [sx + Math.cos(a) * 0.26, dy + 1.92, cz2 + Math.sin(a) * 0.26],
        [ax2, ay2 - 0.14, az2],
        [ax2, ay2, az2],
      ], 0.022, { sides: 5 });
      b.brass.addLathe(ax2, ay2 - 0.03, az2, [[0.02, 0], [0.09, 0.03], [0.08, 0.05]], 7);
      candleSpots.push({ x: ax2, y: ay2 + 0.02, z: az2, h: 0.22 + (i % 3) * 0.06, r: 0.03, halo: 0.30 });
    }
    b.brass.addLathe(sx, dy + 2.38, cz2, [[0.03, 0], [0.12, 0.04], [0.10, 0.07]], 8);
    candleSpots.push({ x: sx, y: dy + 2.45, z: cz2, h: 0.38, r: 0.036, halo: 0.36 });
    colliders.push({ type: 'circle', x: sx, z: cz2, r: 0.46 });
  }

  // ---------------------------------------------------------------------------
  // 14. WROUGHT-IRON WALL SCONCES (Flanking South portal & upper gallery)
  // ---------------------------------------------------------------------------
  for (const sx of [-1.85, 1.85]) {
    const scZ = ARCH.SOUTH_Z + 0.16;
    b.iron.addBox(sx, 2.25, ARCH.SOUTH_Z + 0.04, 0.16, 0.42, 0.05, 0, 0.8, 0.01);
    b.iron.addSweptTube([[sx, 2.15, ARCH.SOUTH_Z + 0.05], [sx, 2.10, scZ + 0.18], [sx, 2.36, scZ + 0.22]], 0.02, { sides: 5 });
    b.brass.addLathe(sx, 2.34, scZ + 0.22, [[0.02, 0], [0.08, 0.03]], 7);
    candleSpots.push({ x: sx, y: 2.37, z: scZ + 0.22, h: 0.28, r: 0.032, halo: 0.34 });
  }
  // Upper gallery railing candles (warm amber silhouettes gleaming through pierced balustrade!)
  for (const gz of [-4.2, -1.3, 1.3, 4.2, 6.8]) {
    const gx = -hw + ARCH.GAL_DEPTH - 0.04;
    b.brass.addLathe(gx, ARCH.GAL_Y + ARCH.GAL_RAIL_H + 0.02, gz, [[0.06, 0], [0.07, 0.02]], 7);
    candleSpots.push({ x: gx, y: ARCH.GAL_Y + ARCH.GAL_RAIL_H + 0.04, z: gz, h: 0.24, r: 0.03, halo: 0.30 });
  }
  // South balcony rail pair
  for (const gx of [-1.1, 1.1]) {
    const gz = ARCH.SOUTH_Z + ARCH.GAL_DEPTH - 0.04;
    b.brass.addLathe(gx, ARCH.GAL_Y + ARCH.GAL_RAIL_H + 0.02, gz, [[0.06, 0], [0.07, 0.02]], 7);
    candleSpots.push({ x: gx, y: ARCH.GAL_Y + ARCH.GAL_RAIL_H + 0.04, z: gz, h: 0.24, r: 0.03, halo: 0.28 });
  }

  // Silence unused Mesh warning if any
  void Mesh;

  return { animated, candleSpots, lanternAnchors };
}
