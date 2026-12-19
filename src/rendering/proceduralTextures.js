import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { createRng } from '../utils/rng.js';

function makeCanvasTex(name, w, h, scene, nearest = true, hasAlpha = false) {
  const dt = new DynamicTexture(
    name,
    { width: w, height: h },
    scene,
    false,
    nearest ? Texture.NEAREST_SAMPLINGMODE : Texture.BILINEAR_SAMPLINGMODE
  );
  dt.hasAlpha = hasAlpha;
  dt.wrapU = Texture.WRAP_ADDRESSMODE;
  dt.wrapV = Texture.WRAP_ADDRESSMODE;
  return dt;
}

/**
 * 1. Tarnished antique brass with subtle hammered patina & hairline engraving.
 */
export function createBrassTexture(scene) {
  const dt = makeCanvasTex('proc_brass', 128, 128, scene, true);
  const c = dt.getContext();
  c.fillStyle = '#9e7638';
  c.fillRect(0, 0, 128, 128);
  let s = 91;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  for (let i = 0; i < 650; i++) {
    const x = r() * 128, y = r() * 128;
    const w = 2 + r() * 10, h = 1 + r() * 4;
    c.fillStyle = ['rgba(232,192,118,0.16)', 'rgba(84,56,22,0.18)', 'rgba(130,104,52,0.14)', 'rgba(56,74,64,0.08)'][i % 4];
    c.fillRect(x, y, w, h);
  }
  // Subtle horizontal filigree grooves
  for (const y of [16, 48, 80, 112]) {
    c.fillStyle = 'rgba(52,34,12,0.45)';
    c.fillRect(0, y, 128, 2);
    c.fillStyle = 'rgba(240,206,138,0.28)';
    c.fillRect(0, y + 2, 128, 1);
  }
  dt.update();
  return dt;
}

/**
 * 2. Blackened forged wrought iron texture.
 */
export function createIronTexture(scene) {
  const dt = makeCanvasTex('proc_iron', 64, 64, scene, true);
  const c = dt.getContext();
  c.fillStyle = '#2a2d36';
  c.fillRect(0, 0, 64, 64);
  let s = 42;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  for (let i = 0; i < 240; i++) {
    c.fillStyle = i % 2 ? 'rgba(120,132,156,0.15)' : 'rgba(12,13,18,0.28)';
    c.fillRect(r() * 64, r() * 64, 2 + r() * 5, 1 + r() * 4);
  }
  dt.update();
  return dt;
}

/**
 * 3. Aged burgundy velvet & beeswax tiny surface textures.
 */
export function createVelvetTexture(scene, base = '#5c1a24', hi = '#872938') {
  const dt = makeCanvasTex('proc_velvet', 64, 64, scene, true);
  const c = dt.getContext();
  c.fillStyle = base;
  c.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    c.fillStyle = y % 4 === 0 ? 'rgba(255,210,200,0.06)' : 'rgba(0,0,0,0.16)';
    c.fillRect(0, y, 64, 1);
  }
  let s = 17;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  for (let i = 0; i < 160; i++) {
    c.fillStyle = i % 3 ? `${hi}33` : 'rgba(18,4,8,0.24)';
    c.fillRect(r() * 64, r() * 64, 2 + r() * 4, 2 + r() * 4);
  }
  dt.update();
  return dt;
}

/**
 * 3b. Neutral finely pebbled antique bookbinding leather (for vertex-tinted leather-bound tomes — zero mortar seams!).
 */
