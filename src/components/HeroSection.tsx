import { ArrowRight } from 'lucide-react';
import type { Currency, Language, PopupPromo } from '../types';
import { TRANSLATIONS } from '../data/translations';
import { ResilientImage } from './ResilientImage';
import { LocaleDropdowns } from './LocaleDropdowns';

const HERO_IMAGE = '/src/assets/images/hero_raja_ampat_wayag_1797865956252.jpg';

interface HeroSectionProps {
  language: Language;
  currency: Currency;
  promo: PopupPromo;
  onLanguageChange: (lang: Language) => void;
  onCurrencyChange: (cur: Currency) => void;
  onOpenBooking: () => void;
  onOpenPromo: () => void;
}

export function HeroSection({
  language,
  currency,
  promo,
  onLanguageChange,
  onCurrencyChange,
  onOpenBooking,
  onOpenPromo,
}: HeroSectionProps) {
  const t = TRANSLATIONS[language];

  return (
    <section id="top" className="relative bg-[#062844]">
      <div className="relative min-h-[340px] w-full overflow-hidden sm:min-h-[390px] lg:min-h-[430px]">
        <ResilientImage
          src={HERO_IMAGE}
          alt="Aerial panorama of Wayag and Piaynemo karst islands in Raja Ampat"
          className="absolute inset-0 h-full w-full object-cover object-center"
          fallbackLabel="Raja Ampat · travelespapua.com"
        />

        {/* Measured Ocean Gradient Scrim for WCAG AA contrast */}
        <div
          className="absolute inset-0 bg-gradient-to-b from-[#041b30]/82 via-[#062844]/68 to-[#041b30]/88 sm:bg-gradient-to-r sm:from-[#041b30]/88 sm:via-[#062844]/66 sm:to-[#062844]/24"
          aria-hidden="true"
        />

        {/* Foreground Content */}
        <div className="relative mx-auto flex min-h-[340px] max-w-7xl flex-col justify-between px-3.5 py-4 sm:min-h-[390px] sm:px-6 sm:py-5 lg:min-h-[430px] lg:px-8 lg:py-6">
          {/* Language & Currency Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-medium tracking-wide text-[#bfe9e4] sm:text-xs">
              {t.hero.kicker}
            </p>

            <LocaleDropdowns
              language={language}
              currency={currency}
              onLanguageChange={onLanguageChange}
              onCurrencyChange={onCurrencyChange}
              variant="hero"
            />
          </div>

          {/* Hero Main Copy */}
          <div className="my-auto max-w-2xl py-5 sm:py-6 lg:py-8">
            <h1 className="font-display text-[clamp(1.65rem,4.4vw,3rem)] font-semibold leading-[1.1] tracking-tight text-white">
              {t.hero.title}
            </h1>
            <p className="mt-2.5 max-w-xl text-xs leading-relaxed text-[#e2f2f5] sm:mt-3 sm:text-sm lg:text-base">
              {t.hero.subtitle}
            </p>

            <div className="mt-5 flex flex-col gap-2 min-[380px]:flex-row min-[380px]:flex-wrap min-[380px]:items-center sm:mt-6 sm:gap-3">
              <button
                type="button"
                onClick={onOpenBooking}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#14845b] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1c9c6d] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white min-[380px]:w-auto sm:px-5 sm:text-sm"
              >
                {t.hero.primaryCta}
                <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              </button>

              {promo.enabled && (
                <button
                  type="button"
                  onClick={onOpenPromo}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-white/35 bg-white/12 px-4 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/22 whitespace-nowrap shrink-0 min-[380px]:w-auto sm:text-sm"
                >
                  {t.hero.promoCta}
                  {promo.discountPercent > 0 ? ` · -${promo.discountPercent}%` : ''}
                </button>
              )}
            </div>
          </div>

          <div className="h-0.5" />
        </div>
      </div>
    </section>
  );
}
