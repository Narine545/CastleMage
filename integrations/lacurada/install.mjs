/** Local installer for the native Morana front door. Preflight before ANY
 * write; do not overwrite user edits or silently discard another walk/save. */
import {
  access,
  cp,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const base = dirname(fileURLToPath(import.meta.url)),
  args = process.argv.slice(2),
  upgrade = args.includes('--upgrade'),
  target = args.find((a) => !a.startsWith('-'));
if (!target) throw Error('Usage: node install.mjs /path/to/current/Lacurada [--upgrade]');
const root = resolve(target),
  at = (p) => join(root, p),
  read = (p) => readFile(at(p), 'utf8'),
  exists = async (p) => {
    try {
      await lstat(at(p));
      return true;
    } catch (e) {
      if (e.code === 'ENOENT') return false;
      throw e;
    }
  };
const digest = (v) => createHash('sha256').update(v).digest('hex');
async function oldTree(p) {
  const hash = createHash('sha256');
  async function walk(d) {
    for (const e of (await readdir(join(p, d), { withFileTypes: true })).sort((a, b) =>
      a.name < b.name ? -1 : 1,
    )) {
      const f = d ? d + '/' + e.name : e.name;
      if (e.isDirectory()) await walk(f);
      else if (e.isFile())
        hash
          .update(f + '\0')
          .update(await readFile(join(p, f)))
          .update('\0');
      else throw Error('Not a regular kit file: ' + f);
    }
  }
  await walk('');
  return hash.digest('hex');
}
function replace(s, from, to, n) {
  if (s.split(from).length !== n + 1)
    throw Error('Unexpected host contract: ' + from + ' (expected ' + n + '). Nothing installed.');
  return s.split(from).join(to);
}
const spec = 'tests/shop-approach.spec.mjs',
  loc = 'src/linden-house',
  adapter = 'src/linden-approach.ts',
  qa = 'src/linden-qa',
  main = 'src/main.ts',
  config = 'vite.config.ts',
  html = 'index.html',
  old = 'src/linden-entry.ts';
if (JSON.parse(await read('package.json')).name !== 'lacurada') throw Error('Not a Lacurada checkout');
await Promise.all(
  [
    'src/arrival/ApproachScene.ts',
    'src/arrival/approachPlan.ts',
    'src/arrival/walkGraphics.ts',
    'src/ui/FrontDoor.ts',
    'src/game/visitStory.ts',
    'src/game/VisitGame.ts',
  ].map((p) => access(at(p))),
);
if ((await exists(adapter)) || (await exists(qa)))
  throw Error('Adapter or QA already exists. No files changed.');
let boot = replace(await read(main), '"./arrival/ApproachScene"', '"./linden-approach"', 2);
boot = replace(boot, '"./arrival/approachPlan"', '"./linden-house/checkpoint"', 1);
// A live walk already passed the prologue. With storage denied its 'seen'
// marker cannot persist: Resume must not replay it merely for opening settings.
boot = replace(
  boot,
  'replay || fresh || (!started && !hasSeenPrologue())',
  'replay || fresh || (!approach && !started && !hasSeenPrologue())',
  1,
);
const anchor = '    "@babylonjs/core/Materials/Textures/texture",',
  cfg = replace(
    await read(config),
    anchor,
    anchor +
      '\n    "@babylonjs/core/Materials/Textures/rawTexture",\n    "@babylonjs/core/Materials/Textures/renderTargetTexture",',
    1,
  );
const prior = await read(html),
  hadOld = await exists(old),
  hasLoc = await exists(loc);
if (upgrade) {
  if (
    !hadOld ||
    !hasLoc ||
    !prior.includes('src="/src/linden-entry.ts"') ||
    digest(await read(old)) !== '7541c39efaee00da2690932f81f90201acc257e19406e720184eed8fc9245672' ||
    (await oldTree(at(loc))) !== '828e5fc4f915a13cea96e054bd3756cb9af106ca1de6d3c3a17c70e2ad485064'
  )
    throw Error('Unrecognized or edited v1 kit. Preserve your files and merge manually.');
} else if (hadOld || hasLoc || !prior.includes('src="/src/main.ts"'))
  throw Error('Expected original HTML with no prior kit. See README for a checked v1 upgrade.');
await access(at('tests/support/browser.mjs'));
if (
  (await exists(spec)) &&
  digest(await read(spec)) !== 'c62eaf6c7509b240d3ed2fe67563e7eeaf6222d33bbf26798c4b3d8fe0fc452a'
)
  throw Error('The native walk spec changed. Preserve it and port its assertions manually.');
const stage = await mkdtemp(at('.linden-install-')),
  t = (p) => join(stage, 'new', p),
  bak = (p) => join(stage, 'before', p),
  undo = [];
try {
  for (const dir of ['src', 'tests', 'src/linden-qa']) await mkdir(t(dir), { recursive: true });
  await cp(join(base, 'linden-house'), t(loc), { recursive: true });
  await cp(join(base, 'host/linden-approach.ts'), t(adapter));
  await cp(join(base, 'host/shop-approach.spec.mjs'), t(spec));
  for (const f of ['route.mjs', 'sections.mjs']) await cp(join(base, 'checks', f), t(qa + '/' + f));
  await writeFile(t(main), boot);
  await writeFile(t(config), cfg);
  if (upgrade)
    await writeFile(t(html), replace(prior, 'src="/src/linden-entry.ts"', 'src="/src/main.ts"', 1));
  for (const p of [...(upgrade ? [old, html] : []), loc, adapter, qa, spec, config, main]) {
    if (await exists(p)) {
      await mkdir(dirname(bak(p)), { recursive: true });
      await rename(at(p), bak(p));
      undo.push(() => rename(bak(p), at(p)));
    }
    if (p !== old) {
      await rename(t(p), at(p));
      undo.push(() => rename(at(p), t(p)));
    }
  }
} catch (e) {
  for (const back of undo.reverse()) await back();
  throw e;
} finally {
  await rm(stage, { recursive: true, force: true });
}
console.log(
  'Installed the Linden approach in the native FrontDoor slot. Table, prologue, story, typography and visit saves are host-owned.',
);
