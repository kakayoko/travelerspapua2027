import { ArrowLeft } from 'lucide-react';
import type { Language } from '../types';

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  language: Language;
  onBackHome: () => void;
  accent?: 'ocean' | 'green';
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  language,
  onBackHome,
  accent = 'ocean',
}: PageHeaderProps) {
  const isEn = language === 'en';
  const backLabel = isEn ? 'Back to Home' : 'Kembali ke Beranda';

  return (
    <div className="border-b border-[#d4e5e2] bg-white">
      <div className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-7 lg:px-8">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0a7e8c] transition-colors hover:text-[#062844]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{backLabel}</span>
        </button>

        <p
          className={`mt-2 text-[11px] font-semibold tracking-wide ${
            accent === 'green' ? 'text-[#14845b]' : 'text-[#0a7e8c]'
          }`}
        >
          {eyebrow}
        </p>
        <h1 className="mt-0.5 font-display text-2xl font-semibold tracking-tight text-[#062844] sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#4a6572] sm:text-sm">
          {subtitle}
        </p>
      </div>
    </div>
  );
}
