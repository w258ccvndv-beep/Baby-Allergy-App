export type Category =
  | 'Dairy'
  | 'Fish'
  | 'Fruits'
  | 'Grains'
  | 'Legumes'
  | 'Meat'
  | 'Nuts & Seeds'
  | 'Vegetables / Herbs'
  | 'Special';

/** The "Big 9" common allergens plus the catch-all the workbook uses. */
export type AllergenName =
  | "Cow's Milk"
  | 'Eggs'
  | 'Fish'
  | 'Peanuts'
  | 'Sesame'
  | 'Shellfish'
  | 'Soy'
  | 'Tree Nuts'
  | 'Wheat'
  | 'Rare Allergen';

export interface Food {
  id: string;
  name: string;
  category: Category;
  /** Which allergen this food exposes the baby to, if any. */
  allergen: AllergenName | null;
  /** Food Protein-Induced Enterocolitis Syndrome risk flag. */
  fpies: boolean;
  calcium: boolean;
  iron: boolean;
  superfood: boolean;
  /** Recommended as a "first food" in the workbook (the FFF column). */
  firstFood: boolean;
  deemedSafe: boolean;
  /** ISO date (yyyy-mm-dd) of the first introduction, or null if not yet tried. */
  introDate: string | null;
  /** Repeat-exposure tracking — allergens need several successful exposures. */
  try2: boolean;
  try3: boolean;
  try4: boolean;
  reaction: boolean;
  liked: boolean;
  disliked: boolean;
  notes: string;
}

export interface AvoidItem {
  num: number;
  food: string;
  risk: string;
  adapt: string;
}
