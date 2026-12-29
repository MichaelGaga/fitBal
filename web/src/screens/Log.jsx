import { useEffect, useState } from 'react';
import { EX, EX_GROUPS, PART } from '../model/data.js';
import { clockText } from '../model/clock.js';
import { amountStep, balanceIdeas, colorsFor, COLOR, count, partStatus, physioOwed, planOf, sessionName, setText, sideText } from '../model/rules.js';
import { PhysioRow } from './Counterbalance.jsx';
import { Figure } from '../ui/Figure.jsx';
import { Button, Card, Dot, Header, How, IconButton, Pill } from '../ui/parts.jsx';

// minus, a number you can also type, plus
function Stepper({ name, unit, value, step, min, max, onChange }) {
  const [text, setText] = useState(null); // only while typing
  const fit = (v) => Math.min(max, Math.max(min, Math.round(v * 100) / 100));
  const done = () => { const v = parseFloat(String(text).replace(',', '.')); if (text !== null && v >= 0) onChange(fit(v)); setText(null); };
  return (
    <div className="row"><div className="grow"><p className="bold">{name}</p><p className="small">{unit}</p></div>
      <IconButton icon="minus" label={`Less ${name.toLowerCase()}`} className="wide" onClick={() => onChange(fit(value - step))} />
      <input className="number" inputMode="decimal" aria-label={`${name}, ${unit}`} value={text ?? value} onFocus={(e) => { setText(String(value)); e.target.select(); }} onChange={(e) => setText(e.target.value)} onBlur={done} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} />
      <IconButton icon="plus" label={`More ${name.toLowerCase()}`} className="wide" onClick={() => onChange(fit(value + step))} />
    </div>
  );
}

export function Log({ fit }) {
  const s = fit.session;
  useEffect(() => { if (!s) fit.go('home'); }, []); // came back here after finishing
  if (!s) return <main />;
  const set = fit.clockSet, ex = EX[s.ex], plan = planOf(s), km = ex.unit === 'm', step = amountStep(s.ex), shade = s.eff >= 8 ? COLOR.red : s.eff >= 5 ? COLOR.amber : COLOR.green;
  const sub = plan ? `Exercise ${s.at + 1} of ${plan.length}${plan[s.at].sets > 1 ? `, set ${s.done + 1} of ${plan[s.at].sets}` : ''}` : 'Any exercise, any time';
  return (<>
    <Header title={sessionName(s) || 'Log a set'} sub={sub} onBack={fit.back} />
    <main>
      <Card>
        <label htmlFor="ex" className="small">Exercise</label>
        <select id="ex" className="field" value={s.ex} onChange={(e) => fit.chooseExercise(e.target.value)}>{EX_GROUPS.map((g) => <optgroup key={g.name} label={g.name}>{g.ids.map((id) => <option key={id} value={id}>{EX[id].name}</option>)}</optgroup>)}</select>
        <div className="row small" style={{ flexWrap: 'wrap', gap: '4px 12px' }}>{[...ex.parts, ...ex.joints].map((p) => <span className="row" style={{ gap: 6 }} key={p}><Dot color={partStatus(fit.logs, p, fit.now).color} size={10} />{PART[p].name}</span>)}</div>
        <How ex={s.ex} />
        {ex.sided && <div className="tabs">{[['L', 'Left'], ['B', 'Both'], ['R', 'Right']].map(([id, name]) => <Pill key={id} on={s.side === id} onClick={() => fit.setSide(id)}>{name}</Pill>)}</div>}
      </Card>
      <Card>
        <Stepper key={s.ex} name="Amount" unit={km ? 'km' : ex.unit === 'sec' ? 'seconds' : ex.unit} value={km ? s.n / 1000 : s.n} step={km ? step / 1000 : step} min={km ? 0.1 : 1} max={km ? 200 : 100000} onChange={(v) => fit.setAmount(Math.round(km ? v * 1000 : v))} />
        <Stepper name="Weight" unit="kg, optional" value={s.kg} step={2.5} min={0} max={1000} onChange={(v) => fit.adjust({ kg: v })} />
        <div className="row"><Button look="line" icon="clock" className="grow" onClick={fit.startTimer}>Timer {clockText(ex.unit === 'sec' ? s.n : set.len)}</Button><Button look="line" icon="play" className="grow" onClick={fit.startWatch}>Stopwatch</Button></div>
      </Card>
      <Card>
        <div className="row"><span className="small grow">Effort</span><span className="small bold ink">{s.eff} of 10, {s.eff >= 8 ? 'hard' : s.eff >= 5 ? 'medium' : 'easy'}</span></div>
        <div className="effort">{Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <button key={n} type="button" aria-label={`Effort ${n}`} aria-pressed={s.eff === n} style={n <= s.eff ? { background: shade } : undefined} onClick={() => fit.adjust({ eff: n })}>{n}</button>)}</div>
      </Card>
      <Button icon="check" className="large" onClick={fit.saveSet}>Save this set</Button>
      {plan && <div className="row"><Button look="line" icon="back" className="grow" disabled={s.at === 0} onClick={() => fit.jump(-1)}>Previous</Button><Button look="line" icon="next" className="grow" disabled={s.at === plan.length - 1} onClick={() => fit.jump(1)}>Skip to next</Button></div>}
      <Card>
        <h2>Clock</h2>
        {ex.unit !== 'sec' && <Stepper name="Timer" unit="seconds" value={set.len} step={15} min={5} max={7200} onChange={(v) => fit.setClockSet({ len: Math.round(v) })} />}
        <Stepper name="Rest" unit="seconds, 0 is off" value={set.rest} step={15} min={0} max={1800} onChange={(v) => fit.setClockSet({ rest: Math.round(v) })} />
        <div className="tabs"><Pill on={set.sound} onClick={() => fit.setClockSet({ sound: !set.sound })}>Beeps {set.sound ? 'on' : 'off'}</Pill><Pill on={set.awake} onClick={() => fit.setClockSet({ awake: !set.awake })}>{set.awake ? 'Keeps screen on' : 'Screen can sleep'}</Pill></div>
      </Card>
      <Card>
        <div className="row"><h2 className="grow">Done so far</h2><b>{s.sets.length}</b></div>
        {!s.sets.length && <p className="small">Nothing yet. Your saved sets show here.</p>}
        {[...s.sets].reverse().map((x) => <div className="row" key={x.id}><span className="grow">{EX[x.ex].name}<span className="small">{sideText(x.side)}</span></span><span className="note">{setText(x)}</span><IconButton icon="trash" label={`Delete this ${EX[x.ex].name} set`} onClick={() => fit.removeSet(x)} /></div>)}
      </Card>
      {s.sets.length ? <Button look="dark" onClick={fit.finish}>Finish and see what to balance</Button> : <Button look="line" onClick={fit.endSession}>Leave without logging</Button>}
    </main>
  </>);
}

