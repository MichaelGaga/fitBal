// MODEL: every rule in FitBal. Plain functions, no screens in here.
import { clockText } from './clock.js';
import { BODY, EX, HOW, JOINTS, LOWER, PAIR, PART, PARTS, PHYSIO, UPPER, WORKOUT, WORKOUTS } from './data.js';

export const HOUR = 3600e3;
export const DAY = 24 * HOUR;
export const COLOR = { red: '#FF4757', amber: '#FFB800', green: '#00C896', none: '#9AA5AF' };

// ---------- dates and words
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const LONG_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const weekday = (t) => (new Date(t).getDay() + 6) % 7; // 0 is Monday
export const midnight = (t, plusDays = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + plusDays).getTime(); };
export const dayText = (t) => { const d = new Date(t); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
export const longDay = (t) => { const d = new Date(t); return `${LONG_DAYS[weekday(t)]} ${d.getDate()} ${LONG_MONTHS[d.getMonth()]}`; };
export const monthName = (t) => LONG_MONTHS[new Date(t).getMonth()];
export const timeText = (t) => {
  const d = new Date(t), h = d.getHours(), m = d.getMinutes();
  return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`;
};
export const whenText = (t) => `${dayText(t)}, ${timeText(t)}`;
// used for "ready from": rounds up to the next quarter hour so it reads cleanly
const fromText = (t) => whenText(Math.ceil(t / (HOUR / 4)) * (HOUR / 4));
export const agoText = (t, now) => {
  const mins = Math.floor((now - t) / 60e3);
  if (mins < 2) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)} h ago`;
  const days = Math.round((midnight(now) - midnight(t)) / DAY);
  return days <= 1 ? 'yesterday' : `${days} days ago`;
};
export const amountText = (ex, n) => {
  const unit = EX[ex].unit;
  return unit === 'm' ? `${n / 1000} km` : unit === 'sec' ? `${n} sec` : unit === 'skips' ? `${n} skips` : n === 1 ? '1 rep' : `${n} reps`;
};
// a saved set in words: "10 reps at 20 kg", "5 km in 24:10"
export const setText = (s) => amountText(s.ex, s.n) + (s.kg ? ` at ${s.kg} kg` : '') + (s.secs ? ` in ${clockText(s.secs)}` : '');
export const sideText = (side) => (side === 'L' ? ' left' : side === 'R' ? ' right' : '');
export const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const names = (parts) => parts.map((p) => PART[p].name.toLowerCase()).join(', ');

// ---------- amounts
export const startAmount = (ex) => ({ sec: 30, m: 1000, skips: 100 }[EX[ex].unit] || 10);
export const amountStep = (ex) => ({ sec: 5, m: 100, skips: 50 }[EX[ex].unit] || 1);

// ---------- gain and tax
// Gain: reps x effort (effort 6 counts as 1). Seconds, metres and skips are scaled to feel like reps.
export const gainOf = (set) => {
  const unit = EX[set.ex].unit;
  const reps = unit === 'sec' ? set.n / 3 : unit === 'm' ? set.n / 40 : unit === 'skips' ? set.n / 10 : set.n;
  return (reps * set.eff) / 6;
};
// Tax: the part of that gain you have not recovered from yet. Gone after 72 hours.
const owed = (at, now) => Math.min(1, Math.max(0, 1 - (now - at) / (72 * HOUR)));
const onSide = (set, side) => !side || set.side === 'B' || set.side === side;
const hits = (set, part, side) => !EX[set.ex].gentle && (EX[set.ex].parts.includes(part) || EX[set.ex].joints.includes(part)) && onSide(set, side);

export function lastWorked(logs, part, side) {
  let last = 0;
  for (const s of logs) if (s.at > last && hits(s, part, side)) last = s.at;
  return last;
}
// Under 24 hours: recover. Under 72 hours: go light. After that: ready.
export function statusOf(last, now) {
  if (!last) return { key: 'none', label: 'Not worked yet', color: COLOR.none };
  const h = (now - last) / HOUR;
  return h < 24 ? { key: 'red', label: 'Recover', color: COLOR.red } : h < 72 ? { key: 'amber', label: 'Go light', color: COLOR.amber } : { key: 'green', label: 'Ready to train', color: COLOR.green };
}
export function totals(logs, part, days, now) {
  let gain = 0, tax = 0, sets = 0;
  for (const s of logs) {
    if (!hits(s, part)) continue;
    const g = gainOf(s);
    if (now - s.at <= days * DAY) { gain += g; sets++; }
    tax += g * owed(s.at, now);
  }
  return { gain: Math.round(gain), tax: Math.round(tax), sets };
}

// ---------- body map: part name (plus L or R when sided) to colour
export function bodyColors(logs, now) {
  const c = {};
  for (const p of BODY) {
    if (!p.sided) c[p.id] = statusOf(lastWorked(logs, p.id), now).color;
    else for (const side of ['L', 'R']) c[p.id + side] = statusOf(lastWorked(logs, p.id, side), now).color;
  }
  return c;
}
export function colorsFor(pick) { // pick(part) gives one colour for both sides
  const c = {};
  for (const p of BODY) if (p.sided) c[p.id + 'L'] = c[p.id + 'R'] = pick(p.id); else c[p.id] = pick(p.id);
  return c;
}
export const partStatus = (logs, part, now) => statusOf(lastWorked(logs, part), now);
export function readyText(logs, part, now) {
  const last = lastWorked(logs, part), key = statusOf(last, now).key;
  if (key === 'none') return 'Good place to start.';
  if (key === 'red') return `Light work from ${fromText(last + 24 * HOUR)}. Full from ${fromText(last + 72 * HOUR)}.`;
  return key === 'amber' ? `Full training from ${fromText(last + 72 * HOUR)}.` : 'Full training any time.';
}
export function recovered(logs, part, side, now) {
  const last = lastWorked(logs, part, side);
  return { pct: last ? Math.min(100, Math.max(0, Math.round((now - last) / (72 * HOUR) * 100))) : null, color: statusOf(last, now).color };
}
export function dailyGain(logs, part, now) {
  return Array.from({ length: 7 }, (_, i) => {
    const from = midnight(now, i - 6), to = midnight(now, i - 5);
    return { day: WEEK[weekday(from)], gain: Math.round(logs.reduce((t, s) => t + (s.at >= from && s.at < to && hits(s, part) ? gainOf(s) : 0), 0)) };
  });
}

// ---------- workouts
export function workoutState(w, logs, now) {
  if (w.kind === 'Physio') return { rank: 0, color: COLOR.green, text: 'Light work, fine any day', short: 'Fine any day' };
  const by = (key) => w.parts.filter((p) => partStatus(logs, p, now).key === key);
  const red = by('red'), amber = by('amber');
  if (red.length) return { rank: 2, color: COLOR.red, text: `Wait: ${names(red)} recovering`, short: red.length > 1 ? `${red.length} parts recovering` : `${PART[red[0]].name} recovering` };
  if (amber.length) return { rank: 1, color: COLOR.amber, text: `Go light on ${names(amber)}`, short: amber.length > 1 ? `Go light, ${amber.length} parts` : `Go light on ${names(amber)}` };
  const joints = w.joints.filter((p) => partStatus(logs, p, now).key === 'red'); // a joint loaded in the last 24 hours asks for care, not for rest
  if (joints.length) return { rank: 1, color: COLOR.amber, text: `Go easy on ${names(joints)}`, short: joints.length > 2 ? `Go easy, ${joints.length} joints` : `Go easy on ${names(joints)}` };
  return { rank: 0, color: COLOR.green, text: 'All parts ready', short: 'Ready' };
}
export const rankedWorkouts = (logs, now, keep = () => true) =>
  WORKOUTS.filter(keep).map((w) => ({ w, state: workoutState(w, logs, now) })).sort((a, b) => a.state.rank - b.state.rank);
// the exercises a session runs through, if it has a list, and what to call it
export const planOf = (s) => s.plan || (WORKOUT[s.wk] ? WORKOUT[s.wk].ex : null);
export const sessionName = (s) => (s.plan ? 'Counterbalance' : WORKOUT[s.wk] ? WORKOUT[s.wk].name : null);
export const nextUpText = (s) => { const list = s && planOf(s); return list ? `Next: ${EX[s.ex].name}${list[s.at].sets > 1 ? `, set ${s.done + 1} of ${list[s.at].sets}` : ''}` : 'Then your next set'; };
export const stepsOf = (ex) => HOW[ex].match(/[^.]+\./g).map((s) => s.trim());
export const planText = (e) => `${e.sets > 1 ? e.sets + ' x ' : ''}${amountText(e.x, e.n)}${EX[e.x].sided && e.side === 'B' ? ' each side' : sideText(e.side)}`;

// ---------- counterbalance: every part you work owes its physio move until you do it
export const physioPlan = (ex, n, side) => ({ x: ex, sets: 1, n, side: side || 'B' });
const OWED_FOR = 7 * DAY; // after a week it is dropped, or an old workout would sit there for ever
const partOwed = (logs, part, now) => { // the sides still owed, and since when
  const [ex] = PHYSIO[part], sided = PART[part].sided, sides = [], work = logs.filter((s) => !EX[s.ex].physio && now - s.at <= OWED_FOR);
  let since = 0;
  for (const side of sided || EX[ex].sided ? ['L', 'R'] : [null]) {
    const last = lastWorked(work, part, sided ? side : null);
    if (last && !logs.some((s) => s.ex === ex && s.at >= last && onSide(s, EX[ex].sided ? side : null))) { sides.push(side); since = Math.max(since, last); }
  }
  return { sides, since };
};
// One line for each move, the part that needs it most first. A move that covers several parts is only there once.
export function physioOwed(logs, now) {
  const moves = new Map();
  for (const { id } of BODY) {
    const { sides, since } = partOwed(logs, id, now), [ex, n] = PHYSIO[id];
    if (!sides.length) continue;
    const m = moves.get(ex) || { ex, n, parts: [], sides: new Set(), since: 0, tax: 0 };
    m.parts.push(id); sides.forEach((s) => m.sides.add(s)); m.since = Math.max(m.since, since); m.tax = Math.max(m.tax, totals(logs, id, 7, now).tax);
    moves.set(ex, m);
  }
  return [...moves.values()].sort((a, b) => b.tax - a.tax || b.since - a.since)
    .map(({ ex, n, parts, sides, since }) => ({ parts, since, plan: physioPlan(ex, n, EX[ex].sided && sides.size === 1 ? [...sides][0] : 'B') }));
}
export function physioFor(logs, part, now) {
  const [ex, n] = PHYSIO[part], { sides, since } = partOwed(logs, part, now), done = logs.reduce((t, s) => (s.ex === ex && s.at > t ? s.at : t), 0);
  return { plan: physioPlan(ex, n, EX[ex].sided && PART[part].sided && sides.length === 1 ? sides[0] : 'B'), owed: !!sides.length, text: sides.length ? `Owed since ${dayText(since)}` : done ? `Last done ${agoText(done, now)}` : 'Nothing owed' };
}
export const partNames = (parts, most = parts.length) => names(parts.slice(0, most)) + (parts.length > most ? ` and ${parts.length - most} more` : '');

// ---------- balance: one or two exercises that even out what was just done
export function balanceIdeas(sets) {
  const byMove = {};
  for (const s of sets) byMove[EX[s.ex].move] = (byMove[EX[s.ex].move] || 0) + gainOf(s);
  const done = new Set(sets.map((s) => s.ex)), ideas = [];
  for (const [move] of Object.entries(byMove).sort((a, b) => b[1] - a[1])) {
    for (const [ex, why] of PAIR[move]) if (ideas.length < 2 && !done.has(ex) && !ideas.some((i) => i.ex === ex)) ideas.push({ ex, why });
  }
  return ideas;
}

// ---------- programs
export function nextUp(program, logs, now) {
  const today = weekday(now), start = midnight(now);
  const trainedToday = logs.some((s) => s.at >= start);
  for (let i = trainedToday ? 1 : 0; i < 8; i++) {
    const id = program.days[(today + i) % 7];
    if (id && WORKOUT[id]) return { w: WORKOUT[id], when: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : LONG_DAYS[(today + i) % 7] };
  }
  return null;
}
// Five days made from your stats: the least worked parts first, never before they are recovered.
export function planFromStats(logs, now) {
  const last = {}, gain = {}, used = new Set(), out = [];
  for (const p of PARTS) { last[p.id] = lastWorked(logs, p.id); gain[p.id] = totals(logs, p.id, 28, now).gain; }
  const choices = WORKOUTS.filter((w) => w.kind !== 'Physio' && w.id !== 'five' && w.id !== 'morning');
  let easy = 0;
  for (let d = 1; d <= 5; d++) {
    const at = midnight(now, d) + 7 * HOUR;
    let best = null;
    for (const w of choices) {
      if (used.has(w.id)) continue;
      const ready = Math.min(...w.parts.map((p) => (last[p] ? Math.min(1, (at - last[p]) / (72 * HOUR)) : 1)));
      const work = w.parts.reduce((t, p) => t + gain[p], 0) / w.parts.length;
      if (!best || ready > best.ready + 0.01 || (Math.abs(ready - best.ready) <= 0.01 && work < best.work)) best = { w, ready, work };
    }
    if (best.ready < 0.9) { out.push({ at, w: WORKOUT[easy++ % 2 ? 'physio' : 'stretch'], easy: true }); continue; }
    used.add(best.w.id);
    for (const p of best.w.parts) last[p] = at;
    out.push({ at, w: best.w, easy: false });
  }
  return out;
}

// ---------- statistics
export function weekStats(logs, now) {
  const rowsOf = (list) => list.map((p) => ({ part: p, last: lastWorked(logs, p.id), ...totals(logs, p.id, 7, now) })), topOf = (list) => Math.max(1, ...list.map((r) => Math.max(r.gain, r.tax)));
  const rows = rowsOf(PARTS), joints = rowsOf(JOINTS); // joints are left out of the totals, or the same set would count twice
  const gain = rows.reduce((t, r) => t + r.gain, 0), tax = rows.reduce((t, r) => t + r.tax, 0);
  return { rows, joints, gain, tax, share: gain ? Math.min(100, Math.round((tax / gain) * 100)) : 0, top: topOf(rows), jointTop: topOf(joints) };
}
export const clearText = (row) => (!row.last ? 'Nothing logged' : row.tax ? `Clear ${fromText(row.last + 72 * HOUR)}` : 'All clear');
export function lastFourWeeks(logs, now) {
  return Array.from({ length: 28 }, (_, i) => {
    const from = midnight(now, i - 27), to = midnight(now, i - 26);
    const gain = logs.reduce((t, s) => t + (s.at >= from && s.at < to ? gainOf(s) : 0), 0);
    return { date: new Date(from).getDate(), at: from, level: !gain ? 0 : gain < 50 ? 1 : gain < 110 ? 2 : 3 };
  });
}
// Which areas get most of the work, and which are neglected: last 28 days, each muscle against the average one.
// Most: at least one and a half times the average. Neglected: no work for over 7 days, or under a quarter of the average.
export function areas(logs, now) {
  if (!logs.length) return { most: [], neglected: [] };
  const rows = PARTS.map((part) => ({ part, last: lastWorked(logs, part.id), gain: totals(logs, part.id, 28, now).gain })), all = rows.reduce((t, r) => t + r.gain, 0), average = all / rows.length;
  const share = (r) => { const n = Math.round(r.gain / all * 100); return n ? `${n}%` : 'Under 1%'; }, idle = (r) => now - r.last > 7 * DAY, few = (r) => idle(r) || r.gain < average / 4;
  return {
    most: rows.filter((r) => !few(r) && r.gain >= average * 1.5).sort((a, b) => b.gain - a.gain).slice(0, 3).map((r) => ({ ...r, text: `${share(r)} of your work, ${(r.gain / average).toFixed(1)} times the average area` })),
    neglected: rows.filter(few).sort((a, b) => a.last - b.last).map((r) => ({ ...r, text: !r.last ? 'Not worked yet' : idle(r) ? `Not worked for ${Math.round((midnight(now) - midnight(r.last)) / DAY)} days` : `${share(r)} of your work` })),
  };
}
export function insights(logs, now) {
  const recent = (days) => logs.filter((s) => now - s.at <= days * DAY);
  const out = [], week = recent(7), month = recent(28);
  if (!logs.length) return out;
  const side = (k) => week.filter((s) => !EX[s.ex].gentle && EX[s.ex].sided && EX[s.ex].unit === 'reps' && LOWER.includes(EX[s.ex].parts[0]) && (s.side === k || s.side === 'B')).reduce((t, s) => t + s.n, 0);
  const L = side('L'), R = side('R');
  if (Math.abs(L - R) > Math.max(L, R) * 0.15) out.push({ color: COLOR.amber, title: `${R > L ? 'Right' : 'Left'} leg is doing more`, body: `One side at a time, last 7 days: right ${R} reps, left ${L} reps.`, button: `Log ${R > L ? 'left' : 'right'} lunges`, log: ['lunge', R > L ? 'L' : 'R'] });
  const move = (m) => month.filter((s) => EX[s.ex].move === m && EX[s.ex].unit === 'reps').reduce((t, s) => t + s.n, 0);
  const push = move('push'), pull = move('pull');
  if (Math.abs(push - pull) > Math.max(push, pull) * 0.15) out.push({ color: COLOR.amber, title: pull > push ? 'More pulling than pushing' : 'More pushing than pulling', body: `Last 28 days: pull ${pull} reps, push ${push} reps.`, button: pull > push ? 'Log push ups' : 'Log rows', log: [pull > push ? 'pushup' : 'row', 'B'] });
  const { share, gain } = weekStats(logs, now);
  if (gain) out.push({ color: share > 60 ? COLOR.red : COLOR.green, title: share > 60 ? 'Tax is high this week' : 'Tax is under control', body: `You still owe ${share}% of what you gained in 7 days.`, button: 'See taxes', tab: 'taxes' });
  return out;
}

// ---------- history
export function sessions(logs) {
  const by = new Map();
  for (const s of logs) { if (!by.has(s.sid)) by.set(s.sid, []); by.get(s.sid).push(s); }
  return [...by.entries()].map(([sid, sets]) => {
    sets.sort((a, b) => a.at - b.at);
    const lines = [];
    for (const s of sets) {
      const label = `${EX[s.ex].name}${sideText(s.side)}`;
      let line = lines.find((l) => l.label === label);
      if (!line) lines.push(line = { label, items: [] });
      line.items.push(setText(s));
    }
    return {
      sid, sets, at: sets[sets.length - 1].at,
      name: WORKOUT[sets[0].wk] ? WORKOUT[sets[0].wk].name : lines.length > 1 ? (sets.every((s) => EX[s.ex].physio) ? 'Counterbalance' : 'Single sets') : EX[sets[0].ex].name,
      effort: Math.round(sets.reduce((t, s) => t + s.eff, 0) / sets.length),
      parts: [...new Set(sets.flatMap((s) => EX[s.ex].parts))],
      lines: lines.map((l) => `${l.label}: ${squash(l.items)}`),
    };
  }).sort((a, b) => b.at - a.at);
}
function squash(items) { // "10 reps, 10 reps, 8 reps" reads as "2 x 10 reps, 8 reps"
  const out = [];
  for (const i of items) { const last = out[out.length - 1]; if (last && last.i === i) last.c++; else out.push({ i, c: 1 }); }
  return out.map(({ i, c }) => (c > 1 ? `${c} x ${i}` : i)).join(', ');
}
export const inFilter = (session, filter, now) => filter === 'All' || (filter === 'This week' ? now - session.at <= 7 * DAY : session.parts.some((p) => (filter === 'Upper body' ? UPPER : LOWER).includes(p)));
