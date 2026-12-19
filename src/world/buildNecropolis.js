import {
  NECROPOLIS,
  getNecropolisStairLinearY,
} from './necropolisState.js';

const FLOOR = NECROPOLIS.COURT_FLOOR_Y;
const UV = 2.6;

function addGroundQuad(builder, x0, x1, z0, z1, y, materialScale = UV) {
  builder.addQuad(
    [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1],
    [0, 1, 0],
    [[x0 / materialScale, z0 / materialScale], [x1 / materialScale, z0 / materialScale],
      [x1 / materialScale, z1 / materialScale], [x0 / materialScale, z1 / materialScale]],
  );
}

function addPathSlab(builder, x, z, w, d, rotY = 0, lift = 0) {
  // Thin beveled slabs sit in the soil, not on a continuous generic plane.
  builder.addBox(x, FLOOR + 0.003 + lift, z, w, 0.018, d, rotY, 2.2, 0.004, 0b011111);
}

function addRotatedPanel(builder, x, z, w, d, y, rotY) {
  const cs = Math.cos(rotY), sn = Math.sin(rotY);
  const at = (lx, lz) => [x + lx * cs + lz * sn, y, z - lx * sn + lz * cs];
  builder.addQuad(
    at(-w * 0.5, -d * 0.5), at(w * 0.5, -d * 0.5),
    at(w * 0.5, d * 0.5), at(-w * 0.5, d * 0.5),
    [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]],
  );
}

function addRotatedFrontPanel(builder, x, z, w, h, y, rotY, front = 1) {
  const cs = Math.cos(rotY), sn = Math.sin(rotY);
  const at = (lx, ly, lz) => [x + lx * cs + lz * sn, ly, z - lx * sn + lz * cs];
  const fz = front * 0.006;
  builder.addQuad(
    at(-w * 0.5, y, fz), at(w * 0.5, y, fz),
    at(w * 0.5, y + h, fz), at(-w * 0.5, y + h, fz),
    [sn * front, 0, cs * front], [[0, 0], [1, 0], [1, 1], [0, 1]],
  );
}

function addColliderBox(colliders, x, z, w, d, rotY, tag) {
  const cs = Math.abs(Math.cos(rotY)), sn = Math.abs(Math.sin(rotY));
  const ex = (w * cs + d * sn) * 0.5 + 0.025;
  const ez = (w * sn + d * cs) * 0.5 + 0.025;
  colliders.push({ type: 'box', minX: x - ex, maxX: x + ex, minZ: z - ez, maxZ: z + ez, tag });
}

/** A grounded, beveled tomb body with its bottom face omitted at floor contact. */
function addGraveBody(b, colliders, x, z, w, d, h, rotY, tag, topMaterial = 'necroSlate') {
  b.necroStone.addBox(x, FLOOR + h * 0.5, z, w, h, d, rotY, 2.4, 0.035, 0b011111);
  b[topMaterial].addBox(x, FLOOR + h + 0.006, z, w - 0.12, 0.012, d - 0.12, rotY, 2.2, 0.008, 0b011111);
  addColliderBox(colliders, x, z, w, d, rotY, tag);
}

function addLedgerGrave(b, colliders, spec) {
  const { x, z, w = 1.0, d = 1.65, h = 0.22, rot = 0, index = 0 } = spec;
  addGraveBody(b, colliders, x, z, w, d, h, rot, `necro-ledger-${index}`);
  // A separate inset inscription panel is 6 mm above the lid, never coplanar.
  addRotatedPanel(b.necroInscription, x, z, w - 0.22, d - 0.28, FLOOR + h + 0.014, rot);
}

function addCrossMarker(b, colliders, x, z, height = 1.25, broken = false) {
  const baseH = 0.18;
  b.necroStone.addBox(x, FLOOR + baseH * 0.5, z, 0.58, baseH, 0.58, 0, 2.0, 0.025, 0b011111);
  const shaftH = broken ? height * 0.52 : height;
  b.necroStone.addBox(x, FLOOR + baseH + shaftH * 0.5, z, 0.16, shaftH, 0.16, 0, 1.8, 0.018, 0b011111);
  if (!broken) {
    // The crossbar is slightly deeper than the shaft, avoiding a coplanar front.
    b.necroStone.addBox(x, FLOOR + baseH + height * 0.72, z, 0.64, 0.16, 0.18, 0, 1.8, 0.018, 0b011111);
  } else {
    // The fallen crossbar remains beside the stump, making the ruin readable
    // from eye level instead of looking like an anonymous rectangular post.
    b.necroStone.addBox(x + 0.36, FLOOR + 0.09, z + 0.18, 0.52, 0.14, 0.16, 0.42, 1.8, 0.018, 0b011111);
  }
  colliders.push({ type: 'circle', x, z, r: 0.30, tag: broken ? 'necro-broken-cross' : 'necro-cross' });
}

