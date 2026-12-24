import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { LOGGIA_LAMP } from './castle/loggiaPlan.js';
import { ARCH } from '../config.js';
import { GeoBuilder } from '../utils/geoBuilder.js';

/**
 * Append a crossed pair of upright quad tongues for a 3D volumetric-looking candle/hearth flame.
 */
export function addFlameCross(gb, x, y, z, w, h, phase) {
  const hw = w * 0.5;
  const emitQuad = (pts) => {
    const base = gb.vertexCount;
    const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let i = 0; i < 4; i++) {
      gb.positions.push(pts[i][0], pts[i][1], pts[i][2]);
      gb.normals.push(0, h, 0); // pack local flame height h into normal.y
      gb.uvs.push(uvs[i][0], uvs[i][1]);
      gb.colors.push(phase, 0, 0, 1);
    }
    gb.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  emitQuad([[x - hw, y, z], [x + hw, y, z], [x + hw, y + h, z], [x - hw, y + h, z]]);
  emitQuad([[x, y, z - hw], [x, y, z + hw], [x, y + h, z + hw], [x, y + h, z - hw]]);
}

// Enclosed oil/candle lamps: one tongue on the wick. The shader turns its
// width towards the eye, so it doesn't double in brightness at a diagonal.
export function addLampTongue(g,x,y,z,w,h,phase,draft=0) {
  const base=g.vertexCount;
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
    g.positions.push(x+(u-.5)*w,y+v*h,z);g.uvs.push(u,v);
    g.normals.push(w,h,0);g.colors.push(phase,draft,0,1);
  }
  g.indices.push(base,base+1,base+2,base,base+2,base+3);
}

/**
 * Append a vertex-shader-billboarded halo corona quad (center in pos, size/phase/flicker in normal, rgba in color).
 */
function addHaloSprite(gb, x, y, z, size, r, g, b, alpha, phase, flicker = 1.0) {
  const base = gb.vertexCount;
  const corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const [u, v] of corners) {
    gb.positions.push(x, y, z);
    gb.normals.push(size, phase, flicker);
    gb.uvs.push(u, v);
    gb.colors.push(r, g, b, alpha);
  }
  gb.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

/**
 * Build a hanging two-tier or single-tier Gothic wrought-iron & brass chandelier under a gently swaying pivot!
 */
