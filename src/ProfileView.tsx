import { useState } from 'react';
import { api } from './api';
import MeasureGuide from './MeasureGuide';
import type { BrandPref, BrandSizeEntry, MeasurementKey, Profile, StylePref } from './types';

const FIELDS: Array<[MeasurementKey, string]> = [
  ['height', 'Height (cm)'],
  ['chest', 'Chest / bust (cm)'],
  ['waist', 'Waist (cm)'],
  ['hips', 'Hips (cm)'],
  ['shoulders', 'Shoulders (cm)'],
  ['sleeve', 'Sleeve (cm)'],
  ['jacketLength', 'Jacket length (cm)'],
  ['inseam', 'Inseam (cm)'],
  ['rise', 'Rise (cm)'],
  ['neck', 'Neck (cm)'],
  ['shoeSize', 'Shoe size (EU)'],
  ['footLength', 'Foot length (cm)'],
];

const splitList = (s: string) => s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);

export default function ProfileView({
  profile,
  onChange,
  brandSizes,
  onDeleteBrandSize,
}: {
  profile: Profile;
  onChange: (p: Profile) => void;
  brandSizes: BrandSizeEntry[];
  onDeleteBrandSize: (id: string) => Promise<void>;
}) {
  const [saved, setSaved] = useState(false);
  const [guide, setGuide] = useState<MeasurementKey | null>(null);

  const patch = (p: Partial<Profile>) => {
    setSaved(false);
    onChange({ ...profile, ...p });
  };
  const setBrand = (i: number, patchB: Partial<BrandPref>) => {
    const brands = profile.brands.map((b, j) => (j === i ? { ...b, ...patchB } : b));
    patch({ brands });
  };
  const setStyle = (i: number, patchS: Partial<StylePref>) => {
    const styles = profile.styles.map((s, j) => (j === i ? { ...s, ...patchS } : s));
    patch({ styles });
  };
  const save = async () => {
    await api('/profile', { method: 'PUT', body: JSON.stringify(profile) });
    setSaved(true);
  };

  return (
    <div className="page">
      <section>
        <h2>Body measurements</h2>
        <div className="measure-layout">
          <div>
            <p className="hint">All in cm; shoe size in EU. Used with the garment measurements on listings to judge fit. Focus a field to see where it is measured.</p>
            <div className="grid-form">
              {FIELDS.map(([key, label]) => (
                <label key={key}>
                  {label}
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={profile.measurements[key] ?? ''}
                    onFocus={() => setGuide(key)}
                    onMouseEnter={() => setGuide(key)}
                    onChange={(e) => {
                      const m = { ...profile.measurements };
                      if (e.target.value === '') delete m[key];
                      else m[key] = Number(e.target.value);
                      patch({ measurements: m });
                    }}
                  />
                </label>
              ))}
            </div>
          </div>
          <MeasureGuide active={guide} />
        </div>
      </section>

      <section>
        <h2>Brands</h2>
        <p className="hint">Search list + size tendency notes used in fit verdicts.</p>
        <div className="rows">
          {profile.brands.map((b, i) => (
            <div className="row" key={`${b.name}-${i}`}>
              <input className="w-name" value={b.name} placeholder="Brand" onChange={(e) => setBrand(i, { name: e.target.value })} />
              <label className="inline">
                <input type="checkbox" checked={b.search} onChange={(e) => setBrand(i, { search: e.target.checked })} />
                search
              </label>
              <select value={b.tendency} onChange={(e) => setBrand(i, { tendency: e.target.value as BrandPref['tendency'] })}>
                <option value="true">true to size</option>
                <option value="runs small">runs small</option>
                <option value="runs large">runs large</option>
              </select>
              <input className="w-note" value={b.note} placeholder="note (e.g. size up in detroit)" onChange={(e) => setBrand(i, { note: e.target.value })} />
              <button className="ghost" onClick={() => patch({ brands: profile.brands.filter((_, j) => j !== i) })}>
                ×
              </button>
            </div>
          ))}
          <button onClick={() => patch({ brands: [...profile.brands, { name: '', search: true, tendency: 'true', note: '' }] })}>+ brand</button>
        </div>
      </section>

      <section>
        <h2>Style dictionary</h2>
        <p className="hint">Weight 0 turns a style off; 5 is love. Keywords help tag matching.</p>
        <div className="rows">
          {profile.styles.map((s, i) => (
            <div className="row" key={s.id}>
              <span className="w-name static">{s.name}</span>
              <input
                type="range"
                min={0}
                max={5}
                step={1}
                value={s.weight}
                onChange={(e) => setStyle(i, { weight: Number(e.target.value) })}
              />
              <span className="weight">{s.weight}</span>
              <input
                className="w-note"
                value={s.keywords.join(', ')}
                placeholder="keywords"
                onChange={(e) => setStyle(i, { keywords: splitList(e.target.value) })}
              />
              <button className="ghost" onClick={() => patch({ styles: profile.styles.filter((_, j) => j !== i) })}>
                ×
              </button>
            </div>
          ))}
          <button
            onClick={() =>
              patch({
                styles: [...profile.styles, { id: `style-${Date.now()}`, name: 'New style', weight: 2, keywords: [] }],
              })
            }
          >
            + style
          </button>
        </div>
      </section>

      <section>
        <h2>Colours & anti-patterns</h2>
        <div className="grid-form">
          <label>
            Liked colours
            <input
              value={profile.colours.liked.join(', ')}
              placeholder="black, navy, olive"
              onChange={(e) => patch({ colours: { ...profile.colours, liked: splitList(e.target.value) } })}
            />
          </label>
          <label>
            Avoided colours
            <input
              value={profile.colours.avoided.join(', ')}
              placeholder="neon, pink"
              onChange={(e) => patch({ colours: { ...profile.colours, avoided: splitList(e.target.value) } })}
            />
          </label>
          <label className="span2">
            Anti-patterns (words/phrases in title, notes, brand or colour)
            <textarea
              rows={2}
              value={profile.antiPatterns.join(', ')}
              placeholder="logo, graphic, cropped"
              onChange={(e) => patch({ antiPatterns: splitList(e.target.value) })}
            />
          </label>
        </div>
      </section>

      <section>
        <h2>Brand size library ({brandSizes.length})</h2>
        <p className="hint">Garment measurements stored per brand + model + size. Applied automatically to hunt finds that have no seller measurements.</p>
        <div className="rows">
          {brandSizes.length === 0 && <p className="hint">Empty — brand lookups add entries here.</p>}
          {brandSizes.map((e) => (
            <div className="row" key={e.id}>
              <span className="w-name static">
                <strong>{e.brand}</strong> {e.model} · {e.sizeLabel}
              </span>
              <span className="w-note hint" style={{ margin: 0 }}>
                {Object.entries(e.garment)
                  .map(([k, v]) => `${k} ${v}`)
                  .join(', ')}{' '}
                — {e.source}
              </span>
              <button className="ghost" onClick={() => onDeleteBrandSize(e.id)}>
                ×
              </button>
            </div>
          ))}
        </div>
      </section>

      <div className="savebar">
        <button className="primary" onClick={save}>
          Save profile
        </button>
        {saved && <span className="saved">Saved ✓</span>}
      </div>
    </div>
  );
}
