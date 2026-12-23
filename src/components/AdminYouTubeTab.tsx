import { type ChangeEvent, type FormEvent, useEffect, useState } from 'react';
import { ExternalLink, ImagePlus, Trash2 } from 'lucide-react';
import type { Language, YouTubeSettings } from '../types';
import {
  buildYouTubeEmbedUrl,
  buildYouTubeSubscribeUrl,
  extractYouTubeVideoId,
  sanitizeYouTubeChannelUrl,
} from '../utils/youtube';
import { ResilientImage } from './ResilientImage';

interface AdminYouTubeTabProps {
  youtube: YouTubeSettings;
  language: Language;
  uploading: boolean;
  onUploadImage: (file: File | undefined, onUploaded: (url: string) => void) => Promise<void>;
  onSave: (draft: YouTubeSettings) => Promise<void>;
}

export function AdminYouTubeTab({
  youtube,
  language,
  uploading,
  onUploadImage,
  onSave,
}: AdminYouTubeTabProps) {
  const isId = language === 'id';
  const [draft, setDraft] = useState<YouTubeSettings>(youtube);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(youtube);
  }, [youtube]);

  const trimmedVideo = (draft.videoUrl || '').trim();
  const parsedVideoId = trimmedVideo ? extractYouTubeVideoId(trimmedVideo) : null;
  const videoError = trimmedVideo !== '' && !parsedVideoId;
  const embedPreviewUrl = parsedVideoId ? buildYouTubeEmbedUrl(parsedVideoId) : null;
  const safeChannelUrl = sanitizeYouTubeChannelUrl(draft.channelUrl);
  const subscribePreviewUrl = buildYouTubeSubscribeUrl(safeChannelUrl);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (videoError) return;
    setSaving(true);
    try {
      await onSave(draft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-6 max-w-4xl space-y-5 rounded-2xl border border-[#d4e5e2] bg-white p-4 sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-[#e8f1ef] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#062844]">
            {isId ? 'Pengaturan Video YouTube Beranda' : 'Homepage YouTube Video Settings'}
          </h2>
          <p className="mt-0.5 text-xs text-[#4a6572]">
            {isId
              ? 'Tampilkan 1 video pilihan beserta tombol Subscribe & Share langsung di beranda.'
              : 'Feature 1 video with Subscribe & Share buttons directly on the homepage.'}
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#062844] whitespace-nowrap">
          <input
            type="checkbox"
            checked={draft.enabled}
            onChange={(e) => setDraft((prev) => ({ ...prev, enabled: e.target.checked }))}
            className="h-4 w-4 accent-[#14845b]"
          />
          {isId ? 'Tampilkan di Beranda' : 'Show on Homepage'}
        </label>
      </div>

      {/* Live Preview */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[#062844]">
            {isId ? 'Pratinjau Tampilan Video' : 'Video Preview'}
          </p>
          <a
            href={subscribePreviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0a7e8c] hover:underline"
          >
            <span>{isId ? 'Cek Link Subscribe' : 'Test Subscribe Link'}</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>
        <div className="mt-2 aspect-video w-full max-w-xl overflow-hidden rounded-xl border border-[#d4e5e2] bg-[#041b30]">
          {embedPreviewUrl ? (
            <iframe
              src={embedPreviewUrl}
              title={draft.title.id || 'YouTube preview'}
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              className="h-full w-full border-0"
            />
          ) : (
            <div className="relative h-full w-full">
              <ResilientImage
                src={draft.posterUrl}
                alt="YouTube poster preview"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-[#041b30]/50 p-4 text-center">
                <p className="max-w-sm text-xs font-medium text-white">
                  {isId
                    ? 'Tempel link video YouTube di bawah untuk memutar langsung di beranda. Saat kosong, poster ini & tautan channel akan ditampilkan.'
                    : 'Paste a YouTube video URL below to embed it directly on the homepage. When blank, this poster and channel link are shown.'}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Video URL Input */}
      <div>
        <label htmlFor="yt-video-url" className="block text-xs font-semibold text-[#062844]">
          {isId ? 'Link Video YouTube (1 Video Pilihan)' : 'Featured YouTube Video URL'}
        </label>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <input
            id="yt-video-url"
            type="text"
            placeholder="https://www.youtube.com/watch?v=... atau https://youtu.be/..."
            value={draft.videoUrl}
            onChange={(e) => setDraft((prev) => ({ ...prev, videoUrl: e.target.value }))}
            className={`min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm text-[#173142] focus:outline-none focus:ring-2 ${
              videoError
                ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                : 'border-[#c3d9d5] focus:border-[#0a7e8c] focus:ring-[#0a7e8c]/20'
            }`}
          />
          {draft.videoUrl && (
            <button
              type="button"
              onClick={() => setDraft((prev) => ({ ...prev, videoUrl: '' }))}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#c3d9d5] px-3 text-xs font-semibold text-[#4a6572] hover:bg-[#edf5f4] hover:text-[#062844]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {isId ? 'Kosongkan' : 'Clear'}
            </button>
          )}
        </div>
        {videoError ? (
          <p className="mt-1 text-xs text-red-700" role="alert">
            {isId
              ? 'Format link belum valid. Gunakan link watch?v=..., youtu.be/..., shorts/..., embed/..., atau 11 karakter ID video.'
              : 'Invalid YouTube link. Use watch?v=..., youtu.be/..., shorts/..., embed/..., or an 11-character video ID.'}
          </p>
        ) : (
          <p className="mt-1 text-[11px] text-[#4a6572]">
            {isId
              ? 'Mendukung video biasa, YouTube Shorts, link youtu.be, maupun ID video 11 karakter.'
              : 'Supports regular videos, YouTube Shorts, youtu.be links, or 11-character video IDs.'}
          </p>
        )}
      </div>

      {/* Channel Info */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="yt-channel-url" className="block text-xs font-semibold text-[#062844]">
            {isId ? 'Link Channel YouTube' : 'YouTube Channel URL'}
          </label>
          <input
            id="yt-channel-url"
            type="url"
            required
            value={draft.channelUrl}
            onChange={(e) => setDraft((prev) => ({ ...prev, channelUrl: e.target.value }))}
            className="mt-1.5 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm text-[#173142] focus:border-[#0a7e8c] focus:outline-none focus:ring-2 focus:ring-[#0a7e8c]/20"
          />
        </div>
        <div>
          <label htmlFor="yt-channel-handle" className="block text-xs font-semibold text-[#062844]">
            {isId ? 'Nama / Handle Channel' : 'Channel Handle'}
          </label>
          <input
            id="yt-channel-handle"
            type="text"
            placeholder="@travelerspapua"
            value={draft.channelHandle}
            onChange={(e) => setDraft((prev) => ({ ...prev, channelHandle: e.target.value }))}
            className="mt-1.5 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm text-[#173142] focus:border-[#0a7e8c] focus:outline-none focus:ring-2 focus:ring-[#0a7e8c]/20"
          />
        </div>
      </div>

      {/* Bilingual Titles */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="yt-title-id" className="block text-xs font-semibold text-[#062844]">
            {isId ? 'Judul (Bahasa Indonesia)' : 'Title (Indonesian)'}
          </label>
          <input
            id="yt-title-id"
            type="text"
            required
            value={draft.title.id}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, title: { ...prev.title, id: e.target.value } }))
            }
            className="mt-1.5 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="yt-title-en" className="block text-xs font-semibold text-[#062844]">
            {isId ? 'Judul (English)' : 'Title (English)'}
          </label>
          <input
            id="yt-title-en"
            type="text"
            value={draft.title.en}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, title: { ...prev.title, en: e.target.value } }))
            }
            className="mt-1.5 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Bilingual Descriptions */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="yt-desc-id" className="block text-xs font-semibold text-[#062844]">
            {isId ? 'Deskripsi (Bahasa Indonesia)' : 'Description (Indonesian)'}
          </label>
          <textarea
            id="yt-desc-id"
            rows={2}
            value={draft.description.id}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                description: { ...prev.description, id: e.target.value },
              }))
            }
            className="mt-1.5 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="yt-desc-en" className="block text-xs font-semibold text-[#062844]">
            {isId ? 'Deskripsi (English)' : 'Description (English)'}
          </label>
          <textarea
            id="yt-desc-en"
            rows={2}
            value={draft.description.en}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                description: { ...prev.description, en: e.target.value },
              }))
            }
            className="mt-1.5 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Poster Cover Upload */}
      <div>
        <p className="text-xs font-semibold text-[#062844]">
          {isId ? 'Foto Sampul Cadangan (Saat Belum Ada Link Video)' : 'Fallback Cover Photo'}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <div className="h-16 w-28 overflow-hidden rounded-lg border border-[#d4e5e2]">
            <ResilientImage
              src={draft.posterUrl}
              alt="YouTube cover thumbnail"
              className="h-full w-full object-cover"
            />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#0a7e8c] px-4 py-2 text-xs font-semibold text-[#0a7e8c] hover:bg-[#e0f2f4]">
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
            {uploading
              ? isId
                ? 'Mengunggah...'
                : 'Uploading...'
              : isId
                ? 'Unggah Sampul'
                : 'Upload Cover'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                onUploadImage(e.target.files?.[0], (url) =>
                  setDraft((prev) => ({ ...prev, posterUrl: url }))
                )
              }
            />
          </label>
        </div>
      </div>

      <button
        type="submit"
        disabled={saving || videoError}
        className="w-full rounded-lg bg-[#14845b] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0f6b49] disabled:opacity-60 sm:w-auto"
      >
        {saving
          ? isId
            ? 'Menyimpan...'
            : 'Saving...'
          : isId
            ? 'Simpan Pengaturan YouTube'
            : 'Save YouTube Settings'}
      </button>
    </form>
  );
}