export function createLeatherTexture(scene) {
  const dt = makeCanvasTex('proc_leather', 128, 128, scene, true);
  const c = dt.getContext();
  c.fillStyle = '#c8c0b8';
  c.fillRect(0, 0, 128, 128);
  let s = 313;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  for (let i = 0; i < 90; i++) {
    c.fillStyle = i % 2 === 0 ? 'rgba(255,248,240,0.06)' : 'rgba(30,20,16,0.08)';
    c.beginPath();
    c.arc(r() * 128, r() * 128, 4 + r() * 10, 0, Math.PI * 2);
    c.fill();
  }
  for (let i = 0; i < 950; i++) {
    const x = Math.floor(r() * 128), y = Math.floor(r() * 128);
    c.fillStyle = r() > 0.5 ? 'rgba(255,250,244,0.11)' : 'rgba(24,16,12,0.13)';
    c.fillRect(x, y, 1 + (r() > 0.7 ? 1 : 0), 1 + (r() > 0.7 ? 1 : 0));
  }
  c.strokeStyle = 'rgba(28,18,14,0.11)';
  c.lineWidth = 1;
  for (let i = 0; i < 24; i++) {
    const x = r() * 128, y = r() * 128;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (r() - 0.5) * 18, y + (r() - 0.5) * 18);
    c.stroke();
  }
  dt.update();
  return dt;
}

/**
 * 3c. Striated cream parchment page-block edges (stacked antique leaves).
 */
export function createParchmentEdgesTexture(scene) {
  const dt = makeCanvasTex('proc_pages', 64, 64, scene, true);
  const c = dt.getContext();
  c.fillStyle = '#e5d4b1';
  c.fillRect(0, 0, 64, 64);
  let s = 91;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  for (let y = 0; y < 64; y++) {
    const shade = r();
    c.fillStyle = shade < 0.35 ? 'rgba(110,84,52,0.28)' : shade > 0.72 ? 'rgba(255,248,230,0.34)' : 'rgba(155,126,86,0.12)';
    c.fillRect(0, y, 64, 1);
  }
  for (let i = 0; i < 36; i++) {
    c.fillStyle = 'rgba(125,94,58,0.09)';
    c.fillRect(r() * 64, r() * 64, 3 + r() * 8, 1 + r() * 2);
  }
  dt.update();
  return dt;
}

/**
 * 3d. Seamless monolithic carved limestone/alabaster (no brick mortar seams — for statues & fonts!).
 */
