import { type ChangeEvent, useRef, useState } from 'react';
import { CheckCircle2, FileText, Trash2, Upload } from 'lucide-react';

export interface SelectedDocumentFile {
  dataUrl: string;
  name: string;
  mime: string;
  sizeBytes: number;
}

interface DocumentUploadFieldProps {
  id: string;
  label: string;
  hint?: string;
  required?: boolean;
  existingFileName?: string;
  value: SelectedDocumentFile | null;
  error?: string;
  onChange: (doc: SelectedDocumentFile | null) => void;
}

const ACCEPTED_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'application/pdf']);
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export function DocumentUploadField({
  id,
  label,
  hint = 'PNG/JPG/WebP/PDF · maks. 5 MB',
  required = false,
  existingFileName,
  value,
  error,
  onChange,
}: DocumentUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [localError, setLocalError] = useState('');

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setLocalError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ACCEPTED_MIMES.has(file.type)) {
      setLocalError('Format file harus PNG, JPG, WebP, atau PDF.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_BYTES) {
      setLocalError('Ukuran file maksimal 5 MB.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setLocalError('Gagal membaca file.');
        return;
      }
      onChange({
        dataUrl: reader.result,
        name: file.name,
        mime: file.type,
        sizeBytes: file.size,
      });
    };
    reader.onerror = () => {
      setLocalError('Gagal membaca file.');
    };
    reader.readAsDataURL(file);
  };

  const clearSelection = () => {
    setLocalError('');
    onChange(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const isImage = value?.mime.startsWith('image/');
  const displayError = localError || error;

  return (
    <div>
      <label htmlFor={id} className="block text-[11px] font-semibold text-[#062844]">
        {label} {required && <span className="text-red-600">*</span>}
      </label>

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/png,image/jpeg,image/webp,application/pdf"
        onChange={handleFileChange}
        className="sr-only"
      />

      {value ? (
        <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-[#a9d4c4] bg-[#f1faf6] p-2">
          <div className="flex min-w-0 items-center gap-2">
            {isImage ? (
              <img
                src={value.dataUrl}
                alt={value.name}
                className="h-9 w-9 shrink-0 rounded-md border border-[#cde5da] object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white text-[#0f6b49]">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <p className="flex items-center gap-1 truncate text-xs font-semibold text-[#062844]">
                <CheckCircle2 className="h-3 w-3 shrink-0 text-[#14845b]" aria-hidden="true" />
                <span className="truncate">{value.name}</span>
              </p>
              <p className="font-mono text-[10px] text-[#4a6572] tabular-nums">
                {(value.sizeBytes / 1024).toFixed(0)} KB
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="rounded-md border border-[#c3d9d5] bg-white px-2 py-1 text-[10px] font-semibold text-[#062844] hover:bg-[#edf5f4]"
            >
              Ganti
            </button>
            <button
              type="button"
              onClick={clearSelection}
              aria-label={`Hapus ${label}`}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#4a6572] hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`mt-1 flex w-full items-center gap-2.5 rounded-lg border border-dashed px-3 py-2 text-left transition-colors ${
            displayError
              ? 'border-red-300 bg-red-50/50 hover:bg-red-50'
              : 'border-[#9ec4be] bg-[#f7fbfa] hover:border-[#0a7e8c] hover:bg-[#edf7f6]'
          }`}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white text-[#0a7e8c] shadow-xs">
            <Upload className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#062844]">
              {existingFileName ? `Ganti: ${existingFileName}` : 'Pilih atau unggah file'}
            </p>
            <p className="text-[10px] text-[#4a6572]">{hint}</p>
          </div>
        </button>
      )}

      {displayError && (
        <p className="mt-1 text-[11px] font-medium text-red-700" role="alert">
          {displayError}
        </p>
      )}
    </div>
  );
}
