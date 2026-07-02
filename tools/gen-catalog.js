#!/usr/bin/env node
// Generates the food catalog for both apps from Leo's "First Foods" spreadsheet
// export (foods.json produced by parsing the xlsx). Emits:
//   catalog.js                              — web app data
//   ios/TinyTastes/Model/FoodCatalog.swift  — iOS seed data
// Re-run: node tools/gen-catalog.js path/to/foods.json
const fs = require('fs');
const path = require('path');

const src = process.argv[2];
if (!src) { console.error('usage: gen-catalog.js foods.json'); process.exit(1); }
let foods = JSON.parse(fs.readFileSync(src, 'utf8'));
foods = foods.filter(f => f.name && !/unhide rows/i.test(f.name));

const EMOJI = {
  'Eggs':'🥚','Labneh':'🥛','Paneer':'🧀','Ricotta Cheese':'🧀','Yogurt':'🥛','Butter':'🧈',
  'Cottage Cheese':'🧀','Goat Cheese':'🧀','Mascarpone':'🧀','Milk':'🥛','Mozzarella':'🧀',
  'Queso Fresco':'🧀','Sour Cream':'🥛','Crab':'🦀','Mackerel (canned)':'🐟','Salmon':'🐟',
  'Sardines':'🐟','Trout (rainbow or steelhead)':'🐟','Cod':'🐟','Lobster':'🦞','Shrimp':'🦐',
  'Tilapia':'🐟','Apple':'🍎','Banana':'🍌','Mango':'🥭','Papaya':'🍈','Plantain':'🍌',
  'Apricot':'🍑','Asian Pear':'🍐','Blackberries':'🍇','Blueberries':'🫐','Canteloupe':'🍈',
  'Cherries':'🍒','Coconut':'🥥','Coconut Milk':'🥥','Grape':'🍇','Grapefruit':'🍊',
  'Honeydew Melon':'🍈','Kiwi':'🥝','Lemon':'🍋','Lime':'🍋','Orange':'🍊','Peach':'🍑',
  'Pear':'🍐','Pineapple':'🍍','Strawberries':'🍓','Watermelon':'🍉','Star Fruit':'⭐',
  'Bread':'🍞','Pasta':'🍝','Noodles':'🍜','Rice':'🍚','Oats':'🥣','Tortilla (Flour)':'🫓',
  'Chickpeas':'🫘','Lentils':'🫘','Edamame':'🫛','Tofu':'🥡','Chicken':'🍗','Chicken Liver':'🍗',
  'Turkey':'🦃','Ground Beef':'🥩','Bone-In Steak':'🥩','Bone Marrow':'🦴','Spare Rib Bone':'🍖',
  'Peanut Butter':'🥜','Almond Butter':'🌰','Cashew Butter':'🌰','Walnut':'🌰','Hazelnut':'🌰',
  'Pecans':'🌰','Pistachio':'🌰','Sunflower Seed Butter':'🌻','Pumpkin Seed Butter':'🎃',
  'Chia Seed':'🌱','Hemp Seeds':'🌱','Olive Oil':'🫒','Sesame / Tahini':'🫓','Kimchi':'🥬',
  'Pizza':'🍕','Avocado':'🥑','Broccoli':'🥦','Carrot':'🥕','Corn Cob':'🌽','Cucumber':'🥒',
  'Eggplant':'🍆','Garlic':'🧄','Ginger':'🫚','Green Beans':'🫛','Kale':'🥬','Mushroom':'🍄',
  'Onion':'🧅','Peas':'🫛','Potato':'🥔','Pumpkin':'🎃','Sweet Potato':'🍠','Tomatoes':'🍅',
  'Bell Pepper':'🫑','Spinach':'🥬','Zucchini':'🥒','Cauliflower':'🥦','Romanesco':'🥦',
  'Taro':'🍠','Yam':'🍠','Turmeric':'🫚','Parsnip':'🥕','Nopal':'🌵','Turnip':'🥔',
};
const CATEGORY_EMOJI = {
  'Dairy':'🥛','Fish':'🐟','Fruits':'🍇','Grains':'🌾','Legumes':'🫘','Meat':'🍖',
  'Nuts & Seeds':'🌰','Special':'🍽️','Vegetables / Herbs':'🥬',
};
const emojiFor = (f) => EMOJI[f.name.trim()] || CATEGORY_EMOJI[f.category] || '🍴';

// Status seeded from the sheet:
//   allergic reaction ticked -> reaction; deemed safe -> tolerated;
//   intro date logged -> introducing; otherwise not started.
function status(f) {
  if (f.reaction) return 'reaction';
  if (f.deemedSafe) return 'established';
  if (f.introDate) return 'in_progress';
  return 'not_started';
}
// Tries recorded in the sheet beyond the dated intro (2nd/3rd/4th checkboxes).
const extraTries = (f) => [f.tries2, f.tries3, f.tries4].filter(Boolean).length;