export function createCarvedStoneTexture(scene) {
  const dt = makeCanvasTex('proc_statue_stone', 128, 128, scene, true);
  const c = dt.getContext();
  c.fillStyle = '#b4b8c2';
  c.fillRect(0, 0, 128, 128);
  let s = 773;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  for (let i = 0; i < 110; i++) {
    const x = r() * 128, y = r() * 128, rad = 5 + r() * 14;
    c.fillStyle = i % 3 === 0 ? 'rgba(232,236,244,0.09)' : i % 3 === 1 ? 'rgba(58,64,78,0.09)' : 'rgba(84,96,102,0.05)';
    for (const ox of [-128, 0, 128]) {
      for (const oy of [-128, 0, 128]) {
        c.beginPath();
        c.arc(x + ox, y + oy, rad, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
  for (let i = 0; i < 800; i++) {
    c.fillStyle = r() > 0.55 ? 'rgba(240,242,248,0.12)' : 'rgba(42,46,58,0.14)';
    c.fillRect(Math.floor(r() * 128), Math.floor(r() * 128), 1, 1);
  }
  c.strokeStyle = 'rgba(66,72,88,0.10)';
  c.lineWidth = 1;
  for (let i = 0; i < 14; i++) {
    let vx = r() * 128, vy = r() * 128;
    c.beginPath();
    c.moveTo(vx, vy);
    for (let k = 0; k < 5; k++) {
      vx += (r() - 0.5) * 8;
      vy += 6 + r() * 10;
      c.lineTo(vx, vy);
    }
    c.stroke();
  }
  dt.update();
  return dt;
}

export function createWaxTexture(scene) {
  const dt = makeCanvasTex('proc_wax', 32, 64, scene, true);
  const c = dt.getContext();
  const g = c.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, '#f3dfbe');
  g.addColorStop(0.25, '#dec296');
  g.addColorStop(1, '#a98960');
  c.fillStyle = g;
  c.fillRect(0, 0, 32, 64);
  // Melted wax drips along top
  c.fillStyle = 'rgba(255,244,220,0.45)';
  for (let x = 2; x < 30; x += 6) {
    const len = 10 + ((x * 13) % 24);
    c.fillRect(x, 0, 2, len);
  }
  dt.update();
  return dt;
}

/**
 * 4. Soft radial light-corona sprite (premultiplied RGB = alpha, kept as companion asset).
 */
export function createHaloTexture(scene) {
  const dt = makeCanvasTex('proc_halo', 64, 64, scene, false, true);
  const c = dt.getContext();
  c.fillStyle = 'rgba(0,0,0,0)';
  c.clearRect(0, 0, 64, 64);
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.2, 'rgba(148,148,148,0.58)');
  g.addColorStop(0.55, 'rgba(40,40,40,0.16)');
  g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  dt.wrapU = dt.wrapV = Texture.CLAMP_ADDRESSMODE;
  dt.update();
  return dt;
}

/**
 * 5. Projected stained-glass moonlight cookie (bilinear, alpha-masked pointed Gothic arch!).
 */
export function createMoonCookieTexture(scene) {
  const dt = makeCanvasTex('proc_cookie', 128, 256, scene, false, true);
  const c = dt.getContext();
  c.clearRect(0, 0, 128, 256);

  // Clip to pointed Gothic arch
  c.save();
  c.beginPath();
  c.moveTo(10, 248);
  c.lineTo(10, 118);
  c.quadraticCurveTo(10, 34, 64, 8);
  c.quadraticCurveTo(118, 34, 118, 118);
  c.lineTo(118, 248);
  c.closePath();
  c.clip();

  // Jewel-toned moonlight gradient panes (sapphire, amethyst, teal, silver-blue)
  const palette = ['#4d7fe0', '#6999ee', '#825bc2', '#3d99ad', '#9cc4f8', '#5273cc'];
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 6; col++) {
      c.fillStyle = palette[(row * 3 + col * 5) % palette.length];
      c.globalAlpha = row < 5 ? 0.85 : 0.72;
      c.fillRect(10 + col * 18, 10 + row * 20, 16, 18);
    }
  }
  c.globalAlpha = 1.0;

  // Radiant rose window highlight & warm gold star heart at upper tympanum
  const rg = c.createRadialGradient(64, 72, 2, 64, 72, 34);
  rg.addColorStop(0, 'rgba(255,212,135,0.95)');
  rg.addColorStop(0.35, 'rgba(130,175,255,0.85)');
  rg.addColorStop(1, 'rgba(60,90,170,0.0)');
  c.fillStyle = rg;
  c.fillRect(20, 24, 88, 96);

  // Dark Gothic stone mullion & transom silhouettes (punch out via destination-out)
  c.globalCompositeOperation = 'destination-out';
  c.strokeStyle = 'rgba(0,0,0,0.92)';
  c.lineWidth = 7;
  // Twin vertical mullions
  c.beginPath();
  c.moveTo(46, 118); c.lineTo(46, 250);
  c.moveTo(82, 118); c.lineTo(82, 250);
  c.stroke();
  // Horizontal transoms
  c.lineWidth = 5;
  for (const y of [118, 166, 210]) {
    c.beginPath(); c.moveTo(0, y); c.lineTo(128, y); c.stroke();
  }
  // Rose ring + spokes
  c.lineWidth = 6;
  c.beginPath(); c.arc(64, 72, 26, 0, Math.PI * 2); c.stroke();
  c.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    c.beginPath(); c.moveTo(64, 72); c.lineTo(64 + Math.cos(a) * 27, 72 + Math.sin(a) * 27); c.stroke();
  }
  c.restore();

  // Soft outer edge fade so projected pool looks naturally diffused through air
  c.globalCompositeOperation = 'destination-in';
  const fg = c.createRadialGradient(64, 136, 30, 64, 136, 128);
  fg.addColorStop(0, '#fff');
  fg.addColorStop(0.75, 'rgba(255,255,255,0.85)');
  fg.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = fg;
  c.fillRect(0, 0, 128, 256);

  dt.wrapU = dt.wrapV = Texture.CLAMP_ADDRESSMODE;
  dt.update();
  return dt;
}

/**
 * 6. Pierced Gothic trefoil/quatrefoil balustrade & chandelier crown band (alpha-cutout).
 */
