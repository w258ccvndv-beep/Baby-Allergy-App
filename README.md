# 🍃 First Foods — Baby Allergy & Weaning Tracker

A mobile-first web app for planning and tracking a baby's first foods, allergen
introductions, and baby-led weaning journey. The data baseline comes from the
**"Leo First Foods, Allergens and Baby-Led Weaning"** workbook.

## Features

- **Home** — a dashboard with overall progress, a Big-9 **allergen plan**
  (tracking repeat exposures, since allergens need to be offered several times
  before being considered established), an "up next" planner of recommended
  first foods, food-group progress, and recently introduced foods.
- **Timeline** — every introduced food laid out chronologically by date, with
  exposure counts, reactions, and notes.
- **Foods** — the full catalog of 150 foods, searchable and filterable
  (to try / introduced / first foods / allergens). Tap a food to log its
  introduction date, repeat exposures, whether baby liked it, any allergic
  reaction, and notes.
- **Avoid** — the "20 foods never to feed babies" safety reference, with the
  risk for each and how to adapt it.

All tracking edits are saved to your browser's `localStorage`, so your progress
persists between visits. The food catalog ships as seed data generated from the
workbook.

## Data model

The seed data lives in [`src/data/foods.ts`](src/data/foods.ts) (generated from
the workbook). Each food carries its category, the allergen it exposes (if any),
nutrient flags (iron, calcium, superfood), a "first food" recommendation flag,
and the FPIES risk flag — plus the tracking fields (intro date, repeat tries,
liked/disliked, reaction, notes).

## Getting started

```bash
npm install
npm run dev      # start the dev server
npm run build    # type-check + production build
npm run preview  # preview the production build
```

Requires Node 18+.

> This app is an organizational aid, not medical advice. Always follow your
> pediatrician's guidance on introducing allergens and on your baby's readiness
> for solids.
