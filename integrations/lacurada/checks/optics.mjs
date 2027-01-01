/** A repeatable material/lighting bench, NOT path acceptance (route.mjs uses
 * actual input). Freeze identical camera/light time to isolate the aperture,
 * then release the pin/candle for multiple presented frames. No shipped hook. */
import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const host = resolve(process.argv[2]),
  url = process.argv[3],
  out = process.argv[4];
await mkdir(out, { recursive: true });
const { chromium } = createRequire(join(host, 'package.json'))('@playwright/test'),
  { browserOptions } = await import(pathToFileURL(join(host, 'scripts/browser.mjs'))),
  b = await chromium.launch(await browserOptions());
try {
  const page = await b.newPage({ viewport: { width: 720, height: 480 } }),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  // Navigate to a REAL same-origin response (not an intercepted top-level
  // document, which Chromium treats as public address space for Vite's HMR).
  await page.goto(new URL('src/main.ts', url).href, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    document.body.replaceChildren();
    document.body.style.margin = '0';
  });
  const result = await page.evaluate(async () => {
    const { mountLindenHouse } = await import('/src/linden-house/index.ts'),
      { YAW, homeToWorld } = await import('/src/linden-house/plan.ts');
    const pose = (x, z, yaw, pitch, open) => ({
      ...homeToWorld(x, z),
      yaw: YAW + yaw,
      pitch,
      open,
      angle: open ? 0.51 * Math.PI : 0,
    });
    const w = mountLindenHouse(document.body, { onCellar() {}, initialPreset: 'hd', reducedMotion: true });
    await w.ready;
    const c = document.querySelector('.linden-walk canvas'),
      copy = document.createElement('canvas');
    copy.width = c.width;
    copy.height = c.height;
    const ctx = copy.getContext('2d', { willReadFrequently: true });
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    async function capture() {
      await frame();
      await frame();
      ctx.drawImage(c, 0, 0);
      return {
        image: copy.toDataURL('image/webp', 0.88).split(',')[1],
        pixels: ctx.getImageData(0, 0, c.width, c.height).data,
      };
    }
    const stat = (a, b, lo = 0.29, hi = 0.71) => {
      let n = 0,
        sum = 0,
        abs = 0,
        changed = 0;
      for (let j = Math.floor(c.height * lo); j < c.height * hi; j++)
        for (let i = Math.floor(c.width * lo); i < c.width * hi; i++) {
          const k = 4 * (i + j * c.width),
            d = (a[k] + a[k + 1] + a[k + 2] - b[k] - b[k + 1] - b[k + 2]) / 3;
          sum += d;
          abs += Math.abs(d);
          changed += Math.abs(d) > 8 ? 1 : 0;
          n++;
        }
      return { mean: sum / n, abs: abs / n, changed };
    };
    const aim = (open) => w.restart(pose(-0.1, 1.0, 1.13, 0.67, open));
    w.setOptics('hd', 1, false, true);
    aim(false);
    const shut = await capture();
    aim(true);
    const lit = await capture();
    w.setOptics('hd', 1, true, true);
    const air = await capture();
    w.restart(pose(-0.57, 1.94, -0.81, -0.43, true));
    w.setReduced(false);
    const A = await capture();
    for (let i = 0; i < 12; i++) await frame();
    const B = await capture();
    w.setReduced(true);
    w.restart(pose(-1.78, 1.42, -2.47, -0.1, true));
    const reveal = await capture();
    // Walk and turn at the interior window, not a single axial still of the cut.
    c.focus();
    c.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', bubbles: true }));
    for (let i = 0; i < 3; i++) await frame();
    c.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', bubbles: true }));
    const side = await capture();
    // View under the landing from the eighth tread, then one pace to the side.
    // Eye below shop-floor level; both the threshold edge and the risers are in frame.
    w.restart(pose(2.02, 12.91, Math.PI + 0.055, -0.085, true));
    const apron = await capture();
    w.restart(pose(1.66, 12.7, Math.PI - 0.21, -0.1, true));
    const corner = await capture();
    w.restart(pose(-3.36, 1.02, 0, 0, true));
    c.focus();
    c.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', bubbles: true }));
    c.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', bubbles: true }));
    const gate = document.querySelector('.linden-whisper').textContent;
    w.dispose();
    return {
      frames: {
        'light-shut': shut.image,
        'light-open': lit.image,
        'wick-a': A.image,
        'wick-b': B.image,
        'landing-below': apron.image,
        'landing-cross': corner.image,
        'window-return': reveal.image,
        'window-oblique': side.image,
      },
      gate,
      sun: stat(lit.pixels, shut.pixels),
      air: stat(air.pixels, lit.pixels, 0.1, 0.9),
      motion: stat(B.pixels, A.pixels, 0.16, 0.84),
      move: stat(side.pixels, reveal.pixels),
    };
  });
  const { frames, ...metrics } = result;
  for (const [n, img] of Object.entries(frames))
    await writeFile(join(out, n + '.webp'), Buffer.from(img, 'base64'));
  console.log(metrics, errors);
  await writeFile(join(out, 'optics.json'), JSON.stringify({ ...metrics, errors }, null, 2));
  assert.match(metrics.gate, /закрыты/);
  assert.ok(metrics.sun.mean > 3, 'opening the door must light the FLOOR, without looking at the door');
  assert.ok(metrics.air.abs > 0.1);
  assert.ok(metrics.motion.changed > 40);
  assert.ok(metrics.move.changed > 100);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
