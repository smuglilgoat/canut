import { describe, expect, it } from 'vitest';
import { applyBrandChart, buildFeedback, categoryGroup, scoreCandidate } from './scoring';
import type { BrandSizeEntry, Candidate, Hunt, Profile, WardrobeItem } from './types';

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

  it('learns from prefer/dismiss feedback', () => {
    const mk = (status: Candidate['status'], brand: string, colour: string): Candidate => ({ ...base, id: `f-${status}-${brand}`, brand, colour, status, styleTags: ['heritage-workwear'] });
    const hunts: Hunt[] = [
      { id: 'h1', createdAt: '', title: '', params: {}, items: [mk('preferred', 'Carhartt WIP', 'olive'), mk('dismissed', 'Nike', 'black')] },
    ];
    const fb = buildFeedback(hunts);
    expect(fb.brands['carhartt wip']).toBe(1);
    expect(fb.brands.nike).toBe(-1);
    const liked = scoreCandidate({ ...base, brand: 'Carhartt WIP', colour: 'olive' }, profile, [], { feedback: fb });
    const plain = scoreCandidate({ ...base, brand: 'Carhartt WIP', colour: 'olive' }, profile, []);
    expect(liked.total).toBeGreaterThan(plain.total);
    expect(liked.feedback.notes.join(' ')).toContain('Brand you preferred');
    const disliked = scoreCandidate({ ...base, brand: 'Nike', colour: 'black' }, profile, [], { feedback: fb });
    expect(disliked.feedback.notes.join(' ')).toContain('Brand you dismissed');
    expect(disliked.feedback.points).toBeLessThan(0);
  });

  it('flags duplicates of owned pieces and previously seen finds', () => {
    const owned: WardrobeItem[] = [
      { id: 'w1', kind: 'item', name: 'Olive field jacket', category: 'jacket', colour: 'olive', brand: 'Barbour', size: 'S', styleTags: ['heritage-workwear'], notes: '', photos: [], createdAt: '' },
    ];
    const ownDup: Candidate = { ...base, id: 'd1', brand: 'Barbour', colour: 'olive', title: 'Barbour olive field jacket' };
    const s1 = scoreCandidate(ownDup, profile, owned);
    expect(s1.duplicates.join(' ')).toContain('Similar to owned');
    const prior: Candidate[] = [{ ...base, id: 'p1', url: 'https://www.vinted.fr/items/999', title: 'Chore coat duck canvas', brand: 'Other', colour: 'blue' }];
    const s2 = scoreCandidate({ ...base, id: 'd2', url: 'https://www.vinted.fr/items/999', brand: 'X', colour: 'red' }, profile, [], { prior });
    expect(s2.duplicates.join(' ')).toContain('Seen in another hunt');
    const clean = scoreCandidate({ ...base, id: 'd3', url: 'https://www.vinted.fr/items/12345', brand: 'Zara', colour: 'red', title: 'Linen overshirt' }, profile, [], { prior });
    expect(clean.duplicates).toEqual([]);
  });

  it('applies stored brand size charts only when measurements are missing', () => {
    const entries: BrandSizeEntry[] = [
      { id: 'bs1', brand: 'Brooks Brothers', model: '346 oxford', sizeLabel: 'S', category: 'shirt', garment: { pitToPit: 49.5 }, source: 'chart', updatedAt: '' },
    ];
    const noMeasure: Candidate = { ...base, id: 'x1', brand: 'Brooks Brothers', sizeLabel: 'S', category: 'shirt', garment: undefined };
    const applied = applyBrandChart(noMeasure, entries);
    expect(applied.garment).toEqual({ pitToPit: 49.5 });
    expect(applied.garmentSource).toContain('brand chart library');
    const withSeller: Candidate = { ...noMeasure, garment: { pitToPit: 52 }, garmentSource: 'seller' };
    expect(applyBrandChart(withSeller, entries)).toBe(withSeller);
    const wrongSize: Candidate = { ...noMeasure, sizeLabel: 'M' };
    expect(applyBrandChart(wrongSize, entries).garment).toBeUndefined();
  });
});
