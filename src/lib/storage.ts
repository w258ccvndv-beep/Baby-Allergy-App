import { useCallback, useEffect, useState } from 'react';
import type { Food } from '../data/types';
import { SEED_FOODS } from '../data/foods';

const STORAGE_KEY = 'baby-allergy-app:foods:v1';

/** Merge persisted tracking data onto the current seed list.
 *  Seed data is the source of truth for the food catalog (names, allergens,
 *  nutrients); localStorage only carries the user's tracking edits. This way
 *  new seed foods show up after an update without wiping the user's progress. */
function loadFoods(): Food[] {
  let stored: Record<string, Partial<Food>> = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Food[];
      stored = Object.fromEntries(parsed.map((f) => [f.id, f]));
    }
  } catch {
    // Corrupt storage — fall back to seed data.
  }
  return SEED_FOODS.map((seed) => {
    const s = stored[seed.id];
    if (!s) return { ...seed };
    return {
      ...seed,
      introDate: s.introDate ?? seed.introDate,
      try2: s.try2 ?? seed.try2,
      try3: s.try3 ?? seed.try3,
      try4: s.try4 ?? seed.try4,
      reaction: s.reaction ?? seed.reaction,
      liked: s.liked ?? seed.liked,
      disliked: s.disliked ?? seed.disliked,
      deemedSafe: s.deemedSafe ?? seed.deemedSafe,
      notes: s.notes ?? seed.notes,
    };
  });
}

export function useFoods() {
  const [foods, setFoods] = useState<Food[]>(loadFoods);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(foods));
    } catch {
      // Storage full or unavailable — keep working in-memory.
    }
  }, [foods]);

  const updateFood = useCallback((id: string, patch: Partial<Food>) => {
    setFoods((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  }, []);

  const resetAll = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setFoods(SEED_FOODS.map((f) => ({ ...f })));
  }, []);

  return { foods, updateFood, resetAll };
}