function buildChandelier(scene, mats, x, yHang, z, radius, twoTier, rng, ceilY = ARCH.VAULT_APEX_Y - 0.15) {
  const pivot = new TransformNode(`chandelier_${x}_${z}`, scene);
  pivot.position.set(x, ceilY, z);
  const drop = ceilY - yHang;

  const iron = new GeoBuilder(`ch_iron_${x}_${z}`, null);
  const brass = new GeoBuilder(`ch_brass_${x}_${z}`, null);
  const tracery = new GeoBuilder(`ch_trac_${x}_${z}`, null);
  const wax = new GeoBuilder(`ch_wax_${x}_${z}`, null);
  const flames = new GeoBuilder(`ch_flame_${x}_${z}`, null);
  const halos = new GeoBuilder(`ch_halo_${x}_${z}`, null);

  // Heavy suspension chain & carved central drop pendant urn
  iron.addStrut([0, 0, 0], [0, -drop, 0], 0.028, 0.024, 6);
  // Decorative chain link rings along drop
  for (let ly = -0.35; ly > -drop + 0.4; ly -= 0.42) {
    iron.addLathe(0, ly, 0, [[0.04, 0], [0.06, 0.05], [0.04, 0.10]], 5);
  }
  brass.addLathe(0, -drop - 0.72, 0, [
    [0.015, 0], [0.08, 0.12], [0.22, 0.28], [0.28, 0.48], [0.16, 0.64],
    [0.24, 0.78], [0.12, 0.96], [0.18, 1.18], [0.09, 1.48],
  ], 10, { smooth: true });

  const buildTier = (tr, ty, count, armLen) => {
    const ringPts = Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2;
      return [Math.cos(a) * tr, ty, Math.sin(a) * tr];
    });
    iron.addSweptTube(ringPts, 0.045, { sides: 6, closed: true });
    brass.addSweptTube(ringPts.map((p) => [p[0], p[1] - 0.045, p[2]]), 0.018, { sides: 4, closed: true });
    // Pierced Gothic trefoil iron crown band around wheel rim!
    const segs = 20;
    const bandH = twoTier ? 0.26 : 0.18;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const mid = (a0 + a1) * 0.5;
      tracery.addQuad(
        [Math.cos(a0) * tr, ty - 0.02, Math.sin(a0) * tr],
        [Math.cos(a1) * tr, ty - 0.02, Math.sin(a1) * tr],
        [Math.cos(a1) * tr, ty + bandH, Math.sin(a1) * tr],
        [Math.cos(a0) * tr, ty + bandH, Math.sin(a0) * tr],
        [Math.cos(mid), 0, Math.sin(mid)],
        [[i, 0], [i + 1, 0], [i + 1, 1], [i, 1]]
      );
    }
    // Suspension stay chains angling up from wheel rim to central chain hub
    const stayCount = twoTier ? 6 : 4;
    for (let i = 0; i < stayCount; i++) {
      const a = (i / stayCount) * Math.PI * 2;
      iron.addStrut([Math.cos(a) * tr, ty + bandH * 0.6, Math.sin(a) * tr], [0, ty + tr * 1.15, 0], 0.016, 0.016, 5);
    }
    // Scrolling S-curved brass arms + bobeche drip pans + candles!
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const rOut = tr + armLen;
      iron.addSweptTube([
        [ca * tr, ty + 0.06, sa * tr],
        [ca * (tr + armLen * 0.55), ty - 0.14, sa * (tr + armLen * 0.55)],
        [ca * rOut, ty - 0.02, sa * rOut],
        [ca * rOut, ty + 0.12, sa * rOut],
      ], 0.022, { sides: 5 });
      brass.addLathe(ca * rOut, ty + 0.10, sa * rOut, [[0.02, 0], [0.10, 0.03], [0.09, 0.05]], 7);
      const ch = 0.24 + rng() * 0.14;
      wax.addLathe(ca * rOut, ty + 0.14, sa * rOut, [[0.036, 0], [0.038, ch * 0.65], [0.028, ch]], 6);
      const ph = rng();
      addFlameCross(flames, ca * rOut, ty + 0.14 + ch, sa * rOut, 0.11, 0.22, ph);
      addHaloSprite(halos, ca * rOut, ty + 0.14 + ch + 0.09, sa * rOut, 0.30, 1.0, 0.70, 0.30, 0.34, ph * 62.8, 0.85);
    }
  };

  buildTier(radius, -drop, twoTier ? 12 : 8, twoTier ? 0.38 : 0.24);
  if (twoTier) {
    buildTier(radius * 0.54, -drop + 1.08, 6, 0.26);
  }
  // Delicate warm ambient haze centered inside chandelier (zero visible rim)
  addHaloSprite(halos, 0, -drop + 0.42, 0, radius * 0.95, 1.0, 0.64, 0.26, 0.065, rng() * 20, 0.35);

  const meshes = [];
  for (const [gb, mat] of [[iron, mats.iron], [brass, mats.brass], [tracery, mats.ironTracery], [wax, mats.wax], [flames, mats.flameCandle], [halos, mats.halo]]) {
    const m = gb.toMesh(scene, mat);
    if (m) {
      m.parent = pivot;
      if (mat === mats.flameCandle) m.alphaIndex = 6;
      if (mat === mats.halo) m.alphaIndex = 7;
      meshes.push(m);
    }
  }
  return { pivot, meshes, phase: rng() * 10 };
}

/**
 * Build slanting soft volumetric moonlight shafts pouring inward from each Gothic window!
 */
function buildVolumetricShafts(scene, mats, windows) {
  const gb = new GeoBuilder('godRays', null);
  for (let wi = 0; wi < windows.length; wi++) {
    const w = windows[wi];
    const isEast = w.inward[0] < -0.7;
    // Match exact analytic moonlight projection vectors in shaders.js!
    const dir = isEast ? [-0.66, -0.62, -0.24] : [w.inward[0] * 0.82 - 0.06, -0.52, w.inward[2] * 0.82];
    const dl = Math.hypot(...dir);
    const dn = [dir[0] / dl, dir[1] / dl, dir[2] / dl];
    const len = isEast ? 8.8 : 9.6;

    // Sculpted 10-sided soft arched elliptical cone tapering gently outward
    const sides = 10;
    const hw0 = w.winHalfW * 0.88;
    const hh0 = (w.topY - w.sillY) * 0.42;
    const hw1 = hw0 * 1.28;
    const hh1 = hh0 * 0.92;
    const c0 = [w.center[0] + w.inward[0] * 0.25, w.center[1] + 0.15, w.center[2] + w.inward[2] * 0.25];
    const c1 = [c0[0] + dn[0] * len, Math.max(-0.2, c0[1] + dn[1] * len), c0[2] + dn[2] * len];

    // Cross-section basis orthogonal to shaft direction
    const rt = w.right;
    const up = [
      rt[1] * dn[2] - rt[2] * dn[1],
      rt[2] * dn[0] - rt[0] * dn[2],
      rt[0] * dn[1] - rt[1] * dn[0],
    ];
    const ul = Math.hypot(...up) || 1;
    up[0] /= ul; up[1] /= ul; up[2] /= ul;

    const ring0 = [], ring1 = [];
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      // Slight pointed-arch pinch at top
      const pinch = sa > 0 ? 1.0 - sa * 0.36 : 1.0;
      ring0.push([
        c0[0] + rt[0] * ca * hw0 * pinch + up[0] * sa * hh0,
        c0[1] + rt[1] * ca * hw0 * pinch + up[1] * sa * hh0,
        c0[2] + rt[2] * ca * hw0 * pinch + up[2] * sa * hh0,
      ]);
      ring1.push([
        c1[0] + rt[0] * ca * hw1 * pinch + up[0] * sa * hh1,
        c1[1] + rt[1] * ca * hw1 * pinch + up[1] * sa * hh1,
        c1[2] + rt[2] * ca * hw1 * pinch + up[2] * sa * hh1,
      ]);
    }
    for (let i = 0; i < sides; i++) {
      const a = ((i + 0.5) / sides) * Math.PI * 2;
      const out = [rt[0] * Math.cos(a) + up[0] * Math.sin(a), rt[1] * Math.cos(a) + up[1] * Math.sin(a), rt[2] * Math.cos(a) + up[2] * Math.sin(a)];
      gb.addQuad(ring0[i], ring0[i + 1], ring1[i + 1], ring1[i], out,
        [[i / sides, 0], [(i + 1) / sides, 0], [(i + 1) / sides, 1], [i / sides, 1]]);
    }
  }
  const mesh = gb.toMesh(scene, mats.godRay);
  if (mesh) mesh.alphaIndex = 5;
  return mesh;
}

