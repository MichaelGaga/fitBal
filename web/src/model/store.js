// MODEL: where your data lives. The PC keeps it; the phone keeps changes that could not be sent yet.
import { EX } from './data.js';

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { value == null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: carry on without it */ } };
export const saved = {
  me: () => read('fitbal.me', null), setMe: (v) => write('fitbal.me', v),
  waiting: (me) => read('fitbal.waiting.' + me, []), setWaiting: (me, v) => write('fitbal.waiting.' + me, v && v.length ? v : null),
  copy: (me) => read('fitbal.copy.' + me, null), setCopy: (me, v) => write('fitbal.copy.' + me, v),
  clock: (me) => read('fitbal.clock.' + me, null), setClock: (me, v) => write('fitbal.clock.' + me, v), clockSet: () => read('fitbal.clockset', {}), setClockSet: (v) => write('fitbal.clockset', v),
  session: (me) => read('fitbal.session.' + me, null), setSession: (me, v) => write('fitbal.session.' + me, v),
};

export async function call(path, body, method) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 8000); // do not wait forever for a PC that is off
  let res;
  try {
    res = await fetch(path, { signal: stop.signal, cache: 'no-store', ...(body || method ? { method: method || 'POST', headers: { 'Content-Type': 'application/json', 'X-FitBal': '1' }, body: body ? JSON.stringify(body) : undefined } : {}) });
  } finally { clearTimeout(timer); }
  if (!res.ok) { const e = new Error((await res.text()).trim() || 'Something went wrong'); e.status = res.status; throw e; }
  return res.status === 204 ? null : res.json();
}

// The same small changes are applied here at once and on the PC when it answers.
export function applyChange(me, c) {
  const drop = (list, id) => list.filter((x) => x.id !== id);
  switch (c.t) {
    case 'set.add': return { ...me, logs: [...drop(me.logs, c.set.id), c.set] };
    case 'set.del': return { ...me, logs: drop(me.logs, c.id) };
    case 'session.del': return { ...me, logs: me.logs.filter((s) => s.sid !== c.id) };
    case 'note.add': return { ...me, notes: [c.note, ...drop(me.notes, c.note.id)] };
    case 'note.del': return { ...me, notes: drop(me.notes, c.id) };
    case 'prog.save': return { ...me, progs: me.progs.some((p) => p.id === c.prog.id) ? me.progs.map((p) => (p.id === c.prog.id ? c.prog : p)) : [...me.progs, c.prog] };
    case 'prog.del': return { ...me, progs: drop(me.progs, c.id), active: me.active === c.id ? '' : me.active };
    case 'prog.use': return { ...me, active: c.id };
    default: return me;
  }
}
// a set for an exercise this version does not know is left alone on the PC and skipped here
export const tidy = (me) => ({ ...me, logs: me.logs.filter((s) => EX[s.ex]) });
