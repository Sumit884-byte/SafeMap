/**
 * Browser tests against the built app served by the real SafeMap server.
 * Run: npm run test:e2e   (builds first). Uses Microsoft Edge or Chrome through playwright-core.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { chromium } from 'playwright-core';
import { loadConfig } from '../../server/config.js';
import { createServer } from '../../server/app.js';
import { totpCode } from '../../server/util.js';
import { createRequire } from 'node:module';
const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

let srv, base, browser, tmp;
const errors = [];

before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'safemap-e2e-'));
  const config = loadConfig({ DATA_DIR: tmp, DATA_ENCRYPTION_KEY: crypto.randomBytes(32).toString('base64'), ADMIN_EMAILS: 'admin@example.com', DIST_DIR: path.resolve('dist') }, process.cwd());
  srv = createServer(config);
  await new Promise(r => srv.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.server.address().port}`;
  browser = await chromium.launch({ channel: 'msedge', headless: true });
});

after(async () => {
  await browser?.close();
  await new Promise(r => srv.server.close(r));
  fs.rmSync(tmp, { recursive: true, force: true });
});

async function newPage(opts = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'allow', ...opts });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|fonts\.g|arcgisonline|tile/.test(m.text())) errors.push(`console: ${m.text()}`); });
  return { page, context };
}

const go = async (page, hash) => { await page.goto(`${base}/#/${hash}`); await page.waitForSelector('.page-title, #map', { state: 'attached' }); };

test('every view renders without script errors', async () => {
  const { page, context } = await newPage();
  for (const v of ['home', 'plan', 'plan/routes', 'emergency', 'reports', 'reports/guidelines', 'guides', 'notes', 'assistant', 'search', 'settings', 'feedback']) {
    await go(page, v);
    await page.waitForSelector('#viewRoot .page-title');
    assert.ok((await page.textContent('#viewRoot .page-title')).length > 2, v);
  }
  assert.deepEqual(errors, []);
  await context.close();
});

test('map view shows the Leaflet map and the retired unverified layers are gone', async () => {
  const { page, context } = await newPage();
  await go(page, 'map');
  await page.waitForSelector('.leaflet-container');
  assert.ok(await page.isVisible('#viewMap'));
  assert.equal(await page.locator('[data-filter="darkspots"], [data-filter="hotspots"], [data-filter="infrastructure"]').count(), 0);
  assert.equal(await page.locator('.m-score-tag:has-text("/100")').count(), 0);
  await context.close();
});

test('emergency center: contact validation, saving, primary, persistence, prepared message', async () => {
  const { page, context } = await newPage();
  await go(page, 'emergency');
  await page.click('#btnAddContact');
  await page.fill('#cName', 'Asha');
  await page.fill('#cPhone', 'not a number');
  await page.click('#cForm button[type=submit]');
  assert.match(await page.textContent('#cPhone-err'), /digits/);
  await page.fill('#cPhone', '+44 7700 900123');
  await page.click('#cForm button[type=submit]');
  await page.waitForSelector('text=Asha');
  assert.equal(await page.locator('.card:has(#h-contacts) .q-badge:has-text("Primary")').count(), 1, 'first contact becomes primary');
  const msg = await page.inputValue('#msgText');
  assert.match(msg, /I need help/);
  assert.match(msg, /could not get my location|My location/);
  assert.ok(await page.locator('a[href^="sms:"]').count() >= 1);
  assert.match(await page.getAttribute('a[href^="sms:"]', 'href'), /^sms:\+447700900123/);
  await page.reload();
  await page.waitForSelector('text=Asha');
  // No fake claims: the page states that nothing is sent automatically
  assert.match(await page.textContent('#viewRoot'), /never sends anything for you/);
  await context.close();
});

test('emergency numbers show their source and never claim to be verified without a date', async () => {
  const { page, context } = await newPage();
  await go(page, 'emergency');
  await page.selectOption('#countrySel', 'ES');
  await page.waitForSelector('.number-tile');
  const text = await page.textContent('#h-numbers + * , #viewRoot');
  assert.ok(!/Official source/.test(await page.locator('.number-tile').first().locator('xpath=..').textContent()));
  assert.match(await page.locator('.q-line').first().textContent(), /Source:/);
  await context.close();
});

test('guides: 13 guides, each with the five required sections', async () => {
  const { page, context } = await newPage();
  await go(page, 'guides');
  assert.equal(await page.locator('a.link-card').count(), 13);
  await page.click('a.link-card >> nth=1');
  for (const h of ['Immediate priorities', 'Step by step', 'Things to avoid', 'Contact emergency services if', 'Safety reminders']) {
    assert.ok(await page.locator(`h2:has-text("${h}")`).count() === 1, h);
  }
  await context.close();
});

test('notes: create, search, edit, delete, persist', async () => {
  const { page, context } = await newPage();
  await go(page, 'notes');
  await page.click('#btnNewNote');
  await page.click('#nForm button[type=submit]');
  assert.ok(await page.isVisible('#nTitle-err'));
  await page.fill('#nTitle', 'Hotel address');
  await page.fill('#nBody', 'Calle Mayor 5, Madrid');
  await page.click('#nForm button[type=submit]');
  await page.waitForSelector('article:has-text("Calle Mayor")');
  await page.fill('#nq', 'zzz');
  assert.equal(await page.locator('article').count(), 0);
  await page.fill('#nq', 'madrid');
  assert.equal(await page.locator('article').count(), 1);
  await page.reload();
  await page.waitForSelector('article:has-text("Hotel address")');
  await page.click('[data-edit]');
  await page.fill('#nTitle', 'Hotel (updated)');
  await page.click('#nForm button[type=submit]');
  await page.waitForSelector('article:has-text("Hotel (updated)")');
  await page.click('[data-del]');
  await page.click('[data-act="yes"]');
  await page.waitForSelector('text=No notes yet');
  await context.close();
});

test('travel planner: save a trip, tick checklist, progress persists after reload', async () => {
  const { page, context } = await newPage();
  await go(page, 'plan/trip/new');
  await page.fill('#tDest', 'Lisbon');
  await page.fill('#tStart', '2030-05-01');
  await page.fill('#tEnd', '2030-04-01');
  await page.click('#tripForm button[type=submit]');
  assert.match(await page.textContent('#tEnd-err'), /before the start/);
  await page.fill('#tEnd', '2030-05-08');
  await page.check('[data-opt="international"]');
  await page.click('#tripForm button[type=submit]');
  await page.waitForSelector('text=Preparation checklist');
  assert.ok(await page.locator('label:has-text("Visa or entry requirements")').count() === 1, 'international items added');
  await page.check('[data-check="doc-id"]');
  await page.reload();
  await page.waitForSelector('text=Preparation checklist');
  assert.ok(await page.isChecked('[data-check="doc-id"]'));
  await go(page, 'plan');
  await page.waitForSelector('a.link-card:has-text("Lisbon")');
  await context.close();
});

test('assistant: guide answer, emergency number with provenance, refuses to rate a place, no live data claims', async () => {
  const { page, context } = await newPage();
  await go(page, 'assistant');
  const ask = async (q) => { await page.fill('#askBox', q); await page.click('#askForm button[type=submit]'); await page.waitForTimeout(150); return page.textContent('.msg.bot:last-of-type'); };
  assert.match(await ask('I lost my phone'), /Losing your phone/);
  assert.match(await ask('emergency number in Spain'), /unverified public list|official source/);
  assert.match(await ask('Is Paris safe?'), /can't rate how safe a place is/);
  assert.match(await ask('any crime incidents right now?'), /No live safety information/);
  assert.match(await ask('what is the meaning of life'), /don't have a guide for that/);
  await context.close();
});

test('community reports: validation, submit, appears as unverified, duplicate merges, status tracking', async () => {
  const { page, context } = await newPage();
  await go(page, 'reports');
  await page.click('#btnNewReport');
  await page.click('#rForm button[type=submit]');
  assert.ok(await page.isVisible('#rCat-err'));
  await page.selectOption('#rCat', 'lighting');
  // choose location by typing coordinates through the map-free path: use geolocation permission
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 51.5007, longitude: -0.1246 });
  await page.click('[data-act="gps"]');
  await page.waitForSelector('text=Using your location');
  await page.fill('#rDesc', 'Street lamp out on the footpath. Call 07700 900123 for details');
  await page.check('#rAgree');
  await page.click('#rForm button[type=submit]');
  await page.waitForSelector('text=Report submitted');
  await page.click('[data-tab="mine"]');
  await page.waitForSelector('text=Poorly lit location');
  await page.click('[data-tab="browse"]');
  await page.waitForSelector('article:has-text("Poorly lit location")');
  const card = await page.textContent('article:has-text("Poorly lit location")');
  assert.match(card, /Community report, unverified/);
  assert.ok(!card.includes('07700'), 'phone number removed');
  assert.match(card, /not a confirmed incident/);
  await context.close();
});

test('search finds notes, guides and emergency info across types', async () => {
  const { page, context } = await newPage();
  await go(page, 'notes');
  await page.click('#btnNewNote'); await page.fill('#nTitle', 'Spare key location'); await page.fill('#nBody', 'with neighbour'); await page.click('#nForm button[type=submit]');
  await go(page, 'search');
  await page.fill('#sq', 'neighbour');
  await page.waitForSelector('.search-hit:has-text("Spare key location")');
  await page.fill('#sq', 'passport');
  await page.waitForSelector('.search-hit:has-text("Losing important documents")');
  await page.click('[data-type="emergency"]');
  await page.fill('#sq', 'Spain');
  await page.waitForSelector('.search-hit:has-text("Emergency numbers: Spain")');
  await context.close();
});

test('accounts: register, sync to server (encrypted), sign out, sign in on a new device restores data', async () => {
  const a = await newPage();
  await go(a.page, 'emergency');
  await a.page.click('#btnAddContact'); await a.page.fill('#cName', 'Sync Sam'); await a.page.fill('#cPhone', '+1 555 010 9999'); await a.page.click('#cForm button[type=submit]');
  await go(a.page, 'settings');
  await a.page.click('[data-auth="register"]');
  await a.page.fill('#aEmail', 'sam@example.com'); await a.page.fill('#aPass', 'correct horse battery');
  await a.page.click('#aSubmit');
  await a.page.waitForSelector('text=Signed in as');
  await a.page.check('#syncOn');
  await a.page.waitForSelector('text=Last synced');
  const raw = srv.db.prepare("SELECT payload FROM user_data WHERE collection = 'contacts'").get().payload;
  assert.ok(!raw.includes('Sync Sam'));
  await a.context.close();

  const b = await newPage();
  await go(b.page, 'settings');
  await b.page.fill('#aEmail', 'sam@example.com'); await b.page.fill('#aPass', 'wrong password!!');
  await b.page.click('#aSubmit');
  await b.page.waitForSelector('text=Incorrect email or password');
  await b.page.fill('#aPass', 'correct horse battery'); await b.page.click('#aSubmit');
  await b.page.waitForSelector('text=Signed in as');
  await b.page.check('#syncOn');
  await b.page.waitForSelector('text=Last synced');
  await go(b.page, 'emergency');
  await b.page.waitForSelector('text=Sync Sam');
  await b.context.close();
});

test('admin area is hidden from normal users and works for admins', async () => {
  const u = await newPage();
  await go(u.page, 'admin');
  assert.match(await u.page.textContent('#viewRoot'), /need a moderator or administrator/);
  assert.equal(await u.page.locator('#mainNav a[data-nav="admin"]').count(), 0);
  await u.context.close();
  const a = await newPage();
  await go(a.page, 'settings');
  await a.page.click('[data-auth="register"]'); await a.page.fill('#aEmail', 'admin@example.com'); await a.page.fill('#aPass', 'correct horse battery'); await a.page.click('#aSubmit');
  await a.page.waitForSelector('text=Signed in as');
  await go(a.page, 'admin');
  await a.page.waitForSelector('.tab:has-text("Emergency info")');
  await a.page.click('.tab:has-text("Emergency info")');
  await a.page.click('#btnAddEm');
  await a.page.fill('#eCountry', 'ZZ'); await a.page.fill('#eNum', '777'); await a.page.selectOption('#eStatus', 'verified');
  await a.page.click('#emForm button[type=submit]');
  await a.page.waitForSelector('text=Verified records need a source');
  await a.context.close();
});

test('offline: installed shell opens without network and saved data is readable', async () => {
  const { page, context } = await newPage();
  await go(page, 'emergency');
  await page.click('#btnAddContact'); await page.fill('#cName', 'Offline Olu'); await page.fill('#cPhone', '+234 800 000 0000'); await page.click('#cForm button[type=submit]');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(async () => (await caches.keys()).some(k => k.startsWith('safemap-shell-')));
  await page.reload(); // let the worker take control of the page
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector('text=Offline Olu');
  assert.ok(await page.isVisible('#offlineBanner'));
  assert.match(await page.textContent('#offlineBanner'), /offline/i);
  await go(page, 'guides');
  assert.equal(await page.locator('a.link-card').count(), 13);
  // Features that need the network say so instead of pretending
  await go(page, 'plan/routes');
  await page.waitForSelector('#routeForm');
  await page.click('#btnCompare');
  assert.match(await page.textContent('#routeStatus'), /Choose both|offline/);
  await context.setOffline(false);
  await context.close();
});

test('mobile layout: bottom nav, no horizontal overflow, SOS reachable', async () => {
  const { page, context } = await newPage({ viewport: { width: 375, height: 700 }, hasTouch: true });
  for (const v of ['home', 'emergency', 'guides', 'plan']) {
    await go(page, v);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1 || document.getElementById('viewRoot').scrollWidth > window.innerWidth + 1);
    assert.equal(overflow, false, `horizontal overflow on ${v}`);
  }
  assert.ok(await page.isVisible('#bottomNav'));
  assert.ok(!(await page.isVisible('#mainNav')));
  await page.click('#btnEmergencySOS');
  await page.waitForSelector('#emergencySosModal', { state: 'visible' });
  assert.match(await page.textContent('.sos-honesty'), /does not call or alert anyone on its own/);
  await context.close();
});

test('keyboard and accessibility basics', async () => {
  const { page, context } = await newPage();
  await go(page, 'home');
  assert.equal(await page.evaluate(() => document.body.firstElementChild.className), 'skip-link');
  await page.focus('.skip-link');
  await page.waitForTimeout(300);
  assert.ok((await page.locator('.skip-link').boundingBox()).y >= 0, 'skip link becomes visible on focus');
  await page.keyboard.press('/');
  await page.waitForSelector('#sq');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'sq');
  // every form control on the Reports dialog has an accessible name
  await go(page, 'reports');
  await page.click('#btnNewReport');
  const unnamed = await page.evaluate(() => [...document.querySelectorAll('[role=dialog] input, [role=dialog] select, [role=dialog] textarea')].filter(el => !(el.labels?.length || el.getAttribute('aria-label'))).map(el => el.id));
  assert.deepEqual(unnamed, []);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('[role=dialog]').count(), 0);
  await context.close();
});

test('check-in timer: starts, prompts when overdue, clearing it works', async () => {
  const { page, context } = await newPage();
  await go(page, 'emergency');
  await page.click('#btnCheckin');
  await page.waitForSelector('text=Active');
  // Make it overdue the way time passing would
  await page.evaluate(() => { const k = 'safemap:v2:kv:checkin'; const v = JSON.parse(localStorage.getItem(k)); v.dueAt = Date.now() - 1000; localStorage.setItem(k, JSON.stringify(v)); });
  await page.reload();
  await page.waitForSelector('[role=dialog]:has-text("Check-in time")', { timeout: 10000 });
  assert.match(await page.textContent('[role=dialog]'), /cannot contact anyone for you/);
  await page.click('[data-a=help]');
  await page.waitForSelector('#msgText');
  assert.match(await page.inputValue('#msgText'), /have not confirmed I am safe/);
  await page.click('#btnSafe');
  await page.waitForSelector('#btnCheckin');
  await context.close();
});

test('fake call: rings, can be accepted and ended, and says it is simulated', async () => {
  const { page, context } = await newPage();
  await go(page, 'emergency');
  await page.fill('#fcName', 'Dr. Okafor');
  await page.click('#btnFake');
  await page.waitForSelector('.fakecall');
  assert.match(await page.textContent('.fakecall'), /Dr\. Okafor/);
  assert.match(await page.textContent('.fakecall'), /No call is placed/);
  await page.click('#fcAccept');
  await page.waitForSelector('#fcEnd');
  await page.click('#fcEnd');
  assert.equal(await page.locator('.fakecall').count(), 0);
  await context.close();
});

test('two-factor sign-in through the UI', async () => {
  const a = await newPage();
  await go(a.page, 'settings');
  await a.page.click('[data-auth="register"]'); await a.page.fill('#aEmail', 'tfa@example.com'); await a.page.fill('#aPass', 'correct horse battery'); await a.page.click('#aSubmit');
  await a.page.waitForSelector('#btn2fa');
  await a.page.click('#btn2fa');
  await a.page.waitForSelector('#tfCode');
  const secret = (await a.page.textContent('[role=dialog] code')).trim();
  await a.page.fill('#tfCode', totpCode(secret));
  await a.page.click('#tfForm button[type=submit]');
  await a.page.waitForSelector('text=Two-factor sign-in: on');
  await a.context.close();

  const b = await newPage();
  await go(b.page, 'settings');
  await b.page.fill('#aEmail', 'tfa@example.com'); await b.page.fill('#aPass', 'correct horse battery'); await b.page.click('#aSubmit');
  await b.page.waitForSelector('#aCode', { state: 'visible' });
  await b.page.fill('#aCode', '000000'); await b.page.click('#aSubmit');
  await b.page.waitForSelector('text=not correct or has expired');
  await b.page.fill('#aCode', totpCode(secret)); await b.page.click('#aSubmit');
  await b.page.waitForSelector('text=Signed in as');
  await b.context.close();
});

test('automated accessibility scan (axe) finds no serious or critical issues on key views', async () => {
  const { page, context } = await newPage();
  const problems = [];
  for (const v of ['home', 'emergency', 'guides', 'guides/lost', 'notes', 'plan', 'plan/routes', 'reports', 'assistant', 'search', 'settings', 'feedback']) {
    await go(page, v);
    await page.waitForSelector('#viewRoot .page-title');
    await page.waitForTimeout(300);
    await page.evaluate(axeSource);
    const res = await page.evaluate(() => window.axe.run(document.getElementById('viewRoot'), { resultTypes: ['violations'] }));
    for (const x of res.violations.filter(x => ['serious', 'critical'].includes(x.impact))) problems.push(`${v}: ${x.id} (${x.impact}) ${x.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | ')}`);
  }
  assert.deepEqual(problems, []);
  await context.close();
});
test('forgot password through the UI: email link, new password, old password rejected', async () => {
  const a = await newPage();
  await go(a.page, 'settings');
  await a.page.click('[data-auth="register"]'); await a.page.fill('#aEmail', 'forgot@example.com'); await a.page.fill('#aPass', 'correct horse battery'); await a.page.click('#aSubmit');
  await a.page.waitForSelector('text=email not verified');
  await a.page.click('#btnVerify');
  await a.page.waitForSelector('text=Check your email');
  const verifyToken = srv.ctx.mailer.sent.at(-1).text.match(/#\/verify\?token=([\w-]+)/)[1];
  await go(a.page, `verify?token=${verifyToken}`);
  await a.page.waitForSelector('text=Your email address is verified');
  await a.page.click('#btnAccount');
  await a.page.waitForSelector('text=email verified');
  await a.page.click('text=Sign out');
  await a.page.waitForSelector('#btnForgot');
  await a.page.click('#btnForgot');
  await a.page.fill('#fgEmail', 'forgot@example.com');
  await a.page.click('#fgForm button[type=submit]');
  await a.page.waitForSelector('text=a reset link is on its way');
  const token = srv.ctx.mailer.sent.at(-1).text.match(/#\/reset\?token=([\w-]+)/)[1];
  await go(a.page, `reset?token=${token}`);
  await a.page.fill('#rsPw', 'my brand new password');
  await a.page.screenshot({ path: 'test-results/reset-flow.png' });
  await a.page.click('#rsForm button[type=submit]');
  await a.page.waitForSelector('text=Password changed');
  await go(a.page, 'settings');
  await a.page.fill('#aEmail', 'forgot@example.com'); await a.page.fill('#aPass', 'correct horse battery'); await a.page.click('#aSubmit');
  await a.page.waitForSelector('text=Incorrect email or password');
  await a.page.fill('#aPass', 'my brand new password'); await a.page.click('#aSubmit');
  await a.page.waitForSelector('text=Signed in as');
  await a.context.close();
});
test('live sharing: sender starts, a second browser sees the position, stopping erases it', async () => {
  const owner = await newPage({ permissions: ['geolocation'], geolocation: { latitude: 48.8584, longitude: 2.2945 } });
  await go(owner.page, 'emergency');
  await owner.page.waitForSelector('#btnStartShare');
  assert.match(await owner.page.textContent('#h-share ~ .small, #viewRoot'), /only while SafeMap is open/);
  await owner.page.click('#btnStartShare');
  await owner.page.waitForSelector('#shLink');
  const link = await owner.page.inputValue('#shLink');
  assert.match(link, /#\/track\?t=/);

  const viewer = await newPage();
  await viewer.page.goto(link);
  await viewer.page.waitForSelector('text=Last position', { timeout: 20000 });
  assert.match(await viewer.page.textContent('#trStatus'), /accuracy about/);
  assert.ok(await viewer.page.isVisible('#trMap'));
  assert.match(await viewer.page.textContent('#viewRoot'), /cannot tell whether someone is safe/);

  await owner.page.click('#btnStopShare');
  await owner.page.waitForSelector('#btnStartShare');
  await viewer.page.reload();
  await viewer.page.waitForSelector('text=stopped sharing');
  assert.equal(srv.db.prepare('SELECT COUNT(*) AS n FROM shares WHERE lat IS NOT NULL').get().n, 0);
  await owner.context.close(); await viewer.context.close();
});
test('demo server: one-click demo sign-in, demo limits shown, normal sign-up still works', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'safemap-demo-'));
  const demoSrv = createServer(loadConfig({ DATA_DIR: dir, DATA_ENCRYPTION_KEY: crypto.randomBytes(32).toString('base64'), DIST_DIR: path.resolve('dist'), DEMO_MODE: '1' }, process.cwd()));
  await demoSrv.ctx.ready;
  await new Promise(r => demoSrv.server.listen(0, '127.0.0.1', r));
  const demoBase = `http://127.0.0.1:${demoSrv.server.address().port}`;
  const { page, context } = await newPage();
  try {
    await page.goto(`${demoBase}/#/settings`);
    await page.waitForSelector('#btnDemo');
    assert.match(await page.textContent('#viewRoot'), /demo@safemap\.app/);
    await page.click('#btnDemo');
    await page.waitForSelector('text=Signed in as');
    assert.match(await page.textContent('#viewRoot'), /shared demo account/);
    assert.equal(await page.locator('#syncOn, #btn2fa, #btnPass, #btnDelAcct').count(), 0, 'risky controls hidden for the demo account');
    await page.click('#lnkOwn');
    await page.waitForSelector('[data-auth="register"][aria-selected="true"]');
    await page.fill('#aEmail', 'newperson@example.com'); await page.fill('#aPass', 'correct horse battery'); await page.click('#aSubmit');
    await page.waitForSelector('text=newperson@example.com');
    assert.equal(await page.locator('#syncOn').count(), 1, 'own accounts get sync');
  } finally {
    await context.close();
    await new Promise(r => demoSrv.server.close(r));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});