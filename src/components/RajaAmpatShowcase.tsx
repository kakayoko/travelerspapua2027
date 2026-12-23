import { ArrowUpRight, Calendar, Compass, Ship, ShieldAlert } from 'lucide-react';
import type { Language, UpdateSection, UpdateSectionKey } from '../types';
import {
  RAJA_AMPAT_ATTRACTIONS,
  SHOWCASE_COPY,
} from '../data/rajaAmpat2026';
import { getLocalizedValue } from '../utils/booking';
import type { AppPage } from '../utils/routing';
import { ResilientImage } from './ResilientImage';
import { PageHeader } from './PageHeader';

const SECTION_ICONS: Record<UpdateSectionKey, typeof ShieldAlert> = {
  fees: ShieldAlert,
  ferry: Ship,
  seasons: Calendar,
};

interface RajaAmpatHighlightsProps {
  language: Language;
  onNavigatePage: (page: AppPage) => void;
}

/** Compact 3-card attraction strip shown on the Homepage */
export function RajaAmpatHighlights({
  language,
  onNavigatePage,
}: RajaAmpatHighlightsProps) {
  return (
    <section
      id="explore"
      className="mx-auto max-w-7xl px-3.5 pt-5 sm:px-6 sm:pt-7 lg:px-8"
    >
      <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-[#0a7e8c]">
            {SHOWCASE_COPY.attractionsEyebrow[language]}
          </p>
          <h2 className="mt-0.5 font-display text-lg font-semibold tracking-tight text-[#062844] sm:text-xl">
            {SHOWCASE_COPY.attractionsTitle[language]}
          </h2>
        </div>
        <p className="max-w-sm text-[11px] leading-relaxed text-[#4a6572] sm:text-right sm:text-xs">
          {SHOWCASE_COPY.attractionsSubtitle[language]}
        </p>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-3 sm:gap-3">
        {RAJA_AMPAT_ATTRACTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigatePage(item.targetSection as AppPage)}
            className="group relative flex min-h-[120px] flex-col justify-end overflow-hidden rounded-xl bg-[#062844] text-left min-[420px]:min-h-[135px] sm:min-h-[155px]"
          >
            <ResilientImage
              src={item.imageUrl}
              alt={item.title[language]}
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
              fallbackLabel={item.title[language]}
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#041b30]/94 via-[#041b30]/58 to-[#041b30]/18"
              aria-hidden="true"
            />
            <div className="relative z-10 p-3">
              <p className="text-[10px] font-medium text-[#a7f3d0] sm:text-[11px]">
                {item.kicker[language]}
              </p>
              <h3 className="mt-0.5 line-clamp-1 font-display text-sm font-semibold leading-snug text-white sm:text-base">
                {item.title[language]}
              </h3>
              <span className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-semibold text-white/90 group-hover:text-[#a7f3d0]">
                {item.ctaLabel[language]}
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

interface Updates2026PageProps {
  updates: UpdateSection[];
  language: Language;
  onBackHome: () => void;
  onOpenBooking: () => void;
}

/** Dedicated Info 2026 page displaying ALL sections and detailed compact boxes */
export function Updates2026Page({
  updates,
  language,
  onBackHome,
  onOpenBooking,
}: Updates2026PageProps) {
  const scrollToSection = (key: string) => {
    const el = document.getElementById(`info-${key}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section id="updates-2026">
      <PageHeader
        eyebrow={SHOWCASE_COPY.updatesEyebrow[language]}
        title={SHOWCASE_COPY.updatesTitle[language]}
        subtitle={SHOWCASE_COPY.updatesSubtitle[language]}
        language={language}
        onBackHome={onBackHome}
        accent="green"
      />

      <div className="mx-auto max-w-7xl space-y-5 px-3.5 py-5 sm:px-6 sm:py-7 lg:px-8">
        {/* Quick Jump Links */}
        <div className="flex flex-wrap gap-2">
          {updates.map((section) => {
            const Icon = SECTION_ICONS[section.key] ?? ShieldAlert;
            return (
              <button
                key={section.key}
                type="button"
                onClick={() => scrollToSection(section.key)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#c3d9d5] bg-white px-3 py-1.5 text-xs font-semibold text-[#062844] transition-colors hover:bg-[#edf5f4]"
              >
                <Icon className="h-3.5 w-3.5 text-[#0a7e8c]" aria-hidden="true" />
                <span>{getLocalizedValue(section.label, language)}</span>
              </button>
            );
          })}
        </div>

        {/* All Sections Displayed Openly in Neat Compact Grids */}
        {updates.map((section) => {
          const Icon = SECTION_ICONS[section.key] ?? ShieldAlert;
          return (
            <div
              key={section.key}
              id={`info-${section.key}`}
              className="scroll-mt-20 rounded-xl border border-[#d4e5e2] bg-white p-3.5 sm:p-5"
            >
              <div className="flex items-start gap-2.5 border-b border-[#e8f1ef] pb-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#e6f3f5] text-[#0a7e8c]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-base font-semibold text-[#062844] sm:text-lg">
                    {getLocalizedValue(section.label, language)}
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#4a6572]">
                    {getLocalizedValue(section.intro, language)}
                  </p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {section.entries.map((entry) => (
                  <article
                    key={entry.id}
                    className="flex flex-col justify-between rounded-lg border border-[#e0eeec] bg-[#f8fbfa] p-3"
                  >
                    <div>
                      <h3 className="text-xs font-semibold text-[#062844]">
                        {getLocalizedValue(entry.label, language)}
                      </h3>
                      <p className="mt-1 font-mono text-[11px] font-semibold text-[#0a7e8c] tabular-nums">
                        {getLocalizedValue(entry.value, language)}
                      </p>
                    </div>
                    <p className="mt-2 text-[11px] leading-relaxed text-[#4a6572]">
                      {getLocalizedValue(entry.detail, language)}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          );
        })}

        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#d4e5e2] bg-white p-3.5 sm:flex-row sm:items-center sm:p-4">
          <p className="max-w-2xl text-[11px] leading-relaxed text-[#4a6572]">
            {SHOWCASE_COPY.updatesNote[language]}
          </p>
          <button
            type="button"
            onClick={onOpenBooking}
            className="inline-flex h-9 w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#14845b] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0f6b49] sm:w-auto whitespace-nowrap"
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            {SHOWCASE_COPY.askTeamCta[language]}
          </button>
        </div>
      </div>
    </section>
  );
}
