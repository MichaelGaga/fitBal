import { useState } from 'react';
import { COLOR, colorsFor } from '../model/rules.js';
import { Figure } from '../ui/Figure.jsx';
import { Button, Mark } from '../ui/parts.jsx';

const SHOW = colorsFor((p) => ({ thigh: COLOR.red, ham: COLOR.red, hip: COLOR.red, glute: COLOR.red, core: COLOR.red, shoulder: COLOR.amber, bicep: COLOR.amber, tricep: COLOR.amber, shin: COLOR.amber, calf: COLOR.amber, neck: COLOR.none }[p] || COLOR.green));

export function Join({ fit }) {
  const [name, setName] = useState(''), [oops, setOops] = useState(''), [busy, setBusy] = useState(false);
  const join = async (e) => {
    e.preventDefault();
    if (!name.trim() || busy) return setOops('Type your name first.');
    setBusy(true); setOops('');
    try { await fit.join(name); } catch (err) { setOops(err.status === 400 ? err.message + '.' : 'Can’t reach your PC. Check that FitBal is open on it.'); }
    setBusy(false);
  };
  if (fit.meId) return <div className="app join"><main><h1><Mark /></h1><p className="note">{fit.online ? 'Getting your workouts…' : 'Can’t reach your PC. Check that FitBal is open on it and this phone is on the same Wi-Fi.'}</p>{!fit.online && <Button onClick={fit.sync}>Try again</Button>}</main></div>;
  return (
    <div className="app join"><main>
      <h1><Mark /></h1>
      <div className="figures"><Figure view="front" width={104} colors={SHOW} dark /><Figure view="back" width={104} colors={SHOW} dark /></div>
      <div className="col"><h2>See what to train today, and what to rest.</h2><p className="note">Log a set. The body map changes colour, and you get one or two moves to balance it.</p></div>
      {!!(fit.people && fit.people.length) && <div className="col"><label>Tap your name</label><div className="wrap">{fit.people.map((p) => <Button key={p.id} look="ondark" className="break" onClick={() => fit.enter(p)}>{p.name}</Button>)}</div></div>}
      <form className="col" onSubmit={join}>
        <label htmlFor="name">{fit.people && fit.people.length ? 'Or add someone new' : 'Your name'}</label>
        <input id="name" className="field" value={name} maxLength={30} autoComplete="given-name" onChange={(e) => setName(e.target.value)} />
        {oops && <p className="oops" role="alert">{oops}</p>}
        {!oops && !fit.online && <p className="oops" role="alert">Can’t reach your PC. Check that FitBal is open on it.</p>}
        <button type="submit" className="btn main" disabled={busy}><span>Start</span></button>
      </form>
    </main></div>
  );
}
