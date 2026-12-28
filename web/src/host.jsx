// The launcher window on the PC: the link, the QR code, who is connected, and the off switch.
import { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import './host.css';
import { agoText, count } from './model/rules.js';
import { call } from './model/store.js';
import { Bar, Button, Card, Dot, Icon, Mark } from './ui/parts.jsx';

// Says when a newer FitBal is ready, and shows how the update is going.
function UpdateBar({ u, version, act }) {
  const go = (what) => act('/api/host/update', { do: what }), later = (name) => <Button look="line" className="tight" onClick={() => go('later')}>{name}</Button>;
  const said = {
    looking: 'Looking for a newer FitBal…', newest: `You have the newest FitBal (${version}).`,
    offline: 'Could not look for updates just now. Check your internet and try again.',
    ready: `FitBal ${u.version} is ready. You have ${version}.`, downloading: `Downloading FitBal ${u.version}… ${u.percent}%`,
    failed: 'The update did not finish, and nothing has changed. Check your internet and try again.',
  }[u.state];
  if (!said) return null;
  return <div className="update" role="status"><p className="grow">{said}</p>
    {u.state === 'ready' && <>{later('Later')}<Button className="tight" onClick={() => go('install')}>Update now</Button></>}
    {u.state === 'failed' && <>{later('Later')}<Button className="tight" onClick={() => go('install')}>Try again</Button></>}
    {u.state === 'offline' && <>{later('Close')}<Button className="tight" onClick={() => go('check')}>Try again</Button></>}
    {u.state === 'newest' && later('Close')}
    {u.state === 'downloading' && <Bar value={u.percent} color="#00C896" height={8} />}
  </div>;
}

function Host() {
  const [info, setInfo] = useState(null), [lost, setLost] = useState(false), [ended, setEnded] = useState(false), [copied, setCopied] = useState(false), [sure, setSure] = useState(''), [oops, setOops] = useState(''), [fixing, setFixing] = useState(false);
  const state = info?.update?.state, updating = state === 'installing';
  const load = useCallback(() => call('/api/host/info').then((i) => { setInfo(i); setLost(false); }, () => setLost(true)), []);
  useEffect(() => {
    load();
    const timer = setInterval(load, 2500), open = new EventSource('/api/host/window'); // tells FitBal the window is open
    open.onmessage = (e) => { if (e.data === 'bye') { setEnded(true); window.close(); } };
    return () => { clearInterval(timer); open.close(); };
  }, [load]);
  useEffect(() => { // follow a download closely, then make way for the new version
    if (state === 'downloading') { const t = setInterval(load, 400); return () => clearInterval(t); }
    if (state === 'installing') { const t = setTimeout(() => window.close(), 1200); return () => clearTimeout(t); }
  }, [state, load]);
  const act = (path, body) => call(path, body).then((i) => { setInfo(i); setOops(''); }, (e) => setOops(e.message));
  const copy = async () => {
    try { await navigator.clipboard.writeText(info.link); } catch { const t = document.createElement('textarea'); t.value = info.link; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };
  const quit = () => call('/api/host/quit', {}).finally(() => { setEnded(true); window.close(); });

  if (updating) return <div className="host off"><Mark /><h1>Updating FitBal</h1><p>It opens again by itself in a moment. Your workouts are kept.</p></div>;
  if (ended || lost) return <div className="host off"><Mark /><h1>{ended ? 'FitBal is closed' : 'FitBal has stopped'}</h1><p>Your workouts are saved. Open FitBal to start it again.</p></div>;
  if (!info) return <div className="host off"><Mark /><p>Starting…</p></div>;
  const now = Date.now(), here = info.phones.filter((p) => now - p.last < 45000).sort((a, b) => a.ip.localeCompare(b.ip)), on = info.sharing && !!info.link;
  return (
    <div className="host">
      <header className="hostTop"><Mark /><p className="row grow"><Dot color={on ? '#00C896' : '#FFB800'} />{on ? 'On. Phones on your Wi-Fi can open it.' : info.link ? 'Phone sharing is off.' : 'This PC is not on a network yet.'}</p>
        {info.link && <Button look="ondark" onClick={() => act('/api/host/share', { on: !info.sharing })}>{info.sharing ? 'Turn sharing off' : 'Turn sharing on'}</Button>}<Button look="ondark" icon="update" onClick={() => act('/api/host/update', { do: 'check' })}>Check for updates</Button><Button look="ondark" onClick={quit}>Close FitBal</Button></header>
      <UpdateBar u={info.update} version={info.version} act={act} />
      {oops && <p className="strip" role="alert">{oops}</p>}
      <main className="hostMain">
        <Card className="scan">
          <h1>Open it on any phone</h1>
          {on ? <>
            <img src={'/api/host/qr?for=' + encodeURIComponent(info.link)} width="264" height="264" alt={'QR code for ' + info.link} />
            <p className="link">{info.link}</p>
            <div className="row two"><Button icon={copied ? 'check' : 'copy'} onClick={copy}>{copied ? 'Copied' : 'Copy link'}</Button><Button look="line" icon="next" onClick={() => window.open(info.here, '_blank')}>Open on this PC</Button></div>
            {info.addresses.length > 1 && <label className="small pick">Link not working? Try another network<select className="field" value={info.address} onChange={(e) => act('/api/host/address', { ip: e.target.value })}>{info.addresses.map((a) => <option key={a.ip} value={a.ip}>{a.name} ({a.ip})</option>)}</select></label>}
          </> : <><p className="note center">{info.link ? 'Turn sharing on to show the link.' : 'Connect this PC to your Wi-Fi or router, and the link shows here.'}</p><Button look="line" icon="next" onClick={() => window.open(info.here, '_blank')}>Open on this PC</Button></>}
        </Card>
        <div className="col grow">
          <Card>
            <h2>Three steps</h2>
            {['Put the phone on the same Wi-Fi as this PC.', 'Point its camera at the code, or type the link.', 'Tap your name and log a set.'].map((t, i) => <p className="row" key={t}><b className="step">{i + 1}</b>{t}</p>)}
            {on && info.canFix && !info.phones.length && <div className="hint row fix"><p className="grow">{fixing ? 'Press Yes when Windows asks, then open the link again on the phone.' : 'Page not loading on the phone? Windows may be blocking it.'}</p><Button look="line" className="tight" onClick={() => { setFixing(true); act('/api/host/allow', {}); }}>Let phones in</Button></div>}
          </Card>
          <Card>
            <div className="row"><Icon name="phone" /><h2 className="grow">Phones open now</h2><b>{here.length}</b></div>
            {here.length ? here.map((p) => <div className="row note" key={p.ip}><Dot color="#00C896" size={10} /><span className="grow ink break">{p.who || 'Picking a name'}</span>{p.kind}</div>) : <p className="small">None yet.</p>}
          </Card>
          <Card>
            <div className="row"><Icon name="person" /><h2 className="grow">People</h2><b>{info.people.length}</b></div>
            {!info.people.length && <p className="small">Everyone who joins gets their own workouts and body map.</p>}
            {info.people.map((p) => <div className="person" key={p.id}>
              {sure === p.id ? <><span className="grow break">Delete {p.name} and {count(p.sets, 'set')} for good?</span><Button look="line" className="tight" onClick={() => setSure('')}>Keep</Button><Button look="dark" className="tight" onClick={() => { setSure(''); act('/api/host/remove', { id: p.id }); }}>Delete</Button></>
                : <><span className="grow"><b className="bold break">{p.name}</b> <span className="small">{count(p.sets, 'set')}{p.last ? ', last ' + agoText(p.last, now) : ''}</span></span><Button look="line" className="tight" aria-label={`Remove ${p.name}`} onClick={() => setSure(p.id)}>Remove</Button></>}
            </div>)}
          </Card>
        </div>
      </main>
      <footer className="small"><p className="grow">{info.tray ? 'Closing this window keeps FitBal on. Its icon is by the clock, maybe under the ^ arrow. Close FitBal turns it off.' : 'Closing this window stops FitBal.'} Workouts are saved in {info.folder}</p><span>Version {info.version}</span></footer>
    </div>
  );
}
createRoot(document.getElementById('root')).render(<Host />);
