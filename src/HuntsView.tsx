import { useEffect, useMemo, useState } from 'react';
import { applyBrandChart, buildFeedback, scoreCandidate, type CandidateScore } from './scoring';
import { previousWatchUrls } from './watches';
import type { BrandSizeEntry, Candidate, CandidateStatus, Hunt, Profile, WardrobeItem } from './types';

type Filter = 'active' | 'all' | 'preferred' | 'dismissed' | 'new';

const FIT_LABEL: Record<CandidateScore['fit']['verdict'], string> = {
  good: 'fit: good',
  uncertain: 'fit: check',
  off: 'fit: off',
};

export default function HuntsView({
  profile,
  wardrobe,
  hunts,
  brandSizes,
  onStatus,
}: {
  profile: Profile;
  wardrobe: WardrobeItem[];
  hunts: Hunt[];
  brandSizes: BrandSizeEntry[];
  onStatus: (huntId: string, itemId: string, status: CandidateStatus) => Promise<void>;
}) {
  const [huntId, setHuntId] = useState<string>(hunts[0]?.id ?? '');
  const [filter, setFilter] = useState<Filter>('active');
  const [minScore, setMinScore] = useState(0);
  const [hideDupes, setHideDupes] = useState(false);

  useEffect(() => {
    if (hunts.length > 0 && !hunts.some((h) => h.id === huntId)) setHuntId(hunts[0].id);
  }, [hunts, huntId]);

  const hunt = hunts.find((h) => h.id === huntId);
  const feedback = useMemo(() => buildFeedback(hunts), [hunts]);
  const prior = useMemo(() => hunts.filter((h) => h.id !== huntId).flatMap((h) => h.items), [hunts, huntId]);
  const priorUrls = useMemo(() => (hunt ? previousWatchUrls(hunts, hunt) : new Set<string>()), [hunts, hunt]);

  const scored = useMemo(() => {
    if (!hunt) return [];
    return hunt.items
      .map((raw) => {
        const item = applyBrandChart(raw, brandSizes);
        const score = scoreCandidate(item, profile, wardrobe, { feedback, prior });
        return { item, score, isNew: !!hunt.watchId && !!raw.url && !priorUrls.has(raw.url) };
      })
      .sort((a, b) => b.score.total - a.score.total);
  }, [hunt, profile, wardrobe, brandSizes, feedback, prior, priorUrls]);

  const visible = scored.filter(({ item, score }) => {
    const status = item.status ?? 'new';
    if (status === 'dismissed' && filter !== 'all' && filter !== 'dismissed') return false;
    if (status === 'preferred' && filter === 'new') return false;
    if (filter === 'preferred' && status !== 'preferred') return false;
    if (filter === 'dismissed' && status !== 'dismissed') return false;
    if (filter === 'new' && status !== 'new') return false;
    if (hideDupes && score.duplicates.length > 0) return false;
    return score.total >= minScore;
  });
  const dupeCount = scored.filter((s) => s.score.duplicates.length > 0).length;
  const newCount = scored.filter((s) => s.isNew).length;

  if (hunts.length === 0) {
    return (
      <div className="page">
        <section>
          <h2>Hunts</h2>
          <p className="hint">No hunts imported yet. Ask the agent to run a Vinted hunt, or POST candidates to /api/hunts/import.</p>
        </section>
      </div>
    );
  }

  const preferredCount = hunt ? hunt.items.filter((i) => i.status === 'preferred').length : 0;
  const params = hunt
    ? [
        hunt.params.maxPrice != null ? `≤ ${hunt.params.maxPrice} €` : '',
        hunt.params.conditionMin ? `condition: ${hunt.params.conditionMin}+` : '',
        hunt.params.department ?? '',
        hunt.params.site ?? '',
        hunt.params.notes ?? '',
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  return (
    <div className="page">
      <section className="hunt-head">
        <div>
          <h2>Hunts</h2>
          <select value={huntId} onChange={(e) => setHuntId(e.target.value)}>
            {hunts.map((h) => (
              <option key={h.id} value={h.id}>
                {h.title} — {new Date(h.createdAt).toLocaleString()} ({h.items.length})
              </option>
            ))}
          </select>
          {params && <p className="hint">{params}</p>}
        </div>
        <div className="filters">
          <label>
            Show
            <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
              <option value="active">not dismissed</option>
              <option value="preferred">preferred shortlist ({preferredCount})</option>
              <option value="new">new</option>
              <option value="dismissed">dismissed</option>
              <option value="all">all</option>
            </select>
          </label>
          <label>
            Min score
            <input type="number" min={0} max={100} step={5} value={minScore} onChange={(e) => setMinScore(Number(e.target.value) || 0)} />
          </label>
          <label className="inline" style={{ alignSelf: 'flex-end' }}>
            <input type="checkbox" checked={hideDupes} onChange={(e) => setHideDupes(e.target.checked)} />
            hide similar/seen ({dupeCount})
          </label>
        </div>
      </section>

      <p className="hint">
        {visible.length} of {scored.length} items shown{newCount ? ` · ${newCount} new since last run of this watch` : ''} · scores recompute live from your profile, wardrobe, feedback and
        brand size library.
      </p>

      <div className="cards hunt-cards">
        {visible.map(({ item, score, isNew }) => (
          <CandidateCard key={item.id} item={item} score={score} huntId={huntId} onStatus={onStatus} isNew={isNew} />
        ))}
      </div>
    </div>
  );
}

function CandidateCard({
  item,
  score,
  huntId,
  onStatus,
  isNew,
}: {
  item: Candidate;
  score: CandidateScore;
  huntId: string;
  onStatus: (huntId: string, itemId: string, status: CandidateStatus) => Promise<void>;
  isNew: boolean;
}) {
  const status = item.status ?? 'new';
  const badgeClass = score.total >= 70 ? 'hi' : score.total >= 45 ? 'mid' : 'low';
  const [busy, setBusy] = useState(false);

  const setStatus = async (s: CandidateStatus) => {
    setBusy(true);
    try {
      await onStatus(huntId, item.id, s);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className={`card hunt-card ${status === 'dismissed' ? 'dismissed' : ''} ${status === 'preferred' ? 'preferred' : ''}`}>
      {item.image ? (
        <a href={item.url} target="_blank" rel="noreferrer">
          <img className="card-img" src={item.image} alt={item.title} loading="lazy" />
        </a>
      ) : (
        <div className="card-img placeholder">no photo</div>
      )}
      <div className="card-body">
        <div className="card-top">
          <a className="title" href={item.url} target="_blank" rel="noreferrer">
            {item.title}
          </a>
          <div className={`score ${badgeClass}`} title="Score /100">
            {score.total}
          </div>
        </div>
        <p className="meta">
          {[
            item.brand,
            item.sizeLabel && `size ${item.sizeLabel}`,
            `${item.price} ${item.currency ?? 'EUR'}${item.shipping != null ? ` (+${item.shipping} € ship)` : ''}`,
            item.condition,
            item.sellerRating != null && `seller ${item.sellerRating}★`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <div className="chips">
          {isNew && <span className="chip new-chip">NEW</span>}
          <span className={`chip fit-${score.fit.verdict}`}>{FIT_LABEL[score.fit.verdict]}</span>
          {item.colour && <span className="tag">{item.colour}</span>}
          {score.style.colour === 'liked' && <span className="chip good">liked colour</span>}
          {score.style.colour === 'avoided' && <span className="chip bad">avoided colour</span>}
          {item.styleTags?.map((t) => (
            <span className="tag" key={t}>
              {t}
            </span>
          ))}
        </div>
        <ul className="why">
          {score.fit.reasons.map((r, i) => (
            <li key={`f${i}`}>{r}</li>
          ))}
          {item.garmentSource && <li className="source-line">Measurements source: {item.garmentSource}</li>}
          {score.style.matched.length > 0 && <li>Matches styles: {score.style.matched.join(', ')}</li>}
          {score.complements.map((c) => (
            <li key={`c${c.name}`} className="good-line">
              {c.reason}
            </li>
          ))}
          {score.upgrades.map((u) => (
            <li key={`u${u.name}`} className="good-line">
              {u.reason}
            </li>
          ))}
          {score.feedback.notes.map((n, i) => (
            <li key={`fb${i}`} className={score.feedback.points >= 0 ? 'good-line' : 'bad-line'}>
              {n}
            </li>
          ))}
          {score.duplicates.map((d) => (
            <li key={d} className="bad-line">
              {d}
            </li>
          ))}
          {score.flags.map((f) => (
            <li key={f} className="bad-line">
              {f}
            </li>
          ))}
        </ul>
        {item.notes && <p className="notes">{item.notes}</p>}
        <div className="actions">
          <button className={status === 'preferred' ? 'primary' : ''} disabled={busy} onClick={() => setStatus(status === 'preferred' ? 'new' : 'preferred')}>
            {status === 'preferred' ? '★ Preferred' : '☆ Prefer'}
          </button>
          <button className={status === 'dismissed' ? 'danger' : ''} disabled={busy} onClick={() => setStatus(status === 'dismissed' ? 'new' : 'dismissed')}>
            {status === 'dismissed' ? 'Dismissed' : 'Dismiss'}
          </button>
          <a className="link" href={item.url} target="_blank" rel="noreferrer">
            Open on Vinted ↗
          </a>
        </div>
      </div>
    </article>
  );
}
