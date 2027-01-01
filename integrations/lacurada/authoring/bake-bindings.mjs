/** Bake the castle's four deterministic Canvas2D recipes. No server and no
 * source rewriting. DynamicTexture and its authoring code do not ship to the host. */
import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import chromium, { inflate } from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
const lib = await build({
  configFile: false,
  logLevel: 'error',
  build: {
    write: false,
    minify: false,
    lib: {
      entry: fileURLToPath(new URL('./binding-plates.js', import.meta.url)),
      name: 'Plates',
      formats: ['iife'],
    },
  },
});
const output = (Array.isArray(lib) ? lib[0] : lib).output.find((p) => p.type === 'chunk' && p.isEntry);
const local = process.env.CHROMIUM_PATH;
if (!local)
  await inflate(
    join(dirname(fileURLToPath(import.meta.resolve('@sparticuz/chromium'))), '..', 'bin', 'al2023.tar.br'),
  );
const b = await puppeteer.launch({
  executablePath: local || (await chromium.executablePath()),
  args: local ? [] : chromium.args,
  env: {
    ...process.env,
    LD_LIBRARY_PATH: [join(tmpdir(), 'al2023', 'lib'), process.env.LD_LIBRARY_PATH].filter(Boolean).join(':'),
  },
});
try {
  const page = await b.newPage();
  await page.addScriptTag({ content: output.code });
  const images = await page.evaluate(() => window.Plates.impressions());
  for (const [name, data] of Object.entries(images))
    await writeFile(
      new URL(`../linden-house/assets/${name}.webp`, import.meta.url),
      Buffer.from(data, 'base64'),
    );
} finally {
  await b.close();
}
