import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
const tool = fileURLToPath(new URL('../install.mjs', import.meta.url));
const entry = '<script type="module" src="/src/main.ts"></script>';
async function target(t) {
  const root = await mkdtemp(join(tmpdir(), 'linden host '));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const d of ['src/game', 'src/ui', 'src/arrival', 'tests/support'])
    await mkdir(join(root, d), { recursive: true });
  for (const f of [
    'src/arrival/ApproachScene.ts',
    'src/arrival/approachPlan.ts',
    'src/arrival/walkGraphics.ts',
    'src/ui/FrontDoor.ts',
    'src/game/visitStory.ts',
    'src/game/VisitGame.ts',
    'tests/support/browser.mjs',
  ])
    await writeFile(join(root, f), '// existing host file\n');
  await writeFile(
    join(root, 'src/main.ts'),
    'const type="./arrival/ApproachScene"; const promise=import("./arrival/ApproachScene"); const state="./arrival/approachPlan"; const story=replay || fresh || (!started && !hasSeenPrologue());',
  );
  await writeFile(join(root, 'vite.config.ts'), '    "@babylonjs/core/Materials/Textures/texture",');
  await writeFile(
    join(root, 'package.json'),
    JSON.stringify({ name: 'lacurada', dependencies: { '@babylonjs/core': '^9.0.0' } }),
  );
  await writeFile(join(root, 'index.html'), entry);
  return root;
}
const install = (root) => execFileSync(process.execPath, [tool, root], { stdio: 'pipe' });
test('installs the native walk slot, never replaces HTML or the director; no second install', async (t) => {
  const root = await target(t);
  install(root);
  assert.equal(await readFile(join(root, 'index.html'), 'utf8'), entry);
  const main = await readFile(join(root, 'src/main.ts'), 'utf8');
  assert.match(main, /import\(".\/linden-approach"\)/);
  assert.doesNotMatch(main, /arrival\/ApproachScene/);
  assert.equal(await readFile(join(root, 'src/game/VisitGame.ts'), 'utf8'), '// existing host file\n');
  assert.deepEqual(
    (await readdir(join(root, 'src/linden-house/assets'))).sort(),
    (await readdir(new URL('../linden-house/assets/', import.meta.url))).sort(),
  );
  assert.throws(() => install(root));
});
test('an existing location is not overwritten, even if HTML still points at the original game', async (t) => {
  const root = await target(t);
  await mkdir(join(root, 'src/linden-house'));
  await writeFile(join(root, 'src/linden-house/note'), 'keep');
  assert.throws(() => install(root));
  assert.equal(await readFile(join(root, 'index.html'), 'utf8'), entry);
  assert.deepEqual(await readdir(join(root, 'src/linden-house')), ['note']);
});

test('drifted native route tests or an edited older adapter abort before copying anything', async (t) => {
  const root = await target(t);
  await writeFile(join(root, 'tests/shop-approach.spec.mjs'), '// local test');
  assert.throws(() => install(root));
  assert.equal(await readFile(join(root, 'tests/shop-approach.spec.mjs'), 'utf8'), '// local test');
  assert.equal((await readdir(join(root, 'src'))).includes('linden-house'), false);
  await writeFile(join(root, 'src/linden-entry.ts'), '// my adapter');
  assert.throws(() => execFileSync(process.execPath, [tool, root, '--upgrade'], { stdio: 'pipe' }));
  assert.equal(await readFile(join(root, 'src/linden-entry.ts'), 'utf8'), '// my adapter');
});
