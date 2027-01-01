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
  await mkdir(join(root, 'src/game'), { recursive: true });
  for (const path of ['src/main.ts', 'src/preferences.ts', 'src/game/VisitGame.ts'])
    await writeFile(join(root, path), '// existing host file\n');
  await writeFile(
    join(root, 'package.json'),
    JSON.stringify({ name: 'lacurada', dependencies: { '@babylonjs/core': '^9.0.0' } }),
  );
  await writeFile(join(root, 'index.html'), entry);
  return root;
}
const install = (root) => execFileSync(process.execPath, [tool, root], { stdio: 'pipe' });
test('handoff copies its own maps, changes one entry tag, leaves the card game intact and refuses a second installation', async (t) => {
  const root = await target(t);
  install(root);
  assert.equal(
    await readFile(join(root, 'index.html'), 'utf8'),
    entry.replace('main.ts', 'linden-entry.ts'),
  );
  assert.equal(await readFile(join(root, 'src/main.ts'), 'utf8'), '// existing host file\n');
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
