import { Link } from 'react-router-dom';
import { useApp } from '../App';
import { BABY_NAME } from '../data/foods';
import {
  CATEGORY_EMOJI,
  EXPOSURES_FOR_ESTABLISHED,
  allergenProgress,
  categoryProgress,
  computeStats,
  formatDate,
  isIntroduced,
  suggestedNext,
  todayISO,
} from '../lib/foodLogic';
import type { AllergenStatus } from '../lib/foodLogic';

const STATUS_LABEL: Record<AllergenStatus, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  reaction: 'Reaction noted',
  established: 'Established',
};

export default function Home() {
  const { foods, updateFood } = useApp();
  const stats = computeStats(foods);
  const allergens = allergenProgress(foods);
  const categories = categoryProgress(foods);
  const next = suggestedNext(foods);

  const recent = foods
    .filter(isIntroduced)
    .sort((a, b) => (a.introDate! < b.introDate! ? 1 : -1))
    .slice(0, 5);

  const introPct = Math.round((stats.introduced / stats.total) * 100);

  return (
    <div className="page">
      <section className="hero">
        <p className="hero-eyebrow">Baby-Led Weaning Tracker</p>
        <h1 className="hero-title">{BABY_NAME}&apos;s journey to the table</h1>
        <p className="hero-sub">
          {stats.introduced} of {stats.total} planned foods tasted ·{' '}
          {stats.allergensEstablished}/{stats.allergensTotal} top allergens established
        </p>
        <div className="hero-bar">
          <div className="hero-bar-fill" style={{ width: `${introPct}%` }} />
        </div>
      </section>

      <section className="stat-grid">
        <StatCard value={stats.introduced} label="Foods tried" tone="green" />
        <StatCard value={stats.liked} label="Loved it" tone="pink" />
        <StatCard value={stats.allergensEstablished} label="Allergens safe" tone="blue" />
        <StatCard value={stats.reactions} label="Reactions" tone={stats.reactions ? 'red' : 'muted'} />
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Allergen plan</h2>
          <span className="card-hint">Offer {EXPOSURES_FOR_ESTABLISHED}+ times, no reaction</span>
        </div>
        <div className="allergen-list">
          {allergens.map((a) => (
            <div key={a.name} className="allergen-row">
              <div className="allergen-main">
                <span className={`dot dot-${a.status}`} aria-hidden />
                <span className="allergen-name">{a.name}</span>
                <span className={`pill pill-${a.status}`}>{STATUS_LABEL[a.status]}</span>
              </div>
              <div className="allergen-pips" aria-label={`${a.exposures} exposures`}>
                {Array.from({ length: EXPOSURES_FOR_ESTABLISHED }).map((_, i) => (
                  <span
                    key={i}
                    className={
                      'pip' +
                      (a.reaction ? ' pip-reaction' : i < a.exposures ? ' pip-on' : '')
                    }
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Up next</h2>
          <span className="card-hint">Recommended first foods to plan</span>
        </div>
        {next.length === 0 ? (
          <p className="empty">🎉 Every recommended first food has been introduced!</p>
        ) : (
          <ul className="next-list">
            {next.map((f) => (
              <li key={f.id} className="next-item">
                <span className="next-emoji" aria-hidden>{CATEGORY_EMOJI[f.category]}</span>
                <span className="next-name">{f.name}</span>
                <span className="next-tags">
                  {f.allergen && f.allergen !== 'Rare Allergen' && (
                    <span className="tag tag-allergen">{f.allergen}</span>
                  )}
                  {f.superfood && <span className="tag tag-super">superfood</span>}
                  {f.iron && <span className="tag tag-iron">iron</span>}
                </span>
                <button
                  className="btn btn-small"
                  onClick={() => updateFood(f.id, { introDate: todayISO() })}
                >
                  Tried today
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Food groups</h2>
          <Link to="/foods" className="card-link">All foods →</Link>
        </div>
        <div className="cat-grid">
          {categories.map((c) => {
            const pct = Math.round((c.introduced / c.total) * 100);
            return (
              <div key={c.category} className="cat-card">
                <div className="cat-top">
                  <span className="cat-emoji" aria-hidden>{CATEGORY_EMOJI[c.category]}</span>
                  <span className="cat-name">{c.category}</span>
                </div>
                <div className="cat-bar">
                  <div className="cat-bar-fill" style={{ width: `${pct}%` }} />
                </div>
                <span className="cat-count">
                  {c.introduced}/{c.total}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Recently introduced</h2>
          <Link to="/timeline" className="card-link">Timeline →</Link>
        </div>
        {recent.length === 0 ? (
          <p className="empty">No foods logged yet — start by tapping “Tried today” above.</p>
        ) : (
          <ul className="recent-list">
            {recent.map((f) => (
              <li key={f.id} className="recent-item">
                <span className="recent-emoji" aria-hidden>{CATEGORY_EMOJI[f.category]}</span>
                <div className="recent-body">
                  <span className="recent-name">{f.name}</span>
                  <span className="recent-date">{formatDate(f.introDate!)}</span>
                </div>
                <span className="recent-react">
                  {f.reaction ? '⚠️' : f.liked ? '😋' : f.disliked ? '😝' : '🍽️'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function StatCard({
  value,
  label,
  tone,
}: {
  value: number;
  label: string;
  tone: string;
}) {
  return (
    <div className={`stat stat-${tone}`}>
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}
