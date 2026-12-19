#!/usr/bin/env node
/**
 * CastleMage headless visual-control tool (Pass 19).
 *
 * Renders curated working points of the castle in real Chromium/WebGL
 * (SwiftShader) and saves numbered frames to shots/ for curator review.
 * Uses the ?debug=1 hook in src/main.js (no debug code runs in normal play).
 *
 * Usage:
 *   npm run shots                       # dev server must be running on :5173
 *   node tools/shots.mjs --url http://localhost:5173 --out shots
 *   node tools/shots.mjs --only 01-nave-apse,10-great-hall-throne
 *   node tools/shots.mjs --preset crisp  # full-HD acceptance frames (slow on
 *                                        # SwiftShader; default is PSX 360p)
 *
 * Exit code is non-zero on page/console errors or missing frames, so it can
 * double as a runtime smoke test for the production code path.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import Chromium, { inflate } from '@sparticuz/chromium';

// Curated working points: slug, eye position [x, y, z], look-at target [x, y, z].
// Eye height is 1.65 m above the local floor unless noted.
const VIEWPOINTS = [
  { slug: '01-nave-apse', pos: [-0.25, 1.65, -4.95], target: [0.15, 2.85, 8.8] },
  { slug: '02-dais-grimoire', pos: [0.0, 1.65, 3.6], target: [0.0, 1.9, 7.65] },
  { slug: '03-hearth-west', pos: [1.4, 1.65, -0.8], target: [-2.28, 1.2, -0.78] },
  { slug: '04-corridor-west-gate', pos: [0.0, 1.65, -12.2], target: [-13.9, 1.55, -12.85] },
  { slug: '05-conservatory-fountain', pos: [0.0, 1.65, -18.4], target: [0.0, 1.35, -22.2] },
  { slug: '06-cloister-well', pos: [-15.4, 1.65, -17.7], target: [-15.4, 1.0, -22.2] },
  { slug: '07-cloister-epitaph', pos: [-18.6, 1.65, -22.2], target: [-21.42, 1.45, -22.2] },
  { slug: '08-viaduct', pos: [17.8, 1.65, -12.2], target: [30.0, 1.2, -12.2] },
  { slug: '09-observatory-armillary', pos: [36.0, 1.9, -12.2], target: [39.8, 2.1, -12.2] },
  { slug: '10-great-hall-throne', pos: [-34.5, 1.65, -12.2], target: [-51.6, 2.35, -12.2] },
  { slug: '11-great-hall-banquet', pos: [-33.5, 1.65, -10.5], target: [-40.2, 1.15, -10.55] },
  { slug: '12-crypt-sarcophagus', pos: [-46.16, -5.55, 21.5], target: [-46.16, -5.4, 27.0] },
  { slug: '13-scriptorium-press', pos: [-9.5, 1.65, 6.8], target: [-12.25, 1.5, 3.85] },
  { slug: '14-necropolis-stair', pos: [22.4, 1.65, -12.2], target: [22.4, -2.8, -22.0] },
  { slug: '15-necropolis-landing', pos: [22.35, -1.59, -18.95], target: [23.1, -2.72, -19.43] },
  { slug: '16-necropolis-court', pos: [22.4, -5.55, -27.0], target: [22.4, -6.3, -33.2] },
  { slug: '17-necropolis-cross', pos: [27.4, -5.55, -34.7], target: [28.65, -6.42, -36.85] },
  { slug: '18-necropolis-treads', pos: [22.4, 0.93, -15.0], target: [22.4, -3.24, -19.4] },
];

function parseArgs(argv) {
  const args = { url: 'http://localhost:5173', out: 'shots', only: null, preset: 'psx360' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--url') args.url = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--only') args.only = new Set(argv[++i].split(',').map((s) => s.trim()));
    else if (a === '--preset') args.preset = argv[++i];
    else if (a === '--help' || a === '-h') { args.help = true; }
    else { console.error(`Unknown argument: ${a}`); process.exit(2); }
  }
  const presets = { crisp: 0, psx360: 1, psx1997: 2 };
  if (!(args.preset in presets)) {
    console.error(`Unknown --preset "${args.preset}" (expected: ${Object.keys(presets).join(', ')})`);
    process.exit(2);
  }
  args.presetIndex = presets[args.preset];
  return args;
}

async function waitFrames(page, count) {
  await page.evaluate((n) => new Promise((resolve) => {
    let seen = 0;
    const tick = () => {
      if (++seen >= n) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), count);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node tools/shots.mjs [--url URL] [--out DIR] [--only slug1,slug2]');
    return;
  }

  const outDir = path.resolve(args.out);
  fs.mkdirSync(outDir, { recursive: true });

  const viewpoints = VIEWPOINTS.filter((v) => !args.only || args.only.has(v.slug));
  if (viewpoints.length === 0) {
    console.error('No viewpoints match --only filter.');
    process.exit(2);
  }

  const pageErrors = [];
  const consoleErrors = [];

  const executablePath = await Chromium.executablePath();

  // Minimal containers (this QA sandbox included) often lack the system NSS
  // libraries chromium links against, and their apt mirrors may be blocked.
  // @sparticuz/chromium ships real Amazon Linux builds of exactly these libs in
  // al2023.tar.br but only unpacks them inside AWS environments — so detect a
  // missing host NSS and wire the bundled libs up manually. On normal dev
  // machines the system libraries are used untouched.
  const env = { ...process.env };
  let nssMissing = false;
  try {
    const ldd = execFileSync('ldd', [executablePath], { encoding: 'utf8' });
    nssMissing = ldd.split('\n').some((l) => l.includes('not found') && /libnss|libnspr/.test(l));
  } catch { /* ldd unavailable: assume system libs are fine */ }
  if (nssMissing) {
    const al2023Lib = path.join(os.tmpdir(), 'al2023', 'lib');
    if (!fs.existsSync(path.join(al2023Lib, 'libnss3.so'))) {
      const binDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', '@sparticuz', 'chromium', 'bin');
      await inflate(path.join(binDir, 'al2023.tar.br'));
    }
    env.LD_LIBRARY_PATH = [al2023Lib, env.LD_LIBRARY_PATH].filter(Boolean).join(':');
    env.FONTCONFIG_PATH ??= path.join(os.tmpdir(), 'fonts');
    console.log(`Host NSS missing — using bundled libs from ${al2023Lib}`);
  }

  console.log(`Launching Chromium…`);
  const browser = await puppeteer.launch({
    executablePath,
    args: [...Chromium.args, '--no-sandbox', '--disable-setuid-sandbox'],
    headless: true,
    env,
    // SwiftShader frames of this scene are slow; a single capture must not be
    // killed by the default 180 s protocol timeout on large views.
    protocolTimeout: 600_000,
    // Persistent profile reuses the ANGLE/SwiftShader shader cache and the HTTP
    // cache for the 60 textures between runs — much faster iteration.
    userDataDir: path.join(os.tmpdir(), 'castlemage-shots-profile'),
    defaultViewport: { width: 960, height: 540, deviceScaleFactor: 1 },
  });

  try {
    const page = await browser.newPage();
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    const url = `${args.url.replace(/\/$/, '')}/?debug=1`;
    console.log(`Loading ${url}`);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });

    await page.waitForFunction(
      () => window.__CM_DEBUG__ && window.__CM_DEBUG__.ready === true,
      { timeout: 120_000, polling: 250 },
    );
    console.log('Scene ready.');

    // Faster render preset for SwiftShader iteration (see --preset).
    await page.evaluate((i) => window.__CM_DEBUG__.setPreset(i), args.presetIndex);
    console.log(`Graphics preset: ${args.preset}`);

    // Title frame (intro card over the attract-mode apse framing).
    await waitFrames(page, 4);
    await page.screenshot({ path: path.join(outDir, '00-intro.png') });
    console.log('  saved 00-intro.png');

    await page.evaluate(() => window.__CM_DEBUG__.enter());
    // Let the intro veil fade out (420 ms) and the first posed frames render.
    await new Promise((r) => setTimeout(r, 800));

    for (const vp of viewpoints) {
      await page.evaluate((p, t) => window.__CM_DEBUG__.pose(p, t), vp.pos, vp.target);
      await waitFrames(page, 4);
      await new Promise((r) => setTimeout(r, 200));
      const file = path.join(outDir, `${vp.slug}.png`);
      await page.screenshot({ path: file });
      // Log the controller position actually rendered into this frame — guards
      // against silent pose/compositor mismatches during curator review.
      const pos = await page.evaluate(() => {
        const c = window.__CM_DEBUG__.controller;
        return `${c.posX.toFixed(2)},${c.posZ.toFixed(2)}`;
      });
      console.log(`  saved ${vp.slug}.png  (controller ${pos})`);
    }

    const stats = await page.evaluate(() => window.__CASTLE_STATS__ || null);
    if (stats) {
      console.log('Scene stats:', JSON.stringify(stats));
    }
  } finally {
    await browser.close();
  }

  const files = fs.readdirSync(outDir).filter((f) => f.endsWith('.png'));
  console.log(`\n${files.length} frame(s) in ${outDir}`);

  if (pageErrors.length || consoleErrors.length) {
    console.error('\nPAGE ERRORS:');
    for (const e of pageErrors) console.error('  ' + e);
    console.error('CONSOLE ERRORS:');
    for (const e of consoleErrors) console.error('  ' + e);
    process.exit(1);
  }
  console.log('No page/console errors.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
