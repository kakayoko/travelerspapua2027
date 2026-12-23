export type AppPage =
  | 'home'
  | 'trips'
  | 'homestays'
  | 'diving'
  | 'updates'
  | 'about'
  | 'admin';

const HASH_TO_PAGE: Record<string, AppPage> = {
  '': 'home',
  '#': 'home',
  '#top': 'home',
  '#home': 'home',
  '#beranda': 'home',
  '#explore': 'home',
  '#youtube': 'home',
  '#trips': 'trips',
  '#paket-trip': 'trips',
  '#homestays': 'homestays',
  '#akomodasi': 'homestays',
  '#diving': 'diving',
  '#snorkeling-diving': 'diving',
  '#snorkling-diving': 'diving',
  '#updates': 'updates',
  '#updates-2026': 'updates',
  '#info-2026': 'updates',
  '#about': 'about',
  '#tentang': 'about',
  '#admin': 'admin',
  '#login': 'admin',
  '#mitra': 'admin',
};

export function parsePageFromHash(hash: string): AppPage {
  const normalized = (hash || '').trim().toLowerCase();
  return HASH_TO_PAGE[normalized] ?? 'home';
}

export function getHashForPage(page: AppPage): string {
  if (page === 'home') return '';
  return `#${page}`;
}
