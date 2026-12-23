import { ArrowRight } from 'lucide-react';
import type { Currency, Language, TripPackage } from '../types';
import { TRANSLATIONS } from '../data/translations';
import { formatPrice, getLocalizedValue } from '../utils/booking';
import { ResilientImage } from './ResilientImage';
import { ArchipelagoRouteSvg } from './ArchipelagoRouteSvg';

interface HomeTripHighlightsProps {
  trips: TripPackage[];
  language: Language;
  currency: Currency;
  onSelectTrip: (trip: TripPackage) => void;
  onBookTrip: (tripId: string) => void;
  onViewAllTrips: () => void;
}

export function HomeTripHighlights({
  trips,
  language,
  currency,
  onSelectTrip,
  onBookTrip,
  onViewAllTrips,
}: HomeTripHighlightsProps) {
  if (trips.length === 0) return null;

  const t = TRANSLATIONS[language];
  const isEn = language === 'en';

  // Prioritize featured trips first, then show up to 3 compact highlight cards
  const highlighted = [...trips]
    .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)))
    .slice(0, 3);

  return (
    <section
      aria-labelledby="home-trip-highlights-heading"
      className="mx-auto max-w-7xl px-3.5 pt-5 sm:px-6 sm:pt-7 lg:px-8"
    >
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-[#0a7e8c]">
            {isEn ? 'Featured Trips' : 'Highlight Paket Trip'}
          </p>
          <h2
            id="home-trip-highlights-heading"
            className="mt-0.5 font-display text-lg font-semibold leading-tight text-[#062844] sm:text-xl"
          >
            {isEn ? 'Popular Raja Ampat Routes' : 'Pilihan Paket Trip Favorit'}
          </h2>
        </div>

        <button
          type="button"
          onClick={onViewAllTrips}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#c8dedb] bg-white px-2.5 text-[11px] font-semibold text-[#062844] transition-colors hover:border-[#0a7e8c] hover:text-[#0a7e8c] whitespace-nowrap"
        >
          {isEn ? `All Trips (${trips.length})` : `Lihat Semua (${trips.length})`}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2.5 min-[480px]:grid-cols-2 lg:grid-cols-3 sm:gap-3.5">
        {highlighted.map((trip) => {
          const title = getLocalizedValue(trip.title, language);
          const duration = getLocalizedValue(trip.durationLabel, language);

          return (
            <article
              key={trip.id}
              onClick={() => onSelectTrip(trip)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectTrip(trip);
                }
              }}
              aria-label={`${title} — ${t.card.viewDetails}`}
              className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-[#d4e5e2] bg-white transition-all duration-200 hover:border-[#9ec8c1] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a7e8c]"
            >
              <div className="relative h-28 w-full overflow-hidden sm:h-32">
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
                  <p className="truncate text-[10px] font-medium text-[#0a7e8c]">
                    {trip.featured ? `${t.card.featured} · ` : ''}
                    {trip.location}
                  </p>
                  <h3 className="mt-0.5 line-clamp-2 font-display text-sm font-semibold leading-snug text-[#062844]">
                    {title}
                  </h3>
                  <p className="mt-1 font-mono text-[10px] font-medium text-[#4a6572] tabular-nums">
                    {duration} · {t.card.maxGuests} {trip.maxGuests}
                  </p>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#e8f1ef] pt-2">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-semibold text-[#062844] tabular-nums sm:text-sm">
                      {formatPrice(trip.priceIdr, currency)}
                    </p>
                    <p className="text-[10px] text-[#4a6572]">{t.card.perPerson}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectTrip(trip);
                      }}
                      className="inline-flex h-7 items-center justify-center rounded-md border border-[#c8dedb] bg-white px-2 text-[11px] font-semibold text-[#062844] transition-colors hover:border-[#0a7e8c] hover:text-[#0a7e8c] whitespace-nowrap"
                    >
                      Detail
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onBookTrip(trip.id);
                      }}
                      className="inline-flex h-7 items-center justify-center rounded-md bg-[#14845b] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#0f6b49] whitespace-nowrap"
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
    </section>
  );
}
