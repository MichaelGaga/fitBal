import { BODY, EX } from '../model/data.js';
import { agoText, areas, bodyColors, COLOR, count, longDay, nextUp, partNames, partStatus, physioOwed, sessionName, sessions, workoutState } from '../model/rules.js';
import { Figure } from '../ui/Figure.jsx';
import { Button, Card, Dot, Icon, Mark } from '../ui/parts.jsx';

export function Home({ fit }) {
  const { logs, now, session, active } = fit;
  const keys = BODY.map((p) => partStatus(logs, p.id, now).key), many = (k) => keys.filter((x) => x === k).length;
  const last = sessions(logs)[0], next = nextUp(active, logs, now), state = next && workoutState(next.w, logs, now), owed = physioOwed(logs, now), { most, neglected } = areas(logs, now), list = (rows) => partNames(rows.map((r) => r.part.id), 4);
  const counts = [['Ready', 'green'], ['Light', 'amber'], ['Recover', 'red'], ['Not worked', 'none']];
  return (<>
    <header className="top"><div className="grow"><h1><Mark /></h1><p>{longDay(now)}</p></div><Button look="ondark" className="tight who" icon="person" title="Switch person" onClick={fit.leave}>{fit.me.name}</Button></header>
    <main>
      <div className="homeTop">
        <Card><Figure width={100} colors={bodyColors(logs, now)} onPick={(id) => fit.go('body', { part: id })} /></Card>
        <div className="col">
          <Card className="counts"><h2>Body today</h2>{counts.map(([name, key]) => <div className="row" key={key}><Dot color={COLOR[key]} size={11} /><span className="grow">{name}</span><strong>{many(key)}</strong></div>)}</Card>
          <Button look="dark" icon="body" onClick={() => fit.go('body')}>Body map</Button>
          <Button icon="plus" onClick={() => fit.startSet('pushup')}>Log a set</Button>
          <Button look="line" icon="history" onClick={() => fit.go('history')}>History</Button>
        </div>
      </div>
      <Card>
        <div className="row"><h2 className="grow big">Start</h2><p className="small">{active.name}</p></div>
        {session && <div className="inset row"><div className="grow"><p className="small">You are in the middle of</p><p className="bold">{sessionName(session) || EX[session.ex].name}</p><p className="small">{count(session.sets.length, 'set')} done</p></div><Button look="dark" icon="play" onClick={() => fit.go('log')}>Carry on</Button></div>}
        {next ? <div className="inset row"><div className="grow"><p className="small">{next.when}</p><p className="bold">{next.w.name}</p><p className="row small"><Dot color={state.color} size={9} />{state.text}</p></div><Button icon="play" onClick={() => fit.startWorkout(next.w.id)}>Start</Button></div>
          : <Button look="line" onClick={() => fit.go('programs')}>Pick a program</Button>}
        <p className="small">{last ? <>Last: <b className="ink bold">{last.name}</b>, {agoText(last.at, now)}, {count(last.sets.length, 'set')}</> : 'Nothing logged yet. Your first set colours the body map.'}</p>
      </Card>
      <Card>
        <div className="row"><h2 className="grow big">Counterbalance</h2>{owed.length > 0 && <span className="small bold ink">{owed.length} owed</span>}</div>
        <p className="small">{owed.length ? `Physio for your ${partNames([...new Set(owed.flatMap((o) => o.parts))], 4)}.` : 'Nothing owed. Work a part and its physio shows here.'}</p>
        <div className="row">{owed.length > 0 && <Button icon="play" className="grow" onClick={() => fit.startPhysio(owed.map((o) => o.plan))}>Do my physio</Button>}<Button look="line" className="grow" onClick={() => fit.go('counter')}>See the list</Button></div>
      </Card>
      {logs.length > 0 && <Card>
        <h2 className="big">Your areas</h2>
        <p className="row note ink"><Dot color={COLOR.red} size={10} /><span className="grow"><b className="bold">Working most:</b> {most.length ? list(most) : 'none stands out'}</span></p>
        <p className="row note ink"><Dot color={COLOR.amber} size={10} /><span className="grow"><b className="bold">Neglected:</b> {neglected.length ? list(neglected) : 'none'}</span></p>
        <Button look="line" onClick={() => fit.go('stats', { tab: 'insights' })}>See your areas</Button>
      </Card>}
      <div className="tiles">
        {[['programs', 'Programs', 'Mine or auto'], ['workouts', 'Workouts', 'All 14'], ['stats', 'Statistics', 'Gain vs tax']].map(([id, name, sub]) => <button key={id} type="button" onClick={() => fit.go(id)}><Icon name={id} size={22} /><b>{name}</b><span>{sub}</span></button>)}
      </div>
    </main>
  </>);
}
