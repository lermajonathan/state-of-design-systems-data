#!/usr/bin/env node
// Usage: node scripts/rendered-package.mjs <system> <unpacked package folder> [screenshot folder]
// Needs Playwright (not a dependency of this repository); PLAYWRIGHT_MODULE may
// point to its entry file. Writes data/rendered/<system>/<component>.json.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { resolve, extname, join } from 'node:path';
import { TARGETS, stableUrl, resolveInside } from './lib/rendered-package.mjs';

const [system, folder, shots] = process.argv.slice(2);
if (!system || !folder) throw new Error('Usage: rendered-package.mjs <system> <package folder> [screenshot folder]');
const root = resolve(folder);
const { name, version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const collector = readFileSync(new URL('rendered-collect.js', import.meta.url), 'utf8');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

const server = createServer((req, res) => {
  const file = resolveInside(root, req.url);
  if (!file || !statSync(file, { throwIfNoEntry: false })?.isFile()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  return res.end(readFileSync(file));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser = await chromium.launch();
const out = new URL(`../data/rendered/${system}/`, import.meta.url);
mkdirSync(out, { recursive: true });
try {
  for (const [component, target] of Object.entries(TARGETS)) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: 'light' });
    // Only the package is rendered: nothing is fetched from anywhere else.
    await page.route('**/*', (route) => (route.request().url().startsWith(origin) ? route.continue() : route.abort()));
    await page.goto(`${origin}/${target.page}`, { waitUntil: 'networkidle' });
    await page.addScriptTag({ content: collector });
    const started = await page.evaluate(([sel, label]) => window.sodsStart(window.sodsAfterH1(sel)[0], label), [target.selector, target.label]);
    if (!started.focused) throw new Error(`${component}: the example could not be focused`);
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(1000);
    const reading = JSON.parse(await page.evaluate(() => window.sodsEnd()));
    if (!reading.focused) throw new Error(`${component}: Tab did not return to the example`);
    reading.url = stableUrl(name, version, target.page);
    writeFileSync(new URL(`${component}.json`, out), `${JSON.stringify(reading)}\n`);
    if (shots) await page.screenshot({ path: join(shots, `${component}.png`) });
    console.log(component, 'ok', reading.text.sample);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
