import type { Candidate, GarmentMeasurements, Measurements, Profile, WardrobeItem } from './types';

export type FitVerdict = 'good' | 'uncertain' | 'off';
export type CategoryGroup = 'top' | 'outerwear' | 'bottom' | 'shoes' | 'other';

export type CandidateScore = {
  total: number; // 0..100
  fit: { verdict: FitVerdict; points: number; reasons: string[] };
  style: { points: number; matched: string[]; colour: 'liked' | 'avoided' | 'neutral' };
  complements: Array<{ name: string; reason: string }>;
  upgrades: Array<{ name: string; reason: string }>;
  flags: string[];
};

export function categoryGroup(category = ''): CategoryGroup {
  const c = category.toLowerCase();
  if (/shoe|boot|sneaker|loafer|derby|trainer|sandal|heel/.test(c)) return 'shoes';
  if (/jacket|coat|parka|blazer|trench|windbreaker|overshirt|bomber|fleece/.test(c)) return 'outerwear';
  if (/trouser|pant|jean|chino|short|skirt/.test(c)) return 'bottom';
  if (/t-shirt|tee|shirt|polo|sweater|knit|hoodie|sweatshirt|cardigan|top|blouse/.test(c)) return 'top';
  return 'other';
}

const cm = (n: number) => `${Math.round(n * 10) / 10}cm`;

type FitCheck = { dim: string; status: FitVerdict; text: string };

function evaluateFit(candidate: Candidate, m: Measurements, profile: Profile) {
  const group = categoryGroup(candidate.category);
  const g: GarmentMeasurements = candidate.garment ?? {};
  const checks: FitCheck[] = [];
  const push = (dim: string, status: FitVerdict, text: string) => checks.push({ dim, status, text });
  const abs = (dim: string, garment: number | undefined, body: number | undefined, unit: string, good: number, uncertain: number, label: string) => {
    if (garment == null || body == null) return;
    const d = garment - body;
    if (Math.abs(d) <= good) push(dim, 'good', `${label} ${cm(garment)} close to your ${cm(body)}`);
    else if (Math.abs(d) <= uncertain) push(dim, 'uncertain', `${label} ${cm(garment)} is ${cm(Math.abs(d))} ${d > 0 ? 'longer' : 'shorter'} than your ${unit}`);
    else push(dim, 'off', `${label} ${cm(garment)} is ${cm(Math.abs(d))} ${d > 0 ? 'longer' : 'shorter'} than your ${unit}`);
  };

  if (group === 'top' || group === 'outerwear') {
    if (g.pitToPit != null && m.chest != null) {
      const ease = g.pitToPit * 2 - m.chest;
      if (group === 'top') {
        if (ease < 0) push('chest', 'off', `Chest too small: ${cm(ease)} ease against your ${cm(m.chest)} chest`);
        else if (ease > 35) push('chest', 'off', `Chest far too oversized: ${cm(ease)} ease`);
        else if (ease >= 4 && ease <= 18) push('chest', 'good', `Chest fits with ${cm(ease)} ease (pit-to-pit ${cm(g.pitToPit)})`);
        else push('chest', 'uncertain', `Chest ease ${cm(ease)} is ${ease < 4 ? 'tight' : 'loose'} (pit-to-pit ${cm(g.pitToPit)})`);
      } else {
        if (ease < 2) push('chest', 'off', `Too small to layer: ${cm(ease)} ease over your ${cm(m.chest)} chest`);
        else if (ease > 40) push('chest', 'off', `Outerwear far too big: ${cm(ease)} ease`);
        else if (ease >= 8 && ease <= 26) push('chest', 'good', `Layers well with ${cm(ease)} ease (pit-to-pit ${cm(g.pitToPit)})`);
        else push('chest', 'uncertain', `Chest ease ${cm(ease)} is ${ease < 8 ? 'tight for layering' : 'roomy'}`);
      }
    }
    if (group === 'outerwear') abs('length', g.length, m.jacketLength, 'your target', 5, 10, 'Length');
    abs('sleeve', g.sleeve, m.sleeve, 'your sleeve', 3, 6, 'Sleeve');
    abs('shoulder', g.shoulder, m.shoulders, 'your shoulders', 4, 7, 'Shoulder width');
  } else if (group === 'bottom') {
    if (g.waist != null && m.waist != null) {
      const ease = g.waist * 2 - m.waist;
      if (ease < -4) push('waist', 'off', `Waist too small: ${cm(ease)} ease against your ${cm(m.waist)} waist`);
      else if (ease > 14) push('waist', 'off', `Waist far too large: ${cm(ease)} ease`);
      else if (ease >= -2 && ease <= 6) push('waist', 'good', `Waist fits with ${cm(ease)} ease (flat waist ${cm(g.waist)})`);
      else push('waist', 'uncertain', `Waist ease ${cm(ease)} is ${ease < -2 ? 'tight' : 'loose'} (flat waist ${cm(g.waist)})`);
    }
    abs('inseam', g.inseam, m.inseam, 'your inseam', 4, 8, 'Inseam');
    abs('rise', g.rise, m.rise, 'your rise', 3, 6, 'Rise');
  } else if (group === 'shoes') {
    if (g.shoeLength != null && m.footLength != null) {
      const d = g.shoeLength - m.footLength;
      if (Math.abs(d) <= 1) push('shoeLength', 'good', `Insole ${cm(g.shoeLength)} matches your ${cm(m.footLength)} foot`);
      else if (Math.abs(d) <= 2) push('shoeLength', 'uncertain', `Insole ${cm(g.shoeLength)} is ${cm(Math.abs(d))} ${d > 0 ? 'long' : 'short'}`);
      else push('shoeLength', 'off', `Insole ${cm(g.shoeLength)} is ${cm(Math.abs(d))} off your ${cm(m.footLength)} foot`);
    }
    const labelSize = parseFloat(String(candidate.sizeLabel ?? '').replace(',', '.'));
    if (m.shoeSize != null && !Number.isNaN(labelSize)) {
      const d = labelSize - m.shoeSize;
      if (Math.abs(d) <= 0.5) push('shoeSize', 'good', `Size ${candidate.sizeLabel} matches your EU ${m.shoeSize}`);
      else if (Math.abs(d) <= 1.5) push('shoeSize', 'uncertain', `Size ${candidate.sizeLabel} is ${Math.abs(d)} off your EU ${m.shoeSize}`);
      else push('shoeSize', 'off', `Size ${candidate.sizeLabel} is far from your EU ${m.shoeSize}`);
    }
  }

  const reasons = checks.map((c) => c.text);
  const brand = profile.brands.find((b) => b.name.toLowerCase() === (candidate.brand ?? '').toLowerCase());
  if (brand && brand.tendency !== 'true') {
    reasons.push(`Brand tends to run ${brand.tendency === 'runs small' ? 'small' : 'large'}${brand.note ? ` (${brand.note})` : ''}`);
  }

  if (checks.length === 0) {
    const label = candidate.sizeLabel ? `Size label ${candidate.sizeLabel}` : 'No size info';
    return { verdict: 'uncertain' as FitVerdict, score: 55, reasons: [`${label} only — no garment measurements, check the listing`, ...reasons] };
  }
  const verdict: FitVerdict = checks.some((c) => c.status === 'off') ? 'off' : checks.some((c) => c.status === 'uncertain') ? 'uncertain' : 'good';
  const score = verdict === 'good' ? 100 : verdict === 'uncertain' ? 55 : 15;
  return { verdict, score, reasons };
}

