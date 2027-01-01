import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { walkRoute } from './route.mjs';
const host = resolve(process.argv[2] || '.'),
  req = createRequire(join(host, 'package.json')),
  { chromium } = req('@playwright/test'),
  { browserOptions } = await import(pathToFileURL(join(host, 'scripts/browser.mjs')));
const b = await chromium.launch(await browserOptions());
try {
  await walkRoute(await b.newPage(), process.argv[3] || 'http://localhost:5173/', process.argv[4]);
} finally {
  await b.close();
}
