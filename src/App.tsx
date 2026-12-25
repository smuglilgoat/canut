import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import ProfileView from './ProfileView';
import WardrobeView from './WardrobeView';
import HuntsView from './HuntsView';
import OutfitsView from './OutfitsView';
import type { Candidate, CandidateStatus, Hunt, Profile, WardrobeItem } from './types';

type Tab = 'profile' | 'wardrobe' | 'hunts' | 'outfits';

export default function App() {
  const [tab, setTab] = useState<Tab>('profile');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const [hunts, setHunts] = useState<Hunt[]>([]);
  const [error, setError] = useState('');

  const loadWardrobe = useCallback(async () => {
    setWardrobe((await api<{ items: WardrobeItem[] }>('/wardrobe')).items);
  }, []);

  useEffect(() => {
    Promise.all([api<Profile>('/profile'), api<{ items: WardrobeItem[] }>('/wardrobe'), api<Hunt[]>('/hunts')])
      .then(([p, w, h]) => {
        setProfile(p);
        setWardrobe(w.items);
        setHunts(h);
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
        <h1>Canut</h1>
        <span className="sub">Vinted thread-finder</span>
        <nav>
          <button className={tab === 'profile' ? 'active' : ''} onClick={() => setTab('profile')}>
            Profile
          </button>
          <button className={tab === 'wardrobe' ? 'active' : ''} onClick={() => setTab('wardrobe')}>
            Wardrobe ({wardrobe.length})
          </button>
          <button className={tab === 'hunts' ? 'active' : ''} onClick={() => setTab('hunts')}>
            Hunts ({hunts.length})
          </button>
          <button className={tab === 'outfits' ? 'active' : ''} onClick={() => setTab('outfits')}>
            Outfits
          </button>
        </nav>
      </header>
      <main>
        {tab === 'profile' && <ProfileView profile={profile} onChange={setProfile} />}
        {tab === 'wardrobe' && <WardrobeView wardrobe={wardrobe} onReload={loadWardrobe} />}
        {tab === 'hunts' && <HuntsView profile={profile} wardrobe={wardrobe} hunts={hunts} onStatus={setStatus} />}
        {tab === 'outfits' && <OutfitsView profile={profile} wardrobe={wardrobe} hunts={hunts} />}
      </main>
    </div>
  );
}
