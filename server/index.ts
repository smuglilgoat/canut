import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import type { BrandSizeEntry, Candidate, Hunt, HuntParams, Profile, WardrobeItem, Watch } from '../src/types';

const PORT = Number(process.env.PORT ?? 8787);
const ROOT = process.cwd();
const DATA = path.join(ROOT, 'data');
const UPLOADS = path.join(DATA, 'uploads');
const HUNTS = path.join(DATA, 'hunts');
for (const dir of [DATA, UPLOADS, HUNTS]) fs.mkdirSync(dir, { recursive: true });
// personal data files are gitignored; seed them from the committed examples on first run
for (const f of ['profile.json', 'wardrobe.json', 'watches.json', 'brandSizes.json']) {
  const dest = path.join(DATA, f);
  const seed = path.join(DATA, f.replace('.json', '.example.json'));
  if (!fs.existsSync(dest) && fs.existsSync(seed)) fs.copyFileSync(seed, dest);
}

const emptyProfile: Profile = {
  measurements: {},
  brands: [],
  styles: [],
  colours: { liked: [], avoided: [] },
  antiPatterns: [],
};

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA, file), 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJson(file: string, value: unknown) {
  const p = path.join(DATA, file);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(value, null, 2));
}

function saveDataUrl(dataUrl: string): string {
  const m = /^data:image\/([a-z0-9+.-]+);base64,(.+)$/i.exec(dataUrl);
  if (!m) return dataUrl;
  const ext = ({ jpeg: 'jpg', png: 'png', webp: 'webp', gif: 'gif', avif: 'avif' } as Record<string, string>)[m[1].toLowerCase()] ?? 'bin';
  const name = `${crypto.randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS, name), Buffer.from(m[2], 'base64'));
  return `/uploads/${name}`;
}

const materializePhotos = (photos: unknown): string[] =>
  Array.isArray(photos) ? photos.map((p) => (typeof p === 'string' && p.startsWith('data:') ? saveDataUrl(p) : String(p))) : [];

const listHunts = (): Hunt[] =>
  fs
    .readdirSync(HUNTS)
    .filter((f) => f.endsWith('.json'))
    .map((f) => readJson<Hunt>(path.join('hunts', f), {} as Hunt))
    .filter((h) => h.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

const app = express();
app.use(express.json({ limit: '30mb' }));
app.use('/uploads', express.static(UPLOADS));

// Profile
app.get('/api/profile', (_req, res) => res.json(readJson('profile.json', emptyProfile)));
app.put('/api/profile', (req, res) => {
  writeJson('profile.json', req.body as Profile);
  res.json(req.body);
});

// Wardrobe
app.get('/api/wardrobe', (_req, res) => res.json(readJson('wardrobe.json', { items: [] })));
app.post('/api/wardrobe', (req, res) => {
  const store = readJson<{ items: WardrobeItem[] }>('wardrobe.json', { items: [] });
  const item: WardrobeItem = {
    kind: 'item',
    name: '',
    category: '',
    colour: '',
    brand: '',
    size: '',
    styleTags: [],
    notes: '',
    ...req.body,
    id: crypto.randomUUID(),
    photos: materializePhotos(req.body?.photos),
    createdAt: new Date().toISOString(),
  };
  store.items.push(item);
  writeJson('wardrobe.json', store);
  res.status(201).json(item);
});
app.put('/api/wardrobe/:id', (req, res) => {
  const store = readJson<{ items: WardrobeItem[] }>('wardrobe.json', { items: [] });
  const idx = store.items.findIndex((i) => i.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'not found' });
  const { id: _id, createdAt: _c, ...patch } = req.body ?? {};
  store.items[idx] = { ...store.items[idx], ...patch, photos: materializePhotos(patch.photos ?? store.items[idx].photos) };
  writeJson('wardrobe.json', store);
  res.json(store.items[idx]);
});
app.delete('/api/wardrobe/:id', (req, res) => {
  const store = readJson<{ items: WardrobeItem[] }>('wardrobe.json', { items: [] });
  store.items = store.items.filter((i) => i.id !== req.params.id);
  writeJson('wardrobe.json', store);
  res.json({ ok: true });
});

// Hunts
app.get('/api/hunts', (_req, res) => res.json(listHunts()));
app.post('/api/hunts/import', (req, res) => {
  const body = req.body as { title?: string; params?: HuntParams; items?: Candidate[]; watchId?: string };
  if (!Array.isArray(body?.items) || body.items.length === 0) return res.status(400).json({ error: 'items[] required' });
  const hunt: Hunt = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    title: body.title ?? 'Vinted hunt',
    watchId: body.watchId,
    params: body.params ?? {},
    items: body.items.map((c) => ({ ...c, id: c.id || crypto.randomUUID(), status: c.status ?? 'new' })),
  };
  writeJson(path.join('hunts', `${hunt.id}.json`), hunt);
  if (hunt.watchId) {
    const ws = readJson<{ watches: Watch[] }>('watches.json', { watches: [] });
    const w = ws.watches.find((x) => x.id === hunt.watchId);
    if (w) {
      w.lastRunAt = hunt.createdAt;
      writeJson('watches.json', ws);
    }
  }
  res.status(201).json(hunt);
});

// Watches (saved searches)
app.get('/api/watches', (_req, res) => res.json(readJson<{ watches: Watch[] }>('watches.json', { watches: [] }).watches));
app.post('/api/watches', (req, res) => {
  const store = readJson<{ watches: Watch[] }>('watches.json', { watches: [] });
  const watch: Watch = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), name: '', searchText: '', ...req.body };
  store.watches.push(watch);
  writeJson('watches.json', store);
  res.status(201).json(watch);
});
app.put('/api/watches/:id', (req, res) => {
  const store = readJson<{ watches: Watch[] }>('watches.json', { watches: [] });
  const idx = store.watches.findIndex((w) => w.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'not found' });
  const { id: _id, createdAt: _c, ...patch } = req.body ?? {};
  store.watches[idx] = { ...store.watches[idx], ...patch };
  writeJson('watches.json', store);
  res.json(store.watches[idx]);
});
app.delete('/api/watches/:id', (req, res) => {
  const store = readJson<{ watches: Watch[] }>('watches.json', { watches: [] });
  store.watches = store.watches.filter((w) => w.id !== req.params.id);
  writeJson('watches.json', store);
  res.json({ ok: true });
});

// Brand size-chart library
app.get('/api/brand-sizes', (_req, res) => res.json(readJson<{ entries: BrandSizeEntry[] }>('brandSizes.json', { entries: [] }).entries));
app.post('/api/brand-sizes', (req, res) => {
  const store = readJson<{ entries: BrandSizeEntry[] }>('brandSizes.json', { entries: [] });
  const entry: BrandSizeEntry = { id: crypto.randomUUID(), updatedAt: new Date().toISOString(), brand: '', sizeLabel: '', garment: {}, source: '', ...req.body };
  store.entries.push(entry);
  writeJson('brandSizes.json', store);
  res.status(201).json(entry);
});
app.delete('/api/brand-sizes/:id', (req, res) => {
  const store = readJson<{ entries: BrandSizeEntry[] }>('brandSizes.json', { entries: [] });
  store.entries = store.entries.filter((e) => e.id !== req.params.id);
  writeJson('brandSizes.json', store);
  res.json({ ok: true });
});
app.patch('/api/hunts/:huntId/items/:itemId', (req, res) => {
  const hunt = readJson<Hunt>(path.join('hunts', `${req.params.huntId}.json`), {} as Hunt);
  if (!hunt.id) return res.status(404).json({ error: 'hunt not found' });
  const item = hunt.items.find((i) => i.id === req.params.itemId);
  if (!item) return res.status(404).json({ error: 'item not found' });
  if (req.body?.status) item.status = req.body.status;
  writeJson(path.join('hunts', `${hunt.id}.json`), hunt);
  res.json(item);
});

const server = http.createServer(app);
const vite = await createViteServer({ server: { middlewareMode: true, hmr: { server } }, appType: 'spa' });
app.use(vite.middlewares);

server.listen(PORT, () => console.log(`Canut running at http://localhost:${PORT}`));
