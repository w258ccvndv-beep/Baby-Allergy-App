import { useMemo, useState } from 'react';
import { useApp } from '../App';
import type { Food } from '../data/types';
import {
  CATEGORY_EMOJI,
  CATEGORY_ORDER,
  EXPOSURES_FOR_ESTABLISHED,
  isIntroduced,
  todayISO,
} from '../lib/foodLogic';

type Filter = 'all' | 'todo' | 'introduced' | 'allergens' | 'firstFoods';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'todo', label: 'To try' },
  { key: 'introduced', label: 'Introduced' },
  { key: 'firstFoods', label: 'First foods' },
  { key: 'allergens', label: 'Allergens' },
];

export default function Foods() {
  const { foods, updateFood, resetAll } = useApp();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return foods.filter((f) => {
      if (q && !f.name.toLowerCase().includes(q)) return false;
      switch (filter) {
        case 'todo':
          return !isIntroduced(f);
        case 'introduced':
          return isIntroduced(f);
        case 'allergens':
          return f.allergen && f.allergen !== 'Rare Allergen';
        case 'firstFoods':
          return f.firstFood;
        default:
          return true;
      }
    });
  }, [foods, query, filter]);

  const grouped = useMemo(() => {
    return CATEGORY_ORDER.map((cat) => ({
      cat,
      items: filtered.filter((f) => f.category === cat),
    })).filter((g) => g.items.length > 0);
  }, [filtered]);

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">Foods</h1>
        <p className="page-sub">{filtered.length} shown · plan, log &amp; track</p>
      </header>

      <div className="search-wrap">
        <input
          className="search"
          type="search"
          placeholder="Search foods…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="chips">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            className={'chip' + (filter === f.key ? ' chip-active' : '')}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {grouped.length === 0 ? (
        <p className="empty">No foods match your search.</p>
      ) : (
        grouped.map((g) => (
          <section key={g.cat} className="food-group">
            <h2 className="group-title">
              <span aria-hidden>{CATEGORY_EMOJI[g.cat]}</span> {g.cat}
              <span className="group-count">{g.items.length}</span>
            </h2>
            <ul className="food-list">
              {g.items.map((f) => (
                <FoodRow
                  key={f.id}
                  food={f}
                  open={openId === f.id}
                  onToggle={() => setOpenId(openId === f.id ? null : f.id)}
                  onUpdate={(patch) => updateFood(f.id, patch)}
                />
              ))}
            </ul>
          </section>
        ))
      )}

      <div className="reset-row">
        <button
          className="btn btn-ghost"
          onClick={() => {
            if (confirm('Reset all tracking to the original workbook data?')) resetAll();
          }}
        >
          Reset tracking data
        </button>
      </div>
    </div>
  );
}

function FoodRow({
  food: f,
  open,
  onToggle,
  onUpdate,
}: {
  food: Food;
  open: boolean;
  onToggle: () => void;
  onUpdate: (patch: Partial<Food>) => void;
}) {
  const introduced = isIntroduced(f);
  return (
    <li className={'food-row' + (open ? ' food-row-open' : '')}>
      <button className="food-summary" onClick={onToggle} aria-expanded={open}>
        <span
          className={'check' + (introduced ? ' check-on' : '')}
          aria-hidden
        >
          {introduced ? '✓' : ''}
        </span>
        <span className="food-name">{f.name}</span>
        <span className="food-flags">
          {f.allergen && f.allergen !== 'Rare Allergen' && (
            <span className="tag tag-allergen">{f.allergen}</span>
          )}
          {f.reaction && <span className="tag tag-reaction">reaction</span>}
          {f.liked && <span className="tag tag-liked">liked</span>}
          {f.superfood && <span className="tag tag-super">★</span>}
        </span>
        <span className="food-caret" aria-hidden>{open ? '▾' : '▸'}</span>
      </button>

      {open && (
        <div className="food-detail">
          <div className="detail-badges">
            {f.fpies && <span className="badge">FPIES risk</span>}
            {f.iron && <span className="badge badge-iron">Iron</span>}
            {f.calcium && <span className="badge badge-cal">Calcium</span>}
            {f.firstFood && <span className="badge badge-first">First food</span>}
            {f.deemedSafe && <span className="badge badge-safe">Deemed safe</span>}
          </div>

          <label className="field">
            <span>First introduced</span>
            <input
              type="date"
              value={f.introDate ?? ''}
              onChange={(e) => onUpdate({ introDate: e.target.value || null })}
            />
          </label>

          {!introduced && (
            <button
              className="btn btn-small"
              onClick={() => onUpdate({ introDate: todayISO() })}
            >
              Tried today
            </button>
          )}

          {introduced && (
            <>
              <div className="field">
                <span>Repeat exposures (aim for {EXPOSURES_FOR_ESTABLISHED}+)</span>
                <div className="try-row">
                  <Toggle label="2nd" on={f.try2} onClick={() => onUpdate({ try2: !f.try2 })} />
                  <Toggle label="3rd" on={f.try3} onClick={() => onUpdate({ try3: !f.try3 })} />
                  <Toggle label="4th" on={f.try4} onClick={() => onUpdate({ try4: !f.try4 })} />
                </div>
              </div>

              <div className="field">
                <span>Reaction</span>
                <div className="try-row">
                  <Toggle
                    label="😋 Liked"
                    on={f.liked}
                    onClick={() => onUpdate({ liked: !f.liked, disliked: false })}
                  />
                  <Toggle
                    label="😝 Disliked"
                    on={f.disliked}
                    onClick={() => onUpdate({ disliked: !f.disliked, liked: false })}
                  />
                  <Toggle
                    label="⚠️ Allergic"
                    on={f.reaction}
                    danger
                    onClick={() => onUpdate({ reaction: !f.reaction })}
                  />
                </div>
              </div>

              <label className="field">
                <span>Notes</span>
                <textarea
                  rows={2}
                  placeholder="Rash, amount offered, texture…"
                  value={f.notes}
                  onChange={(e) => onUpdate({ notes: e.target.value })}
                />
              </label>
            </>
          )}
        </div>
      )}
    </li>
  );
}

function Toggle({
  label,
  on,
  danger,
  onClick,
}: {
  label: string;
  on: boolean;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={
        'toggle' + (on ? ' toggle-on' : '') + (danger && on ? ' toggle-danger' : '')
      }
      onClick={onClick}
      aria-pressed={on}
    >
      {label}
    </button>
  );
}
