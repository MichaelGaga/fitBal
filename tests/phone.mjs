// Drives the real app, against the real FitBal program, the way a phone would (jsdom, not a browser).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export async function until(what, test, ms = 6000) { const end = Date.now() + ms; let v; while (Date.now() < end) { try { v = await test(); if (v) return v; } catch { /* not yet */ } await wait(15); } throw new Error('Timed out: ' + what); }

export async function startFitbal(bin, data, port) {
  const p = spawn(bin, ['-no-window', '-data', data, '-port', String(port)], { stdio: ['ignore', 'pipe', 'inherit'] });
  await until('FitBal to start', async () => (await fetch(`http://127.0.0.1:${port}/api/people`)).ok);
  return { port, url: `http://127.0.0.1:${port}/`, stop: () => new Promise((r) => { p.on('exit', r); p.kill('SIGKILL'); }) };
}

export function openPage(url, script, { storage, offline = () => false } = {}) {
  const errors = [];
  const dom = new JSDOM('<!doctype html><body><div id="root"></div></body>', { url, runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.fetch = (p, o) => (offline() ? Promise.reject(new TypeError('offline')) : fetch(new URL(p, url), o));
  w.close0 = w.close.bind(w); w.close = () => {};
  w.AbortController = AbortController; w.scrollTo = () => {}; w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.EventSource = class { constructor(p) { this.c = new AbortController(); fetch(new URL(p, url), { signal: this.c.signal }).then(async (r) => { for await (const _ of r.body); }).catch(() => {}); } close() { this.c.abort(); } };
  w.console.error = (...a) => errors.push(a.map(String).join(' ')); w.addEventListener('error', (e) => errors.push(String(e.error || e.message)));
  for (const [k, v] of Object.entries(storage || {})) w.localStorage.setItem(k, v);
  w.eval(fs.readFileSync(script, 'utf8'));
  const d = w.document, clean = (s) => s.replace(/\s+/g, ' ').trim();
  const page = {
    w, d, errors,
    text: () => clean(d.body.textContent),
    has: (t) => page.text().includes(t),
    button: (name, n = 0) => [...d.querySelectorAll('button')].filter((b) => clean(b.textContent) === name || b.getAttribute('aria-label') === name)[n],
    async tap(name, n = 0) { const b = await until(`button "${name}" in: ${page.text().slice(0, 160)}`, () => { const x = page.button(name, n); return x && !x.disabled && x; }); b.click(); await wait(12); },
    async see(t, ms) { await until(`"${t}" on screen, saw: ${page.text().slice(0, 300)}`, () => page.has(t), ms); },
    async type(sel, value) { const el = await until(sel, () => d.querySelector(sel)); el.focus(); await wait(5); const proto = el.tagName === 'SELECT' ? w.HTMLSelectElement : el.tagName === 'TEXTAREA' ? w.HTMLTextAreaElement : w.HTMLInputElement; Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, value); el.dispatchEvent(new w.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); await wait(10); el.blur(); await wait(10); },
    tab: (name) => page.tap(name, [...d.querySelectorAll('button')].filter((b) => clean(b.textContent) === name).length - 1),
    storage: () => Object.fromEntries(Object.keys(w.localStorage).map((k) => [k, w.localStorage.getItem(k)])),
    html: () => d.body.innerHTML, close: () => w.close0(),
  };
  return page;
}
