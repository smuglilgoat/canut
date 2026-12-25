# Canut

Local Vinted thread-finder: fit + style profile, wardrobe, and scored hunt results.

## Run

```sh
npm install
npm run dev        # http://localhost:8787
npm test           # scoring tests
npm run typecheck
npm run build
```

## Data

- `data/profile.json` — body measurements (cm, shoe size EU), brands (search list + size tendency), style dictionary (weights 0–5 + keywords), liked/avoided colours, anti-patterns.
- `data/wardrobe.json` — owned items and outfit photos; uploaded photos live in `data/uploads/` (gitignored).
- `data/hunts/<id>.json` — imported hunts (gitignored).

## Hunt import

`POST /api/hunts/import`:

```json
{
  "title": "Hunt title",
  "params": { "maxPrice": 40, "conditionMin": "good", "department": "men", "site": "vinted.fr" },
  "items": [
    {
      "url": "https://www.vinted.fr/items/123",
      "title": "Chore coat",
      "brand": "Carhartt WIP",
      "sizeLabel": "L",
      "price": 30,
      "currency": "EUR",
      "condition": "good",
      "sellerRating": 4.8,
      "image": "https://... or /uploads/...",
      "category": "jacket",
      "colour": "olive",
      "styleTags": ["heritage-workwear"],
      "garment": { "pitToPit": 55, "length": 71, "sleeve": 62 },
      "notes": "seller measured"
    }
  ]
}
```

`garment` values in cm; `pitToPit` and `waist` are flat half-measures. Optional `garmentSource` says where the numbers came from (seller measurements, brand size chart lookup, …) and is shown on the card. Scoring lives in `src/scoring.ts` and recomputes live in the UI from profile + wardrobe + candidate tags.

The **Outfits** tab assembles full fits (outerwear + top + bottom + shoes) from your wardrobe and non-dismissed hunt finds; retired wardrobe pieces (`retired: true`, e.g. items that don't fit or sizing references) are excluded from matching and outfits. Save/lock fits (localStorage), filter 100%-owned fits, and **Copy hunt brief** to turn missing pieces into the next hunt.

## v1.1 hunt loop

- **Feedback**: Prefer/Dismiss decisions across all hunts adjust scores (brand / colour / style tags). Shown as feedback notes on the card.
- **Duplicates & seen**: cards flag `Similar to owned` / `Seen in another hunt` and take a small penalty; the “hide similar/seen” filter removes them. Outfits ignore previously seen hunt items.
- **Shipping**: candidate `shipping` (EUR) displays as `price (+X € ship)`.
- **Measurement photos**: during a hunt, listing photos are inspected; legible garment numbers go into `garment` with `garmentSource: "photo: …"`; unreadable photos become a “ask seller” note instead.
- **Watches** (`/api/watches`, `data/watches.json`): saved Vinted searches; import a hunt with `watchId` to record a run, and items not in earlier runs of that watch get a **NEW** badge.
- **Brand size library** (`/api/brand-sizes`, `data/brandSizes.json`): stored garment measurements per brand + model + size; applied automatically to finds without seller measures, shown in Profile.
- **Data security**: `data/profile.json`, `data/wardrobe.json`, `data/watches.json`, `data/brandSizes.json` are gitignored; committed `*.example.json` seeds are copied on first run.
- **UI concepts**: static mockups in `public/designs/` → `/designs/index.html`.