/**
 * Build chandeliers, floating enchanted votive tapers, flames, hearth fire, halo sprites,
 * volumetric god rays, GPU dust motes & sparks, and the 12-light flickering rig!
 */
export function buildLightingProps(scene, b, mats, windows, candleSpots, lanternAnchors, rng, brazierSpots = []) {
  const flamesCandle = new GeoBuilder('flamesCandle', null);
  const wicks=new GeoBuilder('lantern-wicks',null);
  const flamesHearth = new GeoBuilder('flamesHearth', null);
  const halos = new GeoBuilder('halos', null);

  // 1. Place all static candle wax sticks, animated flames & soft additive coronas
  for (const cs of candleSpots) {
    const r = cs.r || 0.032;
    b.wax.addLathe(cs.x, cs.y, cs.z, [
      [r * 1.08, 0], [r * 1.12, cs.h * 0.62], [r * 0.90, cs.h],
    ], 6, { smooth: true, capTop: true, capBottom: true });
    const ph = rng();
    addFlameCross(flamesCandle, cs.x, cs.y + cs.h, cs.z, r * 3.1, r * 6.2, ph);
    addHaloSprite(halos, cs.x, cs.y + cs.h + r * 2.5, cs.z, (cs.halo || 0.28) * 0.82, 1.0, 0.70, 0.28, 0.36, ph * 62.8, 0.9);
  }

  // The older open nave candles retain their crossed fire. In a small cage
  // the two additive faces and their large corona used to fill the whole lamp.
  // Anchors give the actual wax top or oil cup, never the centre of a glow.
  for (const [x,y,z,h=.12] of lanternAnchors) {
    const ph=rng(), cy=y+h*.5;
    b.iron.addStrut([x,y-.009,z],[x+.002,y+.013,z],h*.048,h*.031,6);
    addLampTongue(wicks,x,y+.004,z,h*.56,h,ph);
    addHaloSprite(halos,x,cy,z,.28,1.0,.55,.18,.20,ph*62.8,.56);
  }

  // 3. Roaring layered Gothic fireplace flames & warm hearth glow corona!
  const fx = -ARCH.NAVE_HALF_W + 0.50;
  for (let i = 0; i < 11; i++) {
    const t = (i / 10) * 2 - 1;
    const fz = t * 0.44 + (rng() - 0.5) * 0.08;
    const fxx = fx + (rng() - 0.5) * 0.18;
    const fw = 0.22 + (1 - Math.abs(t)) * 0.22 + rng() * 0.08;
    const fh = 0.38 + (1 - Math.abs(t)) * 0.52 + rng() * 0.18;
    addFlameCross(flamesHearth, fxx, 0.30, fz, fw, fh, rng());
  }
  addHaloSprite(halos, fx + 0.18, 0.68, 0, 1.45, 1.0, 0.46, 0.14, 0.18, 1.3, 1.25);

  // 3b. Flaming wrought-iron braziers on the Gothic Viaduct & inside the Eclipse Observatory!
  for (const br of brazierSpots) {
    const sc = br.scale || 1.0;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const rad = i === 0 ? 0.0 : 0.08 * sc;
      const x=br.x+Math.cos(a)*rad, z=br.z+Math.sin(a)*rad, ph=rng();
      if(br.windBowl) addLampTongue(wicks,x,br.y,z,(i===0?.205:.131)*sc,(i===0?.43:.24+.105*ph)*sc,ph,.86);
      else addFlameCross(flamesHearth,x,br.y,z,(i===0?.28:.20)*sc,(i===0?.52:.36)*sc,ph);
    }
    addHaloSprite(halos, br.x, br.y + 0.22 * sc, br.z, 0.92 * sc, 1.0, 0.56, 0.20, 0.28, rng() * 62.8, 1.15);
  }
  // Radiant golden-violet star core halo inside the Observatory's Grand Armillary Sphere & Astral Clock Rose glow!
  addHaloSprite(halos, 39.80, 3.55, -12.20, 0.96, 1.0, 0.88, 0.62, 0.42, 0.4, 0.32);
  addHaloSprite(halos, 39.80, 3.55, -12.20, 1.75, 0.62, 0.56, 1.0, 0.18, 1.9, 0.24);
  addHaloSprite(halos, 45.45, 5.15, -12.20, 1.95, 0.68, 0.54, 1.0, 0.16, 2.7, 0.18);

  // 4. Radiant arcane star halo around armillary sphere & subtle potion phial glints!
  addHaloSprite(halos, 0, ARCH.DAIS_Y + 2.68, 9.75, 0.78, 0.95, 0.86, 0.62, 0.38, 0.0, 0.35);
  addHaloSprite(halos, 0, ARCH.DAIS_Y + 2.68, 9.75, 1.35, 0.45, 0.74, 1.0, 0.14, 2.1, 0.25);
  // Subtle eerie alchemy phial halos on NE table (atx = 2.60, atz = 4.85, rotY = -PI/2)
  addHaloSprite(halos, 2.78, 0.92, 5.39, 0.20, 0.25, 0.95, 0.55, 0.24, 3.4, 0.2);
  addHaloSprite(halos, 2.62, 0.92, 5.51, 0.19, 0.68, 0.35, 1.0, 0.22, 5.1, 0.2);
  // Subtle scrying basin mist shimmer halo
  addHaloSprite(halos, 3.45, 1.22, -6.45, 0.65, 0.38, 0.68, 1.0, 0.14, 4.2, 0.25);

  // 5. Hall 1 chandeliers + 3 colossal two-tier wrought-iron wheel chandeliers along the Great Hall spine!
  const chandeliers = [
    buildChandelier(scene, mats, 0, 5.15, 0.0, 1.58, true, rng),
    buildChandelier(scene, mats, 0, 5.75, -5.2, 0.95, false, rng),
    buildChandelier(scene, mats, 0, 5.95, 5.2, 0.95, false, rng),
    buildChandelier(scene, mats, -33.68, 8.35, -12.20, 2.05, true, rng, 16.55),
    buildChandelier(scene, mats, -39.92, 8.15, -12.20, 2.18, true, rng, 16.55),
    buildChandelier(scene, mats, -46.16, 8.35, -12.20, 2.05, true, rng, 16.55),
  ];

  // 6. Subtle adult Hogwarts touch: 9 enchanted floating beeswax votive tapers drifting high near apse & nave!
  const floatingCandles = [];
  const floatCoords = [
    [-2.4, 6.2, 2.4], [2.2, 6.6, 2.8], [-1.9, 5.8, -2.6], [2.3, 6.1, -2.9],
    [-2.8, 5.5, 6.9], [2.8, 5.7, 7.1], [-1.5, 6.5, 8.8], [1.6, 6.3, 8.9], [0.0, 7.1, 6.8],
  ];
  floatCoords.forEach(([cx, cy, cz], idx) => {
    const node = new TransformNode(`floatCandle_${idx}`, scene);
    node.position.set(cx, cy, cz);
    const ch = 0.28 + rng() * 0.16;
    const wg = new GeoBuilder(`fc_w_${idx}`, null);
    wg.addLathe(0, -ch * 0.5, 0, [[0.032, 0], [0.036, ch * 0.7], [0.025, ch]], 6);
    const wm = wg.toMesh(scene, mats.wax);
    if (wm) wm.parent = node;
    const fg = new GeoBuilder(`fc_f_${idx}`, null);
    const ph = rng();
    addFlameCross(fg, 0, ch * 0.5, 0, 0.11, 0.22, ph);
    const fm = fg.toMesh(scene, mats.flameCandle);
    if (fm) { fm.parent = node; fm.alphaIndex = 6; }
    const hg = new GeoBuilder(`fc_h_${idx}`, null);
    addHaloSprite(hg, 0, ch * 0.5 + 0.08, 0, 0.30, 1.0, 0.76, 0.38, 0.34, ph * 62.8, 0.7);
    const hm = hg.toMesh(scene, mats.halo);
    if (hm) { hm.parent = node; hm.alphaIndex = 7; }
    floatingCandles.push({ node, baseY: cy, baseX: cx, phase: rng() * 12, speed: 0.55 + rng() * 0.35, meshes: [wm, fm, hm].filter(Boolean) });
  });

  // 7. Volumetric moonlight shafts
  const godRayMesh = buildVolumetricShafts(scene, mats, windows);

  // 8. GPU-animated dust motes (moonlit & golden) + rising hearth sparks!
  const dustGb = new GeoBuilder('dustMotes', null);
  const addMote = (x, y, z, size, speed, isSpark, r, g, bl, ph) => {
    const base = dustGb.vertexCount;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      dustGb.positions.push(x, y, z);
      dustGb.normals.push(size, speed, isSpark);
      dustGb.uvs.push(u, v);
      dustGb.colors.push(r, g, bl, ph);
    }
    dustGb.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (let i = 0; i < 240; i++) {
    const x = rng.range(-4.6, 4.6);
    const y = rng.range(0.35, 9.2);
    const z = rng.range(-7.6, 10.6);
    const isMoonlit = x > 0.2 || z > 6.5;
    if (isMoonlit) addMote(x, y, z, rng.range(0.014, 0.032), rng.range(0.25, 0.6), 0, 0.68, 0.84, 1.0, rng());
    else addMote(x, y, z, rng.range(0.014, 0.030), rng.range(0.22, 0.5), 0, 1.0, 0.78, 0.44, rng());
  }
  // Rising fireplace embers/sparks
  for (let i = 0; i < 38; i++) {
    addMote(fx + rng.range(-0.1, 0.32), 0.32, rng.range(-0.48, 0.48), rng.range(0.014, 0.028), rng.range(0.28, 0.62), 1, 1.0, 0.56, 0.16, rng());
  }
  // 48 warm golden & cool moonlit dust motes drifting through the 30m Grand Cross-Corridor!
  for (let i = 0; i < 48; i++) {
    const x = rng.range(-14.2, 14.2);
    const y = rng.range(0.55, 5.2);
    const z = rng.range(-13.8, -10.6);
    const isMoon = Math.abs(x) > 7.5 && rng() < 0.55;
    if (isMoon) addMote(x, y, z, rng.range(0.015, 0.032), rng.range(0.20, 0.45), 0, 0.68, 0.84, 1.0, rng());
    else addMote(x, y, z, rng.range(0.015, 0.032), rng.range(0.18, 0.42), 0, 1.0, 0.78, 0.46, rng());
  }
  // 72 bioluminescent pale-emerald & silver-cyan fireflies / moon-spores drifting inside the Conservatory!
  for (let i = 0; i < 72; i++) {
    const x = rng.range(-6.6, 6.6);
    const y = rng.range(0.55, 6.8);
    const z = rng.range(-28.4, -15.9);
    const isGold = rng() < 0.22;
    if (isGold) addMote(x, y, z, rng.range(0.018, 0.036), rng.range(0.22, 0.48), 0, 1.0, 0.86, 0.52, rng());
    else addMote(x, y, z, rng.range(0.018, 0.040), rng.range(0.20, 0.52), 0, 0.46, 0.98, 0.86, rng());
  }
  // 56 drifting silver-blue nocturnal mist sparks & warm wind-blown brazier embers over the Gothic Viaduct!
  for (let i = 0; i < 56; i++) {
    const x = rng.range(16.0, 33.0);
    const y = rng.range(0.45, 6.8);
    const z = rng.range(-15.2, -9.2);
    const isEmber = rng() < 0.26;
    if (isEmber) addMote(x, y, z, rng.range(0.014, 0.028), rng.range(0.28, 0.62), 1, 1.0, 0.62, 0.24, rng());
    else addMote(x, y, z, rng.range(0.018, 0.040), rng.range(0.18, 0.44), 0, 0.72, 0.82, 1.0, rng());
  }
  // 68 luminous violet-silver & pale-gold stardust motes drifting beneath the open Observatory dome!
  for (let i = 0; i < 68; i++) {
    const a = rng.range(0, Math.PI * 2), rr = Math.sqrt(rng()) * 5.2;
    const x = 39.80 + Math.cos(a) * rr, z = -12.20 + Math.sin(a) * rr;
    const y = rng.range(0.55, 11.8);
    const isGold = rng() < 0.36;
    if (isGold) addMote(x, y, z, rng.range(0.016, 0.036), rng.range(0.18, 0.44), 0, 1.0, 0.84, 0.48, rng());
    else addMote(x, y, z, rng.range(0.018, 0.040), rng.range(0.16, 0.42), 0, 0.76, 0.68, 1.0, rng());
  }
  // 96 warm golden dust motes & rising hearth embers drifting beneath the Great Hall hammerbeam roof!
  for (let i = 0; i < 96; i++) {
    const x = rng.range(-54.5, -25.0);
    const y = rng.range(0.65, 13.8);
    const z = rng.range(-20.4, -4.0);
    const isEmber = rng() < 0.24;
    if (isEmber) addMote(x, y, z, rng.range(0.015, 0.032), rng.range(0.24, 0.56), 1, 1.0, 0.56, 0.18, rng());
    else addMote(x, y, z, rng.range(0.018, 0.042), rng.range(0.16, 0.40), 0, 1.0, 0.80, 0.46, rng());
  }
  // 52 damp pale-sage subterranean dust motes drifting through the deep Crypt stairwell & lower chamber (y=-7.20)
  for (let i = 0; i < 52; i++) {
    const inHall = i >= 18;
    const x = inHall ? rng.range(-52.2, -40.1) : rng.range(-48.2, -44.1);
    const z = inHall ? rng.range(20.6, 33.4) : rng.range(-2.0, 19.6);
    const y = inHall ? rng.range(-6.8, -1.8) : rng.range(-6.5, 2.2);
    addMote(x, y, z, rng.range(0.016, 0.036), rng.range(0.12, 0.30), 0, 0.62, 0.80, 0.66, rng());
  }
  const dustMesh = dustGb.toMesh(scene, mats.dust);
  if (dustMesh) dustMesh.alphaIndex = 8;

  const flameCandleMesh = flamesCandle.toMesh(scene, mats.flameCandle);
  const flameHearthMesh = flamesHearth.toMesh(scene, mats.flameHearth);
  const wickMesh=wicks.toMesh(scene,mats.lampWick);
  if(wickMesh)wickMesh.alphaIndex=6;
  const haloMesh = halos.toMesh(scene, mats.halo);
  if (flameCandleMesh) flameCandleMesh.alphaIndex = 6;
  if (flameHearthMesh) flameHearthMesh.alphaIndex = 6;
  if (haloMesh) haloMesh.alphaIndex = 7;

  // 9. 12 dynamic flickering point lights (balanced for dramatic warm-vs-cold chiaroscuro!)
  const lightDefs = [
    // 0: Roaring Gothic hearth (strong warm orange-amber key on West wall!)
    { x: fx + 1.05, y: 0.95, z: 0.0, range: 11.5, r: 1.0, g: 0.48, b: 0.16, base: 4.8, fl: 0.22, sp: 9.5 },
    // 1: Grand central two-tier chandelier (warm golden crown illuminating nave & vaults)
    { x: 0.0, y: 5.75, z: 0.0, range: 14.5, r: 1.0, g: 0.68, b: 0.32, base: 4.6, fl: 0.08, sp: 6.2 },
    // 2: South crown chandelier (lights entrance portal, spiral stair & organ!)
    { x: 0.0, y: 6.15, z: -5.2, range: 11.5, r: 1.0, g: 0.64, b: 0.28, base: 3.1, fl: 0.09, sp: 7.4 },
    // 3: North crown chandelier (frames dais arch & floating candles)
    { x: 0.0, y: 6.35, z: 5.2, range: 11.5, r: 1.0, g: 0.66, b: 0.32, base: 3.0, fl: 0.09, sp: 5.8 },
    // 4: Lectern & illuminated grimoire warm reading pool
    { x: 0.0, y: 2.35, z: 7.75, range: 7.5, r: 1.0, g: 0.68, b: 0.34, base: 2.6, fl: 0.12, sp: 8.1 },
    // 5: Armillary sealed star-heart (cool-warm mystical astral glow!)
    { x: 0.0, y: ARCH.DAIS_Y + 2.68, z: 9.75, range: 8.5, r: 0.86, g: 0.88, b: 1.0, base: 3.0, fl: 0.10, sp: 2.6 },
    // 6: Apse NW 7-branch candelabrum
    { x: -2.42, y: 3.15, z: 8.92, range: 7.2, r: 1.0, g: 0.64, b: 0.26, base: 2.3, fl: 0.13, sp: 8.8 },
    // 7: Apse NE 7-branch candelabrum
    { x: 2.42, y: 3.15, z: 8.92, range: 7.2, r: 1.0, g: 0.64, b: 0.26, base: 2.3, fl: 0.13, sp: 9.2 },
    // 8: NE Alchemist's table candles + subtle potion warmth
    { x: 2.60, y: 1.65, z: 5.25, range: 7.2, r: 1.0, g: 0.68, b: 0.32, base: 2.5, fl: 0.11, sp: 7.9 },
    // 9: East lantern tabernacle South
    { x: 3.55, y: 2.10, z: -2.7, range: 6.5, r: 1.0, g: 0.68, b: 0.32, base: 2.1, fl: 0.10, sp: 6.9 },
    // 10: East lantern tabernacle North
    { x: 3.55, y: 2.10, z: 2.7, range: 6.5, r: 1.0, g: 0.68, b: 0.32, base: 2.1, fl: 0.10, sp: 7.2 },
    // 11: SE Scrying basin mystical moon-cyan glow
    { x: 3.45, y: 1.75, z: -6.45, range: 7.0, r: 0.42, g: 0.72, b: 1.0, base: 2.4, fl: 0.10, sp: 2.2 },
    // --- Grand East-West Connecting Corridor (5 atmospheric lights, indices 12..16) ---
    // 12: Central crossing vaulted hanging lantern (beckons through Hall 1's opened double doors!)
    { x: 0.0, y: 3.85, z: -12.20, range: 11.5, r: 1.0, g: 0.72, b: 0.38, base: 3.2, fl: 0.08, sp: 6.4 },
    // 13: West gallery bay (lights viaduct oil painting, oak bench & interior Conservatory window)
    { x: -6.40, y: 3.65, z: -12.20, range: 10.5, r: 1.0, g: 0.68, b: 0.34, base: 2.9, fl: 0.09, sp: 7.0 },
    // 14: West sealed portcullis gate (warm amber glow from ascending Clock Tower stairs beyond bars!)
    { x: -13.95, y: 3.35, z: -12.20, range: 10.0, r: 1.0, g: 0.62, b: 0.28, base: 2.7, fl: 0.11, sp: 5.9 },
    // 15: East gallery bay (lights abbey willow oil painting, oak bench & interior Conservatory window)
    { x: 6.40, y: 3.65, z: -12.20, range: 10.5, r: 1.0, g: 0.68, b: 0.34, base: 2.9, fl: 0.09, sp: 6.7 },
    // 16: East sealed portcullis gate (cool-silver moonlit mist + warm lantern beyond East bars!)
    { x: 13.95, y: 3.35, z: -12.20, range: 10.0, r: 0.78, g: 0.84, b: 1.0, base: 2.6, fl: 0.09, sp: 6.1 },
    // --- Hall 2: Moondew Conservatory (5 atmospheric lights, indices 17..21) ---
    // 17: Moondew Lotus Fountain restrained aquamarine moon-droplet glow (preserves dark stone texture contrast!)
    { x: 0.0, y: 2.55, z: -22.20, range: 14.0, r: 0.32, g: 0.86, b: 0.78, base: 3.1, fl: 0.08, sp: 2.1 },
    // 18: Conservatory NW cloister hanging lantern
    { x: -3.55, y: 3.65, z: -18.75, range: 9.5, r: 1.0, g: 0.72, b: 0.38, base: 2.5, fl: 0.09, sp: 7.1 },
    // 19: Conservatory NE cloister hanging lantern
    { x: 3.55, y: 3.65, z: -18.75, range: 9.5, r: 1.0, g: 0.72, b: 0.38, base: 2.5, fl: 0.09, sp: 6.8 },
    // 20: East herbalist potting bench & SE cloister warm golden-amber glow
    { x: 4.95, y: 2.55, z: -23.25, range: 10.5, r: 1.0, g: 0.78, b: 0.44, base: 2.8, fl: 0.10, sp: 7.6 },
    // 21: South weeping Moon-Tree & SW cloister emerald-silver lantern shimmer
    { x: -1.15, y: 3.05, z: -26.25, range: 12.0, r: 0.46, g: 0.88, b: 0.78, base: 3.0, fl: 0.09, sp: 3.2 },
    // --- East Wing: Gothic Viaduct & «Башня Затмений» Observatory (8 lights, indices 22..29; nearest 22 uploaded per frame!) ---
    // 22: Viaduct West flaming braziers & arch lantern
    { x: 20.40, y: 2.85, z: -12.20, range: 12.0, r: 1.0, g: 0.62, b: 0.28, base: 3.4, fl: 0.14, sp: 8.2 },
    // 23: Viaduct Center flaming braziers (warm fire vs freezing silver-indigo abyss!)
    { x: 24.40, y: 3.15, z: -12.20, range: 12.5, r: 1.0, g: 0.60, b: 0.26, base: 3.6, fl: 0.15, sp: 8.9 },
    // 24: Viaduct East flaming braziers framing Observatory gatehouse arrival
    { x: 28.40, y: 2.85, z: -12.20, range: 12.0, r: 1.0, g: 0.62, b: 0.28, base: 3.4, fl: 0.14, sp: 7.8 },
    // 25: Observatory Grand Armillary Sphere golden-violet solar-eclipse heart (pulses on lore discovery!)
    { x: 39.80, y: 3.75, z: -12.20, range: 15.5, r: 0.92, g: 0.78, b: 1.0, base: 4.4, fl: 0.09, sp: 2.4 },
    // 26: Observatory East Giant Astral Clock Rose Window radiant amethyst-gold backlight
    { x: 44.20, y: 5.05, z: -12.20, range: 12.5, r: 0.76, g: 0.58, b: 1.0, base: 3.6, fl: 0.06, sp: 1.9 },
    // 27: Observatory Upper Dome crown bronze chandelier & celestial fresco wash
    { x: 39.80, y: 9.85, z: -12.20, range: 14.5, r: 0.86, g: 0.76, b: 1.0, base: 3.8, fl: 0.07, sp: 5.4 },
    // 28: Observatory NW & SW braziers warm amber counter-key
    { x: 37.65, y: 2.15, z: -12.20, range: 11.5, r: 1.0, g: 0.58, b: 0.24, base: 3.2, fl: 0.13, sp: 8.4 },
    // 29: Observatory NE & SE braziers + chart tables warm golden glow
    { x: 41.95, y: 2.15, z: -12.20, range: 11.5, r: 1.0, g: 0.60, b: 0.26, base: 3.2, fl: 0.13, sp: 7.9 },
    // --- West Wing: Great Hall of Ash & Oaths + Sunken Crypt (14 lights, indices 30..43; keeps [5],[11],[17],[25] unmutated!) ---
    // 30: Ascending West stair gallery warm amber lantern glow
    { x: -17.85, y: 4.35, z: -12.20, range: 11.5, r: 1.0, g: 0.66, b: 0.30, base: 3.4, fl: 0.10, sp: 6.4 },
    // 31: Upper Gatehouse Landing lantern & flanking braziers
    { x: -21.85, y: 5.85, z: -12.20, range: 13.0, r: 1.0, g: 0.68, b: 0.32, base: 3.9, fl: 0.11, sp: 7.1 },
    // 32: Overlook Terrace & stairhead braziers warm welcome key
    { x: -26.20, y: 4.85, z: -12.20, range: 15.5, r: 1.0, g: 0.66, b: 0.30, base: 4.4, fl: 0.12, sp: 6.8 },
    // 33: Overlook Terrace North wing glow
    { x: -26.00, y: 4.55, z: -6.20, range: 13.5, r: 1.0, g: 0.64, b: 0.28, base: 3.4, fl: 0.11, sp: 7.4 },
    // 34: Overlook Terrace South wing glow
    { x: -26.00, y: 4.55, z: -18.20, range: 13.5, r: 1.0, g: 0.64, b: 0.28, base: 3.4, fl: 0.11, sp: 7.0 },
    // 35: Foot of grand central descending stairs braziers
    { x: -32.40, y: 3.20, z: -12.20, range: 15.0, r: 1.0, g: 0.62, b: 0.26, base: 4.2, fl: 0.14, sp: 8.1 },
    // 36: East Giant Wheel Chandelier illuminating banquet tables & hammerbeams
    { x: -33.68, y: 9.10, z: -12.20, range: 22.0, r: 1.0, g: 0.70, b: 0.34, base: 6.2, fl: 0.08, sp: 5.8 },
    // 37: Center Giant Wheel Chandelier
    { x: -39.92, y: 8.95, z: -12.20, range: 24.0, r: 1.0, g: 0.68, b: 0.32, base: 6.8, fl: 0.08, sp: 5.4 },
    // 38: West Giant Wheel Chandelier
    { x: -46.16, y: 9.10, z: -12.20, range: 22.0, r: 1.0, g: 0.70, b: 0.34, base: 6.2, fl: 0.08, sp: 6.0 },
    // 39: North Colossal Roaring Hearth fire key
    { x: -39.92, y: 1.95, z: -4.85, range: 16.5, r: 1.0, g: 0.48, b: 0.16, base: 6.4, fl: 0.20, sp: 9.2 },
    // 40: South Colossal Roaring Hearth fire key
    { x: -39.92, y: 1.95, z: -19.55, range: 16.5, r: 1.0, g: 0.48, b: 0.16, base: 6.4, fl: 0.20, sp: 8.9 },
    // 41: High Throne Dais & 4 framing cauldrons dramatic amber-gold key
    { x: -51.40, y: 3.65, z: -12.20, range: 18.0, r: 1.0, g: 0.66, b: 0.30, base: 5.8, fl: 0.13, sp: 7.5 },
    // 42: High Throne upper stained-glass lancet warm amber wash
    { x: -53.20, y: 10.60, z: -12.20, range: 18.0, r: 0.98, g: 0.68, b: 0.36, base: 4.8, fl: 0.06, sp: 2.2 },
    // 43: Deep Crypt Flight 1 (unlit vault lanterns — faint cool stone spill from above)
    { x: -46.16, y: 0.95, z: 0.60, range: 13.5, r: 0.72, g: 0.70, b: 0.68, base: 2.2, fl: 0.04, sp: 4.2 },
    // 44: Deep Crypt Mid-Landing twin braziers & arched reliquary niche (y = -3.24)
    { x: -46.16, y: -0.65, z: 5.80, range: 14.0, r: 0.96, g: 0.56, b: 0.24, base: 3.1, fl: 0.14, sp: 7.9 },
    // 45: Deep Crypt Flight 2 & Lower Vestibule (unlit lanterns — dim cool limestone gloom)
    { x: -46.16, y: -4.25, z: 14.80, range: 14.5, r: 0.68, g: 0.72, b: 0.76, base: 2.1, fl: 0.04, sp: 3.8 },
    // 46: Lower Crypt Chamber central Tomb of the First Castellan (4 flanking braziers, no candles)
    { x: -46.16, y: -3.65, z: 27.00, range: 19.5, r: 1.0, g: 0.58, b: 0.24, base: 4.5, fl: 0.14, sp: 7.2 },
    // 47: Lower Crypt Chamber North sealed catacomb gate & alcove brazier
    { x: -46.16, y: -4.65, z: 33.40, range: 14.0, r: 0.84, g: 0.62, b: 0.36, base: 2.6, fl: 0.12, sp: 6.6 },
    // Sheltered reading lamp on the oriel's western pier. Its reach ends on the balcony.
    { ...LOGGIA_LAMP, range: 4.8, r: 1.0, g: .62, b: .29, base: 1.63, fl: .05, sp: 6.7 },
  ].map((l, i) => ({ ...l, intensity: l.base, phase: i * 1.93 }));

  return {
    chandeliers,
    floatingCandles,
    godRayMesh,
    dustMesh,
    flameCandleMesh, wickMesh,
    flameHearthMesh,
    haloMesh,
    lightDefs,
  };
}