/** Active style ids matched by a set of tags (tag may be a style id, name or keyword). */
export function matchedStyleIds(tags: string[], profile: Profile): string[] {
  const lower = tags.map((t) => t.toLowerCase());
  return profile.styles
    .filter((s) => s.weight > 0)
    .filter((s) => [s.id, s.name, ...s.keywords].some((k) => lower.includes(k.toLowerCase())))
    .map((s) => s.id);
}

function evaluateStyle(candidate: Candidate, profile: Profile) {
  const tags = (candidate.styleTags ?? []).map((t) => t.toLowerCase());
  const active = profile.styles.filter((s) => s.weight > 0);
  const matched: string[] = [];
  let weightSum = 0;
  for (const s of active) {
    const hit = [s.id, s.name, ...s.keywords].some((k) => tags.includes(k.toLowerCase()));
    if (hit) {
      matched.push(s.name);
      weightSum += s.weight;
    }
  }
  const styleScore = active.length === 0 ? 50 : Math.min(1, weightSum / 5) * 100;

  const colour = (candidate.colour ?? '').trim().toLowerCase();
  const has = (list: string[]) => colour !== '' && list.some((c) => c.trim() && (colour.includes(c.trim().toLowerCase()) || c.trim().toLowerCase().includes(colour)));
  const colourState: 'liked' | 'avoided' | 'neutral' = has(profile.colours.avoided) ? 'avoided' : has(profile.colours.liked) ? 'liked' : 'neutral';
  return { styleScore, matched, colour: colourState };
}

export function scoreCandidate(candidate: Candidate, profile: Profile, wardrobe: WardrobeItem[]): CandidateScore {
  const fit = evaluateFit(candidate, profile.measurements, profile);
  const style = evaluateStyle(candidate, profile);

  const candidateTags = new Set((candidate.styleTags ?? []).map((t) => t.toLowerCase()));
  const group = categoryGroup(candidate.category);
  const complements: Array<{ name: string; reason: string }> = [];
  const upgrades: Array<{ name: string; reason: string }> = [];
  for (const item of wardrobe) {
    if (item.kind !== 'item' || item.retired) continue;
    const shared = item.styleTags.filter((t) => candidateTags.has(t.toLowerCase()));
    if (shared.length === 0) continue;
    const itemGroup = categoryGroup(item.category || item.name);
    if (itemGroup === group && group !== 'other') {
      if (upgrades.length < 3) upgrades.push({ name: item.name, reason: `Alternative/upgrade for your ${item.name} (${shared.join(', ')})` });
    } else if (complements.length < 3) {
      complements.push({ name: item.name, reason: `Pairs with your ${item.name} (${shared.join(', ')})` });
    }
  }

  const hay = `${candidate.title} ${candidate.notes ?? ''} ${candidate.brand ?? ''} ${candidate.colour ?? ''}`.toLowerCase();
  const flags = profile.antiPatterns
    .filter((p) => p.trim() && hay.includes(p.trim().toLowerCase()))
    .map((p) => `Anti-pattern: ${p.trim()}`);
  if (style.colour === 'avoided') flags.push(`Colour avoided: ${candidate.colour}`);

  const fitPoints = fit.score * 0.45;
  const stylePoints = style.styleScore * 0.35;
  const colourPoints = style.colour === 'liked' ? 5 : style.colour === 'avoided' ? -15 : 0;
  const wardrobePoints = (complements.length ? 10 : 0) + (upgrades.length ? 5 : 0);
  const flagPenalty = Math.min(40, flags.length * 20);
  const total = Math.max(0, Math.min(100, Math.round(fitPoints + stylePoints + colourPoints + wardrobePoints - flagPenalty)));

  return {
    total,
    fit: { verdict: fit.verdict, points: Math.round(fitPoints), reasons: fit.reasons },
    style: { points: Math.round(stylePoints), matched: style.matched, colour: style.colour },
    complements,
    upgrades,
    flags,
  };
}