function addCentralTomb(b, colliders) {
  const x = 22.40, z = -33.20, w = 2.00, d = 3.00, h = 0.65;
  b.necroStone.addBox(x, FLOOR + h * 0.5, z, w, h, d, 0, 2.5, 0.055, 0b011111);
  b.necroSlate.addBox(x, FLOOR + h + 0.07, z, w + 0.18, 0.14, d + 0.18, 0, 2.4, 0.035, 0b011111);
  // Bespoke inscription is physically attached to the north face, not floating.
  addRotatedFrontPanel(b.necroInscription, x, z + d * 0.5, 1.56, 0.40, FLOOR + 0.16, 0, 1);
  addRotatedPanel(b.necroInscription, x, z, 1.62, 2.52, FLOOR + h + 0.147, 0);
  // Heavy side ribs give the tomb a silhouette even in the low fog.
  for (const sx of [-1, 1]) {
    b.necroStone.addBox(x + sx * (w * 0.5 + 0.025), FLOOR + h * 0.52, z, 0.10, h * 0.88, d - 0.22, 0, 2.0, 0.018, 0b011111);
  }
  addColliderBox(colliders, x, z, w + 0.18, d + 0.18, 0, 'necro-central-tomb');
}

/**
 * Emit one flight, its stepped walking surface, and its continuous structural
 * stringers.  Internal joints have no end caps: the landing closes them without
 * coplanar overlapping faces.
 */
function addFlight(b, zStart, zEnd, count, yStart) {
  const { STAIR_X0: x0, STAIR_X1: x1, STAIR_RUN: run, STAIR_RISE: rise } = NECROPOLIS;
  for (let i = 0; i < count; i++) {
    const zA = zStart - i * run;
    const zB = zA - run;
    const y = yStart - (i + 1) * rise;
    b.necroSlate.addQuad(
      [x0, y, zA], [x1, y, zA], [x1, y, zB], [x0, y, zB], [0, 1, 0],
      [[x0 / UV, zA / UV], [x1 / UV, zA / UV], [x1 / UV, zB / UV], [x0 / UV, zB / UV]],
    );
    b.necroStone.addQuad(
      [x0, y, zA], [x1, y, zA], [x1, y + rise, zA], [x0, y + rise, zA], [0, 0, 1],
      [[x0 / UV, y / UV], [x1 / UV, y / UV], [x1 / UV, (y + rise) / UV], [x0 / UV, (y + rise) / UV]],
    );
  }

  for (const side of [-1, 1]) {
    const innerX = side < 0 ? x0 : x1;
    const outerX = side < 0 ? x0 - 0.30 : x1 + 0.30;
    const inward = side < 0 ? [1, 0, 0] : [-1, 0, 0];
    for (let i = 0; i < count; i++) {
      const zA = zStart - i * run;
      const zB = zA - run;
      const yA = getNecropolisStairLinearY(zA);
      const yB = getNecropolisStairLinearY(zB);
      const ba = yA - 0.38, bb = yB - 0.38;
      const ta = yA + 0.82, tb = yB + 0.82;
      b.necroStone.addQuad(
        [innerX, ba, zA], [innerX, bb, zB], [innerX, tb, zB], [innerX, ta, zA], inward,
        [[zA / UV, ba / UV], [zB / UV, bb / UV], [zB / UV, tb / UV], [zA / UV, ta / UV]],
      );
      b.necroStone.addQuad(
        [outerX, ba, zA], [outerX, bb, zB], [outerX, tb, zB], [outerX, ta, zA], [-inward[0], 0, 0],
        [[zA / UV, ba / UV], [zB / UV, bb / UV], [zB / UV, tb / UV], [zA / UV, ta / UV]],
      );
      b.necroSlate.addQuad(
        [innerX, ta, zA], [outerX, ta, zA], [outerX, tb, zB], [innerX, tb, zB], [0, 1, 0],
        [[0, 0], [0.3 / UV, 0], [0.3 / UV, run / UV], [0, run / UV]],
      );
      b.necroStone.addQuad(
        [innerX, ba, zA], [outerX, ba, zA], [outerX, bb, zB], [innerX, bb, zB], [0, -1, 0],
      );
    }
  }

  // Continuous soffit below the treads makes the exterior stair structurally
  // readable from the abyss and prevents a hollow floating ribbon.
  for (let i = 0; i < count; i++) {
    const zA = zStart - i * run, zB = zA - run;
    const yA = getNecropolisStairLinearY(zA) - 0.38;
    const yB = getNecropolisStairLinearY(zB) - 0.38;
    b.necroStone.addQuad(
      [x0 - 0.30, yA, zA], [x1 + 0.30, yA, zA],
      [x1 + 0.30, yB, zB], [x0 - 0.30, yB, zB], [0, -1, 0],
    );
  }
}

