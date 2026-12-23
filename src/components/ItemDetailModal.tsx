import { useEffect } from 'react';
import { Check, X, XCircle } from 'lucide-react';
import type {
  Currency,
  DivingPackage,
  Homestay,
  ItemCategory,
  Language,
  TripPackage,
} from '../types';
import { TRANSLATIONS } from '../data/translations';
import { formatPrice, getLocalizedValue } from '../utils/booking';
import { ResilientImage } from './ResilientImage';
import { ArchipelagoRouteSvg } from './ArchipelagoRouteSvg';
import { ShareButton } from './ShareButton';

export type DetailSelection =
  | { category: 'trip'; item: TripPackage }
  | { category: 'homestay'; item: Homestay }
  | { category: 'diving'; item: DivingPackage };

interface ItemDetailModalProps {
  selection: DetailSelection | null;
  language: Language;
  currency: Currency;
  onClose: () => void;
  onBook: (category: ItemCategory, itemId: string) => void;
}

export function ItemDetailModal({
  selection,
  language,
  currency,
  onClose,
  onBook,
}: ItemDetailModalProps) {
  useEffect(() => {
    if (!selection) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [selection, onClose]);

  if (!selection) return null;
  const t = TRANSLATIONS[language];

  const isTrip = selection.category === 'trip';
  const isHomestay = selection.category === 'homestay';
  const isDiving = selection.category === 'diving';

  const title = getLocalizedValue(selection.item.title, language);
  const summary = getLocalizedValue(selection.item.summary, language);
  const priceIdr =
    selection.category === 'homestay'
      ? selection.item.pricePerNightIdr
      : selection.item.priceIdr;

  const priceSuffix =
    selection.category === 'homestay' ? t.card.perNightGuest : t.card.perPerson;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#041b30]/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[86vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Compact Visual Header */}
        <div className="relative h-36 w-full shrink-0 sm:h-44">
          {isTrip && selection.item.routeStyle !== 'photo' ? (
            <ArchipelagoRouteSvg variant={selection.item.routeStyle} />
          ) : (
            <ResilientImage
              src={selection.item.imageUrl}
              alt={title}
              className="h-full w-full object-cover"
              fallbackLabel={title}
            />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#041b30]/85 via-[#041b30]/28 to-transparent"
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={t.modal.close}
            className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#062844] shadow-sm transition-colors hover:bg-white"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="absolute inset-x-0 bottom-0 p-4">
            <p className="text-[11px] font-medium text-[#b8ece3]">
              {isTrip && `${selection.item.location} · ${getLocalizedValue(selection.item.durationLabel, language)}`}
              {isHomestay && `${selection.item.island} · ${getLocalizedValue(selection.item.typeLabel, language)}`}
              {isDiving && `${selection.item.site} · ${selection.item.level}`}
            </p>
            <h2
              id="detail-modal-title"
              className="mt-0.5 font-display text-xl font-semibold leading-snug text-white sm:text-2xl"
            >
              {title}
            </h2>
          </div>
        </div>

        {/* Scrollable Compact Details */}
        <div className="overflow-y-auto p-4 sm:p-5">
          <p className="text-xs leading-relaxed text-[#365160] sm:text-sm">{summary}</p>

          {isTrip && (
            <div className="mt-4 space-y-4">
              {/* Quick Specs Bar */}
              <div className="grid grid-cols-3 gap-2 border-y border-[#e4efed] py-3 text-xs">
                <div>
                  <span className="text-[10px] text-[#4a6572]">
                    {language === 'en' ? 'Duration' : 'Durasi'}
                  </span>
                  <p className="mt-0.5 font-semibold text-[#062844]">
                    {getLocalizedValue(selection.item.durationLabel, language)}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-[#4a6572]">{t.card.maxGuests}</span>
                  <p className="mt-0.5 font-mono font-semibold text-[#062844] tabular-nums">
                    {selection.item.maxGuests} {language === 'en' ? 'guests' : 'tamu'}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-[#4a6572]">
                    {language === 'en' ? 'Schedule' : 'Jadwal'}
                  </span>
                  <p className="mt-0.5 font-mono font-semibold text-[#0a7e8c] tabular-nums">
                    {selection.item.itinerary.length}{' '}
                    {language === 'en' ? 'Days' : 'Hari'}
                  </p>
                </div>
              </div>

              {selection.item.highlights.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-[#062844]">{t.modal.highlights}</h3>
                  <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {selection.item.highlights.map((hl) => (
                      <li key={hl} className="flex items-start gap-1.5 text-xs text-[#365160]">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14845b]" aria-hidden="true" />
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {selection.item.itinerary.length > 0 && (
                <div className="border-t border-[#e4efed] pt-3.5">
                  <h3 className="text-xs font-semibold text-[#062844]">{t.modal.itinerary}</h3>
                  <ol className="mt-2.5 space-y-2.5">
                    {selection.item.itinerary.map((step) => (
                      <li
                        key={step.day}
                        className="flex gap-3 rounded-lg border border-[#e6f1ef] bg-[#f8fbfa] p-2.5"
                      >
                        <span className="w-14 shrink-0 whitespace-nowrap pt-0.5 font-mono text-[11px] font-semibold text-[#0a7e8c] tabular-nums">
                          {language === 'ja'
                            ? `${step.day}${t.modal.dayPrefix}`
                            : `${t.modal.dayPrefix} 0${step.day}`}
                        </span>
                        <div>
                          <p className="text-xs font-semibold text-[#062844]">
                            {getLocalizedValue(step.title, language)}
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-[#4a6572]">
                            {getLocalizedValue(step.description, language)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              <div className="grid gap-2.5 border-t border-[#e4efed] pt-3.5 sm:grid-cols-2">
                <div className="rounded-lg border border-[#d6ebe2] bg-[#f4fbf7] p-3">
                  <h3 className="text-xs font-semibold text-[#0f6b49]">{t.modal.includes}</h3>
                  <ul className="mt-2 space-y-1.5 text-xs text-[#274b3d]">
                    {selection.item.includes.map((inc) => (
                      <li key={inc} className="flex items-start gap-1.5">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14845b]" aria-hidden="true" />
                        <span>{inc}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg border border-[#f0dede] bg-[#fdf7f7] p-3">
                  <h3 className="text-xs font-semibold text-[#8c3a3a]">{t.modal.excludes}</h3>
                  <ul className="mt-2 space-y-1.5 text-xs text-[#5c3535]">
                    {selection.item.excludes.map((exc) => (
                      <li key={exc} className="flex items-start gap-1.5">
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b45353]" aria-hidden="true" />
                        <span>{exc}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {isHomestay && (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-2 border-y border-[#e4efed] py-3 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-[10px] text-[#4a6572]">{t.card.capacity}</span>
                  <p className="mt-0.5 font-mono font-semibold text-[#062844] tabular-nums">
                    {selection.item.capacity} {language === 'en' ? 'guests' : 'tamu'}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-[#4a6572]">
                    {language === 'en' ? 'Island' : 'Pulau'}
                  </span>
                  <p className="mt-0.5 font-semibold text-[#062844]">{selection.item.island}</p>
                </div>
                <div>
                  <span className="text-[10px] text-[#4a6572]">
                    {language === 'en' ? 'Meals' : 'Makan'}
                  </span>
                  <p className={`mt-0.5 font-semibold ${selection.item.mealsIncluded ? 'text-[#14845b]' : 'text-[#4a6572]'}`}>
                    {selection.item.mealsIncluded
                      ? t.card.mealsIncluded
                      : language === 'en'
                        ? 'Not included'
                        : 'Tidak termasuk'}
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-[#e0eeec] bg-[#f8fbfa] p-3">
                <h3 className="text-xs font-semibold text-[#062844]">
                  {language === 'en' ? 'Amenities & Facilities' : 'Fasilitas Lengkap'}
                </h3>
                <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {selection.item.amenities.map((am) => (
                    <li
                      key={am}
                      className="flex items-start gap-1.5 rounded border border-[#e6f1ef] bg-white px-2.5 py-1.5 text-xs text-[#365160]"
                    >
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14845b]" aria-hidden="true" />
                      <span>{am}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {isDiving && (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-2 border-y border-[#e4efed] py-3 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-[10px] text-[#4a6572]">{t.card.dives}</span>
                  <p className="mt-0.5 font-mono font-semibold text-[#062844] tabular-nums">
                    {selection.item.divesCount}x
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-[#4a6572]">{t.card.maxDepth}</span>
                  <p className="mt-0.5 font-mono font-semibold text-[#062844] tabular-nums">
                    {selection.item.maxDepthMeters} m
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-[#4a6572]">Level</span>
                  <p className="mt-0.5 font-semibold text-[#062844]">{selection.item.level}</p>
                </div>
                <div>
                  <span className="text-[10px] text-[#4a6572]">
                    {language === 'en' ? 'Gear' : 'Peralatan'}
                  </span>
                  <p className={`mt-0.5 font-semibold ${selection.item.gearIncluded ? 'text-[#0a7e8c]' : 'text-[#4a6572]'}`}>
                    {selection.item.gearIncluded
                      ? t.card.gearIncluded
                      : language === 'en'
                        ? 'Optional'
                        : 'Opsional'}
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-[#e0eeec] bg-[#f8fbfa] p-3">
                <h3 className="text-xs font-semibold text-[#062844]">
                  {language === 'en'
                    ? 'Activity Highlights & Facilities'
                    : 'Sorotan & Aktivitas'}
                </h3>
                <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {selection.item.highlights.map((hl) => (
                    <li
                      key={hl}
                      className="flex items-start gap-1.5 rounded border border-[#e6f1ef] bg-white px-2.5 py-1.5 text-xs text-[#365160]"
                    >
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0a7e8c]" aria-hidden="true" />
                      <span>{hl}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Compact Sticky Modal Footer CTA with Share + Booking */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-[#d4e5e2] bg-[#f6faf9] px-4 py-3 sm:px-5">
          <div>
            <p className="font-mono text-base font-semibold text-[#062844] tabular-nums">
              {formatPrice(priceIdr, currency)}
            </p>
            <p className="text-[11px] text-[#4a6572]">{priceSuffix}</p>
          </div>
          <div className="flex items-center gap-2">
            <ShareButton
              title={title}
              text={`${summary} (${formatPrice(priceIdr, currency)} ${priceSuffix})`}
              language={language}
              variant="icon"
            />
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#c3d9d5] bg-white px-3 py-2 text-xs font-medium text-[#365160] transition-colors hover:bg-[#edf5f4] whitespace-nowrap"
            >
              {t.modal.close}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onBook(selection.category, selection.item.id);
              }}
              className="rounded-lg bg-[#14845b] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0f6b49] whitespace-nowrap"
            >
              {t.modal.bookExperience}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
