import { categoryGroup, matchedStyleIds, scoreCandidate, type CategoryGroup, type Feedback } from './scoring';
import type { Candidate, Profile, WardrobeItem } from './types';

export type OutfitSlot = 'outer' | 'top' | 'bottom' | 'shoes';

export type OutfitPiece = {
  key: string;
  slot: OutfitSlot;
  name: string;
  detail: string;
  image?: string;
  owned: boolean;
  price?: number;
  url?: string;
  fitNote?: string;
};

export type OutfitSuggestion = {
  id: string;
  pieces: OutfitPiece[]; // outer, top, bottom, shoes
  totalNew: number;
  styleScore: number;
  colourScore: number;
  score: number;
  matchedStyles: string[];
  colourNote: string;
};

const SLOT_OF: Record<CategoryGroup, OutfitSlot | null> = {
  outerwear: 'outer',
  top: 'top',
  bottom: 'bottom',
  shoes: 'shoes',
  other: null,
};

const NEUTRAL = ['black', 'white', 'off white', 'off-white', 'grey', 'light grey', 'charcoal', 'navy', 'olive', 'beige', 'cream', 'brown', 'khaki', 'tan', 'ecru', 'stone', 'dark green'];

const isNeutral = (colour = '') => {
  const c = colour.toLowerCase();
  return !c || NEUTRAL.some((n) => c.includes(n));
};

const hasAvoided = (colour: string, avoided: string[]) => {
  const c = colour.toLowerCase();
  return c !== '' && avoided.some((a) => a.trim() && (c.includes(a.trim().toLowerCase()) || a.trim().toLowerCase().includes(c)));
};

type Pooled = { piece: OutfitPiece; colour: string; styleIds: string[] };

export function buildOutfits(profile: Profile, wardrobe: WardrobeItem[], huntItems: Candidate[], limit = 12, feedback?: Feedback): OutfitSuggestion[] {
  const weights = new Map(profile.styles.filter((s) => s.weight > 0).map((s) => [s.id, s.weight]));
  const names = new Map(profile.styles.map((s) => [s.id, s.name]));
  const slots: Record<OutfitSlot, Pooled[]> = { outer: [], top: [], bottom: [], shoes: [] };

  for (const item of wardrobe) {
    if (item.kind !== 'item' || item.retired) continue;
    const slot = SLOT_OF[categoryGroup(item.category || item.name)];
    if (!slot) continue;
    slots[slot].push({
      piece: {
        key: `w:${item.id}`,
        slot,
        name: item.name,
        detail: [item.brand, item.size, item.colour].filter(Boolean).join(' · '),
        image: item.photos[0],
        owned: true,
      },
      colour: item.colour ?? '',
      styleIds: matchedStyleIds(item.styleTags, profile),
    });
  }

  for (const c of huntItems) {
    const slot = SLOT_OF[categoryGroup(c.category ?? '')];
    if (!slot) continue;
    const sc = scoreCandidate(c, profile, wardrobe, { feedback });
    if (sc.fit.verdict === 'off') continue;
    slots[slot].push({
      piece: {
        key: `h:${c.id}`,
        slot,
        name: c.title,
        detail: [c.brand, c.sizeLabel && `size ${c.sizeLabel}`, c.colour].filter(Boolean).join(' · '),
        image: c.image,
        owned: false,
        price: c.price,
        url: c.url,
        fitNote: sc.fit.verdict === 'uncertain' ? 'fit to check' : undefined,
      },
      colour: c.colour ?? '',
      styleIds: matchedStyleIds(c.styleTags ?? [], profile),
    });
  }

  if (!slots.outer.length || !slots.top.length || !slots.bottom.length || !slots.shoes.length) return [];

  const all: OutfitSuggestion[] = [];
  for (const o of slots.outer) {
    for (const t of slots.top) {
      for (const b of slots.bottom) {
        for (const s of slots.shoes) {
          const combo: Pooled[] = [o, t, b, s];
          const counts = new Map<string, number>();
          for (const p of combo) for (const id of p.styleIds) counts.set(id, (counts.get(id) ?? 0) + 1);
          const shared = [...counts.entries()].filter(([, n]) => n >= 2);
          if (shared.length === 0) continue;

          let styleRaw = 0;
          for (const [id, n] of counts) styleRaw += (weights.get(id) ?? 0) * (n >= 2 ? 1 : 0.35);
          const styleScore = Math.min(100, Math.round(Math.min(1, styleRaw / 6) * 100));

          const colours = combo.map((p) => p.colour);
          const avoided = colours.some((c) => hasAvoided(c, profile.colours.avoided));
          const accents = colours.filter((c) => !isNeutral(c)).length;
          let colourScore = 100;
          let colourNote = 'neutral palette mix';
          if (avoided) {
            colourScore = 0;
            colourNote = 'uses an avoided colour';
          } else if (accents === 1) {
            colourScore = 85;
            colourNote = 'neutral mix with one accent colour';
          } else if (accents > 1) {
            colourScore = 50;
            colourNote = `${accents} accent colours together`;
          }

          const newPieces = combo.filter((p) => !p.piece.owned);
          const totalNew = Math.round(newPieces.reduce((a, p) => a + (p.piece.price ?? 0), 0) * 100) / 100;
          const score = Math.round(styleScore * 0.7 + colourScore * 0.3 - Math.min(10, totalNew / 10) + (4 - newPieces.length) * 2);
          const matchedStyles = shared.map(([id]) => names.get(id) ?? id);

          all.push({
            id: combo.map((p) => p.piece.key).join('|'),
            pieces: combo.map((p) => p.piece),
            totalNew,
            styleScore,
            colourScore,
            score,
            matchedStyles,
            colourNote,
          });
        }
      }
    }
  }

  all.sort((a, b) => b.score - a.score || a.totalNew - b.totalNew || a.id.localeCompare(b.id));

  // keep the list varied: at most 4 outfits per outer piece and 3 per top piece
  const picked: OutfitSuggestion[] = [];
  const byOuter = new Map<string, number>();
  const byTop = new Map<string, number>();
  for (const o of all) {
    const outerCount = byOuter.get(o.pieces[0].key) ?? 0;
    const topCount = byTop.get(o.pieces[1].key) ?? 0;
    if (outerCount >= 4 || topCount >= 3) continue;
    picked.push(o);
    byOuter.set(o.pieces[0].key, outerCount + 1);
    byTop.set(o.pieces[1].key, topCount + 1);
    if (picked.length >= limit) break;
  }
  return picked;
}
