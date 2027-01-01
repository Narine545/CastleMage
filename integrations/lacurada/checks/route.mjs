import assert from 'node:assert/strict';
import { join } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { inspectSections } from './sections.mjs';
import { homeToWorld, inHouse, YAW, down, gateZ, trailHalf, floor, bottom } from '../linden-house/plan.ts';
/** Exercise the real host director. Inputs only: no camera teleports, visit/save
 * injection or synthetic handoff. Optional photos come from actual render frames. */
export async function walkRoute(page, url, photos) {
  if (photos) await mkdir(photos, { recursive: true });
  await page.setViewportSize({ width: 880, height: 550 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const errors = [],
    report = [],
    preloads = [];
  page.on('response', (r) => {
    const path = new URL(r.url()).pathname;
    if (r.request().resourceType() === 'image' && /\/(dubious|room)\.webp$/.test(path))
      preloads.push({
        file: path.split('/').pop(),
        status: r.status(),
        bytes: Number(r.headers()['content-length']) || null,
      });
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text().slice(0, 700));
      console.log('browser:', m.text().slice(-600));
    }
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.locator('#startVisit').click();
  await page.waitForSelector('#skipPrologue');
  assert.match(await page.locator('.story-copy').innerText(), /Морана/);
  await page.locator('#skipPrologue').click();
  const ready = async () => {
    await page.waitForFunction(() => window.__lindenWalk, null, { timeout: 90000 });
    await page.evaluate(() => window.__lindenWalk.ready);
    await page.waitForSelector('#frontDoor', { state: 'hidden', timeout: 90000 });
  };
  await ready();
  const nativeTable = await page.evaluate(() => {
    const e = window.__lacuradaScene.getEngine();
    return {
      separateCanvas: e.getRenderingCanvas() !== document.querySelector('.linden-walk canvas'),
      tablePaused: e._activeRenderLoops.length === 0,
    };
  });
  assert.ok(nativeTable.separateCanvas && nativeTable.tablePaused);
  const sections = await inspectSections(page);
  console.log('Measured cross sections', sections);
  const snap = () => page.evaluate(() => window.__lindenWalk.snapshot());
  const cam = page.locator('.linden-walk canvas'),
    preset = page.locator('.linden-tools select');
  async function record(id) {
    const selected = await preset.inputValue();
    const independent = !['03-house-hd', '04-house-360', '05-house-1997'].includes(id);
    if (photos && independent && !['09-return', '13-cellar'].includes(id) && selected !== 'hd')
      await preset.selectOption('hd');
    const s = await snap();
    report.push({ id, ...s });
    console.log(
      id,
      [s.x, s.z, s.floor, s.yaw].map((v) => +v.toFixed(2)),
      s.preset,
      s.action,
      s.pixels,
    );
    if (!photos) {
      if (independent) await preset.selectOption('1997');
      return;
    }
    // Capture the WebGL backbuffer inside the frame which drew it. The next
    // animation callback precedes presentation/clear (preserveDrawingBuffer=false).
    const data = await cam.evaluate(
      (c) =>
        new Promise((resolve) =>
          requestAnimationFrame(() => {
            resolve(c.toDataURL('image/webp', 0.89).split(',')[1]);
          }),
        ),
    );
    if (!data || data.length < 4000) throw Error('Empty WebGL frame: ' + id);
    await writeFile(join(photos, id + '.webp'), Buffer.from(data, 'base64'));
    if (independent) await preset.selectOption('1997');
  }
  async function face(yaw, pitch = 0) {
    const s = await snap(),
      wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    let x = wrap(yaw - s.yaw) / 0.0037,
      y = (pitch - s.pitch) / 0.0037;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x) / 520, Math.abs(y) / 270)));
    for (let i = 0; i < n; i++) {
      const sx = 440 - x / n / 2,
        sy = 275 - y / n / 2;
      await page.mouse.move(sx, sy);
      await page.mouse.down();
      await page.mouse.move(sx + x / n, sy + y / n);
      await page.mouse.up();
    }
  }
  async function ahead(x, z, blocked = false) {
    let s = await snap(),
      d = Math.hypot(x - s.x, z - s.z);
    if (d < 0.08) return;
    const yaw = Math.atan2(x - s.x, z - s.z);
    await face(yaw, s.pitch);
    const result = await page.evaluate(
      ({ x, z, yaw, blocked }) =>
        new Promise((resolve) => {
          const c = document.querySelector('.linden-walk canvas');
          c.focus();
          const send = (t, code) =>
            c.dispatchEvent(new KeyboardEvent(t, { code, bubbles: true, cancelable: true }));
          send('keydown', 'KeyW');
          send('keydown', 'ShiftLeft');
          let last = null,
            stuck = 0;
          const started = performance.now();
          function frame() {
            const s = window.__lindenWalk.snapshot(),
              remaining = (x - s.x) * Math.sin(yaw) + (z - s.z) * Math.cos(yaw),
              d = Math.hypot(x - s.x, z - s.z);
            if (last && Math.hypot(s.x - last.x, s.z - last.z) < 0.00005) stuck++;
            else stuck = 0;
            last = s;
            if (remaining < 1.2) send('keyup', 'ShiftLeft');
            if (remaining < 0.2 || d < 0.16 || stuck > 5 || performance.now() - started > 120000) {
              send('keyup', 'KeyW');
              send('keyup', 'ShiftLeft');
              resolve({ d, stuck, x: s.x, z: s.z });
            } else requestAnimationFrame(frame);
          }
          requestAnimationFrame(frame);
        }),
      { x, z, yaw, blocked },
    );
    if (blocked) assert.ok(result.stuck >= 5, `did not meet barrier: ${JSON.stringify(result)}`);
    else assert.ok(result.d < 0.35, `blocked before (${x},${z}): ${JSON.stringify(result)}`);
  }
  const local = async (x, z, blocked = false) => {
    const v = homeToWorld(x, z);
    await ahead(v.x, v.z, blocked);
  };
  assert.equal(await page.locator('#visitBegin').count(), 0);
  assert.equal(await page.evaluate(() => localStorage.getItem('lacurada.aunt-visit.v1')), null);
  await record('01-proseka');
  await page.getByRole('button', { name: 'Управление', exact: true }).click();
  assert.equal(await page.locator('.linden-panel').isVisible(), true);
  await page.getByRole('button', { name: 'Продолжить прогулку' }).click();
  const music = page.getByRole('button', { name: 'Музыка прогулки' });
  await music.click();
  assert.equal(await music.getAttribute('aria-pressed'), 'true');
  await music.click();
  await face(Math.PI, -0.055);
  await record('02-seal');
  await preset.selectOption('1997');
  assert.equal((await snap()).pixels, 256);
  await ahead(0, gateZ - 1, true);
  let s = await snap();
  assert.ok(s.z > gateZ + 0.5 && s.action === null);
  await page.keyboard.press('KeyE');
  await ahead(4, s.z, true);
  s = await snap();
  assert.ok(s.x <= trailHalf(s.z) - 0.23 && s.action === null);
  await ahead(0, -33.8);
  await ahead(0, -15.1);
  await face(-0.079, -0.243);
  await preset.selectOption('hd');
  await record('03-house-hd');
  await page.keyboard.press('KeyV');
  await record('04-house-360');
  assert.equal((await snap()).pixels, 360);
  await page.keyboard.press('KeyV');
  await record('05-house-1997');
  assert.equal((await snap()).pixels, 256);
  await ahead(0, -3.85);
  await face(0.06, -0.136);
  await record('06-stoop');
  await local(0, -1.44);
  await face(YAW + 0.63, -0.28);
  await preset.selectOption('hd');
  await record('06b-jamb');
  await face(YAW - 0.9, 0.44);
  await record('06c-herbs');
  await preset.selectOption('1997');
  await ahead(0, 1.21, true);
  s = await snap();
  assert.equal(s.action, 'open');
  assert.ok(inHouse(s.x, s.z).z < 0);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__lindenWalk.snapshot().door > 1.5, null, { timeout: 30000 });
  await local(0.16, 0.92);
  await face(YAW - 2.15, -0.22);
  await preset.selectOption('hd');
  await record('07a-open-leaf');
  await local(0, 1.48);
  await face(YAW, -0.02);
  await preset.selectOption('hd');
  await record('07-shop');
  // From the shop, shut the real leaf and inspect the domestic flight without
  // a door in front of the camera. Reopen from outside the leaf's swept arc.
  await local(0.44, 2.14);
  await face(YAW - 2.02, 0.08);
  assert.equal((await snap()).action, 'close');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__lindenWalk.snapshot().door < 0.015);
  await local(0.41, 2.54);
  await face(YAW + Math.PI - 0.14, -0.16);
  await record('08a-closed-return');
  await local(1.03, 2.89);
  await face(YAW - 1.54, -0.085);
  await record('08-private-stair');
  await preset.selectOption('1997');
  await local(1.4, 1.62);
  await face(YAW + Math.PI, 0.1);
  assert.equal((await snap()).action, 'open');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__lindenWalk.snapshot().door > 1.5, null, { timeout: 60000 });
  await local(0, 3.15);
  await local(0, 5.55, true);
  assert.ok(inHouse((await snap()).x, (await snap()).z).z < 5.08);
  await local(-2.03, 4.21);
  await local(-2.06, 6.53);
  await face(YAW + 2.75, -0.015);
  await record('09-return');
  await local(-1.45, 6.65);
  await face(YAW + 1.35, -0.13);
  await record('10-dispensatory');
  await local(1.95, 6.65);
  await local(1.95, 8.75, true);
  assert.ok(inHouse((await snap()).x, (await snap()).z).z < 7.05);
  await local(-1.22, 6.63);
  await local(-1.22, 8.96);
  await face(YAW - 0.55, -0.055);
  await record('10b-workroom');
  const savedWalk = () => page.evaluate(() => JSON.parse(localStorage.getItem('lacurada.shop-approach.v1')));
  await page.locator('[data-menu]').click();
  const paused = await snap();
  await page.keyboard.press('w');
  assert.deepEqual(await snap(), paused);
  assert.equal(await page.locator('#startVisit').innerText(), 'Продолжить путь');
  const checkpoint = await savedWalk();
  assert.equal(checkpoint.complete, false);
  assert.equal(checkpoint.open, true);
  await page.reload();
  await page.locator('#startVisit').click();
  await ready();
  const restored = await snap();
  assert.ok(Math.hypot(restored.x - paused.x, restored.z - paused.z) < 1e-5);
  assert.ok(Math.abs(restored.door - paused.door) < 1e-5);
  await local(-1.78, 11.36);
  await face(YAW - 1.34, 0.15);
  await record('10c-still');
  await local(-0.91, 9.08);
  await local(2.05, 9.08);
  await face(YAW, 0.36);
  await record('11-stairwell');
  await local(2.08, down.start + 1.17);
  await face(YAW + Math.PI - 0.17, -0.08);
  await record('11b-first-riser');
  await local(2.08, down.start + 2.83);
  await face(YAW, 0.18);
  await record('12-vault');
  await local(2.09, 9.21);
  assert.equal((await snap()).floor, floor);
  await preset.selectOption('1997');
  await local(2.13, down.door - 0.53);
  await face(YAW, 0.06);
  s = await snap();
  assert.equal(s.floor, bottom);
  assert.equal(s.action, 'cellar');
  await record('13-cellar');
  assert.equal(await page.evaluate(() => localStorage.getItem('lacurada.aunt-visit.v1')), null);
  await page.evaluate(() => {
    const s = window.__lacuradaScene;
    window.__lindenEntrance = [];
    s.onAfterRenderObservable.add(() => {
      const e = s.metadata?.entrance;
      if (e)
        window.__lindenEntrance.push({
          player: e.player,
          enemy: e.enemy,
          room: e.room,
          hud: e.hud,
          t: performance.now(),
        });
    });
  });
  await page.keyboard.press('KeyE');
  await page.waitForSelector('#visitBegin', { timeout: 110000 });
  await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 90000 });
  const arrival = await page.evaluate(() => {
    const f = window.__lindenEntrance;
    return {
      frames: f.length,
      bothBeforeRoom: f.some((v) => v.player === 1 && v.enemy === 1 && v.room === 0 && v.hud === 0),
      roomBeforeHUD: f.some((v) => v.room > 0 && v.hud === 0),
      released: !document.getElementById('app').inert,
    };
  });
  console.log('Host table entrance', arrival);
  assert.ok(arrival.bothBeforeRoom && arrival.roomBeforeHUD && arrival.released);
  assert.equal((await savedWalk()).complete, true);
  assert.equal(await page.locator('.linden-walk').count(), 0);
  assert.equal(await page.evaluate(() => typeof window.__lindenWalk), 'undefined');
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('lacurada.aunt-visit.v1')));
  console.log('Table image preload:', preloads);
  const welcome = await saved();
  assert.equal(welcome.stage, 'welcome');
  assert.equal(welcome.owned.length, 8);
  if (photos) await page.evaluate(() => document.fonts.ready);
  if (photos) await page.screenshot({ path: join(photos, '14-aunt.png'), timeout: 45000 });
  await page.click('#visitBegin');
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('lacurada.aunt-visit.v1'))?.stage === 'playing',
  );
  const before = await saved();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#startVisit').click();
  await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 95000 });
  assert.equal(await page.locator('.linden-walk').count(), 0);
  assert.deepEqual(await saved(), before);
  assert.deepEqual(errors, []);
  console.log(
    'PASS: seal, both controls, three editions, door, solid counter, reversible floor plan, real welcome → playing → identical save after reload; no WebGL or page errors.',
  );
  if (photos)
    await writeFile(
      join(photos, 'walk.json'),
      JSON.stringify(
        {
          positions: report,
          sections,
          nativeTable,
          arrival,
          welcome: { stage: welcome.stage, owned: welcome.owned.length },
          resumed: before.stage,
          preloads,
          errors,
        },
        null,
        2,
      ),
    );
}
