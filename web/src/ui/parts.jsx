// Small pieces every screen shares.
import { stepsOf } from '../model/rules.js';
import { Icon } from './Icon.jsx';
import { Move } from './Move.jsx';

export { Icon };
export const Mark = () => <span className="mark">Fit<span>BAL</span></span>;
export const Button = ({ icon, look = 'main', children, className = '', ...rest }) => (
  <button type="button" className={`btn ${look} ${className}`} {...rest}>{icon && <Icon name={icon} size={18} />}<span>{children}</span></button>
);
export const IconButton = ({ icon, label, className = '', ...rest }) => <button type="button" aria-label={label} title={label} className={`iconbtn ${className}`} {...rest}><Icon name={icon} /></button>;
export const Pill = ({ on, dot, children, ...rest }) => <button type="button" className={`pill ${on ? 'on' : ''}`} aria-pressed={!!on} {...rest}>{dot && <Dot color={dot} size={10} />}<span>{children}</span></button>;
export const Dot = ({ color, size = 12 }) => <span className="dot" style={{ width: size, height: size, background: color }} />;
export const Card = ({ children, className = '', ...rest }) => <section className={`card ${className}`} {...rest}>{children}</section>;
export const How = ({ ex }) => <div className="howto"><Move key={ex} ex={ex} /><ol className="how">{stepsOf(ex).map((s) => <li key={s}>{s}</li>)}</ol></div>;
export const Bar = ({ value, color, height = 12 }) => <div className="bar" style={{ height }}><div style={{ width: `${Math.max(1, Math.min(100, value))}%`, height, background: color }} /></div>;
export const Header = ({ title, sub, onBack, right }) => (
  <header className="top">
    {onBack && <IconButton icon="back" label="Back" className="onDark" onClick={onBack} />}
    <div className="grow"><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{right}
  </header>
);
export const Tabs = ({ items, value, onPick }) => <div className="tabs">{items.map(([id, name]) => <Pill key={id} on={value === id} onClick={() => onPick(id)}>{name}</Pill>)}</div>;
