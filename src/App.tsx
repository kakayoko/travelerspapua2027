/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Compass,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type {
  AuthSession,
  CatalogData,
  Currency,
  ItemCategory,
  Language,
  MitraPublic,
} from './types';
import { TRANSLATIONS } from './data/translations';
import { SEED_ABOUT, SEED_CATALOG, SEED_UPDATES, SEED_YOUTUBE } from './data/seedData';
import { formatPrice, getLocalizedValue } from './utils/booking';
import {
  type AppPage,
  getHashForPage,
  parsePageFromHash,
} from './utils/routing';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { ResilientImage } from './components/ResilientImage';
import { ArchipelagoRouteSvg } from './components/ArchipelagoRouteSvg';
import {
  type DetailSelection,
  ItemDetailModal,
} from './components/ItemDetailModal';
import { PromoPopupModal } from './components/PromoPopupModal';
import { BookingModal } from './components/BookingModal';
import { AdminPanel } from './components/AdminPanel';
import { MitraPanel } from './components/MitraPanel';
import { Footer } from './components/Footer';
import {
  RajaAmpatHighlights,
  Updates2026Page,
} from './components/RajaAmpatShowcase';
import { YouTubeSection } from './components/YouTubeSection';
import { HomePageLinks } from './components/HomePageLinks';
import { HomeTripHighlights } from './components/HomeTripHighlights';
import { PageHeader } from './components/PageHeader';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ShareButton } from './components/ShareButton';