export function createGothicTraceryCutout(scene) {
  const dt = makeCanvasTex('proc_balustrade', 128, 128, scene, true, true);
  const c = dt.getContext();
  c.clearRect(0, 0, 128, 128);

  // Dark carved wood/stone body
  c.fillStyle = '#53392b';
  c.fillRect(0, 0, 128, 128);
  // Subtle wood grain & highlight
  for (let x = 0; x < 128; x += 3) {
    c.fillStyle = x % 6 === 0 ? 'rgba(255,220,180,0.08)' : 'rgba(0,0,0,0.22)';
    c.fillRect(x, 0, 2, 128);
  }
  // Top and bottom solid rail borders
  c.fillStyle = '#6c4b39';
  c.fillRect(0, 0, 128, 12);
  c.fillRect(0, 114, 128, 14);

  // Punch out two symmetric pointed lancet openings with trefoil heads + upper quatrefoil
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  for (const cx of [32, 96]) {
    c.beginPath();
    c.moveTo(cx - 17, 110);
    c.lineTo(cx - 17, 52);
    c.quadraticCurveTo(cx - 17, 26, cx, 18);
    c.quadraticCurveTo(cx + 17, 26, cx + 17, 52);
    c.lineTo(cx + 17, 110);
    c.closePath();
    c.fill();
  }
  // Central diamond spandrel piercing
  c.beginPath();
  c.moveTo(64, 18); c.lineTo(74, 32); c.lineTo(64, 46); c.lineTo(54, 32); c.closePath();
  c.fill();

  // Re-add delicate trefoil cusp nibs inside lancets
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#5a3e2e';
  for (const cx of [32, 96]) {
    c.beginPath(); c.arc(cx - 14, 46, 5, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(cx + 14, 46, 5, 0, Math.PI * 2); c.fill();
    // Thin vertical mullion
    c.fillRect(cx - 3, 52, 6, 62);
  }
  // Bevel highlight around openings
  c.strokeStyle = 'rgba(210,170,120,0.28)';
  c.lineWidth = 2;
  c.strokeRect(1, 13, 126, 100);

  dt.wrapU = Texture.WRAP_ADDRESSMODE;
  dt.wrapV = Texture.CLAMP_ADDRESSMODE;
  dt.update();
  return dt;
}

/**
 * 7. Inlaid brass & lapis-lazuli celestial compass rose (for central floor & dais).
 */
export function createCompassFloorTexture(scene) {
  const dt = makeCanvasTex('proc_compass', 256, 256, scene, true, true);
  const c = dt.getContext();
  c.clearRect(0, 0, 256, 256);
  const cx = 128, cy = 128;

  // Dark slate & inlaid deep lapis-indigo medallion disc
  const bg = c.createRadialGradient(cx, cy, 10, cx, cy, 122);
  bg.addColorStop(0, '#141e38');
  bg.addColorStop(0.55, '#192235');
  bg.addColorStop(0.86, '#232833');
  bg.addColorStop(1, 'rgba(35,40,51,0)');
  c.fillStyle = bg;
  c.beginPath(); c.arc(cx, cy, 122, 0, Math.PI * 2); c.fill();

  // Concentric brass rings
  const ring = (r, w, col = '#c89b52') => {
    c.strokeStyle = col; c.lineWidth = w;
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
  };
  ring(116, 4); ring(108, 2, '#8b6830'); ring(88, 3); ring(60, 2, '#9c7538'); ring(24, 3);

  // 24 zodiac degree ticks
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const major = i % 2 === 0;
    c.strokeStyle = major ? '#d7ae68' : '#7f5e2c';
    c.lineWidth = major ? 2 : 1;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * 89, cy + Math.sin(a) * 89);
    c.lineTo(cx + Math.cos(a) * 107, cy + Math.sin(a) * 107);
    c.stroke();
    // Little inlaid gold star dots between ticks
    if (major) {
      const a2 = a + Math.PI / 12;
      c.fillStyle = '#e6c483';
      c.fillRect(cx + Math.cos(a2) * 98 - 2, cy + Math.sin(a2) * 98 - 2, 4, 4);
    }
  }

  // 16-point celestial compass star (8 major + 8 minor)
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const major = i % 2 === 0;
    const rTip = major ? 85 : 58;
    const rMid = major ? 22 : 16;
    c.fillStyle = major ? '#d4a658' : '#8a6834';
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * rTip, cy + Math.sin(a) * rTip);
    c.lineTo(cx + Math.cos(a + Math.PI / 16) * rMid, cy + Math.sin(a + Math.PI / 16) * rMid);
    c.lineTo(cx, cy);
    c.closePath();
    c.fill();

    c.fillStyle = major ? '#7a5926' : '#4f3a1b';
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * rTip, cy + Math.sin(a) * rTip);
    c.lineTo(cx + Math.cos(a - Math.PI / 16) * rMid, cy + Math.sin(a - Math.PI / 16) * rMid);
    c.lineTo(cx, cy);
    c.closePath();
    c.fill();
  }

  // Center jewel
  c.fillStyle = '#294982';
  c.beginPath(); c.arc(cx, cy, 12, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#f0d290';
  c.beginPath(); c.arc(cx, cy, 5, 0, Math.PI * 2); c.fill();

  dt.wrapU = dt.wrapV = Texture.CLAMP_ADDRESSMODE;
  dt.update();
  return dt;
}

