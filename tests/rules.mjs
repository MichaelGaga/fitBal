// Checks the rules for joints and counterbalance. Usage (from web/, with this file copied in): node rules.mjs
import { MOVES } from './src/model/moves.js';
import { bones, FLOOR, poseAt, poses, shapes } from './src/model/rig.js';
import assert from 'node:assert/strict';
import { BODY, EX, HOW, JOINTS, PHYSIO, WORKOUTS } from './src/model/data.js';
import { beeps, carryOn, clockText, pause, readClock, restFor, stretch, timed, timerFor, watchFor } from './src/model/clock.js';
import { areas, bodyColors, COLOR, HOUR, partStatus, physioFor, physioOwed, setText, stepsOf, totals, weekStats, workoutState } from './src/model/rules.js';

const now = Date.now(), set = (ex, hoursAgo, side = 'B') => ({ id: ex + hoursAgo + side, sid: 's', wk: '', ex, n: 10, side, eff: 6, kg: 0, at: now - hoursAgo * HOUR });
const workout = (id) => WORKOUTS.find((w) => w.id === id), key = (logs, part) => partStatus(logs, part, now).key;

assert.equal(BODY.length, 20);
for (const j of JOINTS) assert.ok(Object.values(EX).some((e) => e.joints[0] === j.id), `${j.id} has an exercise of its own`);
for (const e of Object.values(EX)) assert.ok(e.joints.every((j) => JOINTS.some((x) => x.id === j)), e.id);
assert.equal(Object.values(EX).filter((e) => e.joints.length && !e.gentle).length, 34);

const squat = [set('squat', 2)];
assert.deepEqual(['knee', 'ankle', 'elbow', 'wrist'].map((p) => key(squat, p)), ['red', 'red', 'none', 'none']);
assert.equal(key([set('squat', 30)], 'knee'), 'amber'); assert.equal(key([set('squat', 80)], 'knee'), 'green');
const left = bodyColors([set('lunge', 2, 'L')], now); // one side only
assert.equal(left.kneeL, COLOR.red); assert.equal(left.kneeR, COLOR.none);

const week = weekStats(squat, now); // joints are shown, but never added to the totals
assert.equal(week.gain, 20); assert.equal(week.joints.find((r) => r.part.id === 'knee').gain, 10); assert.equal(totals(squat, 'knee', 7, now).sets, 1);

const calves = [set('calfraise', 3)]; // ankles loaded, legs fresh: care, not rest
assert.deepEqual([workoutState(workout('strong'), calves, now).rank, workoutState(workout('strong'), calves, now).text], [1, 'Go easy on ankles']);
assert.equal(workoutState(workout('strong'), [set('calfraise', 30)], now).rank, 0);
assert.match(workoutState(workout('strong'), squat, now).text, /^Wait: /); assert.equal(workoutState(workout('physio'), squat, now).rank, 0);
console.log('ok   joints');

// counterbalance: every part has a gentle physio move with a how-to, and no gentle move ever loads or owes anything
for (const p of BODY) { const [ex, n] = PHYSIO[p.id]; assert.ok(EX[ex].gentle && EX[ex].physio && HOW[ex] && n > 0, p.id); }
for (const e of Object.values(EX)) if (e.gentle) assert.ok(Object.values(bodyColors([set(e.id, 1)], now)).every((c) => c === COLOR.none), `${e.id} turned a part red`);
for (const e of Object.values(EX)) if (e.physio) assert.deepEqual(physioOwed([set(e.id, 1)], now), [], `${e.id} asks for physio itself`);
const owed = (...logs) => Object.fromEntries(physioOwed(logs, now).map((o) => [o.plan.x, o.plan.side + ' ' + o.parts.join(' ')]));
assert.deepEqual(owed(), {});
for (const e of Object.values(EX)) if (!e.physio) { // whatever you do, each part and joint it works is owed, and doing the list clears it
  const list = physioOwed([set(e.id, 5)], now); assert.deepEqual(list.flatMap((o) => o.parts).sort(), [...e.parts, ...e.joints].sort(), e.id);
  assert.deepEqual(physioOwed([set(e.id, 5), ...list.map((o) => set(o.plan.x, 1, o.plan.side))], now), [], e.id);
}
assert.deepEqual(owed(set('squat', 5)), { thighstr: 'B thigh', lbstretch: 'B glute', kneelift: 'B knee', onefoot: 'B ankle' });
assert.deepEqual(owed(set('lunge', 5, 'R')), { thighstr: 'R thigh', hamstr: 'R ham', lbstretch: 'B glute', kneelift: 'R knee', onefoot: 'R ankle' }); // only the side that worked
assert.equal(owed(set('squat', 5), set('kneelift', 1, 'L')).kneelift, 'R knee'); // half done
assert.equal(owed(set('squat', 5), set('kneelift', 9)).kneelift, 'B knee'); // physio before the work does not count
assert.equal(owed(set('pushup', 5)).upback, 'B chest'); assert.equal(owed(set('row', 5)).latstr, 'B lats');
assert.ok(owed(set('squat', 6.9 * 24)).kneelift); assert.deepEqual(owed(set('squat', 7.1 * 24)), {}); // dropped after a week
assert.equal(physioFor([set('squat', 5)], 'knee', now).owed, true); assert.equal(physioFor([set('squat', 5), set('kneelift', 1)], 'knee', now).text, 'Last done 1 h ago');
assert.equal(key([set('squat', 30), set('thighstr', 1)], 'thigh'), 'amber'); // a stretch does not restart recovery
console.log('ok   counterbalance');

