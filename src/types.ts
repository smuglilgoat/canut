export type MeasurementKey =
  | 'height'
  | 'chest'
  | 'waist'
  | 'hips'
  | 'shoulders'
  | 'sleeve'
  | 'jacketLength'
  | 'inseam'
  | 'rise'
  | 'shoeSize'
  | 'footLength'
  | 'neck';

export type Measurements = Partial<Record<MeasurementKey, number>>;

export type SizeTendency = 'true' | 'runs small' | 'runs large';

export type BrandPref = {
  name: string;
  search: boolean;
  tendency: SizeTendency;
  note: string;
};

export type StylePref = {
  id: string;
  name: string;
  weight: number; // 0 = off, 5 = love
  keywords: string[];
};

export type Profile = {
  measurements: Measurements;
  brands: BrandPref[];
  styles: StylePref[];
  colours: { liked: string[]; avoided: string[] };
  antiPatterns: string[];
};

export type WardrobeItem = {
  id: string;
  kind: 'item' | 'outfit';
  name: string;
  category: string;
  colour: string;
  brand: string;
  size: string;
  styleTags: string[];
  notes: string;
  photos: string[]; // /uploads/... paths or URLs
  retired?: boolean; // sizing reference / doesn't fit — excluded from matching & outfits
  createdAt: string;
};

export type GarmentMeasurements = Partial<
  Record<'pitToPit' | 'length' | 'sleeve' | 'waist' | 'hips' | 'inseam' | 'rise' | 'shoulder' | 'shoeLength', number>
>;

export type CandidateStatus = 'new' | 'preferred' | 'dismissed';

export type Candidate = {
  id: string;
  url: string;
  title: string;
  brand?: string;
  sizeLabel?: string;
  price: number;
  currency?: string;
  condition?: string;
  sellerRating?: number;
  shipping?: number;
  image?: string; // URL or /uploads/...
  category?: string;
  colour?: string;
  styleTags?: string[];
  garment?: GarmentMeasurements;
  garmentSource?: string; // where garment/size numbers came from (seller, brand size chart, ...)
  notes?: string;
  status?: CandidateStatus;
};

export type HuntParams = {
  maxPrice?: number;
  conditionMin?: string;
  department?: string;
  site?: string;
  currency?: string;
  notes?: string;
};

export type Hunt = {
  id: string;
  createdAt: string;
  title: string;
  watchId?: string;
  params: HuntParams;
  items: Candidate[];
};

export type Watch = {
  id: string;
  name: string;
  searchText: string;
  maxPrice?: number;
  sizes?: string[];
  conditionMin?: string;
  createdAt: string;
  lastRunAt?: string;
};

export type BrandSizeEntry = {
  id: string;
  brand: string;
  model?: string;
  sizeLabel: string;
  category?: string; // listing category, e.g. jacket, shirt, sweater
  garment: GarmentMeasurements;
  source: string;
  updatedAt: string;
};
