import { useState } from 'react';
import { AVOID_FOODS } from '../data/foods';

export default function Avoid() {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const items = AVOID_FOODS.filter(
    (a) => !q || a.food.toLowerCase().includes(q) || a.risk.toLowerCase().includes(q),
  );

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">Foods to avoid</h1>
        <p className="page-sub">
          20 foods that aren&apos;t safe as-is for babies — and how to adapt them
        </p>
      </header>

      <div className="notice">
        Choking and safety reference. Always supervise meals and check with your
        pediatrician about your baby&apos;s readiness.
      </div>

      <div className="search-wrap">
        <input
          className="search"
          type="search"
          placeholder="Search foods or risks…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <ul className="avoid-list">
        {items.map((a) => (
          <li key={a.num} className="avoid-card">
            <div className="avoid-head">
              <span className="avoid-food">{a.food}</span>
              <span className="avoid-risk">{a.risk}</span>
            </div>
            <p className="avoid-adapt">
              <strong>Adapt:</strong> {a.adapt}
            </p>
          </li>
        ))}
      </ul>
      {items.length === 0 && <p className="empty">No matches.</p>}
    </div>
  );
}