// areas: which get most of the work, and which are neglected
const found = (...logs) => { const a = areas(logs, now); return [a.most.map((r) => r.part.id), a.neglected.map((r) => r.part.id)]; };
assert.deepEqual(found(), [[], []]);
assert.deepEqual(found(set('squat', 5))[0], ['glute', 'thigh']); assert.deepEqual(found(set('squat', 5))[1], ['neck', 'shoulder', 'chest', 'bicep', 'tricep', 'forearm', 'core', 'traps', 'lats', 'lowback', 'hip', 'ham', 'shin', 'calf']);
const even = Object.values(EX).filter((e) => ['neck', 'curl', 'bench', 'row', 'prone', 'situp', 'lunge', 'calfraise', 'toeraise', 'legraise', 'revfly'].includes(e.id)).map((e) => set(e.id, 5));
assert.deepEqual(found(...even)[1], []); assert.ok(!found(...even)[0].includes('thigh'));
const lots = found(...even, ...Array.from({ length: 40 }, (_, i) => set('squat', 6 + i))); assert.deepEqual(lots[0], ['glute', 'thigh']); assert.ok(lots[1].includes('neck'));
const old = [...even.filter((s) => !['situp', 'legraise'].includes(s.ex)), { ...set('situp', 24 * 9), n: 90 }], core = areas(old, now).neglected.find((r) => r.part.id === 'core');
assert.equal(core.text, 'Not worked for 9 days'); assert.ok(!found(...old)[0].includes('core')); // a lot of work long ago is still neglected now
assert.equal(areas([...even, set('thighstr', 1)], now).most.length, areas(even, now).most.length); // stretches are not work
// thighs and hamstrings are two parts: squats load one, bridges the other, lunges both
const both = (ex) => ['thigh', 'ham'].map((p) => key([set(ex, 1)], p)); assert.deepEqual([both('squat'), both('bridge'), both('lunge')], [['red', 'none'], ['none', 'red'], ['red', 'red']]);
const arms = (ex) => ['bicep', 'tricep'].map((p) => key([set(ex, 1)], p)); assert.deepEqual([arms('curl'), arms('pushup'), arms('row'), arms('kbpress')], [['red', 'none'], ['none', 'red'], ['red', 'none'], ['none', 'red']]);
assert.deepEqual(owed(set('pushup', 5)).tristr, 'B tricep'); assert.deepEqual(owed(set('curl', 5)).crossback, 'B bicep');
const pair = (ex, a, b) => [a, b].map((p) => key([set(ex, 1)], p)); // the other pairs
assert.deepEqual([pair('teep', 'hip', 'glute'), pair('squat', 'hip', 'glute'), pair('toeraise', 'shin', 'calf'), pair('calfraise', 'shin', 'calf'), pair('pullup', 'traps', 'lats'), pair('blade', 'traps', 'lats')], [['red', 'none'], ['none', 'red'], ['red', 'none'], ['none', 'red'], ['none', 'red'], ['red', 'none']]);
for (const p of BODY) assert.ok(Object.values(EX).some((e) => !e.gentle && [...e.parts, ...e.joints].includes(p.id)), `${p.id} has no exercise`);
console.log('ok   areas');

// every exercise says how to do it, in at least two short steps
for (const e of Object.values(EX)) { assert.ok(HOW[e.id], `${e.id} has no how-to`); const steps = stepsOf(e.id); assert.ok(steps.length >= 2 && steps.every((s) => s.length <= 120), e.id); assert.equal(steps.join(' '), HOW[e.id]); }
assert.equal(Object.keys(HOW).length, Object.keys(EX).length);
console.log('ok   how-to for every exercise');

