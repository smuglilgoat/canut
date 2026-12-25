import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import ProfileView from './ProfileView';
import WardrobeView from './WardrobeView';
import HuntsView from './HuntsView';
import OutfitsView from './OutfitsView';
import WatchesView from './WatchesView';
import type { BrandSizeEntry, Candidate, CandidateStatus, Hunt, Profile, WardrobeItem, Watch } from './types';

type Tab = 'profile' | 'wardrobe' | 'hunts' | 'outfits' | 'watches';

export default function App() {
  const [tab, setTab] = useState<Tab>('profile');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const [hunts, setHunts] = useState<Hunt[]>([]);
  const [watches, setWatches] = useState<Watch[]>([]);
  const [brandSizes, setBrandSizes] = useState<BrandSizeEntry[]>([]);
  const [error, setError] = useState('');

  const loadWardrobe = useCallback(async () => {
    setWardrobe((await api<{ items: WardrobeItem[] }>('/wardrobe')).items);
  }, []);
  const loadWatches = useCallback(async () => {
    setWatches(await api<Watch[]>('/watches'));
  }, []);
  const deleteBrandSize = useCallback(async (id: string) => {
    await api(`/brand-sizes/${id}`, { method: 'DELETE' });
    setBrandSizes(await api<BrandSizeEntry[]>('/brand-sizes'));
  }, []);

  useEffect(() => {
    Promise.all([
      api<Profile>('/profile'),
      api<{ items: WardrobeItem[] }>('/wardrobe'),
      api<Hunt[]>('/hunts'),
      api<Watch[]>('/watches'),
      api<BrandSizeEntry[]>('/brand-sizes'),
    ])
      .then(([p, w, h, ws, bs]) => {
        setProfile(p);
        setWardrobe(w.items);
        setHunts(h);
        setWatches(ws);
        setBrandSizes(bs);
        if (h.length > 0) setTab('hunts');
      })
      .catch((e) => setError(String(e)));
  }, []);

  const setStatus = async (huntId: string, itemId: string, status: CandidateStatus) => {
    const item = await api<Candidate>(`/hunts/${huntId}/items/${itemId}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    setHunts((hs) => hs.map((h) => (h.id === huntId ? { ...h, items: h.items.map((i) => (i.id === itemId ? item : i)) } : h)));
  };

  if (error) {
    return (
      <div className="page">
        <p className="bad-line">Failed to load: {error}</p>
      </div>
    );
  }
  if (!profile) {
    return (
      <div className="page">
        <p className="hint">Loading…</p>
      </div>
    );
  }

  return (
    <div className="app">
      <header>
        <div className="fx-name">CANUT / FICHE</div>
        <nav>
          <button className={tab === 'profile' ? 'active' : ''} onClick={() => setTab('profile')}>
            01 Profile
          </button>
          <button className={tab === 'wardrobe' ? 'active' : ''} onClick={() => setTab('wardrobe')}>
            02 Wardrobe ({wardrobe.length})
          </button>
          <button className={tab === 'hunts' ? 'active' : ''} onClick={() => setTab('hunts')}>
            03 Hunts ({hunts.length})
          </button>
          <button className={tab === 'outfits' ? 'active' : ''} onClick={() => setTab('outfits')}>
            04 Outfits
          </button>
          <button className={tab === 'watches' ? 'active' : ''} onClick={() => setTab('watches')}>
            05 Watches ({watches.length})
          </button>
        </nav>
        <div className="fx-meta">VINTED.FR · EUR</div>
      </header>
      <main>
        {tab === 'profile' && <ProfileView profile={profile} onChange={setProfile} brandSizes={brandSizes} onDeleteBrandSize={deleteBrandSize} />}
        {tab === 'wardrobe' && <WardrobeView wardrobe={wardrobe} onReload={loadWardrobe} />}
        {tab === 'hunts' && <HuntsView profile={profile} wardrobe={wardrobe} hunts={hunts} brandSizes={brandSizes} onStatus={setStatus} />}
        {tab === 'outfits' && <OutfitsView profile={profile} wardrobe={wardrobe} hunts={hunts} brandSizes={brandSizes} />}
        {tab === 'watches' && <WatchesView watches={watches} hunts={hunts} onReload={loadWatches} />}
      </main>
    </div>
  );
}