function addStair(b, colliders) {
  const {
    STAIR_X0: x0, STAIR_X1: x1, STAIR_TOP_Z: zTop, STAIR_BOTTOM_Z: zBottom,
    STAIR_TOP_Y: yTop, STAIR_BOTTOM_Y: yBottom, STAIR_UPPER_STEPS: upperSteps,
    STAIR_LOWER_STEPS: lowerSteps, STAIR_LANDING_Z1: landingZ1,
    STAIR_LANDING_Z0: landingZ0, STAIR_LANDING_Y: landingY,
  } = NECROPOLIS;

  addFlight(b, zTop, landingZ1, upperSteps, yTop);
  addFlight(b, landingZ0, zBottom, lowerSteps, landingY);

  // The intermediate landing is a real flat slab, not a ramp hidden between
  // two flights.  Its side stringers continue the upper and lower flights.
  addGroundQuad(b.necroSlate, x0, x1, landingZ0, landingZ1, landingY);
  for (const side of [-1, 1]) {
    const innerX = side < 0 ? x0 : x1;
    const outerX = side < 0 ? x0 - 0.30 : x1 + 0.30;
    const inward = side < 0 ? [1, 0, 0] : [-1, 0, 0];
    const ba = landingY - 0.38, ta = landingY + 0.82;
    b.necroStone.addQuad(
      [innerX, ba, landingZ0], [innerX, ba, landingZ1], [innerX, ta, landingZ1], [innerX, ta, landingZ0], inward,
    );
    b.necroStone.addQuad(
      [outerX, ba, landingZ0], [outerX, ba, landingZ1], [outerX, ta, landingZ1], [outerX, ta, landingZ0], [-inward[0], 0, 0],
    );
    b.necroSlate.addQuad(
      [innerX, ta, landingZ0], [outerX, ta, landingZ0], [outerX, ta, landingZ1], [innerX, ta, landingZ1], [0, 1, 0],
    );
    b.necroStone.addQuad(
      [innerX, ba, landingZ0], [outerX, ba, landingZ0], [outerX, ba, landingZ1], [innerX, ba, landingZ1], [0, -1, 0],
    );
  }
  b.necroStone.addQuad(
    [x0 - 0.30, landingY - 0.38, landingZ0], [x1 + 0.30, landingY - 0.38, landingZ0],
    [x1 + 0.30, landingY - 0.38, landingZ1], [x0 - 0.30, landingY - 0.38, landingZ1], [0, -1, 0],
  );

  // Close only the two exterior end faces of the stringers.
  for (const side of [-1, 1]) {
    const innerX = side < 0 ? x0 : x1;
    const outerX = side < 0 ? x0 - 0.30 : x1 + 0.30;
    for (const [z, y, facing] of [[zTop, yTop, [0, 0, 1]], [zBottom, yBottom, [0, 0, -1]]]) {
      b.necroStone.addQuad(
        [innerX, y - 0.38, z], [outerX, y - 0.38, z],
        [outerX, y + 0.82, z], [innerX, y + 0.82, z], facing,
      );
    }
  }

  // Buttresses are outside the stringers and penetrate them slightly, so no
  // coplanar face is shared with the stair wall.
  for (const side of [-1, 1]) {
    for (const i of [4, 12, 20, 28, 36]) {
      const z = zTop - (i + 0.5) * NECROPOLIS.STAIR_RUN;
      const top = getNecropolisStairLinearY(z) + 0.98;
      const x = side < 0 ? x0 - 0.48 : x1 + 0.48;
      b.necroStone.addBox(x, (NECROPOLIS.ABYSS_Y + top) * 0.5, z, 0.42, top - NECROPOLIS.ABYSS_Y, 0.48, 0, 2.8, 0.025);
      addColliderBox(colliders, x, z, 0.42, 0.48, 0, 'necro-stair-buttress');
      b.necroSlate.addLathe(x, top, z, [
        [0.25, 0], [0.20, 0.18], [0.08, 0.72], [0.015, 1.02],
      ], 4, { smooth: false, capBottom: false });
    }
  }

  // Octagonal newels sit outside the opening, leaving the full 1.50 m clear
  // width for the 0.42 m player radius instead of narrowing the stair.
  for (const x of [x0 - 0.30, x1 + 0.30]) {
    const z = zTop - 0.10;
    b.necroStone.addLathe(x, 0, z, [
      [0.22, 0], [0.20, 0.18], [0.16, 0.92], [0.22, 1.08], [0.24, 1.18],
    ], 8, { smooth: false, capBottom: false });
    // The cap is the widest part (0.26 m); include a small safety margin so
    // the player capsule cannot clip the newel from the Viaduct deck.
    colliders.push({ type: 'circle', x, z, r: 0.28, tag: 'necro-stair-newel' });
    b.necroSlate.addLathe(x, 1.18, z, [
      [0.26, 0], [0.20, 0.08], [0.06, 0.18],
    ], 8, { smooth: false, capBottom: false });
  }

  // A small attached inscription gives the landing its own inspectable detail.
  const plaqueZ = (landingZ0 + landingZ1) * 0.5;
  addRotatedFrontPanel(
    b.necroInscription, x1, plaqueZ, 0.88, 0.38,
    landingY + 0.30, Math.PI / 2, -1,
  );
}

