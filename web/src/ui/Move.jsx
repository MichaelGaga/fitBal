// The moving picture of an exercise. It only moves while you can see it, and a tap stops it.
import { useEffect, useMemo, useRef, useState } from 'react';
import { EX } from '../model/data.js';
import { MOVES } from '../model/moves.js';
import { FLOOR, poses, shapes, view } from '../model/rig.js';
import { Icon } from './Icon.jsx';

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export function Move({ ex }) {
  const move = MOVES[ex], [x, y, w, h] = view(move), box = useRef(null), spent = useRef(poses(move).list[0].secs), [halted, setHalted] = useState(calm);
  const first = useMemo(() => shapes(move, EX[ex].parts, spent.current), [move, ex]);
  useEffect(() => {
    if (halted || typeof IntersectionObserver !== 'function') return undefined; // a very old browser keeps the still picture
    const paths = [...box.current.querySelectorAll('g path')]; let timer = 0, last = 0;
    const step = (now) => { spent.current += Math.min(.1, (now - (last || now)) / 1000); last = now; shapes(move, EX[ex].parts, spent.current).forEach((s, i) => paths[i].setAttribute('d', s[2])); timer = requestAnimationFrame(step); };
    const go = (on) => { cancelAnimationFrame(timer); last = 0; if (on) timer = requestAnimationFrame(step); };
    const look = new IntersectionObserver((seen) => go(seen[seen.length - 1].isIntersecting)); look.observe(box.current);
    return () => { look.disconnect(); cancelAnimationFrame(timer); };
  }, [move, ex, halted]);
  return (
    <button type="button" ref={box} className="move" aria-label={`${halted ? 'Play' : 'Stop'} the moving picture: ${EX[ex].name}`} onClick={() => setHalted(!halted)}>
      <svg aria-hidden="true" viewBox={`${x - 3} ${y} ${w + 6} ${h}`}><line className="ground" x1={x - 3} x2={x + w + 3} y1={FLOOR + .6} y2={FLOOR + .6} /><g>{first.map(([name, look, d]) => <path key={name} className={look} d={d} />)}</g></svg>
      {halted && <span className="halt"><Icon name="play" size={15} /></span>}
    </button>
  );
}
