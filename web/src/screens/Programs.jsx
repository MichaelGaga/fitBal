import { useState } from 'react';
import { PART, PARTS, WORKOUT, WORKOUTS } from '../model/data.js';
import { COLOR, count, dayText, LONG_DAYS, planFromStats, totals, WEEK, weekday } from '../model/rules.js';
import { Button, Card, Dot, Header, Icon, Pill, Tabs } from '../ui/parts.jsx';

const nameOf = (id) => (WORKOUT[id] ? WORKOUT[id].name : 'Rest');
const Week = ({ days }) => <div className="week">{days.map((id, i) => <div key={i} className={WORKOUT[id] ? '' : 'rest'}><span>{WEEK[i]}</span>{nameOf(id)}</div>)}</div>;

export function Programs({ fit }) {
  const tab = fit.screen.tab || 'mine';
  return (<>
    <Header title="Programs" sub="Pick one, make one, or let your stats decide" />
    <main>
      <Tabs items={[['mine', 'Mine'], ['community', 'Community'], ['auto', 'From my stats']]} value={tab} onPick={(t) => fit.swap({ tab: t })} />
      {tab === 'mine' ? <Mine fit={fit} /> : tab === 'community' ? <Community fit={fit} /> : <Auto fit={fit} />}
    </main>
  </>);
}

function Mine({ fit }) {
  const [sure, setSure] = useState('');
  return (<>
    <Button icon="plus" onClick={() => fit.go('edit')}>Create a program</Button>
    {fit.programs.map((p) => { const on = p.id === fit.active.id; return (
      <Card key={p.id} style={{ borderColor: on ? COLOR.green : undefined, borderWidth: 2 }}>
        <div className="row"><h2 className="grow big break">{p.name}</h2><span className="small">{count(p.days.filter((d) => WORKOUT[d]).length, 'day')} a week</span></div>
        {p.note && <p className="small break">{p.note}</p>}
        <Week days={p.days} />
        {on ? <p className="row leaf"><Icon name="check" size={18} />You are on this one</p> : <Button look="line" onClick={() => fit.useProgram(p)}>Use this program</Button>}
        {!p.starter && (sure === p.id ? <div className="row"><span className="grow note ink">Delete this program?</span><Button look="line" className="tight" onClick={() => setSure('')}>Keep it</Button><Button look="dark" className="tight" onClick={() => fit.deleteProgram(p)}>Delete</Button></div>
          : <div className="wrap"><Button look="line" className="tight" icon="edit" onClick={() => fit.go('edit', { id: p.id })}>Change</Button><Button look="line" className="tight" icon="share" onClick={() => fit.saveProgram({ ...p, shared: !p.shared })}>{p.shared ? 'Stop sharing' : 'Share'}</Button><Button look="line" className="tight" icon="trash" onClick={() => setSure(p.id)}>Delete</Button></div>)}
        {p.shared && <p className="small">Everyone on this link can see it under Community.</p>}
      </Card>); })}
  </>);
}

function Community({ fit }) {
  if (!fit.shared.length) return <Card><h2>Nothing shared yet</h2><p className="note">Programs that other people on this link share show up here. To share yours, create one and press Share.</p><Button icon="plus" onClick={() => fit.go('edit')}>Create a program</Button></Card>;
  return fit.shared.map((p) => { const have = fit.programs.some((m) => m.id === p.id); return (
    <Card key={p.id}><div className="row"><h2 className="grow big break">{p.name}</h2><span className="small break">by {p.by}</span></div>{p.note && <p className="small break">{p.note}</p>}<Week days={p.days} />
      <Button disabled={have} onClick={() => fit.saveProgram({ ...p, shared: false })}>{have ? 'Added to Mine' : 'Add to Mine'}</Button></Card>); });
}

function Auto({ fit }) {
  const { logs, now } = fit, plan = planFromStats(logs, now);
  const least = PARTS.map((p) => ({ p, gain: totals(logs, p.id, 28, now).gain })).sort((a, b) => a.gain - b.gain).slice(0, 3);
  const use = () => { const days = Array(7).fill(''); for (const d of plan) days[weekday(d.at)] = d.w.id; fit.saveProgram({ id: 'auto', name: 'Built from my stats', note: `Made on ${dayText(now)}.`, days }, true); fit.swap({ tab: 'mine' }); };
  return (<>
    {logs.length ? <Card><h2>Least worked in 28 days</h2>{least.map(({ p, gain }) => <div className="row note" key={p.id}><span className="grow ink">{p.name}</span>{gain ? `gain ${gain}` : 'nothing yet'}</div>)}</Card> : <Card><p className="note">Nothing is logged yet, so this is a first week that covers the whole body. It gets smarter as you log.</p></Card>}
    <Card className="list"><h2>Your next 5 days</h2>{plan.map((d) => <div className="item" style={{ alignItems: 'flex-start' }} key={d.at}><span style={{ paddingTop: 4 }}><Dot color={d.easy ? COLOR.amber : COLOR.green} size={11} /></span><div className="grow"><p className="small">{dayText(d.at)}</p><p className="bold">{d.w.name}</p><p className="small">{d.easy ? 'Easy day while the rest recovers' : `${d.w.parts.map((p) => PART[p].name).join(', ')} ready by then`}</p></div></div>)}</Card>
    <Button icon="check" onClick={use}>Use this week</Button>
  </>);
}

export function EditProgram({ fit }) {
  const old = fit.programs.find((p) => p.id === fit.screen.id && !p.starter);
  const [name, setName] = useState(old ? old.name : 'My program'), [days, setDays] = useState(old ? old.days : Array(7).fill('')), [day, setDay] = useState(0);
  const pick = (id) => { setDays(days.map((d, i) => (i === day ? id : d))); setDay(Math.min(6, day + 1)); };
  const empty = !days.some((d) => WORKOUT[d]);
  const save = () => { fit.saveProgram({ ...(old || { note: 'Made by me.' }), name: name.trim() || 'My program', days }, !old); fit.go('programs', { tab: 'mine' }); };
  return (<>
    <Header title={old ? 'Change program' : 'Create a program'} sub="Tap a day, then tap a workout" onBack={fit.back} />
    <main>
      <Card><label htmlFor="pname" className="small">Name</label><input id="pname" className="field bold" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></Card>
      <div className="col" style={{ gap: 5 }}>{days.map((id, i) => <button key={i} type="button" className={`dayrow ${i === day ? 'on' : ''}`} aria-pressed={i === day} onClick={() => setDay(i)}><span>{WEEK[i]}</span><b className="bold">{nameOf(id)}</b></button>)}</div>
      <h2>Pick for {LONG_DAYS[day]}</h2>
      <div className="wrap">{[{ id: '', name: 'Rest' }, ...WORKOUTS].map((w) => <Pill key={w.id} on={days[day] === w.id} onClick={() => pick(w.id)}>{w.name}</Pill>)}</div>
      <Button icon="check" disabled={empty} onClick={save}>{empty ? 'Pick at least one workout' : 'Save program'}</Button>
    </main>
  </>);
}