function addCourtShell(b) {
  const { COURT_MIN_X: x0, COURT_MAX_X: x1, COURT_MIN_Z: z0, COURT_MAX_Z: z1,
    WALL_T: t, WALL_TOP_Y: top, ABYSS_Y: base } = NECROPOLIS;

  addGroundQuad(b.necroSoil, x0, x1, z0, z1, FLOOR);

  // Separate, slightly misaligned flagstones form the route from the stair to
  // the central tomb.  Small gaps and height changes keep the court ancient and
  // asymmetric instead of repeating the Cloister's ordered paving.
  for (let i = 0; i < 5; i++) {
    addPathSlab(
      b.necroSlate, 22.40 + (i % 3 - 1) * 0.055, -26.28 - i * 0.56,
      1.30 + (i % 2) * 0.10, 0.50, (i % 2 ? 0.035 : -0.025), (i % 3) * 0.001,
    );
  }
  for (let i = 0; i < 12; i++) {
    addPathSlab(
      b.necroSlate, 18.85 + i * 0.98, -29.35 + (i % 3 - 1) * 0.055,
      0.88, 1.00, (i % 2 ? -0.045 : 0.035), (i % 4) * 0.001,
    );
  }
  for (let i = 0; i < 4; i++) {
    addPathSlab(
      b.necroSlate, 22.40 + (i % 2 ? 0.045 : -0.035), -30.12 - i * 0.36,
      1.34 - (i % 2) * 0.08, 0.32, (i % 2 ? 0.04 : -0.03), (i % 2) * 0.001,
    );
  }

  const wallH = top - base;
  const wallCY = (top + base) * 0.5;
  // West/east walls extend past the south corner; the south wall omits its end
  // caps because those caps would be coplanar with the inner faces above.
  b.necroStone.addBox(x0 - t * 0.5, wallCY, -32.20, t, wallH, 12.40, 0, 2.8, 0.025);
  b.necroStone.addBox(x1 + t * 0.5, wallCY, -32.20, t, wallH, 12.40, 0, 2.8, 0.025);
  b.necroStone.addBox((x0 + x1) * 0.5, wallCY, z0 - t * 0.5, x1 - x0, wallH, t, 0, 2.8, 0.025, 0b110011);

  // North retaining wall stops at the outside of each stair stringer.  The
  // stair-side end caps are omitted; the stringers themselves close the joint.
  const northH = top - base;
  b.necroStone.addBox((x0 + 21.35) * 0.5, wallCY, z1 + t * 0.5, 21.35 - x0, northH, t, 0, 2.8, 0.025, 0b111011);
  b.necroStone.addBox((23.45 + x1) * 0.5, wallCY, z1 + t * 0.5, x1 - 23.45, northH, t, 0, 2.8, 0.025, 0b110111);
  // Below the stair opening, a retaining wall closes the foundation beneath the
  // soffit without rising into the walking surface.
  b.necroStone.addBox(
    (21.35 + 23.45) * 0.5, (base + FLOOR - 0.38) * 0.5, z1 + t * 0.5,
    2.10, FLOOR - 0.38 - base, t, 0, 2.8, 0.025,
  );

  // Exterior buttresses and pinnacles give the court a ruined Gothic silhouette.
  for (const z of [-28.2, -32.0, -35.8]) {
    for (const [x, sx] of [[x0 - 0.70, -1], [x1 + 0.70, 1]]) {
      const topY = top + 0.62;
      b.necroStone.addBox(x, (base + topY) * 0.5, z, 0.50, topY - base, 0.58, 0, 2.8, 0.025);
      b.necroSlate.addLathe(x, topY, z, [[0.28, 0], [0.20, 0.22], [0.06, 0.95], [0.015, 1.28]], 4, { smooth: false, capBottom: false });
    }
  }
  for (const x of [19.2, 24.5, 29.8]) {
    const topY = top + 0.48;
    b.necroStone.addBox(x, (base + topY) * 0.5, z0 - 0.70, 0.58, topY - base, 0.50, 0, 2.8, 0.025);
    b.necroSlate.addLathe(x, topY, z0 - 0.70, [[0.28, 0], [0.18, 0.20], [0.05, 0.90], [0.015, 1.18]], 4, { smooth: false, capBottom: false });
  }
}

