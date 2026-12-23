import { Bell, ExternalLink, Play } from 'lucide-react';
import type { Language, YouTubeSettings } from '../types';
import { getLocalizedValue } from '../utils/booking';
import {
  buildYouTubeEmbedUrl,
  buildYouTubeSubscribeUrl,
  buildYouTubeWatchUrl,
  deriveChannelHandle,
  extractYouTubeVideoId,
  sanitizeYouTubeChannelUrl,
} from '../utils/youtube';
import { ResilientImage } from './ResilientImage';
import { ShareButton } from './ShareButton';

interface YouTubeSectionProps {
  youtube: YouTubeSettings;
  language: Language;
}

const COPY = {
  eyebrow: {
    id: 'Video Pilihan · YouTube',
    en: 'Featured Video · YouTube',
    de: 'Video-Empfehlung · YouTube',
    ja: '注目動画 · YouTube',
  },
  subscribe: {
    id: 'Subscribe',
    en: 'Subscribe',
    de: 'Abonnieren',
    ja: '登録する',
  },
  openChannel: {
    id: 'Buka Channel',
    en: 'Open Channel',
    de: 'Kanal öffnen',
    ja: 'チャンネルを開く',
  },
  channelReadyHint: {
    id: 'Video perjalanan terbaru segera tayang di channel resmi kami. Subscribe agar tidak ketinggalan vlog Raja Ampat berikutnya.',
    en: 'New travel vlogs are coming soon on our official channel. Subscribe so you never miss our next Raja Ampat film.',
    de: 'Neue Reisevideos erscheinen bald auf unserem Kanal. Abonnieren Sie, um nichts zu verpassen.',
    ja: '最新の旅動画はまもなく公式チャンネルで公開されます。チャンネル登録してお待ちください。',
  },
  playOnYouTube: {
    id: 'Tonton di YouTube',
    en: 'Watch on YouTube',
    de: 'Auf YouTube ansehen',
    ja: 'YouTubeで見る',
  },
  officialChannel: {
    id: 'Channel Resmi',
    en: 'Official Channel',
    de: 'Offizieller Kanal',
    ja: '公式チャンネル',
  },
};

function YouTubeMark({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.51A3.02 3.02 0 0 0 .5 6.2C0 8.08 0 12 0 12s0 3.92.5 5.8a3.02 3.02 0 0 0 2.12 2.14c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14C24 15.92 24 12 24 12s0-3.92-.5-5.8ZM9.6 15.6V8.4L15.84 12 9.6 15.6Z" />
    </svg>
  );
}

export function YouTubeSection({ youtube, language }: YouTubeSectionProps) {
  if (!youtube.enabled) return null;

  const safeChannelUrl = sanitizeYouTubeChannelUrl(youtube.channelUrl);
  const handle = youtube.channelHandle?.trim() || deriveChannelHandle(safeChannelUrl);
  const videoId = extractYouTubeVideoId(youtube.videoUrl || '');
  const embedUrl = videoId ? buildYouTubeEmbedUrl(videoId) : null;
  const watchUrl = videoId ? buildYouTubeWatchUrl(videoId) : null;
  const subscribeUrl = buildYouTubeSubscribeUrl(safeChannelUrl);
  const shareUrl = watchUrl || safeChannelUrl;

  const title = getLocalizedValue(youtube.title, language);
  const description = getLocalizedValue(youtube.description, language);

  return (
    <section
      id="youtube"
      aria-labelledby="youtube-heading"
      className="mx-auto max-w-7xl px-3.5 pt-5 sm:px-6 sm:pt-7 lg:px-8"
    >
      <div className="overflow-hidden rounded-xl border border-[#d4e5e2] bg-white">
        <div className="grid grid-cols-1 sm:grid-cols-12 sm:items-center">
          {/* Single 16:9 Video Frame */}
          <div className="min-w-0 bg-[#041b30] sm:col-span-5 lg:col-span-5">
            <div className="relative aspect-video w-full overflow-hidden">
              {embedUrl ? (
                <iframe
                  src={embedUrl}
                  title={title}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              ) : (
                <a
                  href={safeChannelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${COPY.playOnYouTube[language]}: ${handle}`}
                  className="group relative block h-full w-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#5eead4]"
                >
                  <ResilientImage
                    src={youtube.posterUrl}
                    alt={title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    fallbackLabel={handle}
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#041b30]/85 via-[#041b30]/35 to-[#041b30]/15"
                    aria-hidden="true"
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-3 text-center">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#c41e1e] text-white shadow-md transition-transform duration-200 group-hover:scale-105 sm:h-12 sm:w-12">
                      <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
                    </span>
                    <span className="mt-1.5 text-[11px] font-semibold text-white/95">
                      {COPY.playOnYouTube[language]}
                    </span>
                  </div>
                  <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2 text-[10px] font-medium text-white/90 sm:text-[11px]">
                    <span className="inline-flex min-w-0 items-center gap-1 truncate">
                      <YouTubeMark className="h-3 w-3 shrink-0 text-[#ff4e45]" />
                      <span className="truncate">{handle}</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-white/80">
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      <span className="hidden sm:inline">YouTube</span>
                    </span>
                  </div>
                </a>
              )}
            </div>
          </div>

          {/* Info + Subscribe & Share Actions */}
          <div className="flex min-w-0 flex-col justify-center p-3.5 sm:col-span-7 sm:p-4 lg:col-span-7 lg:px-6 lg:py-4">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold text-[#c41e1e]">
              <YouTubeMark className="h-3.5 w-3.5 shrink-0" />
              <span>{COPY.eyebrow[language]}</span>
              <span className="text-[#94aeb7]">·</span>
              <a
                href={safeChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#0a7e8c] underline-offset-4 hover:underline"
              >
                {handle}
              </a>
            </div>

            <h2
              id="youtube-heading"
              className="mt-1 break-words font-display text-base font-semibold leading-snug tracking-tight text-[#062844] sm:text-lg"
            >
              {title}
            </h2>

            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#4a6572]">
              {embedUrl ? description : COPY.channelReadyHint[language]}
            </p>

            {/* Primary Actions: Subscribe + Share */}
            <div className="mt-3 flex flex-col gap-2 min-[340px]:flex-row min-[340px]:flex-wrap min-[340px]:items-center">
              <a
                href={subscribeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#c41e1e] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#a31616] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c41e1e] min-[340px]:w-auto whitespace-nowrap"
              >
                <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{COPY.subscribe[language]}</span>
              </a>

              <ShareButton
                title={title}
                text={`${handle} — ${description}`}
                url={shareUrl}
                language={language}
                variant="outline"
                className="h-8 w-full min-[340px]:w-auto"
              />

              {embedUrl && (
                <a
                  href={safeChannelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 w-full items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[#0a7e8c] transition-colors hover:bg-[#edf5f4] hover:text-[#062844] min-[340px]:w-auto whitespace-nowrap"
                >
                  <span>{COPY.openChannel[language]}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
