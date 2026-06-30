import { NavLink, Outlet, useOutletContext } from 'react-router-dom';
import { useFoods } from './lib/storage';
import type { Food } from './data/types';
import { BABY_NAME } from './data/foods';

export interface AppContext {
  foods: Food[];
  updateFood: (id: string, patch: Partial<Food>) => void;
  resetAll: () => void;
}

export function useApp() {
  return useOutletContext<AppContext>();
}

const NAV = [
  { to: '/', label: 'Home', icon: '🏠', end: true },
  { to: '/timeline', label: 'Timeline', icon: '📅', end: false },
  { to: '/foods', label: 'Foods', icon: '🥕', end: false },
  { to: '/avoid', label: 'Avoid', icon: '⚠️', end: false },
];

export default function App() {
  const ctx = useFoods();

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/" className="brand">
            <span className="brand-mark" aria-hidden>🍃</span>
            <span className="brand-text">
              {BABY_NAME}&apos;s First Foods
            </span>
          </NavLink>
        </div>
      </header>

      <main className="content">
        <Outlet context={ctx} />
      </main>

      <nav className="tabbar" aria-label="Primary">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) => 'tab' + (isActive ? ' tab-active' : '')}
          >
            <span className="tab-icon" aria-hidden>{n.icon}</span>
            <span className="tab-label">{n.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
