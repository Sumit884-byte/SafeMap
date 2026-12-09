// Dev helper: serves dist/ with the real server and saves screenshots to test-results/. Also exercises live route comparison.
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';
import { loadConfig } from '../server/config.js'; import { createServer } from '../server/app.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shots-'));
const srv = createServer(loadConfig({ DATA_DIR: tmp, DATA_ENCRYPTION_KEY: crypto.randomBytes(32).toString('base64'), DIST_DIR: path.resolve('dist') }, process.cwd()));
await new Promise(r => srv.server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.server.address().port}`;
fs.mkdirSync('test-results', { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true });

const desk = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
for (const v of ['home', 'emergency', 'guides/followed', 'plan/routes', 'map']) {
  await desk.goto(`${base}/#/${v}`); await desk.waitForTimeout(1800);
  await desk.screenshot({ path: `test-results/desktop-${v.replace('/', '-')}.png` });
}

// Live route comparison (needs internet): Trafalgar Square to Tower Bridge on foot
await desk.goto(`${base}/#/plan/routes`);
await desk.waitForSelector('#routeForm');
await desk.fill('#routeForm input[type=search] >> nth=0', 'Trafalgar Square, London');
await desk.waitForSelector('.suggest-list button'); await desk.click('.suggest-list button >> nth=0');
await desk.fill('#routeForm input[type=search] >> nth=1', 'Tower Bridge, London');
await desk.waitForSelector('.suggest-list:not([hidden]) button'); await desk.click('.suggest-list:not([hidden]) button >> nth=0');
await desk.click('#btnCompare');
await desk.waitForSelector('.route-option', { timeout: 60000 });
await desk.waitForTimeout(2500);
console.log('status:', await desk.textContent('#routeStatus'));
console.log('options:', (await desk.locator('.route-option').allTextContents()).map(s => s.replace(/\s+/g, ' ')));
await desk.screenshot({ path: 'test-results/desktop-route-result.png', fullPage: false });

const mob = await (await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true })).newPage();
for (const v of ['home', 'emergency']) { await mob.goto(`${base}/#/${v}`); await mob.waitForTimeout(1500); await mob.screenshot({ path: `test-results/mobile-${v}.png` }); }
await browser.close(); srv.server.close(); process.exit(0);