// every exercise has a moving picture: it loops, reaches everything it says it reaches, stays above the floor and lights up a muscle
for (const e of Object.values(EX)) {
  const move = MOVES[e.id]; assert.ok(move, `${e.id} has no moving picture`); const { total } = poses(move); assert.ok(total > .3 && total < 9, `${e.id} takes ${total} s`);
  const names = shapes(move, e.parts, 0).map((s) => s[0] + s[1]).join(); let prev = null;
  assert.ok(shapes(move, e.parts, 0).some((s) => s[1].startsWith('hot')), `${e.id} lights up nothing`);
  for (let t = 0; t < total; t += .02) {
    const now = shapes(move, e.parts, t), b = bones(move, poseAt(move, t)); assert.equal(now.map((s) => s[0] + s[1]).join(), names, e.id); assert.ok(now.every((s) => !/NaN|undefined|Infinity/.test(s[2])), e.id);
    for (const [k, limb] of Object.entries({ A: b.A, B: b.B, L: b.L, M: b.M })) { assert.ok(limb.short < 3, `${e.id} ${k} is ${limb.short.toFixed(1)} too short at ${t.toFixed(2)}`); assert.ok(limb.mid[1] < FLOOR + 1 && limb.end[1] < FLOOR + 1, `${e.id} ${k} goes under the floor at ${t.toFixed(2)}`); }
    if (prev) for (const k of ['A', 'B', 'L', 'M']) assert.ok(Math.hypot(b[k].mid[0] - prev[k].mid[0], b[k].mid[1] - prev[k].mid[1]) < 12, `${e.id} ${k} jumps at ${t.toFixed(2)}`);
    prev = b;
  }
}
assert.equal(Object.keys(MOVES).length, Object.keys(EX).length);
console.log('ok   moving picture for every exercise');

// the clocks
{
  const t0 = 1e12, at = (c, s) => { const r = readClock(c, t0 + s * 1000); return `${r.name} ${r.secs}`; };
  const hold = timerFor('plank', 'B', 30, t0); assert.deepEqual([0, 4.9, 5, 5.1, 34.9, 35, 900].map((s) => at(hold, s)), ['Get ready 5', 'Get ready 1', 'Hold 30', 'Hold 30', 'Hold 1', 'Time 30', 'Time 30']);
  const both = timerFor('hamstr', 'B', 30, t0); assert.deepEqual([6, 35.5, 41, 71].map((s) => at(both, s)), ['Left side 29', 'Swap sides 5', 'Right side 29', 'Time 30']); assert.equal(at(timerFor('hamstr', 'R', 30, t0), 6), 'Right side 29');
  assert.equal(at(timerFor('fside', 'B', 180, t0), 5), 'Go 180'); // a round is one stretch of time, whatever the side
  const did = (c, s) => timed(c, t0 + s * 1000); assert.deepEqual([did(hold, 3), did(hold, 27.4), did(hold, 60), did(both, 20), did(both, 80), did(watchFor('run', t0), 312.9), did(restFor(60, t0), 20), did(null, 1)], [null, 22, 30, null, 30, 312, null, null]);
  const p = pause(hold, t0 + 15e3); assert.equal(at(p, 500), 'Hold 20'); assert.equal(at(carryOn(p, t0 + 500e3), 501), 'Hold 19'); // a pause takes no time
  assert.equal(at(stretch(restFor(60, t0), 15, t0 + 10e3), 10), 'Rest 65'); assert.equal(at(stretch(restFor(10, t0), -15, t0 + 5e3), 5), 'Rest is over 0');
  assert.deepEqual(beeps(hold), [[2, 'tick'], [3, 'tick'], [4, 'tick'], [5, 'go'], [32, 'tick'], [33, 'tick'], [34, 'tick'], [35, 'end']]); assert.deepEqual(beeps(both).filter((b) => b[1] !== 'tick'), [[5, 'go'], [35, 'swap'], [40, 'go'], [70, 'end']]); assert.deepEqual(beeps(watchFor('run', t0)), []);
  assert.deepEqual([0, 9, 60, 312, 3600, 3725].map(clockText), ['0:00', '0:09', '1:00', '5:12', '1:00:00', '1:02:05']); assert.equal(setText({ ex: 'run', n: 5000, kg: 0, secs: 1450 }), '5 km in 24:10'); assert.equal(setText({ ex: 'pushup', n: 10, kg: 5 }), '10 reps at 5 kg');
}
console.log('ok   timer, stopwatch and rest');
