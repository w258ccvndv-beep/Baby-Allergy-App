import type { AllergenName, Category, Food } from '../data/types';

/** A food counts as "introduced" once it has a first-introduction date. */
export function isIntroduced(f: Food): boolean {
  return Boolean(f.introDate);
}

/** Number of recorded exposures for a food (first intro + repeat tries). */
export function exposureCount(f: Food): number {
  if (!isIntroduced(f)) return 0;
  return 1 + (f.try2 ? 1 : 0) + (f.try3 ? 1 : 0) + (f.try4 ? 1 : 0);
}

export type AllergenStatus = 'not-started' | 'in-progress' | 'reaction' | 'established';

/** Allergens should be offered several times before being considered tolerated.
 *  We treat 3+ exposures with no reaction as "established". */
export const EXPOSURES_FOR_ESTABLISHED = 3;

export interface AllergenProgress {
  name: AllergenName;
  status: AllergenStatus;
  /** Best (highest) exposure count across the foods for this allergen. */
  exposures: number;
  introduced: boolean;
  reaction: boolean;
  foods: Food[];
}

/** The Big 9 (US labelling) — the ones every plan should track deliberately. */
export const BIG_ALLERGENS: AllergenName[] = [
  'Eggs',
  "Cow's Milk",
  'Peanuts',
  'Tree Nuts',
  'Soy',
  'Wheat',
  'Fish',
  'Shellfish',
  'Sesame',
];

export function allergenProgress(foods: Food[]): AllergenProgress[] {
  return BIG_ALLERGENS.map((name) => {
    const matching = foods.filter((f) => f.allergen === name);
    const introduced = matching.some(isIntroduced);
    const reaction = matching.some((f) => f.reaction);
    const exposures = matching.reduce((max, f) => Math.max(max, exposureCount(f)), 0);

    let status: AllergenStatus = 'not-started';
    if (reaction) status = 'reaction';
    else if (exposures >= EXPOSURES_FOR_ESTABLISHED) status = 'established';
    else if (introduced) status = 'in-progress';

    return {
      name,
      status,
      exposures,
      introduced,
      reaction,
      foods: matching.sort((a, b) => a.name.localeCompare(b.name)),
    };
  });
}

export const CATEGORY_ORDER: Category[] = [
  'Fruits',
  'Vegetables / Herbs',
  'Grains',
  'Legumes',
  'Dairy',
  'Meat',
  'Fish',
  'Nuts & Seeds',
  'Special',
];

export const CATEGORY_EMOJI: Record<Category, string> = {
  Fruits: '🍓',
  'Vegetables / Herbs': '🥦',
  Grains: '🌾',
  Legumes: '🫘',
  Dairy: '🧀',
  Meat: '🍗',
  Fish: '🐟',
  'Nuts & Seeds': '🥜',
  Special: '✨',
};

export interface CategoryProgress {
  category: Category;
  total: number;
  introduced: number;
}

export function categoryProgress(foods: Food[]): CategoryProgress[] {
  return CATEGORY_ORDER.map((category) => {
    const inCat = foods.filter((f) => f.category === category);
    return {
      category,
      total: inCat.length,
      introduced: inCat.filter(isIntroduced).length,
    };
  }).filter((c) => c.total > 0);
}

export interface Stats {
  introduced: number;
  total: number;
  liked: number;
  reactions: number;
  allergensEstablished: number;
  allergensTotal: number;
}

export function computeStats(foods: Food[]): Stats {
  const progress = allergenProgress(foods);
  return {
    introduced: foods.filter(isIntroduced).length,
    total: foods.length,
    liked: foods.filter((f) => f.liked).length,
    reactions: foods.filter((f) => f.reaction).length,
    allergensEstablished: progress.filter((p) => p.status === 'established').length,
    allergensTotal: BIG_ALLERGENS.length,
  };
}

/** Recommended next foods to plan: workbook "first foods" that aren't introduced
 *  yet. Prioritise allergens (early, repeat exposure matters) and superfoods. */
export function suggestedNext(foods: Food[], limit = 8): Food[] {
  return foods
    .filter((f) => f.firstFood && !isIntroduced(f))
    .sort((a, b) => {
      const score = (f: Food) =>
        (f.allergen && f.allergen !== 'Rare Allergen' ? 2 : 0) +
        (f.superfood ? 1 : 0) +
        (f.iron ? 1 : 0);
      return score(b) - score(a) || a.name.localeCompare(b.name);
    })
    .slice(0, limit);
}

export interface TimelineEntry {
  date: string;
  foods: Food[];
}

/** Foods grouped by their introduction date, most recent first. */
export function buildTimeline(foods: Food[]): TimelineEntry[] {
  const byDate = new Map<string, Food[]>();
  for (const f of foods) {
    if (!f.introDate) continue;
    const list = byDate.get(f.introDate) ?? [];
    list.push(f);
    byDate.set(f.introDate, list);
  }
  return [...byDate.entries()]
    .map(([date, list]) => ({
      date,
      foods: list.sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function formatDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}
