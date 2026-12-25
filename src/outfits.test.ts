import { describe, expect, it } from 'vitest';
import { buildOutfits } from './outfits';
import { scoreCandidate } from './scoring';
import type { Candidate, Profile, WardrobeItem } from './types';

const profile: Profile = {
  measurements: { chest: 98 },
  brands: [],
  styles: [
    { id: '90s-minimal', name: '90s minimal', weight: 3, keywords: [] },
    { id: 'smart-casual', name: 'Smart casual', weight: 2, keywords: [] },
  ],
  colours: { liked: ['black', 'grey', 'beige'], avoided: ['neon green'] },
  antiPatterns: [],
};

const w = (id: string, name: string, category: string, tags: string[], extra: Partial<WardrobeItem> = {}): WardrobeItem => ({
  id,
  kind: 'item',
  name,
  category,
  colour: 'grey',
  brand: '',
  size: '',
  styleTags: tags,
  notes: '',
  photos: [],
  createdAt: '',
  ...extra,
});

const wardrobe: WardrobeItem[] = [
  w('o1', 'Beige zip blouson', 'jacket', ['90s-minimal', 'smart-casual'], { colour: 'beige' }),
  w('t1', 'White mock-neck tee', 't-shirt', ['90s-minimal'], { colour: 'white' }),
  w('b1', 'Grey corduroy trousers', 'trousers', ['90s-minimal', 'smart-casual'], { colour: 'grey' }),
  w('s1', 'Black Puma sneakers', 'sneakers', ['90s-minimal', 'smart-casual'], { colour: 'black' }),
  w('x1', 'Old retired jacket', 'jacket', ['90s-minimal'], { retired: true }),
];

const jacket: Candidate = {
  id: 'h1',
  url: '',
  title: 'Harrington jacket',
  price: 30,
  category: 'jacket',
  colour: 'grey',
  styleTags: ['90s-minimal', 'smart-casual'],
  status: 'new',
};
const tooSmall: Candidate = {
  id: 'h2',
  url: '',
  title: 'Tiny jacket',
  price: 20,
  category: 'jacket',
  colour: 'grey',
  styleTags: ['90s-minimal'],
  garment: { pitToPit: 40 },
  status: 'new',
};

describe('scoreCandidate retired items', () => {
  it('ignores retired wardrobe items for complements/upgrades', () => {
    const s = scoreCandidate({ ...jacket, category: 'shoes' } as Candidate, profile, wardrobe);
    expect(s.complements.concat(s.upgrades).map((c) => c.name)).not.toContain('Old retired jacket');
  });
});

describe('buildOutfits', () => {
  it('assembles full 4-piece fits from owned + hunt pieces', () => {
    const outfits = buildOutfits(profile, wardrobe, [jacket, tooSmall], 20);
    expect(outfits.length).toBeGreaterThan(0);
    for (const o of outfits) {
      expect(o.pieces.map((p) => p.slot)).toEqual(['outer', 'top', 'bottom', 'shoes']);
      expect(o.pieces.some((p) => p.key === 'w:x1')).toBe(false); // retired excluded
    }
    expect(outfits.some((o) => o.pieces.every((p) => p.owned) && o.totalNew === 0)).toBe(true);
    const withJacket = outfits.find((o) => o.pieces[0].key === 'h:h1');
    expect(withJacket).toBeTruthy();
    expect(withJacket!.totalNew).toBe(30);
    expect(withJacket!.pieces[0].owned).toBe(false);
    expect(withJacket!.matchedStyles).toContain('90s minimal');
  });

  it('never suggests a hunt item that fails fit', () => {
    const outfits = buildOutfits(profile, wardrobe, [jacket, tooSmall], 20);
    expect(outfits.every((o) => o.pieces.every((p) => p.key !== 'h:h2'))).toBe(true);
  });

  it('penalises clashing accent colours', () => {
    const accentTop: Candidate = {
      id: 'h3',
      url: '',
      title: 'Red shirt',
      price: 10,
      category: 'shirt',
      colour: 'red',
      styleTags: ['90s-minimal'],
      status: 'new',
    };
    const accentShoe: Candidate = {
      id: 'h4',
      url: '',
      title: 'Yellow sneakers',
      price: 10,
      category: 'sneakers',
      colour: 'yellow',
      styleTags: ['90s-minimal'],
      status: 'new',
    };
    const outfits = buildOutfits(profile, wardrobe, [accentTop, accentShoe], 50);
    const clash = outfits.find((o) => o.pieces.some((p) => p.key === 'h:h3') && o.pieces.some((p) => p.key === 'h:h4'));
    expect(clash?.colourScore).toBe(50);
  });
});