const NEVER = [
  ['Apple wedges (raw)','Choking risk','Cook apple until soft or cut raw apple into thin slices'],
  ['Baby Carrots (raw)','Choking risk','Cook until soft and cut in half (or quarters) lengthwise'],
  ['Blueberries (whole)','Choking risk','Mash, cook, or flatten each berry into a disc before serving'],
  ['Breakfast Sausage Links','Choking risk, high sodium levels','Remove casing and finely chop or crumble. Serve sparingly due to sodium levels'],
  ['Candy & Chocolate','Choking risk, caffeine, sugar content','Avoid until the child has the skills to eat a variety of food'],
  ['Corn Kernels (loose)','Choking risk','Serve corn on the cob or puree loose kernels until smooth'],
  ['Deli Meat','Foodborne illness','Heat until steaming, then let cool'],
  ['Dried Fruit','Choking risk','Thoroughly rehydrate dried fruit and puree or finely chop it, then mix it into another soft food'],
  ['Grapes (whole)','Choking risk','Quarter grapes lengthwise or smash them until flat'],
  ['Honey','Infant botulism','Totally avoid until 12 months of age'],
  ['Hot Dogs','Choking risk, high sodium levels','Totally avoid until the child has the skills to eat high-risk foods'],
  ['Juice & Soda','Sugar content','Totally avoid until 12 months of age, then serve sparingly'],
  ['Nuts & Large Seeds (Whole)','Choking risk','Serve as nut/seed butter, or finely grind into a powder and sprinkle on finger foods or stir into soft foods'],
  ['Popcorn','Choking risk','Totally avoid until the child has the skills to eat high-risk foods'],
  ['Potato & Tortilla Chips','Choking risk','Wait until a child has more advanced chewing skills to serve chips on their own'],
  ['Raw & Smoked Fish','Foodborne illness','Opt for fully-cooked fish'],
  ['Raw Milk Cheese','Foodborne illness','Opt for pasteurized cheeses'],
  ['Shellfish (Whole)','Choking risk, foodborne illness','Cook thoroughly and finely chop'],
  ['Shrimp','Choking risk, foodborne illness','Cook it thoroughly and slice in half lengthwise; avoid cutting shrimp into small, round pieces'],
  ['String Cheese','Choking risk','Opt for long, flat slices of cheeses like fresh mozzarella or swiss cheese'],
];

/* ---------------- web: catalog.js ---------------- */
const webFoods = foods.map(f => ({
  name: f.name.trim(),
  emoji: emojiFor(f),
  category: f.category,
  allergen: f.allergen,
  fpies: f.fpies, calcium: f.calcium, iron: f.iron, superfood: f.superfood, fff: f.fff,
  status: status(f),
  introDate: f.introDate || null,
  sheetTries: extraTries(f),
  liked: f.liked, disliked: f.disliked,
  ideas: f.note || '',
}));

const webOut = `/* Generated from "Leo First Foods - Allergens and Baby Led Weaning" spreadsheet
 * by tools/gen-catalog.js — do not edit by hand; re-run the generator instead. */
var FOOD_CATALOG = ${JSON.stringify(webFoods, null, 1)};

/* "20 Foods Never to Feed Babies" — [food, why, how to adapt] */
var NEVER_FOODS = ${JSON.stringify(NEVER, null, 1)};
`;
fs.writeFileSync(path.join(__dirname, '..', 'catalog.js'), webOut);

/* ---------------- iOS: FoodCatalog.swift ---------------- */
const q = (s) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
const rows = foods.map(f => {
  const parts = [
    `name: ${q(f.name.trim())}`, `emoji: ${q(emojiFor(f))}`,
    `category: ${q(f.category)}`, `allergen: ${q(f.allergen)}`,
  ];
  if (f.fpies) parts.push('fpies: true');
  if (f.calcium) parts.push('calcium: true');
  if (f.iron) parts.push('iron: true');
  if (f.superfood) parts.push('superfood: true');
  if (f.fff) parts.push('fff: true');
  if (f.deemedSafe) parts.push('deemedSafe: true');
  if (f.introDate) parts.push(`introDate: ${q(f.introDate)}`);
  const t = extraTries(f);
  if (t) parts.push(`sheetTries: ${t}`);
  if (f.reaction) parts.push('hadReaction: true');
  if (f.liked) parts.push('liked: true');
  if (f.disliked) parts.push('disliked: true');
  if (f.note) parts.push(`note: ${q(f.note)}`);
  return `        SeedFood(${parts.join(', ')}),`;
}).join('\n');

const neverRows = NEVER.map(n =>
  `        NeverFood(name: ${q(n[0])}, reason: ${q(n[1])}, adapt: ${q(n[2])}),`
).join('\n');

const swiftOut = `import Foundation

// Generated from "Leo First Foods - Allergens and Baby Led Weaning" spreadsheet
// by tools/gen-catalog.js — do not edit by hand; re-run the generator instead.

/// One row of the First Foods spreadsheet used to seed the app.
struct SeedFood {
    var name: String
    var emoji: String
    var category: String
    var allergen: String
    var fpies: Bool = false
    var calcium: Bool = false
    var iron: Bool = false
    var superfood: Bool = false
    var fff: Bool = false
    var deemedSafe: Bool = false
    var introDate: String? = nil   // ISO yyyy-MM-dd from the sheet
    var sheetTries: Int = 0        // 2nd/3rd/4th-try checkboxes ticked
    var hadReaction: Bool = false
    var liked: Bool = false
    var disliked: Bool = false
    var note: String = ""
}

/// An entry from the "20 Foods Never to Feed Babies" sheet.
struct NeverFood: Identifiable {
    let name: String
    let reason: String
    let adapt: String
    var id: String { name }
}

enum FoodCatalog {
    static let seeds: [SeedFood] = [
${rows}
    ]

    static let neverFeed: [NeverFood] = [
${neverRows}
    ]
}
`;
fs.writeFileSync(path.join(__dirname, '..', 'ios', 'TinyTastes', 'Model', 'FoodCatalog.swift'), swiftOut);

console.log('foods:', webFoods.length,
  '| tolerated:', webFoods.filter(f => f.status === 'established').length,
  '| introducing:', webFoods.filter(f => f.status === 'in_progress').length);
console.log('wrote catalog.js and ios/TinyTastes/Model/FoodCatalog.swift');
