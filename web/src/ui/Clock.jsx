// The clock that is on: big enough to read from the floor, and in sight on every page until it is over.
import { useEffect, useRef, useState } from 'react';
import { EX } from '../model/data.js';
import { nextUpText } from '../model/rules.js';
import { clockText, readClock, timed } from '../model/clock.js';
import { buzz, hush, plan, stayOn } from './sound.js';
import { Button, IconButton } from './parts.jsx';

export function Clock({ fit }) {
  const { clock, clockSet, clearClock } = fit, [now, setNow] = useState(Date.now), before = useRef(null), on = !!clock && clock.halt == null;
  useEffect(() => { // the seconds
    if (!on) return undefined;
    const tick = () => setNow(Date.now()), timer = setInterval(tick, 100); tick(); document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [clock, on]);
  useEffect(() => { if (clockSet.sound) plan(clock, Date.now()); else hush(); return hush; }, [clock, clockSet.sound]);
  const at = clock && readClock(clock, clock.halt == null ? Math.max(now, clock.at) : now), done = !!at && at.done, over = done && clock.kind === 'rest' && at.since > 8;
  useEffect(() => { stayOn(on && !done && clock.kind !== 'watch' && clockSet.awake); }, [clock, on, done, clockSet.awake]);
  useEffect(() => () => stayOn(false), []);
  const stage = clock ? `${clock.at + (clock.halt || 0)} ${at.i}` : null;
  useEffect(() => { const was = before.current; before.current = clock ? { clock, i: at.i } : null; if (was && clock && was.clock === clock && at.i > was.i && !(at.since > 2)) buzz(done); }, [stage, clock]);
  useEffect(() => { if (over) clearClock(); }, [over]);
  if (!clock || over) return null;
  const rest = clock.kind === 'rest', logging = fit.screen.name === 'log', took = timed(clock, now), sub = rest ? nextUpText(fit.session) : EX[clock.ex].name;
  return (
    <section className={`clock ${rest ? 'rest' : ''} ${done ? 'over' : at.work ? 'work' : ''}`} aria-label={rest ? 'Rest timer' : clock.kind === 'watch' ? 'Stopwatch' : 'Timer'}>
      <div className="row"><div className="grow"><p className="bold" role="status">{on || done ? at.name : 'Paused'}</p><p className="on">{sub}</p></div><b className={`digits ${at.secs >= 3600 ? 'hours' : ''}`} role="timer">{clockText(at.secs)}</b><IconButton icon="close" label={rest ? 'Skip the rest' : 'Clear the clock'} className="onDark" onClick={clearClock} /></div>
      {rest ? !done && <div className="row"><Button look="ondark" className="grow" onClick={() => fit.addRest(-15)}>15 sec less</Button><Button look="ondark" className="grow" onClick={() => fit.addRest(15)}>15 sec more</Button></div>
        : <div className="row">{!done && <Button look="ondark" icon={on ? 'pause' : 'play'} className="grow" onClick={fit.holdClock}>{on ? 'Pause' : 'Go on'}</Button>}
          {logging ? <Button icon="check" className="grow" onClick={fit.saveSet}>{took ? `Save ${clockText(took)}` : 'Save the set'}</Button> : <Button className="grow" onClick={() => fit.go('log')}>Back to the set</Button>}</div>}
    </section>
  );
}
