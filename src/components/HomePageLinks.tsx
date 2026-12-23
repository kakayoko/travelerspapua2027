import { ArrowUpRight, BedDouble, Compass, Info, Waves } from 'lucide-react';
import type { Language } from '../types';
import type { AppPage } from '../utils/routing';

interface HomePageLinksProps {
  language: Language;
  tripsCount: number;
  homestaysCount: number;
  divingCount: number;
  onNavigatePage: (page: AppPage) => void;
}

export function HomePageLinks({
  language,
  tripsCount,
  homestaysCount,
  divingCount,
  onNavigatePage,
}: HomePageLinksProps) {
  const isEn = language === 'en';

  const cards: Array<{
    page: AppPage;
    title: string;
    meta: string;
    icon: typeof Compass;
    iconClass: string;
  }> = [
    {
      page: 'trips',
      title: isEn ? 'Trip Packages' : 'Paket Trip',
      meta: isEn ? `${tripsCount} routes` : `${tripsCount} rute`,
      icon: Compass,
      iconClass: 'bg-[#e6f3f5] text-[#0a7e8c]',
    },
    {
      page: 'homestays',
      title: isEn ? 'Accommodations' : 'Akomodasi',
      meta: isEn ? `${homestaysCount} stays` : `${homestaysCount} pilihan`,
      icon: BedDouble,
      iconClass: 'bg-[#e7f4ee] text-[#14845b]',
    },
    {
      page: 'diving',
      title: 'Snorkeling & Diving',
      meta: isEn ? `${divingCount} packages` : `${divingCount} paket`,
      icon: Waves,
      iconClass: 'bg-[#e7f0f7] text-[#062844]',
    },
    {
      page: 'updates',
      title: isEn ? '2026 Guide' : 'Info 2026',
      meta: isEn ? 'Fees & ferries' : 'Biaya & feri',
      icon: Info,
      iconClass: 'bg-[#eef6f4] text-[#0a7e8c]',
    },
  ];

  return (
    <section
      aria-label={isEn ? 'Browse pages' : 'Jelajahi halaman'}
      className="mx-auto max-w-7xl px-3.5 pt-5 sm:px-6 sm:pt-7 lg:px-8"
    >
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.page}
              type="button"
              onClick={() => onNavigatePage(card.page)}
              className="group flex items-center justify-between gap-2 rounded-xl border border-[#d4e5e2] bg-white p-3 text-left transition-all hover:border-[#0a7e8c]/50 hover:shadow-sm sm:p-3.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${card.iconClass}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#062844] sm:text-sm">
                    {card.title}
                  </p>
                  <p className="truncate text-[11px] text-[#4a6572]">{card.meta}</p>
                </div>
              </div>
              <ArrowUpRight
                className="h-4 w-4 shrink-0 text-[#4a6572] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#062844]"
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </section>
  );
}
