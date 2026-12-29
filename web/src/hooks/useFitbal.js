// CONTROLLER: takes a tap from a screen, changes the data, and hands the screens what to show.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EX, STARTER_PROGRAMS, WORKOUT } from '../model/data.js';
import { timed } from '../model/clock.js';
import { planOf, startAmount } from '../model/rules.js';
import { applyChange, call, newId, saved, tidy } from '../model/store.js';
import { useClock } from './useClock.js';

export function useFitbal() {
  const [meId, setMeId] = useState(saved.me);
  const [people, setPeople] = useState(null);
  const [server, setServer] = useState(() => (meId ? saved.copy(meId) : null)); // what the PC last said
  const [waiting, setWaiting] = useState(() => (meId ? saved.waiting(meId) : [])); // changes not on the PC yet
  const [online, setOnline] = useState(true);
  const [off, setOff] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [screen, setScreen] = useState({ name: 'home' });
  const [session, setSessionState] = useState(() => (meId ? saved.session(meId) : null));
  const waitingRef = useRef(waiting), meRef = useRef(meId), busy = useRef(false), failed = useRef(false);

  const { loadClock, clearClock, startTimer, startWatch, startRest, ...clocks } = useClock(meRef), { clock } = clocks;

  const keepWaiting = (list) => { waitingRef.current = list; saved.setWaiting(meRef.current, list); setWaiting(list); };
  const setSession = useCallback((v) => { saved.setSession(meRef.current, v); setSessionState(v); }, []);

  // ---------- talking to the PC
  const sync = useCallback(async () => {
    const id = meRef.current;
    if (busy.current) return;
    busy.current = true;
    failed.current = false;
    try {
      if (!id) { const r = await call('/api/people'); setPeople(r.people); setOnline(true); setOff(false); return; }
      let sent = waitingRef.current.slice(0, 200);
      let state = await (sent.length ? call('/api/changes', { me: id, changes: sent }) : call('/api/me?id=' + encodeURIComponent(id)));
      if (meRef.current !== id) return;
      if (sent.length) keepWaiting(waitingRef.current.slice(sent.length));
      saved.setCopy(id, state); setServer(state); setPeople(state.people); setOnline(true); setOff(false);
    } catch (e) {
      failed.current = true;
      if (e.status === 404 && meRef.current === id && id) { // this person was removed on the PC
        saved.setMe(null); saved.setCopy(id, null); saved.setWaiting(id, null); saved.setSession(id, null); saved.setClock(id, null);
        meRef.current = null; loadClock(); setMeId(null); setServer(null); keepWaitingClear(); setSessionState(null);
      } else { setOnline(false); setOff(e.status === 503); }
    } finally {
      busy.current = false;
      if (meRef.current && meRef.current === id && waitingRef.current.length && !failed.current) setTimeout(sync, 0);
    }
  }, []);
  const keepWaitingClear = () => { waitingRef.current = []; setWaiting([]); };

  useEffect(() => {
    sync();
    const wake = () => { if (!document.hidden) { setNow(Date.now()); sync(); } };
    const timer = setInterval(wake, 15000);
    document.addEventListener('visibilitychange', wake); window.addEventListener('online', wake);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); };
  }, [sync, meId]);

  const change = useCallback((...changes) => { setNow(Date.now()); keepWaiting([...waitingRef.current, ...changes]); sync(); }, [sync]);

  // ---------- what the screens read
  const me = useMemo(() => (server && meId ? tidy(waiting.reduce(applyChange, { logs: server.logs, notes: server.notes, progs: server.progs, active: server.active, name: server.name })) : null), [server, waiting, meId]);
  const programs = useMemo(() => [...STARTER_PROGRAMS.map((p) => ({ ...p, starter: true })), ...(me ? me.progs : [])], [me]);

  // ---------- moving around (the phone's own Back button works too)
  const go = useCallback((name, more) => { const next = { name, ...more }; history.pushState(next, ''); setScreen(next); window.scrollTo(0, 0); }, []);
  const swap = useCallback((more) => setScreen((s) => { const next = { ...s, ...more }; history.replaceState(next, ''); return next; }), []);
  const back = useCallback(() => { if (history.state && history.state.name && history.length > 1) history.back(); else go('home'); }, [go]);
  useEffect(() => {
    history.replaceState({ name: 'home', first: true }, '');
    const pop = (e) => { setScreen(e.state && e.state.name ? e.state : { name: 'home' }); window.scrollTo(0, 0); };
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, []);

  // ---------- people
  const enter = (person) => {
    saved.setMe(person.id); meRef.current = person.id; busy.current = false;
    waitingRef.current = saved.waiting(person.id); setWaiting(waitingRef.current);
    setServer(saved.copy(person.id)); setSessionState(saved.session(person.id)); loadClock(); setMeId(person.id); go('home');
  };
  const join = async (name) => enter(await call('/api/people', { name }));
  const leave = () => { saved.setMe(null); meRef.current = null; loadClock(); busy.current = false; setMeId(null); setServer(null); keepWaitingClear(); setSessionState(null); };

  // ---------- logging
  const pose = (e) => ({ ex: e.x, n: e.n, side: EX[e.x].sided ? e.side : 'B' });
  const startPlan = (list, more) => { clearClock(); setSession({ sid: newId(), wk: '', at: 0, done: 0, kg: 0, eff: 6, sets: [], ...pose(list[0]), ...more }); go('log'); };
  const startWorkout = (id) => startPlan(WORKOUT[id].ex, { wk: id });
  const startPhysio = (list) => startPlan(list, { plan: list, eff: 3 });
  const startSet = (ex, side) => { clearClock(); setSession({ sid: newId(), wk: '', at: 0, done: 0, kg: 0, eff: 6, sets: [], ex, n: startAmount(ex), side: side || 'B' }); go('log'); };
  const adjust = (more) => setSession({ ...session, ...more });
  const dropTiming = () => { if (clock && clock.kind !== 'rest') clearClock(); }; // what it timed is not what you are logging any more
  const setAmount = (n) => { if (EX[session.ex].unit === 'sec') dropTiming(); adjust({ n }); };
  const setSide = (side) => { dropTiming(); adjust({ side }); };
  const chooseExercise = (ex) => { dropTiming(); adjust({ ex, n: startAmount(ex), side: 'B', kg: 0 }); };
  const jump = (step) => { dropTiming(); const list = planOf(session), at = Math.max(0, Math.min(list.length - 1, session.at + step)); adjust({ at, done: 0, kg: 0, ...pose(list[at]) }); };
  const saveSet = () => {
    const s = session, at = Date.now(), secs = clock && clock.ex === s.ex ? timed(clock, at) : null, hold = EX[s.ex].unit === 'sec';
    const set = { id: newId(), sid: s.sid, wk: s.wk, ex: s.ex, n: (hold && secs) || s.n, side: s.side, eff: s.eff, kg: s.kg, at, ...(secs && !hold ? { secs } : {}) };
    change({ t: 'set.add', set });
    let next = { ...s, sets: [...s.sets, set] };
    const list = planOf(s);
    if (list) {
      const plan = list[s.at];
      if (plan.x === s.ex) next.done = s.done + 1; // an extra exercise does not count towards the plan
      if (next.done >= plan.sets) {
        if (s.at === list.length - 1) { setSession(next); clearClock(); go('balance'); return; }
        next = { ...next, at: s.at + 1, done: 0, kg: 0, ...pose(list[s.at + 1]) };
      } else if (plan.x !== s.ex) next = { ...next, ...pose(plan) };
    }
    setSession(next); if (EX[s.ex].physio) clearClock(); else startRest(); // physio moves need no rest
  };
  const removeSet = (set) => { change({ t: 'set.del', id: set.id }); setSession({ ...session, sets: session.sets.filter((x) => x.id !== set.id) }); };
  const finish = () => { clearClock(); go('balance'); };
  const endSession = () => { clearClock(); setSession(null); go('home'); };

  // ---------- everything else you can change
  const deleteSession = (s) => change({ t: 'session.del', id: s.sid });
  const restoreSession = (s) => change(...s.sets.map((set) => ({ t: 'set.add', set })));
  const addNote = (text) => change({ t: 'note.add', note: { id: newId(), at: Date.now(), text } });
  const deleteNote = (n) => change({ t: 'note.del', id: n.id });
  const saveProgram = ({ starter, by, ...prog }, use) => { const p = { note: '', shared: false, ...prog, id: prog.id || newId() }; change({ t: 'prog.save', prog: p }, ...(use ? [{ t: 'prog.use', id: p.id }] : [])); return p; };
  const deleteProgram = (p) => change({ t: 'prog.del', id: p.id });
  const useProgram = (p) => change({ t: 'prog.use', id: p.id });

  return {
    ready: !!me, meId, me, people, online, off, waitingCount: waiting.length, now, screen, go, swap, back, join, enter, leave, sync,
    logs: me ? me.logs : [], notes: me ? me.notes : [], programs, active: programs.find((p) => p.id === (me && me.active)) || programs[0], shared: server ? server.shared : [],
    ...clocks, clearClock, startTimer: () => startTimer(session.ex, session.side, EX[session.ex].unit === 'sec' ? session.n : clocks.clockSet.len), startWatch: () => startWatch(session.ex),
    session, startWorkout, startPhysio, startSet, adjust, setAmount, setSide, chooseExercise, jump, saveSet, removeSet, finish, endSession,
    deleteSession, restoreSession, addNote, deleteNote, saveProgram, deleteProgram, useProgram,
  };
}
