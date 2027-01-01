/** Production smoke: real touch contacts, no storage and no DEV inspection hooks. */
import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const host = resolve(process.argv[2] || '.'),
  base = process.argv[3] || 'http://localhost:4173/',
  output = process.argv[4];
const { chromium } = createRequire(join(host, 'package.json'))('@playwright/test'),
  { browserOptions } = await import(pathToFileURL(join(host, 'scripts/browser.mjs')));
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
const b = await chromium.launch(await browserOptions());
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 620 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const urls = [],
    errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 380));
  });
  p.on('response', (r) => {
    if (r.request().resourceType() === 'image') {
      const path = new URL(r.url()).pathname;
      urls.push({
        file: path.split('/').pop(),
        status: r.status(),
        bytes: Number(r.headers()['content-length'] ?? 0),
      });
    }
  });
  await p.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage denied', 'SecurityError');
      },
    }),
  );
  await p.goto(new URL('./', base).href, { waitUntil: 'domcontentloaded' });
  await p.locator('#startVisit').tap();
  await p.locator('#skipPrologue').tap();
  await p.waitForSelector('#frontDoor', { state: 'hidden', timeout: 95000 });
  await p.waitForSelector('.linden-status:empty', { state: 'attached', timeout: 90000 });
  await p.waitForSelector('[data-key="KeyW"]', { state: 'visible' });
  assert.equal(await p.evaluate(() => typeof window.__lindenWalk), 'undefined');
  await p.locator('.linden-tools select').selectOption('1997');
  const rect = await p.locator('[data-key="KeyW"]').boundingBox(),
    cdp = await p.context().newCDPSession(p);
  console.log(
    'touchpad',
    rect,
    'real render height',
    await p.locator('.linden-walk canvas').evaluate((c) => c.height),
  );
  const xy = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, radiusX: 3, radiusY: 3 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [xy] });
  await p.waitForSelector('.linden-use:not([hidden])', { timeout: 175000 });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const use = p.locator('.linden-use');
  assert.match(await use.textContent(), /Открыть лавку/);
  await use.tap();
  await p.waitForFunction(() => document.querySelector('.linden-use').textContent.includes('Прикрыть'));
  console.log('touch walked from spawn to the door; tap changed hinge target, no storage');
  await p.locator('[data-menu]').tap();
  assert.equal(await p.locator('#startVisit').innerText(), 'Продолжить путь');
  await p.locator('#frontSettings').tap();
  await p.locator('[data-walk-preset]').selectOption('psx360');
  await p.locator('#frontBack').tap();
  await p.locator('#startVisit').tap();
  await p.waitForSelector('#frontDoor', { state: 'hidden' });
  assert.equal(await p.locator('.linden-tools select').inputValue(), 'psx');
  const startup = urls.filter((i) => /^(dubious|room)[-.]/.test(i.file));
  console.log('native front door resources', startup, 'errors', errors);
  assert.deepEqual(errors, []);
  if (output)
    await writeFile(
      output,
      JSON.stringify(
        {
          touch: 'title → prologue → real touch walk → open shop → native settings → resume',
          privateStorage: true,
          debugGlobals: false,
          frontResources: startup,
          errors,
        },
        null,
        2,
      ),
    );
} finally {
  await b.close();
}