function addGraves(b, colliders) {
  const specs = [
    { x: 18.95, z: -27.35, w: 0.92, d: 1.42, h: 0.18, rot: 0.22 },
    { x: 19.35, z: -31.65, w: 1.18, d: 1.72, h: 0.31, rot: -0.28 },
    { x: 18.85, z: -35.55, w: 0.86, d: 1.48, h: 0.17, rot: 0.41 },
    { x: 26.15, z: -27.85, w: 1.08, d: 1.36, h: 0.27, rot: -0.19 },
    { x: 25.55, z: -32.35, w: 0.94, d: 1.92, h: 0.20, rot: 0.31 },
    { x: 26.35, z: -36.15, w: 1.12, d: 1.42, h: 0.29, rot: -0.36 },
    { x: 23.90, z: -36.70, w: 0.65, d: 0.85, h: 0.14, rot: 0.55 },
  ];
  specs.forEach((spec, i) => addLedgerGrave(b, colliders, { ...spec, index: i }));
  addCentralTomb(b, colliders);
  addCrossMarker(b, colliders, 18.65, -33.80, 1.35, false);
  addCrossMarker(b, colliders, 28.65, -36.85, 0.92, true);
  addCrossMarker(b, colliders, 20.00, -37.00, 1.10, false);
}

function addLantern(b, colliders, lanternAnchors, lightDefs, x, floorY, z, phase) {
  const postH = 1.15;
  b.iron.addLathe(x, floorY, z, [[0.16, 0], [0.13, 0.08], [0.08, 0.16]], 8, { smooth: false, capBottom: false });
  b.iron.addStrut([x, floorY + 0.12, z], [x, floorY + postH, z], 0.035, 0.025, 6);
  b.iron.addLathe(x, floorY + postH - 0.34, z, [
    [0.10, 0], [0.18, 0.06], [0.16, 0.28], [0.10, 0.32],
  ], 8, { smooth: false, capTop: false, capBottom: false });
  b.wax.addLathe(x, floorY + postH - 0.28, z, [
    [0.035, 0], [0.040, 0.16], [0.025, 0.22],
  ], 8, { smooth: true, capBottom: false });
  const anchorY = floorY + postH + 0.08;
  lanternAnchors.push([x, anchorY, z]);
  lightDefs.push({
    x, y: anchorY, z, range: 7.5, r: 0.42, g: 0.58, b: 0.86,
    base: 1.30, fl: 0.08, sp: 1.7, phase, intensity: 1.30,
  });
  colliders.push({ type: 'circle', x, z, r: 0.18, tag: 'necro-lantern' });
}

