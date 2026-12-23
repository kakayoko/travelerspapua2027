import { BedDouble, CalendarCheck, Compass, Home, Waves } from 'lucide-react';
import type { Language } from '../types';
import type { AppPage } from '../utils/routing';
import { SHOWCASE_COPY } from '../data/rajaAmpat2026';

interface MobileBottomNavProps {
  currentPage: AppPage;
  language: Language;
  onNavigatePage: (page: AppPage) => void;
  onOpenBooking: () => void;
}

export function MobileBottomNav({
  currentPage,
  language,
  onNavigatePage,
  onOpenBooking,
}: MobileBottomNavProps) {
  const labels = SHOWCASE_COPY.mobileNav;
  const homeLabel = language === 'en' ? 'Home' : 'Beranda';

  const tabs: Array<{ page: AppPage; label: string; icon: typeof Home }> = [
    { page: 'home', label: homeLabel, icon: Home },
    { page: 'trips', label: labels.trips[language], icon: Compass },
    { page: 'homestays', label: labels.homestays[language], icon: BedDouble },
    { page: 'diving', label: labels.diving[language], icon: Waves },
  ];

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#d4e5e2] bg-white/95 backdrop-blur-md md:hidden"
    >
      <div className="grid h-[56px] grid-cols-5 items-center px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = currentPage === tab.page;
          return (
            <button
              key={tab.page}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onNavigatePage(tab.page)}
              className={`relative flex h-full min-w-0 flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? 'text-[#0a7e8c]' : 'text-[#4a6572] active:text-[#0a7e8c]'
              }`}
            >
              {active && (
                <span
                  className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-[#0a7e8c]"
                  aria-hidden="true"
                />
              )}
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              <span
                className={`truncate pb-0.5 text-[10px] leading-tight ${
                  active ? 'font-semibold' : 'font-medium'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenBooking}
          className="flex h-full min-w-0 flex-col items-center justify-center gap-0.5 text-[#14845b] transition-colors active:text-[#0f6b49]"
        >
          <CalendarCheck className="h-[18px] w-[18px]" aria-hidden="true" />
          <span className="truncate pb-0.5 text-[10px] font-semibold leading-tight">
            {labels.book[language]}
          </span>
        </button>
      </div>
    </nav>
  );
}
