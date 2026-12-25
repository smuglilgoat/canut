import { useMemo } from 'react';
import { buildOutfits, type OutfitSlot } from './outfits';
import type { Hunt, Profile, WardrobeItem } from './types';

const SLOT_LABEL: Record<OutfitSlot, string> = {
  outer: 'Outerwear',
  top: 'Top',
  bottom: 'Bottom',
  shoes: 'Shoes',
};

export default function OutfitsView({ profile, wardrobe, hunts }: { profile: Profile; wardrobe: WardrobeItem[]; hunts: Hunt[] }) {
  const hunt = [...hunts].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const candidates = useMemo(() => (hunt?.items ?? []).filter((i) => (i.status ?? 'new') !== 'dismissed'), [hunt]);
  const outfits = useMemo(() => buildOutfits(profile, wardrobe, candidates, 12), [profile, wardrobe, candidates]);

  return (
    <div className="page">
      <section>
        <h2>Outfit suggestions</h2>
        <p className="hint">
          Full fits: outerwear + top + bottom + shoes, mixing what you own with {hunt ? `“${hunt.title}” finds` : 'hunt finds (none imported yet, owned-only fits)'}. Dismissed finds and
          retired wardrobe pieces are left out; items that fail your fit check are not suggested.
        </p>
      </section>
      {outfits.length === 0 ? (
        <p className="hint">Not enough pieces in every slot yet (need outerwear, top, bottom and shoes).</p>
      ) : (
        <div className="outfits">
          {outfits.map((o) => (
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
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
