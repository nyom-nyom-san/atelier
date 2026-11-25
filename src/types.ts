export interface MetContext {
  date: string;
  event: string;
  garmentType: string;
  sleeveLocation: 'left-cuff' | 'right-cuff' | 'lapel';
  nfcUid: string;
}

export type GarmentCategory = 'suit' | 'blazer' | 'overcoat' | 'parka';

export interface GarmentEntry {
  id: string;
  type: GarmentCategory;
  label: string;
  cuff: 'left-cuff' | 'right-cuff';
  nfcCode: string;
}

export interface FounderProfile {
  id: string;
  name: string;
  role: string;
  company: string;
  stage: string;
  tagline: string;
  bio: string;
  oneLinerPitch: string;
  seeking: string[];
  offering: string[];
  tags: string[];
  email: string;
  phone?: string;
  twitter?: string;
  github?: string;
  calendarUrl?: string;
  location: string;
  metAt: MetContext;
  receivedAt?: string;
  privateNotes?: string;
  isVerifiedSleeve: boolean;
  accentHue?: string;
  avatarInitials: string;
  avatarSeed?: number;
  division?: string;
  expertise?: string;
  deck?: string;
  cardStock?: 'obsidian' | 'bone';
  isPinned?: boolean;
  garments?: GarmentEntry[];
  activeGarmentId?: string;
}

export type DeckSortOrder = 'recent' | 'met-date' | 'alpha';

export type ViewTab = 'wallet' | 'sleeve-tap' | 'my-garment' | 'durability-specs';
