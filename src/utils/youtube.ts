const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'www.youtube-nocookie.com',
  'youtube-nocookie.com',
]);

export const DEFAULT_YOUTUBE_CHANNEL_URL = 'https://www.youtube.com/@travelerspapua';

/**
 * Extracts a safe 11-character YouTube video ID from common YouTube URL formats
 * or a raw 11-character ID. Rejects non-YouTube domains and unsafe schemes.
 */
export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;

  if (YOUTUBE_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    return null;
  }

  let candidate = '';

  if (host === 'youtu.be') {
    candidate = parsed.pathname.split('/').filter(Boolean)[0] || '';
  } else {
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments[0] === 'watch') {
      candidate = parsed.searchParams.get('v') || '';
    } else if (
      segments[0] === 'embed' ||
      segments[0] === 'shorts' ||
      segments[0] === 'live' ||
      segments[0] === 'v'
    ) {
      candidate = segments[1] || '';
    }
  }

  return YOUTUBE_ID_REGEX.test(candidate) ? candidate : null;
}

/**
 * Validates that a channel URL points to YouTube over http(s) and never uses
 * unsafe schemes or untrusted domains.
 */
export function sanitizeYouTubeChannelUrl(
  input: string,
  fallback: string = DEFAULT_YOUTUBE_CHANNEL_URL
): string {
  const trimmed = (input || '').trim();
  if (!trimmed) return fallback;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return fallback;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return fallback;
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'youtube.com' && host !== 'www.youtube.com' && host !== 'm.youtube.com') {
    return fallback;
  }

  // Normalize to https
  parsed.protocol = 'https:';
  return parsed.toString();
}

export function buildYouTubeEmbedUrl(videoId: string): string | null {
  if (!YOUTUBE_ID_REGEX.test(videoId)) return null;
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`;
}

export function buildYouTubeWatchUrl(videoId: string): string | null {
  if (!YOUTUBE_ID_REGEX.test(videoId)) return null;
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function getYouTubeThumbnailUrl(videoId: string): string | null {
  if (!YOUTUBE_ID_REGEX.test(videoId)) return null;
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export function buildYouTubeSubscribeUrl(channelUrl: string): string {
  const safeChannel = sanitizeYouTubeChannelUrl(channelUrl);
  try {
    const parsed = new URL(safeChannel);
    parsed.searchParams.set('sub_confirmation', '1');
    return parsed.toString();
  } catch {
    return `${DEFAULT_YOUTUBE_CHANNEL_URL}?sub_confirmation=1`;
  }
}

export function deriveChannelHandle(channelUrl: string, fallback = '@travelerspapua'): string {
  const safeChannel = sanitizeYouTubeChannelUrl(channelUrl);
  try {
    const parsed = new URL(safeChannel);
    const first = parsed.pathname.split('/').filter(Boolean)[0] || '';
    if (first.startsWith('@') && first.length > 1) {
      return first;
    }
    return fallback;
  } catch {
    return fallback;
  }
}
