import { useApp } from '../App';
import { BABY_NAME } from '../data/foods';
import {
  CATEGORY_EMOJI,
  buildTimeline,
  exposureCount,
  formatDate,
} from '../lib/foodLogic';

export default function Timeline() {
  const { foods } = useApp();
  const entries = buildTimeline(foods);
  const totalFoods = entries.reduce((n, e) => n + e.foods.length, 0);

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">Timeline</h1>
        <p className="page-sub">
          {totalFoods} food{totalFoods === 1 ? '' : 's'} introduced over{' '}
          {entries.length} day{entries.length === 1 ? '' : 's'}
        </p>
      </header>

      {entries.length === 0 ? (
        <div className="card">
          <p className="empty">
            Nothing logged yet. Head to <strong>Foods</strong> and set an
            introduction date to start building {BABY_NAME}&apos;s timeline.
          </p>
        </div>
      ) : (
        <ol className="timeline">
          {entries.map((entry) => (
            <li key={entry.date} className="tl-entry">
              <div className="tl-marker" aria-hidden>
                <span className="tl-dot" />
              </div>
              <div className="tl-body">
                <time className="tl-date">{formatDate(entry.date)}</time>
                <div className="tl-foods">
                  {entry.foods.map((f) => {
                    const exposures = exposureCount(f);
                    return (
                      <article
                        key={f.id}
                        className={'tl-food' + (f.reaction ? ' tl-food-reaction' : '')}
                      >
                        <span className="tl-emoji" aria-hidden>
                          {CATEGORY_EMOJI[f.category]}
                        </span>
                        <div className="tl-food-main">
                          <span className="tl-food-name">{f.name}</span>
                          <span className="tl-food-meta">
                            {f.allergen && f.allergen !== 'Rare Allergen' && (
                              <span className="tag tag-allergen">{f.allergen}</span>
                            )}
                            <span className="tag tag-exposure">
                              {exposures}× exposure{exposures === 1 ? '' : 's'}
                            </span>
                          </span>
                          {f.notes && <p className="tl-note">“{f.notes}”</p>}
                        </div>
                        <span className="tl-react" title={reactionTitle(f)}>
                          {f.reaction ? '⚠️' : f.liked ? '😋' : f.disliked ? '😝' : '🍽️'}
                        </span>
                      </article>
                    );
                  })}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function reactionTitle(f: {
  reaction: boolean;
  liked: boolean;
  disliked: boolean;
}): string {
  if (f.reaction) return 'Allergic reaction noted';
  if (f.liked) return 'Liked it';
  if (f.disliked) return 'Disliked it';
  return 'Tried';
}
