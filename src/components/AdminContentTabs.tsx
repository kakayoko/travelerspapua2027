import { type FormEvent, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  AboutPillar,
  AboutSettings,
  Language,
  TravelUpdateEntry,
  UpdateSection,
} from '../types';

function loc(val = '') {
  return { id: val, en: val, de: val, ja: val };
}

interface AdminUpdatesTabProps {
  updates: UpdateSection[];
  language: Language;
  onSave: (sections: UpdateSection[]) => Promise<void>;
}

export function AdminUpdatesTab({ updates, language, onSave }: AdminUpdatesTabProps) {
  const isId = language === 'id';
  const [draft, setDraft] = useState<UpdateSection[]>(() =>
    JSON.parse(JSON.stringify(updates)) as UpdateSection[]
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(JSON.parse(JSON.stringify(updates)) as UpdateSection[]);
  }, [updates]);

  const updateSectionField = (
    sIdx: number,
    field: 'label' | 'intro',
    lang: 'id' | 'en',
    value: string
  ) => {
    setDraft((prev) =>
      prev.map((sec, i) =>
        i === sIdx ? { ...sec, [field]: { ...sec[field], [lang]: value } } : sec
      )
    );
  };

  const updateEntryField = (
    sIdx: number,
    eIdx: number,
    field: 'label' | 'value' | 'detail',
    lang: 'id' | 'en',
    value: string
  ) => {
    setDraft((prev) =>
      prev.map((sec, i) =>
        i === sIdx
          ? {
              ...sec,
              entries: sec.entries.map((entry, j) =>
                j === eIdx
                  ? { ...entry, [field]: { ...entry[field], [lang]: value } }
                  : entry
              ),
            }
          : sec
      )
    );
  };

  const addEntry = (sIdx: number) => {
    setDraft((prev) =>
      prev.map((sec, i) => {
        if (i !== sIdx || sec.entries.length >= 12) return sec;
        const newEntry: TravelUpdateEntry = {
          id: `${sec.key}-${Date.now()}`,
          label: loc(isId ? 'Info Baru' : 'New Item'),
          value: loc('-'),
          detail: loc(''),
        };
        return { ...sec, entries: [...sec.entries, newEntry] };
      })
    );
  };

  const removeEntry = (sIdx: number, eIdx: number) => {
    setDraft((prev) =>
      prev.map((sec, i) =>
        i === sIdx
          ? { ...sec, entries: sec.entries.filter((_, j) => j !== eIdx) }
          : sec
      )
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(draft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#062844]">
            {isId ? 'Kelola Halaman Info 2026' : 'Manage 2026 Guide Page'}
          </h2>
          <p className="text-xs text-[#4a6572]">
            {isId
              ? 'Semua kotak Biaya & Izin, Jadwal Feri, serta Musim & Tips tampil terbuka di halaman Info 2026.'
              : 'All Fees, Ferry Times, and Seasons & Tips cards appear openly on the 2026 Guide page.'}
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-[#14845b] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0f6b49] disabled:opacity-60 sm:text-sm"
        >
          {saving
            ? isId
              ? 'Menyimpan...'
              : 'Saving...'
            : isId
              ? 'Simpan Info 2026'
              : 'Save 2026 Info'}
        </button>
      </div>

      {draft.map((section, sIdx) => (
        <div
          key={section.key}
          className="space-y-4 rounded-xl border border-[#d4e5e2] bg-white p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e8f1ef] pb-3">
            <h3 className="font-display text-base font-semibold text-[#062844]">
              {section.label.id}
            </h3>
            <button
              type="button"
              onClick={() => addEntry(sIdx)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#0a7e8c] px-3 py-1.5 text-xs font-semibold text-[#0a7e8c] hover:bg-[#e6f3f5]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {isId ? 'Tambah Kotak Info' : 'Add Info Card'}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-[#062844]">
                Judul Bagian (ID)
              </label>
              <input
                type="text"
                value={section.label.id}
                onChange={(e) => updateSectionField(sIdx, 'label', 'id', e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-1.5 text-xs sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#062844]">
                Section Title (EN)
              </label>
              <input
                type="text"
                value={section.label.en}
                onChange={(e) => updateSectionField(sIdx, 'label', 'en', e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-1.5 text-xs sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#062844]">
                Pengantar (ID)
              </label>
              <textarea
                rows={2}
                value={section.intro.id}
                onChange={(e) => updateSectionField(sIdx, 'intro', 'id', e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#062844]">
                Intro (EN)
              </label>
              <textarea
                rows={2}
                value={section.intro.en}
                onChange={(e) => updateSectionField(sIdx, 'intro', 'en', e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {section.entries.map((entry, eIdx) => (
              <div
                key={entry.id}
                className="space-y-2 rounded-lg border border-[#e0eeec] bg-[#f8fbfa] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#0a7e8c]">
                    #{eIdx + 1} · {entry.label.id}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeEntry(sIdx, eIdx)}
                    aria-label={`Remove ${entry.label.id}`}
                    className="rounded p-1 text-[#4a6572] hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Label (ID)"
                    value={entry.label.id}
                    onChange={(e) => updateEntryField(sIdx, eIdx, 'label', 'id', e.target.value)}
                    className="rounded border border-[#c3d9d5] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Label (EN)"
                    value={entry.label.en}
                    onChange={(e) => updateEntryField(sIdx, eIdx, 'label', 'en', e.target.value)}
                    className="rounded border border-[#c3d9d5] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Nilai / Tarif (ID)"
                    value={entry.value.id}
                    onChange={(e) => updateEntryField(sIdx, eIdx, 'value', 'id', e.target.value)}
                    className="rounded border border-[#c3d9d5] bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Value (EN)"
                    value={entry.value.en}
                    onChange={(e) => updateEntryField(sIdx, eIdx, 'value', 'en', e.target.value)}
                    className="rounded border border-[#c3d9d5] bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Detail lengkap (ID)"
                  value={entry.detail.id}
                  onChange={(e) => updateEntryField(sIdx, eIdx, 'detail', 'id', e.target.value)}
                  className="w-full rounded border border-[#c3d9d5] bg-white px-2.5 py-1.5 text-xs"
                />
                <textarea
                  rows={2}
                  placeholder="Full detail (EN)"
                  value={entry.detail.en}
                  onChange={(e) => updateEntryField(sIdx, eIdx, 'detail', 'en', e.target.value)}
                  className="w-full rounded border border-[#c3d9d5] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>
        </div>
      ))}
    </form>
  );
}

interface AdminAboutTabProps {
  about: AboutSettings;
  language: Language;
  onSave: (about: AboutSettings) => Promise<void>;
}

export function AdminAboutTab({ about, language, onSave }: AdminAboutTabProps) {
  const isId = language === 'id';
  const [draft, setDraft] = useState<AboutSettings>(() =>
    JSON.parse(JSON.stringify(about)) as AboutSettings
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(JSON.parse(JSON.stringify(about)) as AboutSettings);
  }, [about]);

  const updatePillar = (
    idx: number,
    field: 'title' | 'text',
    lang: 'id' | 'en',
    val: string
  ) => {
    setDraft((prev) => ({
      ...prev,
      pillars: prev.pillars.map((p, i) =>
        i === idx ? { ...p, [field]: { ...p[field], [lang]: val } } : p
      ),
    }));
  };

  const addPillar = () => {
    if (draft.pillars.length >= 6) return;
    const next: AboutPillar = {
      id: `pillar-${Date.now()}`,
      title: loc(isId ? 'Keunggulan Baru' : 'New Highlight'),
      text: loc(''),
    };
    setDraft((prev) => ({ ...prev, pillars: [...prev.pillars, next] }));
  };

  const removePillar = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      pillars: prev.pillars.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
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
      className="mt-6 max-w-4xl space-y-5 rounded-xl border border-[#d4e5e2] bg-white p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8f1ef] pb-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#062844]">
            {isId ? 'Kelola Halaman Tentang' : 'Manage About Page'}
          </h2>
          <p className="text-xs text-[#4a6572]">
            {isId
              ? 'Atur profil operator, alamat pelabuhan, jam layanan, kontak resmi, dan poin keunggulan.'
              : 'Update operator profile, harbor address, service hours, official contact, and key pillars.'}
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-[#14845b] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0f6b49] disabled:opacity-60 sm:text-sm"
        >
          {saving ? (isId ? 'Menyimpan...' : 'Saving...') : isId ? 'Simpan Tentang' : 'Save About'}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-[11px] font-semibold text-[#062844]">Judul (ID)</label>
          <input
            type="text"
            value={draft.title.id}
            onChange={(e) => setDraft({ ...draft, title: { ...draft.title, id: e.target.value } })}
            className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#062844]">Title (EN)</label>
          <input
            type="text"
            value={draft.title.en}
            onChange={(e) => setDraft({ ...draft, title: { ...draft.title, en: e.target.value } })}
            className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#062844]">Deskripsi (ID)</label>
          <textarea
            rows={3}
            value={draft.body.id}
            onChange={(e) => setDraft({ ...draft, body: { ...draft.body, id: e.target.value } })}
            className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#062844]">Description (EN)</label>
          <textarea
            rows={3}
            value={draft.body.en}
            onChange={(e) => setDraft({ ...draft, body: { ...draft.body, en: e.target.value } })}
            className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-semibold text-[#062844]">
            {isId ? 'Alamat Kantor & Pelabuhan' : 'Office & Harbor Address'}
          </label>
          <input
            type="text"
            value={draft.officeAddress}
            onChange={(e) => setDraft({ ...draft, officeAddress: e.target.value })}
            className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#062844]">
            {isId ? 'Jam Operasional (ID)' : 'Hours (ID)'}
          </label>
          <input
            type="text"
            value={draft.harborHours.id}
            onChange={(e) =>
              setDraft({ ...draft, harborHours: { ...draft.harborHours, id: e.target.value } })
            }
            className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#062844]">
            {isId ? 'Jam Operasional (EN)' : 'Hours (EN)'}
          </label>
          <input
            type="text"
            value={draft.harborHours.en}
            onChange={(e) =>
              setDraft({ ...draft, harborHours: { ...draft.harborHours, en: e.target.value } })
            }
            className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#062844]">Email Resmi</label>
          <input
            type="email"
            value={draft.email}
            onChange={(e) => setDraft({ ...draft, email: e.target.value })}
            className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#062844]">
            {isId ? 'Nomor Telepon / WhatsApp' : 'Phone / WhatsApp'}
          </label>
          <input
            type="text"
            value={draft.phone}
            onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
            className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm font-mono"
          />
        </div>
      </div>

      <div className="space-y-3 border-t border-[#e8f1ef] pt-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#062844]">
            {isId ? 'Kotak Keunggulan Layanan' : 'Service Highlight Cards'}
          </h3>
          <button
            type="button"
            onClick={addPillar}
            className="inline-flex items-center gap-1 rounded-lg border border-[#0a7e8c] px-3 py-1.5 text-xs font-semibold text-[#0a7e8c] hover:bg-[#e6f3f5]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {isId ? 'Tambah Poin' : 'Add Card'}
          </button>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {draft.pillars.map((pillar, idx) => (
            <div
              key={pillar.id}
              className="space-y-2 rounded-lg border border-[#e0eeec] bg-[#f8fbfa] p-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#0a7e8c]">#{idx + 1}</span>
                <button
                  type="button"
                  onClick={() => removePillar(idx)}
                  aria-label={`Remove pillar ${idx + 1}`}
                  className="rounded p-1 text-[#4a6572] hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <input
                type="text"
                placeholder="Judul (ID)"
                value={pillar.title.id}
                onChange={(e) => updatePillar(idx, 'title', 'id', e.target.value)}
                className="w-full rounded border border-[#c3d9d5] bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                placeholder="Title (EN)"
                value={pillar.title.en}
                onChange={(e) => updatePillar(idx, 'title', 'en', e.target.value)}
                className="w-full rounded border border-[#c3d9d5] bg-white px-2.5 py-1.5 text-xs"
              />
              <textarea
                rows={2}
                placeholder="Keterangan (ID)"
                value={pillar.text.id}
                onChange={(e) => updatePillar(idx, 'text', 'id', e.target.value)}
                className="w-full rounded border border-[#c3d9d5] bg-white px-2.5 py-1.5 text-xs"
              />
              <textarea
                rows={2}
                placeholder="Text (EN)"
                value={pillar.text.en}
                onChange={(e) => updatePillar(idx, 'text', 'en', e.target.value)}
                className="w-full rounded border border-[#c3d9d5] bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
          ))}
        </div>
      </div>
    </form>
  );
}
