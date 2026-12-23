import { useEffect, useState } from 'react';
import { Download, FileText, Loader2, X } from 'lucide-react';

interface PrivateDocModalProps {
  open: boolean;
  filename: string | null;
  title: string;
  originalName?: string;
  token: string;
  onClose: () => void;
}

export function PrivateDocModal({
  open,
  filename,
  title,
  originalName,
  token,
  onClose,
}: PrivateDocModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [mime, setMime] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !filename) return;
    let active = true;
    let createdUrl: string | null = null;

    setLoading(true);
    setError('');
    setBlobUrl(null);
    setMime('');

    fetch(`/api/files/${encodeURIComponent(filename)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(res.status === 403 ? 'Akses ditolak.' : 'Dokumen tidak ditemukan.');
        }
        const blob = await res.blob();
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setMime(blob.type);
        setBlobUrl(createdUrl);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Gagal memuat dokumen.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [open, filename, token]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !filename) return null;

  const isPdf = mime === 'application/pdf' || filename.toLowerCase().endsWith('.pdf');

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#041b30]/75 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#d4e5e2] bg-[#f6faf9] px-4 py-3">
          <div className="min-w-0">
            <h3 className="truncate font-display text-base font-semibold text-[#062844]">
              {title}
            </h3>
            {originalName && (
              <p className="truncate text-[11px] text-[#4a6572]">{originalName}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {blobUrl && (
              <a
                href={blobUrl}
                download={originalName || filename}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#c3d9d5] bg-white px-2.5 text-xs font-semibold text-[#062844] hover:bg-[#edf5f4]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Unduh
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#4a6572] hover:bg-[#e0f2f4] hover:text-[#062844]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex min-h-[260px] flex-1 items-center justify-center overflow-auto bg-[#edf3f2] p-4">
          {loading && (
            <div className="flex items-center gap-2 text-xs font-medium text-[#4a6572]">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Memuat dokumen terenkripsi...
            </div>
          )}
          {!loading && error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
              {error}
            </div>
          )}
          {!loading && !error && blobUrl && (
            isPdf ? (
              <div className="flex w-full flex-col items-center gap-3">
                <iframe
                  src={blobUrl}
                  title={title}
                  sandbox=""
                  className="h-[62vh] w-full rounded-xl border border-[#c3d9d5] bg-white"
                />
                <p className="flex items-center gap-1.5 text-[11px] text-[#4a6572]">
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  Jika pratinjau PDF tidak tampil di browser, klik tombol Unduh di kanan atas.
                </p>
              </div>
            ) : (
              <img
                src={blobUrl}
                alt={title}
                className="max-h-[70vh] w-auto max-w-full rounded-xl border border-[#c3d9d5] bg-white object-contain shadow-sm"
              />
            )
          )}
        </div>
      </div>
    </div>
  );
}
