import type { Hunt, Watch } from './types';

export function watchUrl(w: Pick<Watch, 'searchText' | 'maxPrice'>): string {
  const q = new URLSearchParams({ search_text: w.searchText });
  if (w.maxPrice != null) q.set('price_to', String(w.maxPrice));
  return `https://www.vinted.fr/catalog?${q.toString()}`;
}

/** URLs seen in earlier runs of the same watch (for NEW badges). */
export function previousWatchUrls(hunts: Hunt[], current: Hunt): Set<string> {
  const out = new Set<string>();
  if (!current.watchId) return out;
  for (const h of hunts) {
    if (h.id === current.id || h.watchId !== current.watchId) continue;
    if (h.createdAt >= current.createdAt) continue;
    for (const it of h.items) if (it.url) out.add(it.url);
  }
  return out;
}
