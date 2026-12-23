import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildYouTubeEmbedUrl,
  buildYouTubeSubscribeUrl,
  buildYouTubeWatchUrl,
  DEFAULT_YOUTUBE_CHANNEL_URL,
  deriveChannelHandle,
  extractYouTubeVideoId,
  getYouTubeThumbnailUrl,
  sanitizeYouTubeChannelUrl,
} from './youtube';

test('extractYouTubeVideoId parses standard watch, youtu.be, shorts, embed, live, and raw IDs', () => {
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=42'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/embed/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://m.youtube.com/live/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
});

test('extractYouTubeVideoId rejects non-YouTube domains and unsafe schemes', () => {
  assert.equal(extractYouTubeVideoId('javascript:alert(1)'), null);
  assert.equal(extractYouTubeVideoId('https://evil.example/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/@travelerspapua'), null);
  assert.equal(extractYouTubeVideoId('not-a-valid-id'), null);
  assert.equal(extractYouTubeVideoId(''), null);
});

test('sanitizeYouTubeChannelUrl allows YouTube channel URLs and falls back safely', () => {
  assert.equal(
    sanitizeYouTubeChannelUrl('https://www.youtube.com/@travelerspapua'),
    'https://www.youtube.com/@travelerspapua'
  );
  assert.equal(
    sanitizeYouTubeChannelUrl('http://youtube.com/@travelerspapua'),
    'https://youtube.com/@travelerspapua'
  );
  assert.equal(
    sanitizeYouTubeChannelUrl('javascript:alert(1)'),
    DEFAULT_YOUTUBE_CHANNEL_URL
  );
  assert.equal(
    sanitizeYouTubeChannelUrl('https://evil.example/@travelerspapua'),
    DEFAULT_YOUTUBE_CHANNEL_URL
  );
});

test('buildYouTubeEmbedUrl, watch URL, thumbnail, subscribe URL, and handle derivation work', () => {
  assert.equal(
    buildYouTubeEmbedUrl('dQw4w9WgXcQ'),
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1'
  );
  assert.equal(buildYouTubeEmbedUrl('bad'), null);
  assert.equal(buildYouTubeWatchUrl('dQw4w9WgXcQ'), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(getYouTubeThumbnailUrl('dQw4w9WgXcQ'), 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
  assert.equal(
    buildYouTubeSubscribeUrl('https://www.youtube.com/@travelerspapua'),
    'https://www.youtube.com/@travelerspapua?sub_confirmation=1'
  );
  assert.equal(deriveChannelHandle('https://www.youtube.com/@travelerspapua'), '@travelerspapua');
});
