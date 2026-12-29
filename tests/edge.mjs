// Opens FitBal in the real Edge, at phone sizes, and taps through every screen. Fails if anything is cut off or overlaps.
// Usage (from web/, where the packages are): node edge.mjs <address, like http://127.0.0.1:5050/> <folder for pictures> [only: phone, small or launcher]
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright-core';
import { WORKOUT } from './src/model/data.js';

const [url, out, only] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
let bad = 0; const ok = (name, good) => { console.log(good ? 'ok  ' : 'FAIL', name); if (!good) bad++; };
const post = async (p, b) => { const r = await fetch(url + p, { method: 'POST', headers: { 'X-FitBal': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); if (!r.ok) throw new Error(p + ': ' + await r.text()); return r.json(); };

// A made-up month of training for two made-up people.
const me = await post('api/people', { name: 'Alex' }), other = await post('api/people', { name: 'Sam' }), now = Date.now(), changes = [];
for (const [day, wk, eff] of [[0, 'kicks', 7], [2, 'hands', 6], [4, 'pull100', 8], [5, 'road', 6], [6, 'physio', 4], [9, 'strong', 7], [12, 'cali', 5], [16, 'kicks', 7], [19, 'road', 6], [21, 'compound', 7], [25, 'morning', 7]])
  WORKOUT[wk].ex.forEach((e, x) => { for (let i = 0; i < e.sets; i++) changes.push({ t: 'set.add', set: { id: `d${day}-${x}-${i}`, sid: 'd' + day, wk, ex: e.x, n: e.n, side: e.side, eff, kg: 0, at: now - day * 864e5 - 4 * 36e5 } }); });
await post('api/changes', { me: me.id, changes: [...changes, { t: 'note.add', note: { id: 'n1', at: now - 36e5, text: 'Felt quick today.' } }] });
await post('api/changes', { me: other.id, changes: [{ t: 'prog.save', prog: { id: 'p2', name: 'Couch to pull ups', note: 'Easy start.', days: ['link', '', 'cali', '', 'stretch', '', ''], shared: true } }] });

const browser = await chromium.launch({ channel: 'msedge' }), errors = [];

// What a person would notice: the page slides sideways, words are cut off, or two buttons sit on top of each other.
const faults = (page) => page.evaluate(() => {
  const said = [], name = (e) => (e.getAttribute('aria-label') || e.textContent || e.className).trim().slice(0, 40), root = document.scrollingElement;
  if (root.scrollWidth > innerWidth + 1) said.push(`page is ${root.scrollWidth} wide on a ${innerWidth} screen`);
  const seen = [...document.querySelectorAll('button, input, select, textarea, h1, h2')].filter((e) => e.offsetParent && !e.closest('.nav')), within = (e) => e.closest('.clock');
  for (const e of seen) {
    const b = e.getBoundingClientRect(); if (b.left < -1 || b.right > innerWidth + 1) said.push(`"${name(e)}" runs off the side`);
    if (e.tagName === 'BUTTON' && (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2)) said.push(`"${name(e)}" does not fit its button`);
    if (e.tagName === 'BUTTON' && b.height < 40) said.push(`"${name(e)}" is only ${Math.round(b.height)} high`);
  }
  for (const e of document.querySelectorAll('p')) if (e.offsetParent && e.scrollWidth > e.clientWidth + 2) said.push(`"${name(e)}" is squeezed`);
  const boxes = seen.filter((e) => e.matches('button, input, select, textarea')).map((e) => [e, e.getBoundingClientRect()]);
  boxes.forEach(([e, a], i) => boxes.slice(i + 1).forEach(([f, b]) => { if (within(e) === within(f) && !e.contains(f) && !f.contains(e) && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) said.push(`"${name(e)}" and "${name(f)}" overlap`); }));
  return [...new Set(said)];
});

// The pictures of the exercises: the ones on screen move, a tap stops one, and another tap starts it again.
async function moving(name, page) {
  const pics = page.locator('.move'), first = pics.first(), pose = () => first.locator('g').innerHTML(); await first.scrollIntoViewIfNeeded(); await page.waitForTimeout(200);
  const a = await pose(); await page.waitForTimeout(600); const b = await pose(); await first.tap(); await page.waitForTimeout(100); const c = await pose(); await page.waitForTimeout(400); const d = await pose(); await first.tap(); await page.waitForTimeout(600); const f = await pose();
  ok(`${name}: ${await pics.count()}, moving, stopped by a tap and started again`, a !== b && c === d && f !== d); await page.evaluate(() => scrollTo(0, 0));
}

// The clocks: a timer that counts down, a stopwatch whose time is saved with the set, and a rest that starts by itself.
async function clocks(size, page, tap, look) {
  const digits = () => page.locator('.clock .digits').textContent(), secs = async () => (await digits()).split(':').reduce((t, x) => t * 60 + +x, 0), seen = (what) => page.locator('.clock', { hasText: what }).waitFor({ timeout: 9000 });
  await page.locator('.move').first().tap(); await tap('Timer 1:00'); await seen('Get ready'); await look('08b-get-ready', false); await seen('Go'); const a = await secs(); await page.waitForTimeout(2100); const b = await secs(); ok(`${size} timer counts down, ${a} to ${b}`, a - b >= 2 && a - b <= 3);
  await tap('Pause'); const c = await digits(); await page.waitForTimeout(1300); ok(`${size} pause holds it`, c === await digits() && await page.locator('.clock', { hasText: 'Paused' }).count() === 1); await look('08c-paused', false); await tap('Clear the clock');
  await tap('Stopwatch'); await page.waitForTimeout(2200); await look('08d-stopwatch', false); await tap('Save 0:', false); await seen('Rest'); await look('08e-rest', false); ok(`${size} time is saved with the set`, /reps in 0:\d\d/.test(await page.locator('main').textContent()));
  const r = await secs(); await tap('15 sec more'); await page.waitForTimeout(150); ok(`${size} more rest`, await secs() - r >= 13); await tap('Skip the rest'); ok(`${size} rest skipped`, await page.locator('.clock').count() === 0);
}

async function phone(size, width, height) {
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['screen-wake-lock'] })).newPage(); page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const tap = (name, exact = true) => page.getByRole('button', { name, exact }).first().tap(), tab = (name) => page.locator('.nav').getByRole('button', { name, exact: true }).tap();
  const look = async (name, fullPage = true) => { await page.waitForTimeout(120); const f = await faults(page); ok(`${size} ${name}${f.length ? ': ' + f.join('; ') : ''}`, !f.length); await page.screenshot({ path: path.join(out, `${size}-${name}.png`), fullPage, timeout: 40000 }); }; // the whole page at once makes every picture on it move
  await page.goto(url); await page.getByText('Tap your name').waitFor(); await look('01-join');
  await tap('Alex'); await page.getByText('Body today').waitFor(); await look('02-home');
  await tab('Body'); await look('03-body'); await page.locator('svg[aria-label^="Body, front"] path[d^="M73 189"][style*=pointer]').first().tap(); await look('04-body-part'); await tap('See stats'); await look('05-part-stats');
  await tab('Body'); await tap('Knees', false); await look('05b-knees'); await tab('Workouts'); await look('06-workouts'); await tap('Start Compound with pull ups'); await look('07-workout'); await moving(`${size} pictures`, page); await tap('Start workout'); await look('08-log'); await clocks(size, page, tap, look); await tap('Finish and see what to balance'); await look('09-balance'); await tap('Done for today'); await look('09b-home-owed'); await tap('Do my physio'); await look('09c-counterbalance'); await tap('Do all', false); await look('09d-physio');
  await tab('Programs'); await look('10-programs'); await tap('Community'); await look('11-community'); await tap('From my stats'); await look('12-from-stats'); await tap('Mine'); await tap('Create a program'); await look('13-new-program');
  await tab('Statistics'); await look('14-gains'); await tap('Taxes'); await look('15-taxes'); await tap('Insights'); await look('16-insights'); await tap('Notes'); await look('17-notes');
  await tab('Home'); await tap('History'); await look('18-history'); await page.close();
}
const run = async (name, f) => { if (only && only !== name) return; try { await f(); } catch (e) { ok(`${name}: ${e.message.split('\n').slice(0, 3).join(' ')}`, false); } };
await run('phone', () => phone('phone', 390, 844)); await run('small', () => phone('small', 340, 600));
await run('launcher', async () => {
  const page = await browser.newPage({ viewport: { width: 1040, height: 780 } }); page.setDefaultTimeout(8000); await page.goto(url + 'host'); await page.getByText('Open it on any phone').waitFor();
  const look = async (name) => { await page.waitForTimeout(150); const f = await faults(page); ok(`${name}${f.length ? ': ' + f.join('; ') : ''}`, !f.length); await page.screenshot({ path: path.join(out, name + '.png') }); };
  await look('launcher'); await page.getByRole('button', { name: 'Check for updates' }).click(); await page.locator('.update').waitFor(); await page.waitForTimeout(1500); console.log('     update bar says:', (await page.locator('.update p').textContent()));
  await look('launcher-update'); await page.setViewportSize({ width: 700, height: 780 }); await look('launcher-narrow');
});
ok('no page errors' + (errors.length ? ': ' + [...new Set(errors)].slice(0, 4).join(' | ') : ''), !errors.length);
await browser.close(); console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
