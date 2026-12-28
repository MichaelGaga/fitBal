import { EX, PART, WORKOUT } from '../model/data.js';
import { colorsFor, dayText, partStatus, planText, rankedWorkouts, workoutState } from '../model/rules.js';
import { Figure } from '../ui/Figure.jsx';
import { Button, Card, Dot, Header, Pill } from '../ui/parts.jsx';

export function WorkoutRow({ fit, w, state }) {
  const open = () => fit.go('workout', { id: w.id });
  return (
    <div className="item"><Dot color={state.color} />
      <button type="button" className="plainbtn grow" onClick={open}><span className="bold" style={{ display: 'block', lineHeight: 1.25 }}>{w.name}</span><span className="small">{state.short}</span></button>
      <Button look="line" className="tight" aria-label={`Details of ${w.name}`} onClick={open}>Details</Button><Button className="tight" aria-label={`Start ${w.name}`} onClick={() => fit.startWorkout(w.id)}>Start</Button>
    </div>
  );
}

const FILTERS = ['All', 'Ready now', 'Strength', 'Fight', 'Cardio', 'Physio'];
export function Workouts({ fit }) {
  const filter = fit.screen.filter || 'All';
  const rows = rankedWorkouts(fit.logs, fit.now).filter(({ w, state }) => filter === 'All' || (filter === 'Ready now' ? state.rank === 0 : w.kind === filter));
  return (<>
    <Header title="Workouts" sub="Your 14, ready ones first" />
    <main>
      <div className="wrap">{FILTERS.map((f) => <Pill key={f} on={f === filter} onClick={() => fit.swap({ filter: f })}>{f}</Pill>)}</div>
      <Card className="list">{rows.map((r) => <WorkoutRow key={r.w.id} fit={fit} {...r} />)}</Card>
      <Button look="line" icon="plus" onClick={() => fit.startSet('pushup')}>Log a single set</Button>
    </main>
  </>);
}

export function Workout({ fit }) {
  const { logs, now } = fit, w = WORKOUT[fit.screen.id], state = workoutState(w, logs, now);
  const last = logs.reduce((t, s) => (s.wk === w.id && s.at > t ? s.at : t), 0);
  const colors = colorsFor((p) => (w.parts.includes(p) || w.joints.includes(p) ? partStatus(logs, p, now).color : '#EEF1F3'));
  return (<>
    <Header title={w.name} sub={`${w.kind}. ${last ? 'Last done ' + dayText(last) : 'Not done yet'}.`} onBack={fit.back} />
    <main>
      <Card>
        <div className="row" style={{ gap: 14 }}><div className="row" style={{ gap: 6 }}><Figure width={62} colors={colors} /><Figure view="back" width={62} colors={colors} /></div>
          <div className="col grow" style={{ gap: 7 }}><h2>Works</h2>{[...w.parts, ...w.joints].map((p) => <div className="row note ink" key={p}><Dot color={partStatus(logs, p, now).color} size={10} />{PART[p].name}</div>)}</div></div>
        <div className="inset row"><Dot color={state.color} /><span className="note ink">{state.text}</span></div>
      </Card>
      <Card className="list"><h2>Exercises</h2>{w.ex.map((e, i) => <div className="item" key={i}><span className="note" style={{ width: 18 }}>{i + 1}</span><div className="grow"><p className="bold">{EX[e.x].name}</p><p className="small">{EX[e.x].parts.map((p) => PART[p].name).join(', ')}</p></div><span className="bold note ink">{planText(e)}</span></div>)}</Card>
      <Button icon="play" onClick={() => fit.startWorkout(w.id)}>Start workout</Button>
    </main>
  </>);
}