function addBrazier(b, colliders, brazierSpots, lightDefs, x, z, phase) {
  const baseY = FLOOR;
  const scale = 0.92;
  const h = 1.18 * scale;
  const rBase = 0.34 * scale;
  const rBowl = 0.38 * scale;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    b.iron.addStrut(
      [x + Math.cos(a) * rBase, baseY, z + Math.sin(a) * rBase],
      [x + Math.cos(a) * (rBowl * 0.68), baseY + h * 0.86, z + Math.sin(a) * (rBowl * 0.68)],
      0.028 * scale, 0.022 * scale, 6,
    );
  }
  const ringPts = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return [x + Math.cos(a) * rBase * 0.72, baseY + h * 0.36, z + Math.sin(a) * rBase * 0.72];
  });
  b.iron.addSweptTube(ringPts, 0.018 * scale, { sides: 6, closed: true });
  b.iron.addLathe(x, baseY + h * 0.78, z, [
    [0.06 * scale, 0], [rBowl * 0.72, 0.08 * scale], [rBowl, 0.24 * scale],
    [rBowl * 1.08, 0.30 * scale], [rBowl * 0.94, 0.32 * scale], [rBowl * 0.78, 0.22 * scale],
  ], 12, { smooth: false });
  b.ember.addLathe(x, baseY + h * 0.96, z, [
    [rBowl * 0.82, 0], [rBowl * 0.68, 0.08 * scale], [rBowl * 0.30, 0.12 * scale], [0.02, 0.14 * scale],
  ], 10, { smooth: true });
  const flameY = baseY + h * 1.04;
  brazierSpots.push({ x, y: flameY, z, scale });
  lightDefs.push({
    x, y: flameY + 0.18, z, range: 12.0, r: 1.0, g: 0.36, b: 0.12,
    base: 8.5, fl: 0.17, sp: 7.4, phase, intensity: 8.5,
  });
  colliders.push({ type: 'circle', x, z, r: rBase + 0.06, tag: 'necro-brazier' });
}

function addAtmosphere(b) {
  // Three horizontal, procedurally broken fog sheets.  The dedicated fog shader
  // fades their edges and animates noise in world space; no visible card borders.
  for (let layer = 0; layer < 3; layer++) {
    const inset = layer * 0.32;
    const y = FLOOR + 0.16 + layer * 0.22;
    b.necroFog.addQuad(
      [NECROPOLIS.COURT_MIN_X + inset, y, NECROPOLIS.COURT_MIN_Z + inset],
      [NECROPOLIS.COURT_MAX_X - inset, y, NECROPOLIS.COURT_MIN_Z + inset],
      [NECROPOLIS.COURT_MAX_X - inset, y, NECROPOLIS.COURT_MAX_Z - inset],
      [NECROPOLIS.COURT_MIN_X + inset, y, NECROPOLIS.COURT_MAX_Z - inset],
      [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]],
    );
  }

  // Sparse alpha-cutout weeds rooted at grave edges.  The material uses the
  // established repeat:false / cutoff:0.44 foliage contract.
  const clumps = [
    [18.25, -28.25], [20.05, -29.10], [24.75, -28.30], [27.25, -29.20],
    [18.20, -34.65], [20.10, -36.55], [24.70, -36.45], [27.35, -34.70],
  ];
  clumps.forEach(([x, z], i) => {
    for (let card = 0; card < 3; card++) {
      const a = (card / 3) * Math.PI + i * 0.37;
      const dx = Math.cos(a) * 0.24, dz = Math.sin(a) * 0.24;
      const h = 0.34 + (i % 3) * 0.07;
      b.necroWeed.addQuad(
        [x - dx, FLOOR + 0.005, z - dz], [x + dx, FLOOR + 0.005, z + dz],
        [x + dx * 0.72, FLOOR + h, z + dz * 0.72], [x - dx * 0.72, FLOOR + h, z - dz * 0.72],
        [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]],
      );
    }
  });

  // Dark moss islands stay on soil, away from the flagstone route.
  for (const [x, z, w, d] of [[18.15, -31.0, 0.65, 1.1], [28.75, -31.0, 0.70, 1.0], [22.0, -36.8, 1.1, 0.55]]) {
    addGroundQuad(b.necroMoss, x - w * 0.5, x + w * 0.5, z - d * 0.5, z + d * 0.5, FLOOR + 0.007);
  }
}

/** Build the complete Lower Necropolis wing and return its real light/fire state. */
export function buildNecropolis(b, colliders, lanternAnchors) {
  const lightDefs = [];
  const brazierSpots = [];
  addStair(b, colliders);
  addCourtShell(b);
  addGraves(b, colliders);
  addLantern(b, colliders, lanternAnchors, lightDefs, 20.90, 0, -13.20, 0.4);
  addLantern(b, colliders, lanternAnchors, lightDefs, 27.40, FLOOR, -30.80, 2.1);
  addBrazier(b, colliders, brazierSpots, lightDefs, 19.65, -29.75, 1.2);
  addBrazier(b, colliders, brazierSpots, lightDefs, 25.35, -30.35, 3.7);
  addAtmosphere(b);
  return { lightDefs, brazierSpots };
}
