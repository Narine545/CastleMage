// Non-destructive installer for a LOCAL Lacurada checkout. No git or network.
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile, cp, access } from 'node:fs/promises';
const base = dirname(fileURLToPath(import.meta.url)),
  target = process.argv[2];
if (!target) throw Error('Usage: node integrations/lacurada/install.mjs /path/to/Lacurada');
const dst = resolve(target),
  src = join(dst, 'src'),
  index = join(dst, 'index.html'),
  entry = join(src, 'linden-entry.ts'),
  loc = join(src, 'linden-house');
const pkg = JSON.parse(await readFile(join(dst, 'package.json'), 'utf8')),
  html = await readFile(index, 'utf8');
if (
  pkg.name !== 'lacurada' ||
  !pkg.dependencies?.['@babylonjs/core'] ||
  html.split('src="/src/main.ts"').length !== 2
)
  throw Error('Not the expected unmodified Lacurada entry. Use the manual steps in README.md.');
await Promise.all(['main.ts', 'preferences.ts', 'game/VisitGame.ts'].map((p) => access(join(src, p))));
for (const p of [entry, loc]) {
  try {
    await access(p);
  } catch (e) {
    if (e.code === 'ENOENT') continue;
    throw e;
  }
  throw Error('Refusing to overwrite ' + p);
}
await cp(join(base, 'linden-house'), loc, { recursive: true, force: false, errorOnExist: true });
await cp(join(base, 'host/linden-entry.ts'), entry, { force: false, errorOnExist: true });
await writeFile(index, html.replace('src="/src/main.ts"', 'src="/src/linden-entry.ts"'));
console.log('Installed the approach. main.ts, table, aunt and saves unchanged.');