export function Balance({ fit }) {
  const s = fit.session, sets = s ? s.sets : [];
  useEffect(() => { if (!sets.length) fit.go('home'); }, []);
  if (!sets.length) return <main />;
  const worked = sets.filter((x) => !EX[x.ex].physio), all = physioOwed(fit.logs, fit.now);
  const hit = [...new Set([...worked.flatMap((x) => EX[x.ex].parts), ...worked.flatMap((x) => EX[x.ex].joints)])], colors = colorsFor((p) => (hit.includes(p) ? COLOR.red : '#DDE3E8'));
  const owed = hit.length ? all.filter((o) => o.parts.some((p) => hit.includes(p))) : all, older = all.length - owed.length; // today's first, older ones have their own button
  const ideas = balanceIdeas(worked).filter((i) => !all.some((o) => o.plan.x === i.ex));
  return (<>
    <Header title={owed.length ? 'Now balance it' : 'You are balanced'} sub={`${count(sets.length, 'set')} saved`} onBack={fit.back} />
    <main>
      {hit.length > 0 && <Card className="side"><Figure width={74} colors={colors} /><Figure view="back" width={74} colors={colors} /><div className="col grow" style={{ gap: 6 }}><h2>You just worked</h2>{hit.map((p) => <div className="row note ink" key={p}><Dot color={COLOR.red} size={10} />{PART[p].name}</div>)}</div></Card>}
      {owed.length > 0 ? <>
        <Card className="list"><h2>{hit.length ? 'Physio for what you worked' : 'Physio still owed'}</h2>{owed.map((o) => <PhysioRow key={o.plan.x} fit={fit} {...o} />)}</Card>
        <Button icon="play" className="large" onClick={() => fit.startPhysio(owed.map((o) => o.plan))}>{owed.length > 1 ? `Do all ${owed.length} now` : 'Do it now'}</Button>
      </> : <Card><div className="row"><Dot color={COLOR.green} /><h2>No physio owed</h2></div><p className="note">Every part you worked has had its physio.</p></Card>}
      {older > 0 && <Button look="line" onClick={() => fit.go('counter')}>See {older} more owed from before</Button>}
      {ideas.length > 0 && <Card className="list"><h2>Next time, even out the strength</h2>{ideas.map(({ ex, why }) => <div className="item" key={ex}><div className="grow"><p className="bold">{EX[ex].name}</p><p className="small">{why}.</p><How ex={ex} /></div><Button look="line" className="tight" aria-label={`Start ${EX[ex].name}`} onClick={() => fit.startSet(ex)}>Start</Button></div>)}</Card>}
      <Button look="dark" onClick={fit.endSession}>Done for today</Button>
      <p className="small center">{all.length ? 'What is left stays on Home until you do it. ' : ''}Stop if anything hurts.</p>
    </main>
  </>);
}
