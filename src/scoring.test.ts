import { describe, expect, it } from 'vitest';
import { categoryGroup, scoreCandidate } from './scoring';
import type { Candidate, Profile, WardrobeItem } from './types';

const profile: Profile = {
  measurements: { chest: 98, waist: 80, hips: 96, shoulders: 46, sleeve: 62, jacketLength: 70, inseam: 78, rise: 30, shoeSize: 43, footLength: 27 },
  brands: [{ name: 'Carhartt WIP', search: true, tendency: 'runs small', note: 'size up in detroit' }],
  styles: [
    { id: 'heritage-workwear', name: 'Heritage workwear', weight: 4, keywords: ['chore coat'] },
    { id: '90s-minimal', name: '90s minimal', weight: 3, keywords: ['minimalist'] },
  ],
  colours: { liked: ['olive', 'navy'], avoided: ['neon green'] },
  antiPatterns: ['logo'],
};

const base: Candidate = {
  id: 'c1',
  url: 'https://www.vinted.fr/items/1',
  title: 'Chore coat duck canvas',
  price: 30,
  currency: 'EUR',
  category: 'jacket',
  colour: 'olive',
  styleTags: ['heritage-workwear'],
  garment: { pitToPit: 55, length: 71, sleeve: 62 },
  status: 'new',
};

const wardrobe: WardrobeItem[] = [
  { id: 'w1', kind: 'item', name: 'Grey wool trousers', category: 'trousers', colour: 'grey', brand: 'COS', size: 'M', styleTags: ['heritage-workwear'], notes: '', photos: [], createdAt: '' },
  { id: 'w2', kind: 'item', name: 'Olive field jacket', category: 'jacket', colour: 'olive', brand: 'Barbour', size: 'M', styleTags: ['heritage-workwear'], notes: '', photos: [], createdAt: '' },
];

describe('categoryGroup', () => {
  it('maps listing categories', () => {
    expect(categoryGroup('T-shirt')).toBe('top');
    expect(categoryGroup('wool coat')).toBe('outerwear');
    expect(categoryGroup('chino trousers')).toBe('bottom');
    expect(categoryGroup('leather boots')).toBe('shoes');
    expect(categoryGroup('scarf')).toBe('other');
  });
});

describe('scoreCandidate', () => {
  it('rates a well-measured outerwear fit as good and pairs with wardrobe', () => {
    const s = scoreCandidate(base, profile, wardrobe);
    expect(s.fit.verdict).toBe('good');
    expect(s.fit.points).toBe(45);
    expect(s.style.matched).toEqual(['Heritage workwear']);
    expect(s.style.colour).toBe('liked');
    expect(s.complements.map((c) => c.name)).toContain('Grey wool trousers');
    expect(s.upgrades.map((c) => c.name)).toContain('Olive field jacket');
    expect(s.flags).toEqual([]);
    expect(s.total).toBe(93); // 45 + 28 + 5 + 10 + 5
  });

  it('fails fit when the garment is clearly too small', () => {
    const tiny: Candidate = { ...base, garment: { pitToPit: 46 }, title: 'Slim jacket', styleTags: [] };
    const s = scoreCandidate(tiny, profile, []);
    expect(s.fit.verdict).toBe('off');
    expect(s.fit.points).toBe(7);
    expect(s.total).toBeLessThan(30);
  });

  it('marks fit uncertain when only a size label exists', () => {
    const noMeasure: Candidate = { ...base, garment: undefined, sizeLabel: 'L', brand: 'Carhartt WIP' };
    const s = scoreCandidate(noMeasure, profile, []);
    expect(s.fit.verdict).toBe('uncertain');
    expect(s.fit.reasons.join(' ')).toContain('Size label L only');
    expect(s.fit.reasons.join(' ')).toContain('Brand tends to run small');
  });

  it('checks bottom waist and inseam', () => {
    const trousers: Candidate = {
      ...base,
      category: 'trousers',
      garment: { waist: 40, inseam: 78, rise: 30 },
      styleTags: [],
    };
    const s = scoreCandidate(trousers, profile, []);
    expect(s.fit.verdict).toBe('good');
    expect(s.fit.reasons.join(' ')).toContain('Waist fits');
  });

  it('matches shoe size label against EU shoe size', () => {
    const boots: Candidate = { ...base, category: 'boots', sizeLabel: '43', garment: undefined, styleTags: [] };
    const s = scoreCandidate(boots, profile, []);
    expect(s.fit.verdict).toBe('good');
    const big: Candidate = { ...boots, sizeLabel: '46' };
    expect(scoreCandidate(big, profile, []).fit.verdict).toBe('off');
  });

  it('flags anti-patterns and avoided colours', () => {
    const bad: Candidate = { ...base, title: 'Big logo hoodie', colour: 'neon green', styleTags: [] };
    const s = scoreCandidate(bad, profile, []);
    expect(s.flags).toContain('Anti-pattern: logo');
    expect(s.flags).toContain('Colour avoided: neon green');
    expect(s.total).toBe(0);
  });

  it('gives neutral style when no styles are active', () => {
    const idle = { ...profile, styles: profile.styles.map((st) => ({ ...st, weight: 0 })) };
    const s = scoreCandidate({ ...base, styleTags: [] }, idle, []);
    expect(s.style.points).toBe(18); // 50 * 0.35 = 17.5 -> 18
  });
});
