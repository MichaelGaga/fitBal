// Checks the rules for joints. Usage (from web/, with this file copied in): node rules.mjs
import assert from 'node:assert/strict';
import { BODY, EX, JOINTS, WORKOUTS } from './src/model/data.js';
import { bodyColors, COLOR, HOUR, partStatus, totals, weekStats, workoutState } from './src/model/rules.js';

const now = Date.now(), set = (ex, hoursAgo, side = 'B') => ({ id: ex + hoursAgo + side, sid: 's', wk: '', ex, n: 10, side, eff: 6, kg: 0, at: now - hoursAgo * HOUR });
const workout = (id) => WORKOUTS.find((w) => w.id === id), key = (logs, part) => partStatus(logs, part, now).key;

assert.equal(BODY.length, 15);
for (const j of JOINTS) assert.ok(Object.values(EX).some((e) => e.joints[0] === j.id), `${j.id} has an exercise of its own`);
for (const e of Object.values(EX)) assert.ok(e.joints.every((j) => JOINTS.some((x) => x.id === j)), e.id);
assert.equal(Object.values(EX).filter((e) => e.joints.length).length, 33);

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
