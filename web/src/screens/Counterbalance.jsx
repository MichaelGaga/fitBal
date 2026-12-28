import { BODY, EX } from '../model/data.js';
import { COLOR, count, partNames, physioFor, physioOwed, planText } from '../model/rules.js';
import { Button, Card, Dot, Header, How } from '../ui/parts.jsx';

const Capital = (text) => text[0].toUpperCase() + text.slice(1);
export function PhysioRow({ fit, plan, parts }) {
  return (
    <div className="item"><Dot color={COLOR.amber} />
      <div className="grow"><p className="bold">{EX[plan.x].name}</p><p className="small">{planText(plan)}. {Capital(partNames(parts))}.</p><How ex={plan.x} /></div>
      <Button className="tight" aria-label={`Start ${EX[plan.x].name}`} onClick={() => fit.startPhysio([plan])}>Start</Button>
    </div>
  );
}

export function Counterbalance({ fit }) {
  const { logs, now } = fit, owed = physioOwed(logs, now), all = <Button icon="play" className="large" onClick={() => fit.startPhysio(owed.map((o) => o.plan))}>{owed.length > 1 ? `Do all ${owed.length} now` : 'Do it now'}</Button>;
  return (<>
    <Header title="Counterbalance" sub={owed.length ? `${count(owed.length, 'physio move')} owed` : 'Nothing owed'} onBack={fit.back} />
    <main>
      {owed.length > 0 ? <>
        {all}
        <Card className="list"><h2>You owe</h2>{owed.map((o) => <PhysioRow key={o.plan.x} fit={fit} {...o} />)}</Card>
        {all}
      </> : <Card><div className="row"><Dot color={COLOR.green} /><h2>Nothing owed</h2></div><p className="note">Work a part and its physio shows here until you do it.</p></Card>}
      <Card className="list"><h2>Every part and its physio</h2>{BODY.map((p) => { const { plan, owed: due } = physioFor(logs, p.id, now); return <div className="item" key={p.id}><Dot color={due ? COLOR.amber : '#DDE3E8'} /><span className="bold note ink" style={{ width: 104 }}>{p.name}</span><div className="grow"><p className="note ink">{EX[plan.x].name}</p><p className="small">{planText(plan)}</p></div></div>; })}</Card>
      <p className="small center">Gentle, general moves, not medical advice. Stop if anything hurts.</p>
    </main>
  </>);
}
