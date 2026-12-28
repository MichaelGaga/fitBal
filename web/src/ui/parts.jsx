// Small pieces every screen shares.
import { stepsOf } from '../model/rules.js';

const ICONS = {
  home: 'M3 11 L12 4 L21 11 M6 9.5 V20 H18 V9.5', body: 'M12 2.5 A2.5 2.5 0 1 1 11.99 2.5 M6 10 H18 M12 8 V15 M12 15 L8.5 21 M12 15 L15.5 21',
  workouts: 'M3 9 V15 M6.5 6.5 V17.5 M17.5 6.5 V17.5 M21 9 V15 M6.5 12 H17.5', programs: 'M6 5 H18 A2 2 0 0 1 20 7 V18 A2 2 0 0 1 18 20 H6 A2 2 0 0 1 4 18 V7 A2 2 0 0 1 6 5 M4 10 H20 M8.5 3 V7 M15.5 3 V7',
  stats: 'M4 20 H20 M7 20 V13 M12 20 V5 M17 20 V9', plus: 'M12 5 V19 M5 12 H19', minus: 'M5 12 H19', back: 'M19 12 H5 M11 6 L5 12 L11 18', next: 'M5 12 H19 M13 6 L19 12 L13 18',
  history: 'M4 12 A8 8 0 1 0 7 5.8 M4 4 V8 H8 M12 8 V12.5 L15 14', trash: 'M5 7 H19 M10 7 V4.5 H14 V7 M7 7 L8 20 H16 L17 7', check: 'M5 12.5 L10 17.5 L19 7', play: 'M8 5 L19 12 L8 19 Z',
  update: 'M12 4 V15 M7 10.5 L12 15.5 L17 10.5 M5 20 H19', share: 'M12 15 V4 M7.5 8 L12 3.5 L16.5 8 M5 13 V20 H19 V13', copy: 'M9 9 H20 V20 H9 Z M5 15 H4 V4 H15 V5', person: 'M12 4 A4 4 0 1 1 11.99 4 M4.5 20.5 A7.5 7.5 0 0 1 19.5 20.5', phone: 'M8 3 H16 A1.5 1.5 0 0 1 17.5 4.5 V19.5 A1.5 1.5 0 0 1 16 21 H8 A1.5 1.5 0 0 1 6.5 19.5 V4.5 A1.5 1.5 0 0 1 8 3 M11 18 H13', edit: 'M5 19 L6 15 L16 5 L19 8 L9 18 Z',
};
export const Icon = ({ name, size = 20 }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }}><path d={ICONS[name]} /></svg>
);
export const Mark = () => <span className="mark">Fit<span>BAL</span></span>;
export const Button = ({ icon, look = 'main', children, className = '', ...rest }) => (
  <button type="button" className={`btn ${look} ${className}`} {...rest}>{icon && <Icon name={icon} size={18} />}<span>{children}</span></button>
);
export const IconButton = ({ icon, label, className = '', ...rest }) => <button type="button" aria-label={label} title={label} className={`iconbtn ${className}`} {...rest}><Icon name={icon} /></button>;
export const Pill = ({ on, dot, children, ...rest }) => <button type="button" className={`pill ${on ? 'on' : ''}`} aria-pressed={!!on} {...rest}>{dot && <Dot color={dot} size={10} />}<span>{children}</span></button>;
export const Dot = ({ color, size = 12 }) => <span className="dot" style={{ width: size, height: size, background: color }} />;
export const Card = ({ children, className = '', ...rest }) => <section className={`card ${className}`} {...rest}>{children}</section>;
export const How = ({ ex }) => <ol className="how">{stepsOf(ex).map((s) => <li key={s}>{s}</li>)}</ol>;
export const Bar = ({ value, color, height = 12 }) => <div className="bar" style={{ height }}><div style={{ width: `${Math.max(1, Math.min(100, value))}%`, height, background: color }} /></div>;
export const Header = ({ title, sub, onBack, right }) => (
  <header className="top">
    {onBack && <IconButton icon="back" label="Back" className="onDark" onClick={onBack} />}
    <div className="grow"><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{right}
  </header>
);
export const Tabs = ({ items, value, onPick }) => <div className="tabs">{items.map(([id, name]) => <Pill key={id} on={value === id} onClick={() => onPick(id)}>{name}</Pill>)}</div>;
