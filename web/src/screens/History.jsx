import { useState } from 'react';
import { count, inFilter, sessions, statusOf, whenText } from '../model/rules.js';
import { Button, Card, Dot, Header, IconButton, Pill } from '../ui/parts.jsx';

export function History({ fit }) {
  const { logs, now } = fit, filter = fit.screen.filter || 'All', [gone, setGone] = useState(null), [shown, setShown] = useState(10);
  const all = sessions(logs), list = all.filter((s) => inFilter(s, filter, now));
  return (<>
    <Header title="History" sub={count(all.length, 'session')} onBack={fit.back} />
    <main>
      <div className="wrap">{['All', 'This week', 'Upper body', 'Lower body'].map((f) => <Pill key={f} on={f === filter} onClick={() => fit.swap({ filter: f })}>{f}</Pill>)}</div>
      {gone && <div className="banner"><span className="grow">{gone.name} deleted</span><Button className="tight" onClick={() => { fit.restoreSession(gone); setGone(null); }}>Undo</Button></div>}
      {!list.length && <Card><p className="note">{all.length ? 'Nothing here for this filter.' : 'Nothing logged yet.'}</p></Card>}
      {list.slice(0, shown).map((s) => <Card className="side" key={s.sid}><Dot color={statusOf(s.at, now).color} /><div className="grow"><p className="bold">{s.name}</p><p className="small">{whenText(s.at)}. {count(s.sets.length, 'set')}, effort {s.effort}</p>{s.lines.map((l) => <p className="small ink" key={l}>{l}</p>)}</div><IconButton icon="trash" label={`Delete ${s.name}`} onClick={() => { fit.deleteSession(s); setGone(s); }} /></Card>)}
      {list.length > shown && <Button look="line" onClick={() => setShown(shown + 20)}>Show older sessions</Button>}
      <Button icon="plus" onClick={() => fit.startSet('pushup')}>Log a set</Button>
    </main>
  </>);
}
