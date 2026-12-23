export type Language = 'id' | 'en' | 'de' | 'ja';
export type Currency = 'IDR' | 'USD' | 'EUR';
export type ItemCategory = 'trip' | 'homestay' | 'diving';
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled';

export interface LocalizedText {
  id: string;
  en: string;
  de: string;
  ja: string;
}

export interface ItineraryDay {
  day: number;
  title: LocalizedText;
  description: LocalizedText;
}

export interface TripPackage {
  id: string;
  slug: string;
  title: LocalizedText;
  location: string;
  durationLabel: LocalizedText;
  nights: number;
  priceIdr: number;
  maxGuests: number;
  featured: boolean;
  routeStyle: 'photo' | 'misool' | 'kabui';
  imageUrl: string;
  summary: LocalizedText;
  highlights: string[];
  includes: string[];
  excludes: string[];
  itinerary: ItineraryDay[];
}

export interface Homestay {
  id: string;
  title: LocalizedText;
  island: string;
  typeLabel: LocalizedText;
  pricePerNightIdr: number;
  capacity: number;
  imageUrl: string;
  summary: LocalizedText;
  amenities: string[];
  mealsIncluded: boolean;
}

export interface DivingPackage {
  id: string;
  title: LocalizedText;
  site: string;
  level: string;
  divesCount: number;
  maxDepthMeters: number;
  priceIdr: number;
  imageUrl: string;
  summary: LocalizedText;
  highlights: string[];
  gearIncluded: boolean;
}

export interface PopupPromo {
  enabled: boolean;
  tripId: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  discountPercent: number;
  validUntil: string;
  imageUrl: string;
  ctaLabel: LocalizedText;
}

export interface YouTubeSettings {
  enabled: boolean;
  channelHandle: string;
  channelUrl: string;
  videoUrl: string;
  title: LocalizedText;
  description: LocalizedText;
  posterUrl: string;
}

export type UpdateSectionKey = 'fees' | 'ferry' | 'seasons';

export interface TravelUpdateEntry {
  id: string;
  label: LocalizedText;
  value: LocalizedText;
  detail: LocalizedText;
}

export interface UpdateSection {
  key: UpdateSectionKey;
  label: LocalizedText;
  intro: LocalizedText;
  entries: TravelUpdateEntry[];
}

export interface AboutPillar {
  id: string;
  title: LocalizedText;
  text: LocalizedText;
}

export interface AboutSettings {
  eyebrow: LocalizedText;
  title: LocalizedText;
  body: LocalizedText;
  officeAddress: string;
  harborHours: LocalizedText;
  email: string;
  phone: string;
  pillars: AboutPillar[];
}

export type PaymentType = 'dp' | 'full';
export type AuthRole = 'admin' | 'mitra';

export interface Booking {
  id: string;
  code: string;
  category: ItemCategory;
  itemId: string;
  itemTitle: string;
  guestName: string;
  email: string;
  phone: string;
  nationality: string;
  checkInDate: string;
  guests: number;
  nights: number;
  totalIdr: number;
  totalUsd: number;
  notes: string;
  status: BookingStatus;
  language: Language;
  createdAt: string;
  updatedAt?: string;
  paymentType?: PaymentType;
  paidAmountIdr?: number;
  idDocumentFile?: string;
  idDocumentName?: string;
  idDocumentMime?: string;
  transferProofFile?: string;
  transferProofName?: string;
  transferProofMime?: string;
  mitraId?: string;
  mitraName?: string;
  feePerPaxIdr?: number;
  commissionTotalIdr?: number;
  commissionPaid?: boolean;
}

export interface MitraPublic {
  id: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  agencyName: string;
  feePerPaxIdr: number;
  active: boolean;
  notes: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminNotification {
  id: string;
  title: string;
  message: string;
  targetMitraId: string; // 'all' or specific mitra id
  targetMitraName?: string;
  priority: 'info' | 'important' | 'promo';
  readByMitraIds: string[];
  createdAt: string;
}

export interface AuthSession {
  token: string;
  role: AuthRole;
  mitra?: MitraPublic;
}

export interface CatalogData {
  trips: TripPackage[];
  homestays: Homestay[];
  diving: DivingPackage[];
  promo: PopupPromo;
  youtube?: YouTubeSettings;
  updates?: UpdateSection[];
  about?: AboutSettings;
}

export interface AdminAuthStatus {
  envManaged: boolean;
  hasPassword: boolean;
  needsSetup: boolean;
}