/**
 * 8. Translucent glowing golden zodiac rune ring (around armillary sphere).
 */
export function createRuneRingTexture(scene) {
  const dt = makeCanvasTex('proc_runes', 256, 256, scene, false, true);
  const c = dt.getContext();
  c.clearRect(0, 0, 256, 256);
  const cx = 128, cy = 128;
  c.strokeStyle = 'rgba(255,216,138,0.85)';
  c.lineWidth = 2;
  c.beginPath(); c.arc(cx, cy, 114, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.arc(cx, cy, 94, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = 'rgba(130,205,255,0.55)';
  c.lineWidth = 1.5;
  c.beginPath(); c.arc(cx, cy, 104, 0, Math.PI * 2); c.stroke();

  // Crisp geometric alchemical / astral glyphs
  c.strokeStyle = 'rgba(255,226,158,0.95)';
  c.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    c.save();
    c.translate(cx + Math.cos(a) * 104, cy + Math.sin(a) * 104);
    c.rotate(a + Math.PI / 2);
    c.beginPath();
    if (i % 4 === 0) {
      c.moveTo(0, -6); c.lineTo(0, 6); c.moveTo(-4, -2); c.lineTo(4, -2); c.moveTo(-3, 4); c.lineTo(3, 4);
    } else if (i % 4 === 1) {
      c.arc(0, 0, 4.5, 0, Math.PI * 2); c.moveTo(0, -6); c.lineTo(0, -2);
    } else if (i % 4 === 2) {
      c.moveTo(-4, 5); c.lineTo(0, -6); c.lineTo(4, 5); c.closePath();
    } else {
      c.moveTo(-4, -5); c.lineTo(4, 5); c.moveTo(4, -5); c.lineTo(-4, 5); c.moveTo(0, -6); c.lineTo(0, 6);
    }
    c.stroke();
    c.restore();
  }
  dt.wrapU = dt.wrapV = Texture.CLAMP_ADDRESSMODE;
  dt.update();
  return dt;
}

/**
 * 9. Illuminated medieval manuscript spread (for open lectern grimoire & alchemist map).
 */
export function createGrimoireTexture(scene, isMap = false) {
  const dt = makeCanvasTex(isMap ? 'proc_starmap' : 'proc_grimoire', 256, 256, scene, true);
  const c = dt.getContext();
  c.fillStyle = isMap ? '#cfb584' : '#dfc696';
  c.fillRect(0, 0, 256, 256);

  // Aged parchment edge darkening
  const g = c.createRadialGradient(128, 128, 60, 128, 128, 165);
  g.addColorStop(0, 'rgba(255,244,216,0.18)');
  g.addColorStop(1, 'rgba(72,46,20,0.48)');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);

  // Ornate border
  c.strokeStyle = '#6d1f26';
  c.lineWidth = 4;
  c.strokeRect(14, 14, 228, 228);
  c.strokeStyle = '#9e7532';
  c.lineWidth = 2;
  c.strokeRect(21, 21, 214, 214);

  if (isMap) {
    // Deep indigo celestial chart circle + golden orbits & constellation lines
    c.fillStyle = '#152038';
    c.beginPath(); c.arc(128, 128, 78, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#d4a95a';
    c.lineWidth = 2;
    for (const r of [78, 56, 34]) {
      c.beginPath(); c.arc(128, 128, r, 0, Math.PI * 2); c.stroke();
    }
    const stars = [[90, 96], [116, 84], [148, 92], [166, 124], [144, 158], [104, 164], [84, 134], [128, 122]];
    c.strokeStyle = 'rgba(140,195,255,0.65)';
    c.lineWidth = 1.5;
    c.beginPath();
    stars.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
    c.stroke();
    c.fillStyle = '#fff0b8';
    for (const [x, y] of stars) c.fillRect(x - 2, y - 2, 4, 4);
  } else {
    // Illuminated drop-cap & astrolabe diagram on left/top, neat calligraphic lines
    c.fillStyle = '#751f28';
    c.fillRect(36, 38, 44, 44);
    c.strokeStyle = '#d6ac5a';
    c.lineWidth = 2;
    c.strokeRect(38, 40, 40, 40);
    c.fillStyle = '#f2d38c';
    c.beginPath(); c.arc(58, 60, 12, 0.3, Math.PI * 2 - 0.3); c.lineTo(58, 60); c.fill();

    // Small golden star circle diagram
    c.strokeStyle = '#1f355e';
    c.lineWidth = 2;
    c.beginPath(); c.arc(176, 66, 28, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = '#a07428';
    c.beginPath(); c.arc(176, 66, 16, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      c.beginPath(); c.moveTo(176, 66); c.lineTo(176 + Math.cos(a) * 28, 66 + Math.sin(a) * 28); c.stroke();
    }

    // Calligraphic text lines
    for (let y = 112; y <= 212; y += 12) {
      c.fillStyle = y === 112 || y === 160 ? '#6e1e26' : '#2f2116';
      const w = 160 - ((y * 17) % 38);
      c.fillRect(36, y, w, 3);
      c.fillStyle = 'rgba(47,33,22,0.5)';
      c.fillRect(36, y + 4, w * 0.72, 1);
    }
  }
  dt.update();
  return dt;
}

/**
 * 10. Grand astronomical Gothic clock face (for the South choir gallery / organ wall).
 */
export function createClockFaceTexture(scene) {
  const dt = makeCanvasTex('proc_clock', 256, 256, scene, true, true);
  const c = dt.getContext();
  c.clearRect(0, 0, 256, 256);
  const cx = 128, cy = 128;

  const g = c.createRadialGradient(cx, cy, 8, cx, cy, 124);
  g.addColorStop(0, '#0d1833');
  g.addColorStop(0.7, '#142347');
  g.addColorStop(1, '#091020');
  c.fillStyle = g;
  c.beginPath(); c.arc(cx, cy, 124, 0, Math.PI * 2); c.fill();

  c.strokeStyle = '#c99b4f'; c.lineWidth = 6;
  c.beginPath(); c.arc(cx, cy, 120, 0, Math.PI * 2); c.stroke();
  c.lineWidth = 2;
  c.beginPath(); c.arc(cx, cy, 90, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = '#6f8fd0';
  c.beginPath(); c.arc(cx + 12, cy - 10, 62, 0, Math.PI * 2); c.stroke();

  // Golden radial spokes & hour markers
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    c.strokeStyle = '#d4a658'; c.lineWidth = i % 3 === 0 ? 4 : 2;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * 94, cy + Math.sin(a) * 94);
    c.lineTo(cx + Math.cos(a) * 114, cy + Math.sin(a) * 114);
    c.stroke();
    c.strokeStyle = 'rgba(205,162,84,0.28)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * 90, cy + Math.sin(a) * 90); c.stroke();
  }

  // Painted crescent moon & golden sun in inner dial
  c.fillStyle = '#e5c178';
  c.beginPath(); c.arc(cx, cy, 18, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#c9dcff';
  c.beginPath(); c.arc(cx + 34, cy - 30, 14, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#122040';
  c.beginPath(); c.arc(cx + 39, cy - 32, 12, 0, Math.PI * 2); c.fill();

  dt.wrapU = dt.wrapV = Texture.CLAMP_ADDRESSMODE;
  dt.update();
  return dt;
}

/**
 * 11. Brooding Dungeon Synth / dark romanticism oil painting for above the hearth.
 */
export function createSpirePaintingTexture(scene) {
  const dt = makeCanvasTex('proc_painting', 256, 192, scene, true);
  const c = dt.getContext();

  // Deep midnight-indigo stormy sky
  const sky = c.createLinearGradient(0, 0, 0, 192);
  sky.addColorStop(0, '#091020');
  sky.addColorStop(0.55, '#1d2f4f');
  sky.addColorStop(0.85, '#3b4e6d');
  sky.addColorStop(1, '#121822');
  c.fillStyle = sky;
  c.fillRect(0, 0, 256, 192);

  // Haloed full moon behind the spire
  const mg = c.createRadialGradient(142, 68, 4, 142, 68, 62);
  mg.addColorStop(0, 'rgba(255,244,214,0.95)');
  mg.addColorStop(0.24, 'rgba(220,232,248,0.65)');
  mg.addColorStop(0.6, 'rgba(95,126,172,0.18)');
  mg.addColorStop(1, 'rgba(20,32,56,0)');
  c.fillStyle = mg;
  c.fillRect(60, 0, 160, 150);
  c.fillStyle = '#f8f0d8';
  c.beginPath(); c.arc(142, 68, 16, 0, Math.PI * 2); c.fill();

  // Tiny stars
  c.fillStyle = '#e5edff';
  let s = 707;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  for (let i = 0; i < 42; i++) {
    c.fillRect(r() * 256, r() * 88, 2, 2);
  }

  // Far misty mountains
  c.fillStyle = '#182438';
  c.beginPath();
  c.moveTo(0, 150); c.lineTo(38, 112); c.lineTo(84, 134); c.lineTo(132, 98);
  c.lineTo(186, 128); c.lineTo(226, 108); c.lineTo(256, 136); c.lineTo(256, 192); c.lineTo(0, 192);
  c.closePath(); c.fill();

  // Jagged foreground crag & towering Gothic castle silhouette
  c.fillStyle = '#0c1018';
  c.beginPath();
  c.moveTo(0, 192); c.lineTo(0, 160); c.lineTo(52, 148); c.lineTo(94, 126);
  c.lineTo(160, 126); c.lineTo(202, 150); c.lineTo(256, 162); c.lineTo(256, 192);
  c.closePath(); c.fill();

  // Central keep & spires
  c.fillRect(108, 78, 34, 52);
  c.beginPath(); c.moveTo(104, 78); c.lineTo(125, 22); c.lineTo(146, 78); c.fill();
  c.fillRect(92, 96, 14, 34);
  c.beginPath(); c.moveTo(90, 96); c.lineTo(99, 64); c.lineTo(108, 96); c.fill();
  c.fillRect(144, 92, 16, 38);
  c.beginPath(); c.moveTo(142, 92); c.lineTo(152, 56); c.lineTo(162, 92); c.fill();

  // Single glowing warm amber lancet window & lower candlelight pinpricks
  c.fillStyle = '#ffb84d';
  c.fillRect(123, 88, 4, 10);
  c.fillRect(97, 106, 2, 5);
  c.fillRect(150, 104, 2, 6);

  // Subtle moonlight rim along eastern edge of spire
  c.strokeStyle = 'rgba(205,222,248,0.45)';
  c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(125, 22); c.lineTo(146, 78); c.moveTo(152, 56); c.lineTo(162, 92); c.stroke();

  // Pine silhouettes at base
  c.fillStyle = '#07090e';
  for (let x = 8; x < 252; x += 12) {
    if (x > 96 && x < 158) continue;
    const h = 18 + ((x * 7) % 18);
    c.beginPath(); c.moveTo(x - 6, 192); c.lineTo(x, 192 - h); c.lineTo(x + 6, 192); c.fill();
  }

  // Aged sepia varnish & craquelure glaze
  c.fillStyle = 'rgba(68,46,24,0.16)';
  c.fillRect(0, 0, 256, 192);
  dt.update();
  return dt;
}

/**
 * Tileable 256x256 leaded-glass conservatory window/roof pane texture:
 * crisp dark iron diamond/quarry cames enclosing pale dew-misted clear panes.
 */
export function createConservatoryGlassTexture(scene) {
  const dt = makeCanvasTex('tex_consGlass', 256, 256, scene, false, false);
  const c = dt.getContext();
  dt.wrapU = dt.wrapV = Texture.WRAP_ADDRESSMODE;
  c.fillStyle = '#4e7b80';
  c.fillRect(0, 0, 256, 256);

  // Subtle uneven hand-blown glass & frost dew variation
  const rng = createRng(7741);
  for (let i = 0; i < 42; i++) {
    const gx = rng() * 256, gy = rng() * 256, gr = 18 + rng() * 44;
    const g = c.createRadialGradient(gx, gy, 2, gx, gy, gr);
    g.addColorStop(0, rng() > 0.5 ? 'rgba(155,220,218,0.16)' : 'rgba(28,58,64,0.14)');
    g.addColorStop(1, 'rgba(78,123,128,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  }
  // Delicate dew-frost sparkles along pane edges
  c.fillStyle = 'rgba(205,244,242,0.22)';
  for (let i = 0; i < 110; i++) {
    c.fillRect(rng() * 256, rng() * 256, 1.5, 1.5);
  }

  // Slender leaded diamond quarry lattice (tiles seamlessly at 64px period)
  c.strokeStyle = '#090e0e';
  c.lineWidth = 4;
  for (let k = -256; k <= 512; k += 64) {
    c.beginPath(); c.moveTo(k, 0); c.lineTo(k + 256, 256); c.stroke();
    c.beginPath(); c.moveTo(k, 256); c.lineTo(k + 256, 0); c.stroke();
  }
  // Slightly heavier rectangular outer sash bar every 256px
  c.lineWidth = 7;
  c.strokeRect(0, 0, 256, 256);
  // Subtle pale cyan frost highlight tucked beside the iron cames
  c.strokeStyle = 'rgba(175,235,230,0.32)';
  c.lineWidth = 1.5;
  c.strokeRect(6, 6, 244, 244);

  dt.update();
  return dt;
}

/**
 * 13. Botanical veined floating lily-pad leaf texture (deep emerald-olive with radiating chartreuse veins).
 */
export function createLilyPadTexture(scene) {
  const dt = makeCanvasTex('proc_lilypad', 128, 128, scene, false, true);
  const c = dt.getContext();
  const g = c.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0.0, '#4f7a52');
  g.addColorStop(0.45, '#2b543a');
  g.addColorStop(0.84, '#1b3a29');
  g.addColorStop(1.0, '#3e4d30');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  let s = 313;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  for (let i = 0; i < 65; i++) {
    c.fillStyle = i % 2 === 0 ? 'rgba(92,145,92,0.14)' : 'rgba(14,32,20,0.16)';
    c.beginPath();
    c.arc(r() * 128, r() * 128, 4 + r() * 10, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = 'rgba(128,178,108,0.46)';
  c.lineWidth = 1.4;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const mx = 64 + Math.cos(a) * 34, my = 64 + Math.sin(a) * 34;
    c.beginPath();
    c.moveTo(64, 64);
    c.lineTo(mx, my);
    c.lineTo(64 + Math.cos(a + 0.08) * 58, 64 + Math.sin(a + 0.08) * 58);
    c.moveTo(mx, my);
    c.lineTo(64 + Math.cos(a - 0.14) * 56, 64 + Math.sin(a - 0.14) * 56);
    c.stroke();
  }
  c.fillStyle = 'rgba(12,26,18,0.55)';
  c.beginPath();
  c.arc(64, 64, 4.5, 0, Math.PI * 2);
  c.fill();
  dt.wrapU = dt.wrapV = Texture.CLAMP_ADDRESSMODE;
  dt.update();
  return dt;
}
