// Reusable Crisp HD screenshot helper for the Lower Necropolis.
// Usage:
//   LD_LIBRARY_PATH=/tmp/al2023/lib node tools/necro-shots.mjs --out shots/necro-v7 --views 01-brazier-west-close,02-portal-front
//   node tools/necro-shots.mjs --list
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

// NECROPOLIS.COURT_FLOOR_Y = -7.20
const VIEWS = {
  '01-brazier-west-close': {
    pos: [21.38, -5.58, -42.98],
    target: [20.05, -5.92, -44.45],
  },
  '02-brazier-court-wide': {
    pos: [24.0, -5.42, -39.20],
    target: [24.0, -6.30, -45.60],
  },
  '03-portal-front': {
    pos: [24.0, -5.46, -47.90],
    target: [24.0, -5.02, -52.80],
  },
  '04-portal-angle-close': {
    pos: [26.25, -5.32, -49.55],
    target: [23.85, -5.18, -52.72],
  },
  '05-portal-back': {
    pos: [22.15, -5.25, -54.55],
    target: [24.0, -5.15, -52.80],
  },
  '06-crypt-approach': {
    pos: [24.0, -5.52, -42.20],
    target: [24.0, -5.28, -52.60],
  },
  // Regression viewpoints kept from earlier Necropolis passes
  'candelabra-bay5': {
    pos: [20.65, -5.55, -49.30],
    target: [18.92, -5.75, -51.45],
  },
  'cross-se': {
    pos: [26.15, -5.52, -38.80],
    target: [28.95, -5.92, -41.90],
  },
  'bell-yoke': {
    pos: [26.35, -5.35, -36.50],
    target: [24.0, -3.55, -33.20],
  },
};

function parseArgs(argv) {
  const opts = {
    url: 'http://127.0.0.1:5173',
    out: 'shots/necro-v7',
    views: Object.keys(VIEWS).slice(0, 6),
    width: 1280,
    height: 720,
    settle: 1,
    list: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--list') opts.list = true;
    else if (a === '--url') opts.url = argv[++i];
    else if (a === '--out') opts.out = argv[++i];
    else if (a === '--views') opts.views = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--width') opts.width = Number(argv[++i]);
    else if (a === '--height') opts.height = Number(argv[++i]);
    else if (a === '--settle') opts.settle = Number(argv[++i]);
    else if (a.startsWith('--out=')) opts.out = a.slice(6);
    else if (a.startsWith('--url=')) opts.url = a.slice(6);
    else if (a.startsWith('--views=')) opts.views = a.slice(8).split(',').map((s) => s.trim()).filter(Boolean);
    else if (a.startsWith('--width=')) opts.width = Number(a.slice(8));
    else if (a.startsWith('--height=')) opts.height = Number(a.slice(9));
    else if (a.startsWith('--settle=')) opts.settle = Number(a.slice(9));
    else throw new Error(`Unknown argument: ${a}`);
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
if (opts.list) {
  for (const [name, v] of Object.entries(VIEWS)) {
    console.log(`${name}\tpos=${JSON.stringify(v.pos)}\ttarget=${JSON.stringify(v.target)}`);
  }
  process.exit(0);
}

for (const name of opts.views) {
  if (!VIEWS[name]) {
    console.error(`Unknown view "${name}". Use --list to inspect available viewpoints.`);
    process.exit(2);
  }
}

fs.mkdirSync(opts.out, { recursive: true });
const url = new URL(opts.url);
url.searchParams.set('debug', '1');

const errors = [];
const browser = await puppeteer.launch({
  executablePath: await chromium.executablePath(),
  args: [
    ...chromium.args,
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
  headless: true,
});

try {
  const page = await browser.newPage();
  page.setDefaultTimeout(180_000);
  await page.setViewport({ width: opts.width, height: opts.height, deviceScaleFactor: 1 });
  const t0 = Date.now();
  const log = (msg) => console.log(`[+${((Date.now() - t0) / 1000).toFixed(1)}s] ${msg}`);
  page.on('pageerror', (err) => {
    const line = `pageerror: ${err.message}`;
    errors.push(line);
    log(line);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const line = `console.error: ${msg.text()}`;
      errors.push(line);
      log(line);
    }
  });

  log(`goto ${url.href}`);
  await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 180_000 });
  await page.waitForFunction(() => window.__CM_DEBUG__?.ready, { timeout: 240_000, polling: 500 });
  log('debug ready');

  await page.evaluate(() => {
    const debug = window.__CM_DEBUG__;
    debug.controller.requestLock = () => {};
    debug.setPreset(0); // ЧЁТКИЙ HD
    debug.enter();
  });

  // Stop the continuous render loop so SwiftShader renders each posed view deterministically and quickly.
  await page.evaluate(() => {
    const debug = window.__CM_DEBUG__;
    const scene = debug.camera.getScene();
    scene.getEngine().stopRenderLoop();
    const intro = document.getElementById('intro') || document.querySelector('.intro');
    if (intro) intro.style.display = 'none';
  });
  // Brief tick for DOM fade/layout classes to settle
  await new Promise((r) => setTimeout(r, 450));
  log('render loop stopped, starting captures');

  // Verify the runtime stays clean of HUD noise during inspection captures.
  for (const name of opts.views) {
    const vp = VIEWS[name];
    await page.evaluate(({ pos, target, settle }) => {
      const debug = window.__CM_DEBUG__;
      debug.pose(pos, target);
      const scene = debug.camera.getScene();
      if (debug.world?.syncFloorReflection) debug.world.syncFloorReflection(debug.camera);
      for (let i = 0; i < Math.max(1, settle); i += 1) {
        scene.render();
      }
    }, { pos: vp.pos, target: vp.target, settle: opts.settle });

    const outPath = path.join(opts.out, `${name}.png`);
    await page.screenshot({ path: outPath });
    log(`saved ${outPath}`);
  }

  console.log(`ERRORS: ${errors.length} ${JSON.stringify(errors)}`);
  if (errors.length > 0) process.exitCode = 1;
} finally {
  await browser.close();
}
