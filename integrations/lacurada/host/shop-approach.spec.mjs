import { test, expect } from '@playwright/test';
import { walkRoute } from '../src/linden-qa/route.mjs';
import { watchErrors } from './support/browser.mjs';
const KEY = 'lacurada.shop-approach.v1',
  VISIT = 'lacurada.aunt-visit.v1';
test.use({ trace: 'off' });
test('Start → forest → fitted door → service room/reload → cellar → original table and exact resume', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(1000_000);
  await walkRoute(page, baseURL, process.env.CAPTURE_REVIEW ? '.artifacts/linden' : undefined);
});
for (const cold of [true, false])
  test(`confirmed new visit (${cold ? 'cold title' : 'seated menu'}) keeps the album and checkpoints the reset only once`, async ({
    page,
  }) => {
    test.setTimeout(270_000);
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 800, height: 520 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/tests/fixtures/menu.html?stage=playing', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__menuCheck?.ready);
    await page.evaluate((key) => {
      localStorage.setItem(key, JSON.stringify({ version: 1, complete: true }));
      localStorage.setItem('lacurada.morana-prologue.v1', 'seen');
      localStorage.setItem('lacurada.aunt-introduction.v1', JSON.stringify({ complete: true }));
      localStorage.setItem('lacurada.walk-graphics.v1', JSON.stringify({ preset: 'ps1' }));
    }, KEY);
    const read = (k) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), k);
    const before = await read(VISIT);
    await page.goto('/');
    if (!cold) {
      await page.locator('#startVisit').click();
      await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
      await page.locator('#btnMainMenu').click();
    }
    await page.locator('#newGame').click();
    await page.locator('#confirmNewGame').click();
    await page.locator('#skipPrologue').click();
    await page.waitForSelector('.linden-status:empty', { state: 'attached', timeout: 60000 });
    await expect(page.locator('#frontDoor')).toBeHidden();
    await page.keyboard.down('w');
    await page.waitForFunction(() => window.__lindenWalk.snapshot().z > -30.2);
    await page.keyboard.up('w');
    await page.locator('[data-menu]').click();
    const mid = await read(VISIT),
      pose = await read(KEY);
    if (cold) {
      expect(mid).toEqual(before);
      expect(pose.pendingSeed).not.toBe(before.seed);
      expect(typeof pose.pendingSeed).toBe('number');
    } else {
      expect(mid.seed).not.toBe(before.seed);
      expect(mid.owned).toEqual(before.owned);
      expect(mid.deck).toEqual(before.deck);
      expect([mid.wins, mid.losses]).toEqual([before.wins, before.losses]);
      expect(mid.story.trail).toEqual([]);
      expect(pose.pendingSeed).toBeUndefined();
    }
    expect(pose.complete).toBe(false);
    await page.reload();
    await expect(page.locator('#startVisit')).toHaveText('Продолжить путь');
    await page.locator('#startVisit').click();
    await expect(page.locator('#frontDoor')).toBeHidden({ timeout: 60000 });
    const after = await read(KEY);
    expect(after).toEqual(pose);
    expect(await read(VISIT)).toEqual(mid);
    if (cold) {
      // Separate crash-boundary fixture, not the traversal proof above. Recreate
      // completion saved just before a cold tab was closed. Only the host may
      // consume the seed, after the atomic VisitGame reset is acknowledged.
      await page.locator('[data-menu]').click();
      await page.evaluate((k) => {
        const p = JSON.parse(localStorage.getItem(k));
        localStorage.setItem(k, JSON.stringify({ ...p, complete: true }));
      }, KEY);
      await page.reload();
      await page.locator('#startVisit').click();
      await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 65000 });
      const accepted = await read(VISIT);
      expect(accepted.seed).toBe(pose.pendingSeed);
      expect(accepted.owned).toEqual(before.owned);
      expect(accepted.deck).toEqual(before.deck);
      expect((await read(KEY)).pendingSeed).toBeUndefined();
      await page.reload();
      await page.locator('#startVisit').click();
      await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 65000 });
      expect(await read(VISIT)).toEqual(accepted);
    }
    expect(errors).toEqual([]);
  });
