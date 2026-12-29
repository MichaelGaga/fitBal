// CONTROLLER: starts, pauses and clears the one clock that can be on at a time.
import { useCallback, useState } from 'react';
import { CLOCK_SET, carryOn, pause, restFor, stretch, timerFor, watchFor } from '../model/clock.js';
import { saved } from '../model/store.js';
import { wakeUp } from '../ui/sound.js';

export function useClock(meRef) {
  const [clock, setState] = useState(() => (meRef.current ? saved.clock(meRef.current) : null)), [clockSet, setPrefs] = useState(() => ({ ...CLOCK_SET, ...saved.clockSet() }));
  const put = useCallback((c) => { if (meRef.current) saved.setClock(meRef.current, c); setState(c); }, []);
  const begin = (c) => { wakeUp(); put(c); };
  return {
    clock, clockSet,
    loadClock: () => setState(meRef.current ? saved.clock(meRef.current) : null),
    clearClock: useCallback(() => put(null), [put]),
    startTimer: (ex, side, secs) => begin(timerFor(ex, side, secs, Date.now())), startWatch: (ex) => begin(watchFor(ex, Date.now())), startRest: () => begin(clockSet.rest ? restFor(clockSet.rest, Date.now()) : null),
    holdClock: () => begin(clock.halt == null ? pause(clock, Date.now()) : carryOn(clock, Date.now())), addRest: (secs) => begin(stretch(clock, secs, Date.now())),
    setClockSet: (more) => { const v = { ...clockSet, ...more }; saved.setClockSet(v); setPrefs(v); },
  };
}
