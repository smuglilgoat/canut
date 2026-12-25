import { useMemo, useState } from 'react';
import { buildOutfits, type OutfitSlot, type OutfitSuggestion } from './outfits';
import { applyBrandChart, buildFeedback } from './scoring';
import type { BrandSizeEntry, Hunt, Profile, WardrobeItem } from './types';

const SLOT_LABEL: Record<OutfitSlot, string> = {
  outer: 'Outerwear',
  top: 'Top',
  bottom: 'Bottom',
  shoes: 'Shoes',
};

const SAVED_KEY = 'canut:savedOutfits';
const loadSaved = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
};

function briefFor(o: OutfitSuggestion): string {
  const missing = o.pieces.filter((p) => !p.owned);
  if (missing.length === 0) return 'Outfit is 100% owned — nothing to hunt.';
  return [
    `Hunt brief (${o.matchedStyles.join(', ')} · ${o.colourNote}):`,
    ...missing.map((p) => `- ${SLOT_LABEL[p.slot]}: ${p.name} — ${p.detail}${p.price != null ? ` — ≤ ${p.price} €` : ''}${p.url ? ` — ${p.url}` : ''}`),
  ].join('\n');
}

export default function OutfitsView({ profile, wardrobe, hunts, brandSizes }: { profile: Profile; wardrobe: WardrobeItem[]; hunts: Hunt[]; brandSizes: BrandSizeEntry[] }) {
  const [view, setView] = useState<'all' | 'saved' | 'owned'>('all');
  const [saved, setSaved] = useState<string[]>(loadSaved);
  const [copiedId, setCopiedId] = useState('');

  const sorted = useMemo(() => [...hunts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [hunts]);
  const hunt = sorted[0];
  const feedback = useMemo(() => buildFeedback(hunts), [hunts]);
  const prior = useMemo(() => sorted.slice(1).flatMap((h) => h.items), [sorted]);
  const candidates = useMemo(() => {
    const seen = new Set(prior.map((p) => p.url).filter(Boolean));
    return (hunt?.items ?? [])
      .filter((i) => (i.status ?? 'new') !== 'dismissed' && !(i.url && seen.has(i.url)))
      .map((i) => applyBrandChart(i, brandSizes));
  }, [hunt, brandSizes, prior]);
  const outfits = useMemo(() => buildOutfits(profile, wardrobe, candidates, 30, feedback), [profile, wardrobe, candidates, feedback]);
  const visible = outfits
    .filter((o) => (view === 'owned' ? o.pieces.every((p) => p.owned) : view === 'saved' ? saved.includes(o.id) : true))
    .slice(0, 12);

  const toggleSaved = (id: string) => {
    const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
    setSaved(next);
    localStorage.setItem(SAVED_KEY, JSON.stringify(next));
  };
  const copyBrief = async (o: OutfitSuggestion) => {
    const text = briefFor(o);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      window.prompt('Hunt brief', text);
    }
    setCopiedId(o.id);
    window.setTimeout(() => setCopiedId(''), 1800);
  };

  return (
    <div className="page">
      <section>
        <h2>Outfit suggestions</h2>
        <p className="hint">
          Full fits: outerwear + top + bottom + shoes, mixing what you own with {hunt ? `“${hunt.title}” finds` : 'hunt finds (none imported yet, owned-only fits)'}. Dismissed finds and retired
          wardrobe pieces are left out; items that fail your fit check are not suggested. Prior hunt finds are excluded to avoid repeats{prior.length ? ` (${prior.length} seen)` : ''}.
        </p>
        <div className="filters" style={{ marginBottom: 16 }}>
          <label>
            Show
            <select value={view} onChange={(e) => setView(e.target.value as typeof view)}>
              <option value="all">All fits</option>
              <option value="owned">100% owned ({outfits.filter((o) => o.pieces.every((p) => p.owned)).length})</option>
              <option value="saved">Saved fits ({saved.length})</option>
            </select>
          </label>
        </div>
      </section>
      {visible.length === 0 ? (
        <p className="hint">{view === 'saved' ? 'No saved fits yet — hit “Save fit” on one you like.' : 'Not enough pieces in every slot yet (need outerwear, top, bottom and shoes).'}</p>
      ) : (
        <div className="outfits">
          {visible.map((o) => (
            <article className="card outfit-card" key={o.id}>
              <div className="outfit-slots">
                {o.pieces.map((p) => (
                  <div className="outfit-slot" key={p.key}>
                    {p.image ? <img className="outfit-img" src={p.image} alt={p.name} loading="lazy" /> : <div className="outfit-img placeholder">no photo</div>}
                    <div className="outfit-info">
                      <span className="slot-label">{SLOT_LABEL[p.slot]}</span>
                      <div className="chips">
                        {p.owned ? <span className="chip good">owned</span> : <span className="chip new-chip">new · {p.price} €</span>}
                        {p.fitNote && <span className="chip fit-uncertain">{p.fitNote}</span>}
                      </div>
                      <p className="piece-name">{p.name}</p>
                      <p className="meta">{p.detail}</p>
                      {!p.owned && p.url && (
                        <a className="small-link" href={p.url} target="_blank" rel="noreferrer">
                          Open on Vinted ↗
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="outfit-foot">
                <div>
                  <strong>Match {o.score}</strong> <span className="meta">· styles {o.styleScore} · colour {o.colourScore}</span>
                </div>
                <div className={o.totalNew > 0 ? 'outfit-cost' : 'outfit-cost owned-all'}>{o.totalNew > 0 ? `Buy to complete: ${o.totalNew.toFixed(2)} €` : '100% your wardrobe'}</div>
                <div className="chips">
                  {o.matchedStyles.map((s) => (
                    <span className="tag" key={s}>
                      {s}
                    </span>
                  ))}
                </div>
                <p className="meta">{o.colourNote}</p>
                <div className="actions">
                  <button className={saved.includes(o.id) ? 'primary' : ''} onClick={() => toggleSaved(o.id)}>
                    {saved.includes(o.id) ? '★ Saved fit' : '☆ Save fit'}
                  </button>
                  <button onClick={() => copyBrief(o)}>{copiedId === o.id ? 'Brief copied ✓' : 'Copy hunt brief'}</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
