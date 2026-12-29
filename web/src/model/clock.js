// MODEL: the timer, the stopwatch and the rest between sets. A clock only remembers when it began, so it stays right when the phone sleeps.
import { EX } from './data.js';

const READY = 5, SWAP = 5; // seconds to get into place, and to change sides
export const CLOCK_SET = { len: 60, rest: 60, sound: true, awake: true };
export const clockText = (secs) => { const s = Math.max(0, Math.round(secs)), h = Math.floor(s / 3600), two = (n) => String(n).padStart(2, '0'); return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`; };

// a stage is { name, secs, work }
export const timerFor = (ex, side, secs, at) => ({
  kind: 'timer', ex, at, halt: null, len: secs,
  stages: [{ name: 'Get ready', secs: READY }, ...(EX[ex].unit === 'sec' && EX[ex].sided
    ? side === 'B' ? [{ name: 'Left side', secs, work: true }, { name: 'Swap sides', secs: SWAP }, { name: 'Right side', secs, work: true }] : [{ name: side === 'L' ? 'Left side' : 'Right side', secs, work: true }]
    : [{ name: EX[ex].unit === 'sec' ? 'Hold' : 'Go', secs, work: true }])],
});
export const watchFor = (ex, at) => ({ kind: 'watch', ex, at, halt: null, stages: [] });
export const restFor = (secs, at) => ({ kind: 'rest', at, halt: null, len: secs, stages: [{ name: 'Rest', secs }] });

export const spent = (c, now) => Math.max(0, (c.halt ?? now - c.at) / 1000);
export const pause = (c, now) => ({ ...c, halt: Math.max(0, now - c.at) });
export const carryOn = (c, now) => ({ ...c, at: now - c.halt, halt: null });
export const stretch = (c, secs, now) => { const s = Math.max(Math.ceil(spent(c, now)), c.stages[0].secs + secs); return { ...c, stages: [{ ...c.stages[0], secs: s }] }; }; // more or less rest

// what to show right now
export function readClock(c, now) {
  let t = spent(c, now);
  if (c.kind === 'watch') return { name: 'Stopwatch', secs: Math.floor(t), work: true, i: 0, done: false };
  for (let i = 0; i < c.stages.length; i++) { const s = c.stages[i]; if (t < s.secs) return { name: s.name, secs: Math.ceil(s.secs - t), work: !!s.work, i, done: false }; t -= s.secs; }
  return { name: c.kind === 'rest' ? 'Rest is over' : 'Time', secs: c.kind === 'rest' ? 0 : c.len, work: false, i: c.stages.length, done: true, since: t };
}
// the seconds to save with the set, or null when the clock has nothing to say
export function timed(c, now) {
  if (!c || c.kind === 'rest') return null;
  const t = spent(c, now); if (c.kind === 'watch') return Math.max(1, Math.floor(t));
  if (readClock(c, now).done) return c.len;
  const work = c.stages.filter((s) => s.work), did = Math.floor(t - READY); return work.length === 1 && did > 0 ? did : null; // stopped halfway through two sides: keep the amount as it is
}
// when to beep, in seconds from the start: 3, 2, 1, then a longer sound for go, swap or the end
export function beeps(c) {
  const out = []; let t = 0;
  c.stages.forEach((s, i) => { t += s.secs; for (const n of [3, 2, 1]) if (s.secs > n) out.push([t - n, 'tick']); out.push([t, i === c.stages.length - 1 ? 'end' : c.stages[i + 1].work ? 'go' : 'swap']); });
  return out;
}
