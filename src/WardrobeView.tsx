import { useState } from 'react';
import { api } from './api';
import type { WardrobeItem } from './types';

type FormState = {
  id?: string;
  kind: 'item' | 'outfit';
  name: string;
  category: string;
  colour: string;
  brand: string;
  size: string;
  styleTags: string;
  notes: string;
  photos: string[];
  retired: boolean;
};

const EMPTY: FormState = { kind: 'item', name: '', category: '', colour: '', brand: '', size: '', styleTags: '', notes: '', photos: [], retired: false };
const splitList = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

const toDataUrl = (f: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(f);
  });

export default function WardrobeView({ wardrobe, onReload }: { wardrobe: WardrobeItem[]; onReload: () => Promise<void> }) {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [busy, setBusy] = useState(false);

  const patch = (p: Partial<FormState>) => setForm((f) => ({ ...f, ...p }));

  const submit = async () => {
    setBusy(true);
    try {
      const payload = { ...form, styleTags: splitList(form.styleTags) };
      if (form.id) await api(`/wardrobe/${form.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      else await api('/wardrobe', { method: 'POST', body: JSON.stringify(payload) });
      setForm(EMPTY);
      await onReload();
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Delete this wardrobe entry?')) return;
    await api(`/wardrobe/${id}`, { method: 'DELETE' });
    if (form.id === id) setForm(EMPTY);
    await onReload();
  };

  return (
    <div className="page">
      <section>
        <h2>{form.id ? 'Edit entry' : 'Add to wardrobe'}</h2>
        <p className="hint">Items are your own clothes; “outfit photo” entries take only a photo, tags and notes.</p>
        <div className="grid-form">
          <label>
            Kind
            <select value={form.kind} onChange={(e) => patch({ kind: e.target.value as FormState['kind'] })}>
              <option value="item">Clothing item</option>
              <option value="outfit">Outfit / flat-lay photo</option>
            </select>
          </label>
          <label>
            Name
            <input value={form.name} onChange={(e) => patch({ name: e.target.value })} placeholder="e.g. Olive field jacket" />
          </label>
          <label>
            Category
            <input value={form.category} onChange={(e) => patch({ category: e.target.value })} placeholder="jacket, trousers, shoes..." />
          </label>
          <label>
            Colour
            <input value={form.colour} onChange={(e) => patch({ colour: e.target.value })} placeholder="olive" />
          </label>
          <label>
            Brand
            <input value={form.brand} onChange={(e) => patch({ brand: e.target.value })} />
          </label>
          <label>
            Size
            <input value={form.size} onChange={(e) => patch({ size: e.target.value })} />
          </label>
          <label className="span2">
            Style tags (comma-separated, match style ids or names, e.g. heritage-workwear, 90s-minimal)
            <input value={form.styleTags} onChange={(e) => patch({ styleTags: e.target.value })} />
          </label>
          <label className="span2">
            Notes
            <textarea rows={2} value={form.notes} onChange={(e) => patch({ notes: e.target.value })} />
          </label>
          <label className="inline span2">
            <input type="checkbox" checked={form.retired} onChange={(e) => patch({ retired: e.target.checked })} />
            Retired / reference only — doesn't fit or not worn; excluded from matching and outfit suggestions
          </label>
          <label className="span2">
            Photos
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={async (e) => {
                const files = Array.from(e.target.files ?? []);
                const urls = await Promise.all(files.map(toDataUrl));
                patch({ photos: [...form.photos, ...urls] });
                e.target.value = '';
              }}
            />
          </label>
        </div>
        {form.photos.length > 0 && (
          <div className="thumbs">
            {form.photos.map((p, i) => (
              <div className="thumb-wrap" key={`${p.slice(-20)}-${i}`}>
                <img src={p} alt="" />
                <button className="ghost" onClick={() => patch({ photos: form.photos.filter((_, j) => j !== i) })}>
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="savebar">
          <button className="primary" disabled={busy || !form.name.trim()} onClick={submit}>
            {form.id ? 'Save changes' : 'Add entry'}
          </button>
          {form.id && (
            <button className="ghost" onClick={() => setForm(EMPTY)}>
              Cancel edit
            </button>
          )}
        </div>
      </section>

      <section>
        <h2>Wardrobe ({wardrobe.length})</h2>
        {wardrobe.length === 0 && <p className="hint">Nothing here yet — add your clothes or outfit photos above.</p>}
        <div className="cards">
          {wardrobe.map((w) => (
            <div className="card wardrobe-card" key={w.id}>
              {w.photos[0] ? <img className="card-img" src={w.photos[0]} alt={w.name} /> : <div className="card-img placeholder">no photo</div>}
              <div className="card-body">
                <div className="card-top">
                  <strong>{w.name}</strong>
                  <div className="chips">
                    {w.retired && <span className="chip bad">retired</span>}
                    <span className="chip">{w.kind === 'outfit' ? 'outfit' : w.category || 'item'}</span>
                  </div>
                </div>
                <p className="meta">
                  {[w.colour, w.brand, w.size].filter(Boolean).join(' · ')}
                </p>
                {w.styleTags.length > 0 && (
                  <div className="chips">
                    {w.styleTags.map((t) => (
                      <span className="tag" key={t}>
                        {t}
                      </span>
                    ))}
                  </div>
                )}
                {w.notes && <p className="notes">{w.notes}</p>}
                <div className="actions">
                  <button
                    onClick={() =>
                      setForm({
                        id: w.id,
                        kind: w.kind,
                        name: w.name,
                        category: w.category,
                        colour: w.colour,
                        brand: w.brand,
                        size: w.size,
                        styleTags: w.styleTags.join(', '),
                        notes: w.notes,
                        photos: w.photos,
                        retired: !!w.retired,
                      })
                    }
                  >
                    Edit
                  </button>
                  <button className="danger" onClick={() => remove(w.id)}>
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
