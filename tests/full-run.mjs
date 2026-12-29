import { createHash } from 'node:crypto'; import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
import { openPage, startFitbal, until, wait } from './phone.mjs';
const [bin, appJs, hostJs] = process.argv.slice(2);  // usage: node full-run.mjs <fitbal> <main.js> <host.js>
let bad = 0; const ok = (name, good) => { console.log(good ? 'ok  ' : 'FAIL', name); if (!good) bad++; };
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'fitbal-')), port = 5400 + Math.floor(Math.random() * 300);
let pc = await startFitbal(bin, data, port); const file = path.join(data, 'fitbal-data.json');
const onPC = (name) => JSON.parse(fs.readFileSync(file)).people.find((p) => p.name === name);
const chest = (p) => p.d.querySelectorAll('svg[role=img] g')[4];
const pages = []; const open = (o) => { const p = openPage(pc.url, appJs, o); pages.push(p); return p; };
const step = async (name, f) => { try { await f(); } catch (e) { ok(`${name}: ${e.message}`, false); } };

let a = open(), b, cut = false;
await step('join', async () => {
  await a.see('Your name'); await a.tap('Start').catch(() => {}); ok('asks for a name', a.has('Type your name first'));
  await a.type('#name', '  Alex  '); await a.tap('Start'); await a.see('Body today'); ok('joined', a.has('Alex') && a.has('Not worked20') && a.has('Nothing logged yet'));
});
await step('log a set', async () => {
  await a.tap('Log a set'); await a.tap('More amount'); await a.type('input[aria-label="Weight, kg, optional"]', '12,5'); await a.tap('Effort 9'); await a.tap('Save this set');
  await a.see('11 reps at 12.5 kg'); await until('on the PC', () => onPC('Alex').logs.length === 1);
  const s = onPC('Alex').logs[0]; ok('set reached the PC exactly', s.ex === 'pushup' && s.n === 11 && s.kg === 12.5 && s.eff === 9 && s.side === 'B' && Date.now() - s.at < 5000);
  await a.tap('Finish and see what to balance'); ok('balance ideas', a.has('Reverse fly') && a.has('Rows') && a.has('1 set saved')); ok('physio for each part worked', a.has('Now balance it') && a.has('Upper back extension20 reps. Chest.Lie on your front') && a.has('Do all 5 now') && a.has('Forearm turns10 reps each side. Elbows.')); await a.tap('Done for today');
  ok('still owed on Home', a.has('Counterbalance5 owed') && a.has('Physio for your')); ok('areas on Home', a.has('Working most: ') && a.has('Neglected: neck'));
  ok('body map changed', a.has('Recover5') && a.has('Not worked15') && a.has('Last: Push ups, just now, 1 set')); ok('chest is red', a.html().includes('fill="#FF4757"'));
});
await step('whole workout', async () => {
  await a.tab('Workouts'); await a.tap('Fight'); ok('filter', a.button('Start Fight moves: kicks') && !a.button('Start Get Strong')); await a.tap('All'); await a.tap('Start Physio'); ok('says how before it starts', a.has('How to do it') && a.has('Lie on your side, elbow under your shoulder.') && a.has('3 x 30 sec each side')); await a.tap('Start workout');
  await a.see('Exercise 1 of 8, set 1 of 3'); let n = 0; while (a.button('Save this set') && n < 30) { await a.tap('Save this set'); n++; } ok('physio is 11 sets then balance', n === 11 && a.has('Physio still owed'));
  await until('12 on PC', () => onPC('Alex').logs.length === 12); ok('sets carry the workout', onPC('Alex').logs.filter((s) => s.wk === 'physio').length === 11); await a.tap('Done for today');
  await a.tab('Workouts'); await a.tap('Start 5 sets of resistance'); await a.tap('Start workout'); await a.tap('Skip to next'); await a.see('Exercise 2 of 5'); await a.tap('Previous'); await a.type('#ex', 'run'); ok('km', a.d.querySelector('input[aria-label="Amount, km"]').value === '1');
  await a.type('input[aria-label="Amount, km"]', '5.2'); await a.tap('Save this set'); await a.see('5.2 km'); ok('extra exercise keeps the plan', a.has('Exercise 1 of 5, set 1 of 5') && a.d.querySelector('#ex').value === 'curl'); await a.tap('Delete this Run set'); await until('removed', () => onPC('Alex').logs.length === 12); ok('set deleted on PC', true);
  await a.tap('Save this set'); await a.see('set 2 of 5'); await a.tap('Finish and see what to balance'); ok('today first, older ones apart', a.has('Physio for what you worked') && a.has('Cross arm behind hold') && !a.has('Upper back extension') && a.button('See 3 more owed from before')); await a.tab('Home'); ok('can carry on', a.has('You are in the middle of') && a.has('1 set done')); await a.tap('Carry on'); await a.see('set 2 of 5'); await a.tab('Home');
});
await step('clocks', async () => {
  const c = open(); await c.see('Tap your name'); await c.type('#name', 'Clock'); await c.tap('Start'); await c.see('Body today'); await c.tap('Log a set'); await c.type('#ex', 'run'); await c.tap('Stopwatch'); await wait(1100); await c.tap('Pause'); await c.see('Paused'); await c.type('input[aria-label="Amount, km"]', '2'); await c.tap('Save 0:01');
  await c.see('2 km in 0:01'); ok('rest starts by itself', c.has('Rest') && c.button('Skip the rest')); await until('time on the PC', () => onPC('Clock').logs.length === 1 && onPC('Clock').logs[0].secs === 1); await c.tab('Home'); ok('the clock stays in sight', c.button('Skip the rest')); await c.tap('Carry on'); await c.tap('Skip the rest'); ok('rest skipped', !c.button('Skip the rest'));
  await c.type('#ex', 'plank'); await c.tap('Stopwatch'); await wait(1600); await c.tap('Pause'); await c.tap('Save 0:02'); await c.see('2 sec'); await until('hold on the PC', () => { const s = onPC('Clock').logs[1]; return s && s.n === 2 && !s.secs; }); ok('a hold saves the seconds held', true); ok('the plan for the next one is unchanged', c.button('Timer 0:30')); await c.type('input[aria-label="Amount, seconds"]', '2'); await c.tap('Timer 0:02'); await c.see('Get ready'); const kept = c.storage(); c.close(); const d = open({ storage: kept }); await d.see('Get ready'); ok('still counting after a reload', true); await d.see('Time', 9000); ok('says when time is up', d.button('Save 0:02') || d.button('Back to the set')); await d.tap('Clear the clock'); d.close();
  await fetch(pc.url + 'api/people'); const id = onPC('Clock').id; ok('made-up time is dropped', (await fetch(pc.url + 'api/changes', { method: 'POST', headers: { 'X-FitBal': '1' }, body: JSON.stringify({ me: id, changes: [{ t: 'set.add', set: { id: 'odd', sid: 'odd', wk: '', ex: 'run', n: 5, side: 'B', eff: 5, kg: 0, at: Date.now(), secs: -5 } }] }) })).ok && !onPC('Clock').logs.find((s) => s.id === 'odd').secs);
});
await step('second phone', async () => {
  b = open({ offline: () => cut }); await b.see('Tap your name'); ok('sees Alex in the list', b.button('Alex')); await b.type('#name', 'alex'); await b.tap('Start'); await b.see('That name is taken'); await b.type('#name', 'Tari <b>'); await b.tap('Start'); await b.see('Body today');
  ok('own empty body map', b.has('Not worked20') && b.has('Tari <b>')); const raw = await (await fetch(pc.url + 'api/me?id=' + onPC('Tari <b>').id)).text(); ok("cannot see Alex's workouts", !raw.includes('pushup') && raw.includes('Alex'));
});
await step('programs shared between phones', async () => {
  await a.tab('Programs'); await a.tap('Create a program'); ok('needs one workout', a.button('Pick at least one workout').disabled); await a.type('#pname', 'Alex special'); await a.tap('Get Strong'); await a.tap('Rest'); await a.tap('Road work'); await a.tap('Save program');
  await a.see('Alex special'); ok('now on it', a.has('You are on this one')); await a.tap('Share'); await until('shared', () => onPC('Alex').progs[0].shared); await b.sync; b.d.dispatchEvent(new b.w.Event('visibilitychange'));
  await b.tab('Programs'); await b.tap('Community'); await b.see('Alex special'); ok('says who', b.has('by Alex')); await b.tap('Add to Mine'); await b.see('Added to Mine'); await until('copied', () => onPC('Tari <b>').progs.length === 1); ok('copy is not shared on', !onPC('Tari <b>').progs[0].shared);
  await a.tap('Change'); await a.type('#pname', 'Renamed'); await a.tap('Save program'); await a.see('Renamed'); ok('still one program', onPC('Alex').progs.length === 1 || (await wait(200), onPC('Alex').progs.length === 1)); await a.tap('Delete'); ok('asks first', a.has('Delete this program?')); await a.tap('Delete'); await until('gone', () => onPC('Alex').progs.length === 0); ok('back to a starter', a.has('Strength and balance'));
  await b.tap('From my stats'); ok('first week for a new person', b.has('first week that covers')); await b.tap('Use this week'); await b.see('Built from my stats'); ok('uses it', onPC('Tari <b>') && b.has('You are on this one'));
});
await step('statistics and notes', async () => {
  await a.tab('Statistics'); ok('gain and tax', /Gain: work you put in\d+Tax: recovery still owed[1-9]/.test(a.text())); await a.tap('Taxes'); ok('taxes', a.has('Clear ')); await a.tap('Insights'); ok('insights', a.has('Tax is high this week')); ok('areas', a.has('Working most') && a.has('NeglectedNeckNot worked yetWorkouts') && a.has('CalvesNot worked yetWorkouts')); await a.tap('Workouts for calves'); await a.see('Workouts that hit it'); await a.tap('Back'); await a.see('Neglected'); await a.tap('Notes'); await a.type('#note', 'Line one\nDécor & <script>'); await a.tap('Save note'); await until('note', () => onPC('Alex').notes.length === 1); ok('note kept as typed', onPC('Alex').notes[0].text === 'Line one\nDécor & <script>' && !a.d.querySelector('main script'));
  await a.tap('Delete note'); await until('note gone', () => onPC('Alex').notes.length === 0); await b.tab('Statistics'); await b.tap('Insights'); ok('empty insights', b.has('Nothing to compare yet'));
});
await step('joints', async () => { // their own list, stats and workouts
  await a.tab('Body'); ok('muscles and joints are listed', a.has('Muscles') && a.has('Joints') && ['Elbows', 'Wrists', 'Knees', 'Ankles'].every((n) => a.button(n)));
  await a.tap('Knees'); await a.tap('See stats'); ok('knees have two sides', a.has('Left') && a.has('Right')); await a.tap('Workouts'); await a.see('Workouts that load them'); ok('squat workouts load knees', a.has('Get Strong') && !a.has('Pull ups 100'));
  await a.tab('Statistics'); await a.see('Load on joints'); await a.tap('Taxes'); await a.see('Tax by joint');
});
await step('counterbalance', async () => { // work a part, owe its physio, do it, owe nothing
  await b.tab('Home'); ok('nothing owed yet', b.has('Nothing owed.') && !b.button('Do my physio')); await b.tap('Log a set'); await b.type('#ex', 'lunge'); await b.tap('Right'); await b.tap('Save this set'); await b.tap('Finish and see what to balance');
  ok('right side only', b.has('Straight leg raise10 reps right. Knees.')); await b.tap('Start Straight leg raise'); ok('says how', b.has('Lift the straight leg') && b.has('Exercise 1 of 1')); await b.tap('Save this set'); await b.see('Physio still owed'); ok('knees cleared', !b.has('Straight leg raise') && b.has('Do all 4 now')); await b.tap('Done for today');
  await b.tap('Do my physio'); await b.see('You owe'); ok('explains before it starts', b.has('Stand and hold on to something.')); ok('every part listed', ['Neck', 'Knees', 'Wrists', 'Ankles'].every((n) => b.has(n))); await b.tab('Body'); await b.tap('Ankles'); ok('body map offers it', b.has('Physio for ankles') && b.has('Owed since')); await b.tab('Home');
  await b.tap('Do my physio'); await b.tap('Do all 4 now'); await b.see('Exercise 1 of 4'); await b.tab('Home'); ok('can carry on with it', b.has('You are in the middle ofCounterbalance')); await b.tap('Carry on'); for (let i = 0; i < 4; i++) await b.tap('Save this set'); await b.see('You are balanced'); await b.tap('Done for today');
  ok('nothing owed after it', b.has('Nothing owed.') && b.has('Not worked')); ok('physio did not load anything', b.has('Recover5')); await b.tap('History'); ok('history names it', b.has('Counterbalance')); for (const n of ['Counterbalance', 'Straight leg raise', 'Lunges']) await b.tap(`Delete ${n}`); await until('cleared', () => onPC('Tari <b>').logs.length === 0);
});
await step('highlight', async () => { // only the muscle you tap, unless the other view shows the same one
  await a.tab('Body'); const fig = (v) => a.d.querySelector(`svg[aria-label^="Body, ${v} view"]`), lit = () => ['front', 'back'].map((v) => fig(v).querySelectorAll('path[stroke="#16191D"]').length);
  const press = async (v, d) => { [...fig(v).querySelectorAll('path')].find((p) => p.getAttribute('d').startsWith(d) && p.style.cursor === 'pointer').dispatchEvent(new a.w.MouseEvent('click', { bubbles: true })); await wait(12); return lit(); };
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  ok('thighs only', same(await press('front', 'M73 189'), [4, 0]) && a.has('Physio for thighs')); ok('hamstrings only', same(await press('back', 'M71 208'), [0, 4]) && a.has('Physio for hamstrings') && a.has('Hamstring stretch'));
  ok('biceps, triceps, shins and glutes too', same(await press('front', 'M58 103'), [2, 0]) && same(await press('back', 'M58 103'), [0, 2]) && same(await press('front', 'M73 301'), [4, 0]) && same(await press('back', 'M98.5 182'), [0, 2]));
  ok('core and shoulders on both', same(await press('front', 'M87 113'), [10, 2]) && same(await press('front', 'M83 66'), [2, 2])); await a.tap('Core'); ok('the name lights up all of it', same(lit(), [10, 2]) && ['Hips', 'Glutes', 'Shins', 'Calves', 'Traps', 'Lats'].every((n) => a.button(n)));
});
await step('body map', async () => { await a.tab('Body'); for (const [n, t] of [['Neck', 'Nothing logged yet'], ['Chest', 'Last worked'], ['Lower back', 'Light work from']]) { await a.tap(n); await a.see(t); } await a.tap('See stats'); ok('part stats', a.has('Recovered') && a.has('Sets, 7 days')); await a.tap('Workouts'); ok('part workouts', a.has('Workouts that hit it')); await a.tap('Back'); await wait(60); ok('Back works', a.has('Body map')); });
await step('history', async () => { await a.tab('Home'); await a.tap('History'); ok('sessions', a.has('3 sessions') && a.has('Bird dog plank: 3 x 30 sec')); await a.tap('Delete Physio'); await a.see('Physio deleted'); await until('gone', () => onPC('Alex').logs.length === 2); await a.tap('Undo'); await until('back', () => onPC('Alex').logs.length === 13); ok('undo brings all sets back', a.has('Bird dog plank: 3 x 30 sec')); });
await step('phone loses the PC', async () => {
  cut = true; await b.tab('Home'); await b.tap('Log a set'); await b.tap('Save this set'); await b.see('kept on this phone'); await b.tap('Save this set'); ok('still counts', b.has('Done so far2')); ok('PC has none', onPC('Tari <b>').logs.length === 0);
  const kept = b.storage(); b.close(); await wait(30); b = open({ storage: kept, offline: () => cut }); await b.see('Body today'); ok('opened again while offline, sets kept', b.has('You are in the middle of') && b.has('Recover5'));
  cut = false; b.w.dispatchEvent(new b.w.Event('online')); await until('sent', () => onPC('Tari <b>').logs.length === 2); await wait(50); ok('both sent once, warning gone', onPC('Tari <b>').logs.length === 2 && !b.has('Can’t reach your PC'));
});
await step('PC restarts', async () => { await pc.stop(); pc = await startFitbal(bin, data, port); await a.tab('Home'); a.d.dispatchEvent(new a.w.Event('visibilitychange')); await wait(200); ok('everything still there', onPC('Alex').logs.length === 13 && a.has('Recover')); });
await step('two phones at once', async () => { const id = onPC('Alex').id, set = (i, k) => ({ t: 'set.add', set: { id: `s${k}-${i}`, sid: 'many' + k, wk: '', ex: 'squat', n: 5, side: 'B', eff: 5, kg: 0, at: Date.now() } }); await Promise.all(Array.from({ length: 8 }, (_, k) => (async () => { for (let i = 0; i < 25; i++) await fetch(pc.url + 'api/changes', { method: 'POST', headers: { 'X-FitBal': '1' }, body: JSON.stringify({ me: id, changes: [set(i, k)] }) }); })())); ok('200 sets from 8 phones, none lost', onPC('Alex').logs.length === 213); });
await step('updates', async () => { // the tested FitBal asks this stand-in instead of GitHub
  const setup = Buffer.from('#!/bin/sh\necho "$@" > "$0.ran"\n'), sum = createHash('sha256').update(setup).digest('hex'), was = JSON.parse(await (await fetch(pc.url + 'api/host/info')).text()).version, temp = () => fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith('FitBal-update-'));
  let title = `FitBal ${was} - built today`, digest = sum; const before = temp(); let asked = 0;
  const github = http.createServer((q, r) => { if (q.url === '/release.json') { asked++; r.end(JSON.stringify({ name: title, assets: [{ name: 'FitBal-Setup.exe', size: setup.length, digest: 'sha256:' + digest, browser_download_url: 'http://127.0.0.1:5399/FitBal-Setup.exe' }] })); } else r.end(setup); });
  const h = openPage(pc.url + 'host', hostJs); pages.push(h); await h.see('Version ' + was);
  await h.tap('Check for updates'); await h.see('Could not look for updates'); ok('says when it cannot look', h.button('Try again'));
  await new Promise((r) => github.listen(5399, '127.0.0.1', r));
  await h.tap('Try again'); await h.see(`You have the newest FitBal (${was})`); await h.tap('Close'); await until('bar goes away', () => !h.has('newest FitBal'));
  title = 'FitBal 99.0.0 - built today'; digest = 'f'.repeat(64); await h.tap('Check for updates'); await h.see(`FitBal 99.0.0 is ready. You have ${was}.`); await h.tap('Later'); await until('Later puts it away', () => !h.has('99.0.0'));
  await h.tap('Check for updates'); await h.see('99.0.0 is ready'); await h.tap('Update now'); await h.see('did not finish, and nothing has changed'); ok('a changed download is refused', temp().length === before.length && (await fetch(pc.url)).ok);
  if (process.platform !== 'win32') { // tests/update.ps1 does the real thing on Windows
    digest = sum; await h.tap('Later'); await h.tap('Check for updates'); await h.see('99.0.0 is ready'); await h.tap('Update now'); await h.see('Updating FitBal'); await until('it closed', () => fetch(pc.url).then(() => false, () => true));
    const dir = path.join(os.tmpdir(), temp().find((f) => !before.includes(f))), ran = await until('setup ran', () => fs.readFileSync(path.join(dir, 'FitBal-Setup.exe.ran'), 'utf8').trim()); ok('closed, then ran the setup', ran === '/S /UPDATE'); fs.rmSync(path.join(dir, 'FitBal-Setup.exe.ran'));
    pc = await startFitbal(bin, data, port); await until('tidied', () => !fs.existsSync(dir)); ok('workouts kept', onPC('Alex').logs.length === 213);
  }
  await new Promise((r) => { github.close(r); github.closeAllConnections(); }); ok('asked only when told to', asked >= 3);
});
await step('launcher window', async () => {
  const h = openPage(pc.url + 'host', hostJs); pages.push(h); await h.see('Open it on any phone'); ok('link shown', /http:\/\/\d+\.\d+\.\d+\.\d+:\d+/.test(h.text())); ok('people listed', h.has('Alex') && h.has('213 sets')); const png = Buffer.from(await (await fetch(pc.url + 'api/host/qr')).arrayBuffer()); ok('QR picture', png.slice(1, 4).toString() === 'PNG'); 
  await h.tap('Remove Tari <b>'); ok('asks first', h.has('for good?')); await h.tap('Delete'); await until('removed', () => !onPC('Tari <b>')); b.d.dispatchEvent(new b.w.Event('visibilitychange')); await b.see('Tap your name'); ok('removed phone goes back to names', !b.storage()['fitbal.me']);
  await h.tap('Turn sharing off'); await h.see('Phone sharing is off'); await h.tap('Turn sharing on'); await h.see('On. Phones');  await h.tap('Close FitBal'); await h.see('FitBal is closed'); await wait(700); ok('really stopped', await fetch(pc.url).then(() => false, () => true));
});
for (const p of pages) if (p.errors.length) ok('page errors: ' + [...new Set(p.errors)].slice(0, 3).join(' | '), false);
console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
