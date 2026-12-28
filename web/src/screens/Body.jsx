import { useState } from 'react';
import { EX, JOINTS, PART, PARTS } from '../model/data.js';
import { bodyColors, COLOR, dailyGain, lastWorked, partStatus, physioFor, planText, rankedWorkouts, readyText, recovered, totals, whenText } from '../model/rules.js';
import { Figure } from '../ui/Figure.jsx';
import { MUSCLE } from '../ui/figureShapes.js';
import { WorkoutRow } from './Workouts.jsx';
import { Bar, Button, Card, Dot, Header, How, Pill, Tabs } from '../ui/parts.jsx';

const lastText = (logs, id) => { const t = lastWorked(logs, id); return t ? `Last worked ${whenText(t)}` : 'Nothing logged yet'; };

export function Body({ fit }) {
  const { logs, now } = fit, id = fit.screen.part || 'chest', status = partStatus(logs, id, now), colors = bodyColors(logs, now), physio = physioFor(logs, id, now);
  const seen = MUSCLE[id] && fit.screen.view, pick = (part, view) => fit.swap({ part, view }); // view: which figure was tapped, none for the names below it
  return (<>
    <Header title="Body map" sub="Tap a part to see its stats and workouts" />
    <main>
      <Card>
        <div className="figures">{['front', 'back'].map((view) => <div key={view} className="col center" style={{ gap: 4 }}><Figure view={view} width={112} colors={colors} onPick={(part) => pick(part, view)} picked={seen && seen !== view ? null : id} /><p className="small">{view === 'front' ? 'Front' : 'Back'}</p></div>)}</div>
        <div className="legend">{[['Ready', 'green'], ['Light', 'amber'], ['Recover', 'red'], ['Not worked', 'none']].map(([n, k]) => <span key={k}><Dot color={COLOR[k]} size={10} />{n}</span>)}</div>
      </Card>
      <Card>
        <div className="row"><Dot color={status.color} size={14} /><h2 className="grow big">{PART[id].name}</h2><span className="bold note ink">{status.label}</span></div>
        {seen && MUSCLE[id][seen] !== PART[id].name && <p className="note ink">{MUSCLE[id][seen]}, counted under {PART[id].name}</p>}
        <p className="small">{lastText(logs, id)}. {readyText(logs, id, now)}</p>
        <div className="row"><Button look="dark" icon="stats" className="grow" onClick={() => fit.go('part', { id, tab: 'stats' })}>See stats</Button><Button look="line" icon="workouts" className="grow" onClick={() => fit.go('part', { id, tab: 'workouts' })}>See workouts</Button></div>
        <div className="inset col"><div className="row"><div className="grow"><p className="small">Physio for {PART[id].name.toLowerCase()}</p><p className="bold">{EX[physio.plan.x].name}</p><p className="row small">{physio.owed && <Dot color={COLOR.amber} size={9} />}{planText(physio.plan)}. {physio.text}</p></div><Button icon="play" aria-label={`Start ${EX[physio.plan.x].name}`} onClick={() => fit.startPhysio([physio.plan])}>Start</Button></div><How ex={physio.plan.x} /></div>
      </Card>
      {[['Muscles', PARTS], ['Joints', JOINTS]].map(([title, list]) => <div className="col" style={{ gap: 6 }} key={title}><h2>{title}</h2><div className="wrap">{list.map((p) => <Pill key={p.id} on={p.id === id} dot={partStatus(logs, p.id, now).color} onClick={() => pick(p.id)}>{p.name}</Pill>)}</div></div>)}
    </main>
  </>);
}

export function BodyPart({ fit }) {
  const { logs, now } = fit, { id, tab = 'stats' } = fit.screen, part = PART[id], status = partStatus(logs, id, now), week = totals(logs, id, 7, now);
  const days = dailyGain(logs, id, now), top = Math.max(1, ...days.map((d) => d.gain));
  const list = part.joint ? 'joints' : 'parts', starter = (Object.values(EX).find((e) => e[list][0] === id) || Object.values(EX).find((e) => e[list].includes(id))).id;
  return (<>
    <Header title={part.name} sub={lastText(logs, id)} onBack={fit.back} />
    <main>
      <Tabs items={[['stats', 'Stats'], ['workouts', 'Workouts']]} value={tab} onPick={(t) => fit.swap({ tab: t })} />
      {tab === 'stats' ? <>
        <Card>
          <div className="row"><h2 className="grow">Recovered</h2><Dot color={status.color} /><span className="bold note ink">{status.label}</span></div>
          {(part.sided ? ['L', 'R'] : [null]).map((side) => { const r = recovered(logs, id, side, now); return <div className="row" key={side}><span className="note" style={{ width: 48 }}>{side === 'L' ? 'Left' : side === 'R' ? 'Right' : 'Ready'}</span><Bar value={r.pct || 0} color={r.pct == null ? '#EDF1F4' : r.color} height={14} /><strong style={{ minWidth: 52, textAlign: 'right' }}>{r.pct == null ? 'None' : r.pct + '%'}</strong></div>; })}
          <p className="small">{readyText(logs, id, now)}</p>
        </Card>
        <div className="nums"><div><b>{week.gain}</b><span>Gain, 7 days</span></div><div><b>{week.tax}</b><span>Tax still owed</span></div><div><b>{week.sets}</b><span>Sets, 7 days</span></div></div>
        <Card><h2>Work each day</h2><div className="chart">{days.map((d, i) => <div key={i}><b>{d.gain || ''}</b><i style={{ height: Math.max(3, Math.round(d.gain / top * 84)), background: d.gain ? COLOR.green : '#E3E8EC' }} /><span>{d.day}</span></div>)}</div></Card>
      </> : <Card className="list"><h2>{part.joint ? 'Workouts that load them' : 'Workouts that hit it'}</h2>{rankedWorkouts(logs, now, (w) => w[list].includes(id)).map((r) => <WorkoutRow key={r.w.id} fit={fit} {...r} />)}</Card>}
      <Button icon="plus" onClick={() => fit.startSet(starter)}>Log a set for {part.name.toLowerCase()}</Button>
    </main>
  </>);
}
