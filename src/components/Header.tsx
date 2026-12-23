import { useState } from 'react';
import { LogIn, Menu, X } from 'lucide-react';
import type { Currency, Language } from '../types';
import type { AppPage } from '../utils/routing';
import { TRANSLATIONS } from '../data/translations';
import { LocaleDropdowns } from './LocaleDropdowns';

const LOGO_SRC = '/assets/aistudio/Gemini_Generated_Image_79swl79swl79swl7_971165cb.png';

interface HeaderProps {
  currentPage: AppPage;
  language: Language;
  currency: Currency;
  authLabel?: string;
  onLanguageChange: (lang: Language) => void;
  onCurrencyChange: (cur: Currency) => void;
  onOpenBooking: () => void;
  onNavigatePage: (page: AppPage) => void;
}

export function Header({
  currentPage,
  language,
  currency,
  authLabel,
  onLanguageChange,
  onCurrencyChange,
  onOpenBooking,
  onNavigatePage,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const t = TRANSLATIONS[language];
  const isEn = language === 'en';

  const navItems: Array<{ page: AppPage; label: string }> = [
    { page: 'home', label: isEn ? 'Home' : 'Beranda' },
    { page: 'trips', label: t.nav.trips },
    { page: 'homestays', label: t.nav.homestays },
    { page: 'diving', label: t.nav.diving },
    { page: 'updates', label: 'Info & Tips' },
    { page: 'about', label: t.nav.about },
  ];

  const handleNav = (page: AppPage) => {
    setMenuOpen(false);
    onNavigatePage(page);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#d4e5e2] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-13 max-w-7xl items-center justify-between gap-2 px-3.5 sm:px-6 md:h-15 lg:gap-4 lg:px-8">
        {/* Zone 1: Brand mark & wordmark */}
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleNav('home');
          }}
          className="flex min-w-0 shrink-0 items-center gap-2 whitespace-nowrap text-[#062844] transition-opacity hover:opacity-90"
        >
          <img
            src={LOGO_SRC}
            alt="travelespapua.com compass logo"
            className="h-8 w-8 shrink-0 object-contain mix-blend-multiply"
          />
          <span className="font-display text-sm font-semibold tracking-tight text-[#062844] sm:text-base">
            travelespapua.com
          </span>
        </a>

        {/* Zone 2: Single-line page navigation including explicit Beranda */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-3 md:flex lg:gap-4 xl:gap-5"
        >
          {navItems.map((item) => {
            const active = currentPage === item.page;
            return (
              <button
                key={item.page}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => handleNav(item.page)}
                className={`shrink-0 whitespace-nowrap border-b-2 py-1 text-xs transition-colors lg:text-[13px] ${
                  active
                    ? 'border-[#0a7e8c] font-semibold text-[#062844]'
                    : 'border-transparent font-medium text-[#365160] hover:border-[#0a7e8c] hover:text-[#062844]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Compact Login button + primary CTA on desktop + menu trigger on mobile */}
        <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
          <button
            type="button"
            onClick={() => handleNav('admin')}
            aria-current={currentPage === 'admin' ? 'page' : undefined}
            className={`hidden h-8 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap md:inline-flex ${
              currentPage === 'admin'
                ? 'border-[#062844] bg-[#062844] text-white'
                : 'border-[#c3d9d5] bg-[#f6faf9] text-[#062844] hover:border-[#0a7e8c] hover:bg-[#e6f3f5]'
            }`}
          >
            <LogIn className="h-3 w-3" aria-hidden="true" />
            <span>{authLabel || t.nav.admin}</span>
          </button>

          <button
            type="button"
            onClick={onOpenBooking}
            className="hidden h-8 shrink-0 items-center rounded-lg bg-[#14845b] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#0f6b49] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14845b] whitespace-nowrap lg:inline-flex"
          >
            {t.nav.bookNow}
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#062844] transition-colors hover:bg-[#e0f2f4] md:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="border-t border-[#d4e5e2] bg-white px-3.5 pb-4 pt-2.5 md:hidden">
          <nav className="grid grid-cols-2 gap-1.5" aria-label="Mobile navigation">
            {navItems.map((item) => {
              const active = currentPage === item.page;
              return (
                <button
                  key={item.page}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => handleNav(item.page)}
                  className={`rounded-lg px-3 py-2.5 text-left text-xs font-medium sm:text-sm ${
                    active
                      ? 'bg-[#e6f3f5] font-semibold text-[#062844]'
                      : 'text-[#173142] hover:bg-[#f2f9fa]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="mt-3 flex items-center justify-between border-t border-[#d4e5e2] pt-3">
            <LocaleDropdowns
              language={language}
              currency={currency}
              onLanguageChange={onLanguageChange}
              onCurrencyChange={onCurrencyChange}
              variant="light"
            />
          </div>

          <div className="mt-3 flex items-center gap-2 border-t border-[#d4e5e2] pt-3">
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                currentPage === 'admin'
                  ? 'border-[#062844] bg-[#062844] text-white'
                  : 'border-[#c3d9d5] bg-[#f6faf9] text-[#062844] hover:bg-[#e6f3f5]'
              }`}
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              {authLabel || t.nav.admin}
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenBooking();
              }}
              className="h-9 flex-1 rounded-lg bg-[#14845b] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0f6b49]"
            >
              {t.nav.bookNow}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
