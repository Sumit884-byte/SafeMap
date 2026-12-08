// Renders public/favicon.svg to PNG icons with headless Edge/Chrome (no extra dependencies).
// Usage: node scripts/make-icons.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

const candidates = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
];
const browser = candidates.find(p => fs.existsSync(p));
if (!browser) throw new Error('No Edge or Chrome found');

const svg = pathToFileURL(path.resolve('public/favicon.svg')).href;
const page = path.join(os.tmpdir(), 'safemap-icon.html');
fs.mkdirSync('public/icons', { recursive: true });
for (const size of [192, 512]) {
  fs.writeFileSync(page, `<html><body style="margin:0"><img src="${svg}" width="${size}" height="${size}"></body></html>`);
  execFileSync(browser, ['--headless', '--disable-gpu', '--hide-scrollbars', `--window-size=${size},${size}`, `--screenshot=${path.resolve(`public/icons/icon-${size}.png`)}`, pathToFileURL(page).href], { stdio: 'ignore' });
}
console.log('icons written');
