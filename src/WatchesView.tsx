import { useState } from 'react';
import { api } from './api';
import { watchUrl } from './watches';
import type { Hunt, Watch } from './types';

const splitList = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

export default function WatchesView({ watches, hunts, onReload }: { watches: Watch[]; hunts: Hunt[]; onReload: () => Promise<void> }) {
  const [form, setForm] = useState({ name: '', searchText: '', maxPrice: '', sizes: '' });
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!form.name.trim() || !form.searchText.trim()) return;
    setBusy(true);
    try {
      await api('/watches', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          searchText: form.searchText.trim(),
          maxPrice: form.maxPrice ? Number(form.maxPrice) : undefined,
          sizes: splitList(form.sizes),
          conditionMin: 'good',
        }),
      });
      setForm({ name: '', searchText: '', maxPrice: '', sizes: '' });
      await onReload();
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id: string) => {
    if (!window.confirm('Delete this watch?')) return;
    await api(`/watches/${id}`, { method: 'DELETE' });
    await onReload();
  };

  return (
    <div className="page">
      <section>
        <h2>New saved search</h2>
        <p className="hint">
          A watch is a Vinted.fr search you want re-run. Open its link to see the live search, or ask the agent to run it; each run is imported with the watch attached so new drops get a NEW badge.
        </p>
        <div className="grid-form">
          <label>
            Name
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Wool coat watch" />
          </label>
          <label>
            Search text (Vinted keywords)
            <input value={form.searchText} onChange={(e) => setForm({ ...form, searchText: e.target.value })} placeholder="manteau laine" />
          </label>
          <label>
            Max price (€)
            <input type="number" min={1} value={form.maxPrice} onChange={(e) => setForm({ ...form, maxPrice: e.target.value })} placeholder="40" />
          </label>
          <label>
            Sizes (comma-separated)
            <input value={form.sizes} onChange={(e) => setForm({ ...form, sizes: e.target.value })} placeholder="S, M" />
          </label>
        </div>
        <div className="savebar">
          <button className="primary" disabled={busy || !form.name.trim() || !form.searchText.trim()} onClick={submit}>
            Save watch
          </button>
        </div>
      </section>

      <section>
        <h2>Watches ({watches.length})</h2>
        {watches.length === 0 && <p className="hint">No watches yet — add one above.</p>}
        <div className="cards">
          {watches.map((w) => {
            const runs = hunts.filter((h) => h.watchId === w.id);
            return (
              <div className="card" key={w.id}>
                <div className="card-body">
                  <div className="card-top">
                    <strong>{w.name}</strong>
                    <button className="ghost" onClick={() => remove(w.id)}>
                      ×
                    </button>
                  </div>
                  <p className="meta">
                    “{w.searchText}”{w.maxPrice != null ? ` · ≤ ${w.maxPrice} €` : ''}
                    {w.sizes?.length ? ` · sizes ${w.sizes.join(', ')}` : ''} · condition {w.conditionMin ?? 'good'}+
                  </p>
                  <p className="meta">
                    Runs: {runs.length}
                    {w.lastRunAt ? ` · last ${new Date(w.lastRunAt).toLocaleString()}` : ' · never run yet'}
                  </p>
                  <div className="actions">
                    <a className="link" href={watchUrl(w)} target="_blank" rel="noreferrer">
                      Open Vinted search ↗
                    </a>
                    <button
                      onClick={async () => {
                        const url = watchUrl(w);
                        try {
                          await navigator.clipboard.writeText(`Run this Canut watch “${w.name}” (id ${w.id}) on ${url} — sizes ${w.sizes?.join(', ') || 'any'}, ≤ ${w.maxPrice ?? 'any'} €, and import with watchId ${w.id}.`);
                        } catch {
                          window.prompt('Watch run request', `watchId ${w.id} — ${url}`);
                        }
                      }}
                    >
                      Copy run request
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
