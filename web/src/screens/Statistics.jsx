import { useState } from 'react';
import { areas, clearText, COLOR, count, insights, lastFourWeeks, dayText, weekStats, whenText } from '../model/rules.js';
import { Bar, Button, Card, Dot, Header, IconButton, Tabs } from '../ui/parts.jsx';

export function Statistics({ fit }) {
  const { logs, now } = fit, tab = fit.screen.tab || 'gains', week = weekStats(logs, now), show = (t) => fit.swap({ tab: t });
  return (<>
    <Header title="Statistics" sub="Last 7 days" />
    <main>
      <Card>
        <div className="row" style={{ alignItems: 'flex-start' }}><div className="grow"><p className="small">Gain: work you put in</p><p style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.15 }}>{week.gain}</p></div><div className="grow"><p className="small">Tax: recovery still owed</p><p style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.15 }}>{week.tax}</p></div></div>
        <div role="img" aria-label={`Tax is ${week.share}% of gain`} style={{ height: 16, borderRadius: 8, overflow: 'hidden', display: 'flex', justifyContent: 'flex-end', background: week.gain ? COLOR.green : '#EDF1F4' }}>{week.share > 0 && <div style={{ width: `${week.share}%`, background: COLOR.red, borderLeft: '2px solid #fff' }} />}</div>
        <p className="small">Tax drops to zero 72 hours after the work.</p>
      </Card>
      <Tabs items={[['gains', 'Gains'], ['taxes', 'Taxes'], ['insights', 'Insights'], ['notes', 'Notes']]} value={tab} onPick={show} />
      {tab === 'gains' && <Gains logs={logs} now={now} week={week} />}
      {tab === 'taxes' && [['Tax by body part', week.rows, week.top], ['Tax by joint', week.joints, week.jointTop]].map(([title, rows, top]) => <Card key={title}><h2>{title}</h2>{[...rows].sort((a, b) => b.tax - a.tax).map((r) => <div key={r.part.id}><div className="row"><span className="grow bold note ink">{r.part.name}</span><span className="small">{clearText(r)}</span><b style={{ minWidth: 34, textAlign: 'right' }}>{r.tax}</b></div><div className="row" style={{ marginTop: 5 }}><Bar value={r.tax / top * 100} height={8} color={r.tax ? (now - r.last < 24 * 3600e3 ? COLOR.red : COLOR.amber) : '#EDF1F4'} /></div></div>)}</Card>)}
      {tab === 'insights' && <Insights fit={fit} show={show} />}
      {tab === 'notes' && <Notes fit={fit} />}
    </main>
  </>);
}

function Gains({ logs, now, week }) {
  const days = lastFourWeeks(logs, now);
  return (<>
    {[['Gain by body part', week.rows, week.top], ['Load on joints', week.joints, week.jointTop]].map(([title, rows, top]) => <Card key={title}><h2>{title}</h2>{[...rows].sort((a, b) => b.gain - a.gain).map((r) => <div className="row" key={r.part.id}><span className="small" style={{ width: 96, color: '#3B434C' }}>{r.part.name}</span><Bar value={r.gain / top * 100} color={r.gain ? COLOR.green : '#EDF1F4'} /><b className="small ink" style={{ minWidth: 34, textAlign: 'right' }}>{r.gain}</b></div>)}</Card>)}
    <Card><div className="row"><h2 className="grow">Last 28 days</h2><span className="small">{count(days.filter((d) => d.level).length, 'active day')}</span></div><div className="heat">{days.map((d) => <div key={d.at} className={`l${d.level}`} title={dayText(d.at)}>{d.date}</div>)}</div><p className="small">Darker means more work that day.</p></Card>
  </>);
}

function Insights({ fit, show }) {
  const list = insights(fit.logs, fit.now);
  if (!list.length) return <Card><h2>Nothing to compare yet</h2><p className="note">Log a few sets and this page tells you what is out of balance.</p><Button icon="plus" onClick={() => fit.startSet('pushup')}>Log a set</Button></Card>;
  const act = (i) => () => (i.log ? fit.startSet(...i.log) : show(i.tab));
  const { most, neglected } = areas(fit.logs, fit.now), rows = (title, items, color, none) => <Card className="list"><h2>{title}</h2>{items.length ? items.map((r) => <div className="item" key={r.part.id}><Dot color={color} /><div className="grow"><p className="bold">{r.part.name}</p><p className="small">{r.text}</p></div><Button look="line" className="tight" aria-label={`${color === COLOR.red ? 'Stats' : 'Workouts'} for ${r.part.name.toLowerCase()}`} onClick={() => fit.go('part', { id: r.part.id, tab: color === COLOR.red ? 'stats' : 'workouts' })}>{color === COLOR.red ? 'Stats' : 'Workouts'}</Button></div>) : <p className="note item">{none}</p>}</Card>;
  return <>
    {rows('Working most', most, COLOR.red, 'No area is far ahead of the rest.')}
    {rows('Neglected', neglected, COLOR.amber, 'Every area got its share.')}
    <p className="small center">Areas are compared over the last 28 days.</p>
    {list.map((i) => <Card key={i.title}><div className="row"><Dot color={i.color} /><h2>{i.title}</h2></div><p className="note">{i.body}</p><Button look="line" onClick={act(i)}>{i.button}</Button></Card>)}
  </>;
}

function Notes({ fit }) {
  const [text, setText] = useState('');
  return (<>
    <Card><label htmlFor="note" className="small">New note</label><textarea id="note" className="field" placeholder="How did it feel?" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} /><Button icon="check" disabled={!text.trim()} onClick={() => { fit.addNote(text.trim()); setText(''); }}>Save note</Button></Card>
    {fit.notes.map((n) => <Card className="side" key={n.id}><div className="grow"><p className="small">{whenText(n.at)}</p><p className="break" style={{ whiteSpace: 'pre-wrap' }}>{n.text}</p></div><IconButton icon="trash" label="Delete note" onClick={() => fit.deleteNote(n)} /></Card>)}
  </>);
}