export default function App() {
  const [language, setLanguage] = useState<Language>('id');
  const [currency, setCurrency] = useState<Currency>('IDR');
  const [page, setPage] = useState<AppPage>(() =>
    parsePageFromHash(window.location.hash)
  );

  const [catalog, setCatalog] = useState<CatalogData>(SEED_CATALOG);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);

  const [detailSelection, setDetailSelection] = useState<DetailSelection | null>(null);
  const [promoOpen, setPromoOpen] = useState(false);
  const [promoDismissed, setPromoDismissed] = useState(false);

  const [bookingState, setBookingState] = useState<{
    open: boolean;
    category: ItemCategory;
    itemId?: string;
    applyPromo?: boolean;
  }>({ open: false, category: 'trip' });

  // In-memory Bearer session for Admin or Mitra (never persisted in localStorage)
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);

  const handleAdminTokenChange = useCallback((nextToken: string | null) => {
    setAuthSession(nextToken ? { token: nextToken, role: 'admin' } : null);
  }, []);

  const handleMitraLogin = useCallback((token: string, mitra: MitraPublic) => {
    setAuthSession({ token, role: 'mitra', mitra });
  }, []);

  const handleMitraLogout = useCallback(async () => {
    if (authSession?.token) {
      await fetch('/api/mitra/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authSession.token}` },
      }).catch(() => {});
    }
    setAuthSession(null);
  }, [authSession]);

  const t = TRANSLATIONS[language];

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/catalog');
      if (!res.ok) throw new Error('Failed to load');
      const data = (await res.json()) as CatalogData;
      setCatalog(data);
    } catch {
      setLoadError('load_error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  // Keep hash synchronized with multi-page SPA navigation & browser Back/Forward
  useEffect(() => {
    const onHash = () => {
      setPage(parsePageFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Scroll to top cleanly and close transient modals whenever switching pages
  useEffect(() => {
    setDetailSelection(null);
    setBookingState((prev) => (prev.open ? { ...prev, open: false } : prev));
    setPromoOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [page]);

  // Subtle dwell promo popup on homepage only (never fires immediately; 14s dwell)
  useEffect(() => {
    if (page !== 'home' || !catalog.promo.enabled || promoDismissed) return;
    const timer = window.setTimeout(() => {
      if (!detailSelection && !bookingState.open) {
        setPromoOpen(true);
      }
    }, 14000);
    return () => window.clearTimeout(timer);
  }, [page, catalog.promo.enabled, promoDismissed, detailSelection, bookingState.open]);

  // Never stack promo popup over detail or booking modals
  useEffect(() => {
    if (detailSelection || bookingState.open) {
      setPromoOpen(false);
    }
  }, [detailSelection, bookingState.open]);

  const navigatePage = useCallback((target: AppPage) => {
    const nextHash = getHashForPage(target);
    if (nextHash) {
      if (window.location.hash !== nextHash) {
        window.location.hash = nextHash;
      }
    } else if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setPage(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openBooking = (
    category: ItemCategory = 'trip',
    itemId?: string,
    applyPromo = false
  ) => {
    setPromoOpen(false);
    setBookingState({ open: true, category, itemId, applyPromo });
  };

  const renderPromoStrip = () => {
    if (!catalog.promo.enabled) return null;
    const promoTitle = getLocalizedValue(catalog.promo.title, language);
    const promoSubtitle = getLocalizedValue(catalog.promo.subtitle, language);
    const promoCta = getLocalizedValue(catalog.promo.ctaLabel, language);

    return (
      <div className="flex flex-col gap-2.5 rounded-xl border border-[#b7ded4] bg-[#edf7f4] p-2.5 sm:flex-row sm:items-center sm:justify-between sm:p-3">
        <button
          type="button"
          onClick={() => setPromoOpen(true)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-[#062844]">
            <ResilientImage
              src={catalog.promo.imageUrl}
              alt={promoTitle}
              className="h-full w-full object-cover"
              fallbackLabel={promoTitle}
            />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold text-[#14845b] sm:text-[11px]">
              {t.modal.promoLabel}
              {catalog.promo.discountPercent > 0
                ? ` · -${catalog.promo.discountPercent}%`
                : ''}
              {catalog.promo.validUntil ? ` · ${catalog.promo.validUntil}` : ''}
            </p>
            <h3 className="truncate font-display text-xs font-semibold text-[#062844] sm:text-sm">
              {promoTitle}
            </h3>
            <p className="line-clamp-1 text-[11px] text-[#4a6572]">{promoSubtitle}</p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1.5 sm:pl-2">
          <ShareButton
            title={`${promoTitle}${catalog.promo.discountPercent > 0 ? ` (-${catalog.promo.discountPercent}%)` : ''}`}
            text={promoSubtitle}
            url={`${window.location.origin}${window.location.pathname}#trips`}
            language={language}
            variant="outline"
            className="h-8 flex-1 sm:flex-initial"
          />
          <button
            type="button"
            onClick={() => openBooking('trip', catalog.promo.tripId, true)}
            className="inline-flex h-8 flex-1 items-center justify-center rounded-lg bg-[#14845b] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#0f6b49] whitespace-nowrap shrink-0 sm:flex-initial"
          >
            {promoCta}
          </button>
        </div>
      </div>
    );
  };

  const renderBookingBanner = () => (
    <section className="mt-6 bg-gradient-to-br from-[#062844] via-[#0b4768] to-[#0f6b49] py-7 text-white sm:mt-8 sm:py-9">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-3.5 sm:px-6 md:flex-row md:items-center lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-xl font-semibold tracking-tight text-white sm:text-2xl">
            {t.sections.bookingBannerTitle}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#d7eff0] sm:text-sm">
            {t.sections.bookingBannerSubtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={() => openBooking('trip')}
          className="inline-flex h-9 w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-white px-4 text-xs font-semibold text-[#062844] transition-colors hover:bg-[#e8f6f4] whitespace-nowrap sm:w-auto sm:text-sm"
        >
          {t.sections.bookingBannerCta}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#f6faf9] text-[#173142]">
      <Header
        currentPage={page}
        language={language}
        currency={currency}
        authLabel={
          authSession?.role === 'admin'
            ? 'Admin'
            : authSession?.role === 'mitra'
              ? 'Mitra'
              : undefined
        }
        onLanguageChange={setLanguage}
        onCurrencyChange={setCurrency}
        onOpenBooking={() => openBooking('trip')}
        onNavigatePage={navigatePage}
      />

      {page === 'admin' ? (
        <div className="flex-1">
          {authSession?.role === 'mitra' && authSession.mitra ? (
            <MitraPanel
              catalog={catalog}
              token={authSession.token}
              mitra={authSession.mitra}
              onLogout={handleMitraLogout}
              onBackToSite={() => navigatePage('home')}
            />
          ) : (
            <AdminPanel
              catalog={catalog}
              language={language}
              token={authSession?.role === 'admin' ? authSession.token : null}
              onTokenChange={handleAdminTokenChange}
              onMitraLogin={handleMitraLogin}
              onCatalogUpdated={setCatalog}
              onBackToSite={() => navigatePage('home')}
            />
          )}
        </div>
      ) : (
        <main className="flex-1">
          {loadError && !loading && (
            <div className="mx-auto mt-4 max-w-7xl px-3.5 sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 sm:text-sm">
                <span>{t.common.loadError}</span>
                <button
                  type="button"
                  onClick={loadCatalog}
                  className="font-semibold underline underline-offset-4"
                >
                  {t.common.retry}
                </button>
              </div>
            </div>
          )}

          {/* PAGE: HOME (Compact, clean overview with links to dedicated pages) */}
          {page === 'home' && (
            <>
              <HeroSection
                language={language}
                currency={currency}
                promo={catalog.promo}
                onLanguageChange={setLanguage}
                onCurrencyChange={setCurrency}
                onOpenBooking={() => openBooking('trip')}
                onOpenPromo={() => setPromoOpen(true)}
              />

              <HomePageLinks
                language={language}
                tripsCount={catalog.trips.length}
                homestaysCount={catalog.homestays.length}
                divingCount={catalog.diving.length}
                onNavigatePage={navigatePage}
              />

              <HomeTripHighlights
                trips={catalog.trips}
                language={language}
                currency={currency}
                onSelectTrip={(trip) => setDetailSelection({ category: 'trip', item: trip })}
                onBookTrip={(tripId) => openBooking('trip', tripId)}
                onViewAllTrips={() => navigatePage('trips')}
              />

              <RajaAmpatHighlights
                language={language}
                onNavigatePage={navigatePage}
              />

              <YouTubeSection
                youtube={catalog.youtube ?? SEED_YOUTUBE}
                language={language}
              />

              {catalog.promo.enabled && (
                <div className="mx-auto max-w-7xl px-3.5 pt-5 sm:px-6 sm:pt-7 lg:px-8">
                  {renderPromoStrip()}
                </div>
              )}

              {renderBookingBanner()}
            </>
          )}

          {/* PAGE: TRIPS */}
          {page === 'trips' && (
            <section id="trips">
              <PageHeader
                eyebrow={t.sections.tripsEyebrow}
                title={t.sections.tripsTitle}
                subtitle={t.sections.tripsSubtitle}
                language={language}
                onBackHome={() => navigatePage('home')}
                accent="ocean"
              />

              <div className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-7 lg:px-8">
                {catalog.promo.enabled && <div className="mb-4">{renderPromoStrip()}</div>}

                {catalog.trips.length === 0 ? (
                  <p className="text-sm text-[#4a6572]">{t.common.emptyState}</p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 lg:gap-4">
                    {catalog.trips.map((trip) => {
                      const title = getLocalizedValue(trip.title, language);
                      const summary = getLocalizedValue(trip.summary, language);
                      const duration = getLocalizedValue(trip.durationLabel, language);

                      return (
                        <article
                          key={trip.id}
                          onClick={() => setDetailSelection({ category: 'trip', item: trip })}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setDetailSelection({ category: 'trip', item: trip });
                            }
                          }}
                          aria-label={`${title} — ${t.card.viewDetails}`}
                          className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-[#d4e5e2] bg-white transition-all duration-200 hover:border-[#9ec8c1] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a7e8c]"
                        >
                          <div className="relative h-32 w-full overflow-hidden sm:h-36">
                            {trip.routeStyle === 'photo' ? (
                              <ResilientImage
                                src={trip.imageUrl}
                                alt={title}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                fallbackLabel={title}
                              />
                            ) : (
                              <ArchipelagoRouteSvg variant={trip.routeStyle} />
                            )}
                          </div>

                          <div className="flex flex-1 flex-col justify-between p-3">
                            <div>
                              <p className="text-[10px] font-medium text-[#0a7e8c] sm:text-[11px]">
                                {trip.featured ? `${t.card.featured} · ` : ''}
                                {trip.location}
                              </p>
                              <h2 className="mt-0.5 line-clamp-2 font-display text-sm font-semibold leading-snug text-[#062844] sm:text-base">
                                {title}
                              </h2>
                              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#4a6572] sm:text-xs">
                                {summary}
                              </p>
                              <p className="mt-2 font-mono text-[10px] font-medium text-[#365160] tabular-nums sm:text-[11px]">
                                {duration} · {t.card.maxGuests} {trip.maxGuests} ·{' '}
                                {language === 'en'
                                  ? `${trip.itinerary.length} Days`
                                  : `${trip.itinerary.length} Hari`}
                              </p>
                            </div>

                            <div className="mt-2.5 border-t border-[#e8f1ef] pt-2.5">
                              <div className="flex items-baseline justify-between gap-2">
                                <p className="font-mono text-sm font-semibold text-[#062844] tabular-nums sm:text-base">
                                  {formatPrice(trip.priceIdr, currency)}
                                </p>
                                <p className="text-[10px] text-[#4a6572] sm:text-[11px]">
                                  {t.card.perPerson}
                                </p>
                              </div>

                              <div
                                className="mt-2 flex items-center gap-1.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <ShareButton
                                  title={title}
                                  text={`${trip.location} · ${duration} · ${formatPrice(trip.priceIdr, currency)}`}
                                  url={`${window.location.origin}${window.location.pathname}#trips`}
                                  language={language}
                                  variant="icon"
                                  className="h-8 w-8"
                                />
                                <button
                                  type="button"
                                  onClick={() => setDetailSelection({ category: 'trip', item: trip })}
                                  className="h-8 flex-1 rounded-lg border border-[#c3d9d5] bg-white px-2 text-[11px] font-semibold text-[#062844] transition-colors hover:bg-[#edf5f4] whitespace-nowrap sm:text-xs"
                                >
                                  {t.card.viewDetails}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openBooking('trip', trip.id)}
                                  className="h-8 flex-1 rounded-lg bg-[#14845b] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#0f6b49] whitespace-nowrap sm:text-xs"
                                >
                                  {t.card.bookThis}
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {renderBookingBanner()}
            </section>
          )}

          {/* PAGE: AKOMODASI (internal key 'homestays' preserved for backwards compatibility) */}
          {page === 'homestays' && (
            <section id="homestays">
              <PageHeader
                eyebrow={t.sections.homestaysEyebrow}
                title={t.sections.homestaysTitle}
                subtitle={t.sections.homestaysSubtitle}
                language={language}
                onBackHome={() => navigatePage('home')}
                accent="green"
              />

              <div className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-7 lg:px-8">
                {catalog.homestays.length === 0 ? (
                  <p className="text-sm text-[#4a6572]">{t.common.emptyState}</p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 lg:gap-4">
                    {catalog.homestays.map((stay) => {
                      const title = getLocalizedValue(stay.title, language);
                      const summary = getLocalizedValue(stay.summary, language);
                      const typeLabel = getLocalizedValue(stay.typeLabel, language);

                      return (
                        <article
                          key={stay.id}
                          onClick={() => setDetailSelection({ category: 'homestay', item: stay })}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setDetailSelection({ category: 'homestay', item: stay });
                            }
                          }}
                          aria-label={`${title} — ${t.card.viewDetails}`}
                          className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-[#d4e5e2] bg-white transition-all duration-200 hover:border-[#9ec8c1] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14845b]"
                        >
                          <div className="h-32 w-full shrink-0 overflow-hidden sm:h-36">
                            <ResilientImage
                              src={stay.imageUrl}
                              alt={title}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                              fallbackLabel={title}
                            />
                          </div>

                          <div className="flex flex-1 flex-col justify-between p-3">
                            <div>
                              <p className="text-[10px] font-medium text-[#14845b] sm:text-[11px]">
                                {stay.island} · {typeLabel}
                              </p>
                              <h2 className="mt-0.5 line-clamp-2 font-display text-sm font-semibold leading-snug text-[#062844] sm:text-base">
                                {title}
                              </h2>
                              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#4a6572] sm:text-xs">
                                {summary}
                              </p>
                              <p className="mt-2 font-mono text-[10px] font-medium text-[#365160] tabular-nums sm:text-[11px]">
                                {t.card.capacity} {stay.capacity}{' '}
                                {language === 'en' ? 'guests' : 'tamu'}
                                {stay.mealsIncluded ? ` · ${t.card.mealsIncluded}` : ''}
                              </p>
                            </div>

                            <div className="mt-2.5 border-t border-[#e1eeec] pt-2.5">
                              <div className="flex items-baseline justify-between gap-2">
                                <p className="font-mono text-sm font-semibold text-[#062844] tabular-nums sm:text-base">
                                  {formatPrice(stay.pricePerNightIdr, currency)}
                                </p>
                                <p className="text-[10px] text-[#4a6572] sm:text-[11px]">
                                  {t.card.perNightGuest}
                                </p>
                              </div>
                              <div
                                className="mt-2 flex items-center gap-1.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <ShareButton
                                  title={title}
                                  text={`${stay.island} · ${formatPrice(stay.pricePerNightIdr, currency)}`}
                                  url={`${window.location.origin}${window.location.pathname}#akomodasi`}
                                  language={language}
                                  variant="icon"
                                  className="h-8 w-8"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDetailSelection({ category: 'homestay', item: stay })
                                  }
                                  className="h-8 flex-1 rounded-lg border border-[#c3d9d5] bg-white px-2 text-[11px] font-semibold text-[#062844] transition-colors hover:bg-[#edf5f4] whitespace-nowrap sm:text-xs"
                                >
                                  {t.card.viewDetails}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openBooking('homestay', stay.id)}
                                  className="h-8 flex-1 rounded-lg bg-[#062844] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#0a3673] whitespace-nowrap sm:text-xs"
                                >
                                  {t.card.bookThis}
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {renderBookingBanner()}
            </section>
          )}

          {/* PAGE: SNORKELING & DIVING (internal key 'diving' preserved for backwards compatibility) */}
          {page === 'diving' && (
            <section id="diving">
              <PageHeader
                eyebrow={t.sections.divingEyebrow}
                title={t.sections.divingTitle}
                subtitle={t.sections.divingSubtitle}
                language={language}
                onBackHome={() => navigatePage('home')}
                accent="ocean"
              />

              <div className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-7 lg:px-8">
                {catalog.diving.length === 0 ? (
                  <p className="text-sm text-[#4a6572]">{t.common.emptyState}</p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 lg:gap-4">
                    {catalog.diving.map((dive) => {
                      const title = getLocalizedValue(dive.title, language);
                      const summary = getLocalizedValue(dive.summary, language);

                      return (
                        <article
                          key={dive.id}
                          onClick={() => setDetailSelection({ category: 'diving', item: dive })}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setDetailSelection({ category: 'diving', item: dive });
                            }
                          }}
                          aria-label={`${title} — ${t.card.viewDetails}`}
                          className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-[#d4e5e2] bg-white transition-all duration-200 hover:border-[#9ec8c1] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a7e8c]"
                        >
                          <div className="h-32 w-full shrink-0 overflow-hidden sm:h-36">
                            <ResilientImage
                              src={dive.imageUrl}
                              alt={title}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                              fallbackLabel={title}
                            />
                          </div>

                          <div className="flex flex-1 flex-col justify-between p-3">
                            <div>
                              <p className="text-[10px] font-medium text-[#0a7e8c] sm:text-[11px]">
                                {dive.site} · {dive.level}
                              </p>
                              <h2 className="mt-0.5 line-clamp-2 font-display text-sm font-semibold leading-snug text-[#062844] sm:text-base">
                                {title}
                              </h2>
                              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#4a6572] sm:text-xs">
                                {summary}
                              </p>
                              <p className="mt-2 font-mono text-[10px] font-medium text-[#365160] tabular-nums sm:text-[11px]">
                                {dive.divesCount} {t.card.dives} · {dive.maxDepthMeters}m
                                {dive.gearIncluded ? ` · ${t.card.gearIncluded}` : ''}
                              </p>
                            </div>

                            <div className="mt-2.5 border-t border-[#e8f1ef] pt-2.5">
                              <div className="flex items-baseline justify-between gap-2">
                                <p className="font-mono text-sm font-semibold text-[#062844] tabular-nums sm:text-base">
                                  {formatPrice(dive.priceIdr, currency)}
                                </p>
                                <p className="text-[10px] text-[#4a6572] sm:text-[11px]">
                                  {t.card.perPerson}
                                </p>
                              </div>
                              <div
                                className="mt-2 flex items-center gap-1.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <ShareButton
                                  title={title}
                                  text={`${dive.site} · ${dive.divesCount} ${t.card.dives} · ${formatPrice(dive.priceIdr, currency)}`}
                                  url={`${window.location.origin}${window.location.pathname}#snorkeling-diving`}
                                  language={language}
                                  variant="icon"
                                  className="h-8 w-8"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDetailSelection({ category: 'diving', item: dive })
                                  }
                                  className="h-8 flex-1 rounded-lg border border-[#c3d9d5] bg-white px-2 text-[11px] font-semibold text-[#062844] transition-colors hover:bg-[#edf5f4] whitespace-nowrap sm:text-xs"
                                >
                                  {t.card.viewDetails}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openBooking('diving', dive.id)}
                                  className="h-8 flex-1 rounded-lg bg-[#0a7e8c] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#0e4f7a] whitespace-nowrap sm:text-xs"
                                >
                                  {t.card.bookThis}
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {renderBookingBanner()}
            </section>
          )}

          {/* PAGE: UPDATES 2026 */}
          {page === 'updates' && (
            <>
              <Updates2026Page
                updates={catalog.updates ?? SEED_UPDATES}
                language={language}
                onBackHome={() => navigatePage('home')}
                onOpenBooking={() => openBooking('trip')}
              />
              {renderBookingBanner()}
            </>
          )}

          {/* PAGE: ABOUT */}
          {page === 'about' && (() => {
            const about = catalog.about ?? SEED_ABOUT;
            const pillarIcons = [ShieldCheck, Users, Compass];
            const pillarColors = ['text-[#14845b]', 'text-[#0a7e8c]', 'text-[#062844]'];

            return (
              <section id="about">
                <PageHeader
                  eyebrow={getLocalizedValue(about.eyebrow, language)}
                  title={getLocalizedValue(about.title, language)}
                  subtitle={getLocalizedValue(about.body, language)}
                  language={language}
                  onBackHome={() => navigatePage('home')}
                  accent="green"
                />

                <div className="mx-auto max-w-7xl space-y-4 px-3.5 py-5 sm:px-6 sm:py-7 lg:px-8">
                  {/* Compact Harbor Contact & Hours Grid */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-[#d4e5e2] bg-white p-3.5">
                      <MapPin className="h-4 w-4 text-[#14845b]" aria-hidden="true" />
                      <p className="mt-2 text-[10px] font-semibold text-[#4a6572]">
                        {t.footer.officeTitle}
                      </p>
                      <p className="mt-0.5 text-xs font-medium leading-relaxed text-[#062844]">
                        {about.officeAddress}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#d4e5e2] bg-white p-3.5">
                      <Clock className="h-4 w-4 text-[#0a7e8c]" aria-hidden="true" />
                      <p className="mt-2 text-[10px] font-semibold text-[#4a6572]">
                        {language === 'en' ? 'Service Hours' : 'Jam Operasional'}
                      </p>
                      <p className="mt-0.5 text-xs font-medium leading-relaxed text-[#062844]">
                        {getLocalizedValue(about.harborHours, language)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#d4e5e2] bg-white p-3.5">
                      <Mail className="h-4 w-4 text-[#0a7e8c]" aria-hidden="true" />
                      <p className="mt-2 text-[10px] font-semibold text-[#4a6572]">Email</p>
                      <a
                        href={`mailto:${about.email}`}
                        className="mt-0.5 block break-all font-mono text-xs font-medium text-[#062844] hover:text-[#0a7e8c]"
                      >
                        {about.email}
                      </a>
                    </div>
                    <div className="rounded-xl border border-[#d4e5e2] bg-white p-3.5">
                      <Phone className="h-4 w-4 text-[#14845b]" aria-hidden="true" />
                      <p className="mt-2 text-[10px] font-semibold text-[#4a6572]">
                        {language === 'en' ? 'Phone / WhatsApp' : 'Telepon / WhatsApp'}
                      </p>
                      <a
                        href={`tel:${about.phone.replace(/[^\d+]/g, '')}`}
                        className="mt-0.5 block font-mono text-xs font-medium text-[#062844] tabular-nums hover:text-[#14845b]"
                      >
                        {about.phone}
                      </a>
                    </div>
                  </div>

                  {/* Key Pillars Compact Cards */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {about.pillars.map((pillar, idx) => {
                      const Icon = pillarIcons[idx % pillarIcons.length];
                      const colorClass = pillarColors[idx % pillarColors.length];
                      return (
                        <div
                          key={pillar.id}
                          className="rounded-xl border border-[#d4e5e2] bg-white p-3.5 sm:p-4"
                        >
                          <Icon className={`h-4 w-4 ${colorClass}`} aria-hidden="true" />
                          <h2 className="mt-2 text-sm font-semibold text-[#062844]">
                            {getLocalizedValue(pillar.title, language)}
                          </h2>
                          <p className="mt-1 text-xs leading-relaxed text-[#4a6572]">
                            {getLocalizedValue(pillar.text, language)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {renderBookingBanner()}
              </section>
            );
          })()}
        </main>
      )}

      <Footer
        language={language}
        onLanguageChange={setLanguage}
        onOpenAdmin={() => navigatePage('admin')}
        onOpenBooking={() => openBooking('trip')}
        onNavigatePage={navigatePage}
      />

      {page !== 'admin' && (
        <MobileBottomNav
          currentPage={page}
          language={language}
          onNavigatePage={navigatePage}
          onOpenBooking={() => openBooking('trip')}
        />
      )}

      <ItemDetailModal
        selection={detailSelection}
        language={language}
        currency={currency}
        onClose={() => setDetailSelection(null)}
        onBook={(category, id) => openBooking(category, id)}
      />

      <PromoPopupModal
        open={promoOpen && page === 'home'}
        promo={catalog.promo}
        language={language}
        onClose={() => {
          setPromoOpen(false);
          setPromoDismissed(true);
        }}
        onClaim={(tripId) => {
          setPromoDismissed(true);
          openBooking('trip', tripId, true);
        }}
      />

      <BookingModal
        open={bookingState.open}
        catalog={catalog}
        language={language}
        currency={currency}
        initialCategory={bookingState.category}
        initialItemId={bookingState.itemId}
        applyPromo={bookingState.applyPromo}
        onClose={() => setBookingState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
