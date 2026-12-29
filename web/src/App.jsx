import { useFitbal } from './hooks/useFitbal.js';
import { Icon } from './ui/parts.jsx';
import { Clock } from './ui/Clock.jsx';
import { Home } from './screens/Home.jsx';
import { Body, BodyPart } from './screens/Body.jsx';
import { Workouts, Workout } from './screens/Workouts.jsx';
import { Log, Balance } from './screens/Log.jsx';
import { Counterbalance } from './screens/Counterbalance.jsx';
import { Programs, EditProgram } from './screens/Programs.jsx';
import { Statistics } from './screens/Statistics.jsx';
import { History } from './screens/History.jsx';
import { Join } from './screens/Join.jsx';

const SCREENS = { home: Home, body: Body, part: BodyPart, workouts: Workouts, workout: Workout, log: Log, balance: Balance, counter: Counterbalance, programs: Programs, edit: EditProgram, stats: Statistics, history: History };
const TABS = [['home', 'Home'], ['body', 'Body'], ['workouts', 'Workouts'], ['programs', 'Programs'], ['stats', 'Statistics']];
const TAB_OF = { part: 'body', workout: 'workouts', edit: 'programs', log: 'home', balance: 'home', counter: 'home', history: 'home' };

export function App() {
  const fit = useFitbal();
  if (!fit.ready) return <Join fit={fit} />;
  const Screen = SCREENS[fit.screen.name] || Home, tab = TAB_OF[fit.screen.name] || fit.screen.name;
  return (
    <div className="app">
      {!fit.online && <div className="strip" role="status">{fit.off ? 'Phone sharing is switched off on the PC.' : 'Can’t reach your PC.'} {fit.waitingCount ? 'Your changes are kept on this phone and sent when it is back.' : 'You can keep logging.'}</div>}
      <Screen key={fit.screen.name + (fit.screen.id || '')} fit={fit} />
      <div className="foot"><Clock fit={fit} /><nav className="nav" aria-label="Pages">
        {TABS.map(([id, name]) => <button key={id} type="button" className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => fit.go(id)}><Icon name={id} size={22} /><span>{name}</span></button>)}
      </nav></div>
    </div>
  );
}
