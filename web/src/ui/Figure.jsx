import { JOINTS, PART } from '../model/data.js';
import { ANKLE, BACK, FRONT, JOINT_SHAPES, NECK, PLAIN } from './figureShapes.js';

const FLIP = 'translate(200 0) scale(-1 1)';

// colors: { chest: '#...', legL: '#...', legR: '#...' }. Give onPick to make the parts tappable.
export function Figure({ view = 'front', width, colors, onPick, picked, dark }) {
  const half = view === 'front' ? FRONT : BACK, skin = dark ? '#39424B' : '#D8DEE3';
  const plain = view === 'back' ? [...PLAIN, ANKLE] : PLAIN;
  const all = [...half.map(([, d]) => d), ...plain].map((d, i) => <path key={i} d={d} />);
  const line = (part) => (picked === part ? { stroke: '#16191D', strokeWidth: 2.6 } : {});
  const tap = (part) => (onPick ? { onClick: () => onPick(part), style: { cursor: 'pointer' } } : {});
  // on the front view the person's right side is on the left of the picture
  const side = (which) => half.map(([part, d], i) => <path key={i} d={d} fill={colors[PART[part].sided ? part + which : part]} strokeLinejoin="round" {...line(part)} {...tap(part)} />);
  // the clear ring around a joint makes it easier to tap
  const joints = (which) => JOINTS.map(({ id }) => <g key={id} {...tap(id)}>{onPick && <path d={JOINT_SHAPES[id]} fill="transparent" stroke="transparent" strokeWidth="9" />}<path d={JOINT_SHAPES[id]} fill={colors[id + which] || skin} stroke={skin} strokeWidth="2.2" {...line(id)} /></g>);
  const [left, right] = view === 'front' ? ['R', 'L'] : ['L', 'R'];
  return (
    <svg role="img" aria-label={`Body, ${view} view, coloured by recovery`} viewBox="34 2 132 402" width={width} height={Math.round(width * 402 / 132)} style={{ display: 'block', flex: 'none' }}>
      <g fill={skin} stroke={skin} strokeWidth="6" strokeLinejoin="round">
        <ellipse cx="100" cy="28" rx="16.5" ry="20.5" /><path d={NECK[view]} /><path d="M80 70 L120 70 L118 176 L82 176 Z" />
        <g>{all}</g><g transform={FLIP}>{all}</g>
      </g>
      <ellipse cx="100" cy="28" rx="16.5" ry="20.5" fill={view === 'front' ? '#B9C2CA' : '#AEB8C1'} />
      <path d={NECK[view]} fill={colors.neck} {...line('neck')} {...tap('neck')} />
      <g>{side(left)}</g><g transform={FLIP}>{side(right)}</g>
      <g>{joints(left)}</g><g transform={FLIP}>{joints(right)}</g>
    </svg>
  );
}
