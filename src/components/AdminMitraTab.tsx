import { type FormEvent, useState } from 'react';
import {
  CheckCircle2,
  Edit2,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import type { Booking, MitraPublic } from '../types';
import { calculateCommission, formatIdr } from '../utils/booking';

interface AdminMitraTabProps {
  mitras: MitraPublic[];
  bookings: Booking[];
  token: string;
  onRefresh: () => Promise<void>;
  onToast: (type: 'ok' | 'err', text: string) => void;
  onUnauthorized: () => void;
}

interface MitraDraft {
  id?: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  agencyName: string;
  feePerPaxIdr: string;
  password: string;
  active: boolean;
  notes: string;
}

const EMPTY_DRAFT: MitraDraft = {
  name: '',
  username: '',
  email: '',
  phone: '',
  agencyName: '',
  feePerPaxIdr: '250000',
  password: '',
  active: true,
  notes: '',
};

export function AdminMitraTab({
  mitras,
  bookings,
  token,
  onRefresh,
  onToast,
  onUnauthorized,
}: AdminMitraTabProps) {
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<MitraDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const filtered = mitras.filter((m) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      m.username.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.agencyName.toLowerCase().includes(q)
    );
  });

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setFormError('');
    const isNew = !draft.id;
    if (draft.name.trim().length < 2 || draft.username.trim().length < 3) {
      setFormError('Nama (min 2 karakter) dan username (min 3 karakter) wajib diisi.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(draft.email.trim())) {
      setFormError('Format email tidak valid.');
      return;
    }
    if (isNew && draft.password.length < 6) {
      setFormError('Kata sandi akun mitra baru minimal 6 karakter.');
      return;
    }
    if (!isNew && draft.password && draft.password.length < 6) {
      setFormError('Kata sandi baru minimal 6 karakter.');
      return;
    }

    setSaving(true);
    try {
      const url = isNew ? '/api/admin/mitra' : `/api/admin/mitra/${draft.id}`;
      const method = isNew ? 'POST' : 'PUT';
      const body: Record<string, unknown> = {
        name: draft.name.trim(),
        username: draft.username.trim().toLowerCase(),
        email: draft.email.trim().toLowerCase(),
        phone: draft.phone.trim(),
        agencyName: draft.agencyName.trim(),
        feePerPaxIdr: Math.max(0, Math.round(Number(draft.feePerPaxIdr || 0))),
        active: draft.active,
        notes: draft.notes.trim(),
      };
      if (draft.password) body.password = draft.password;

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error || 'Gagal menyimpan data mitra.');
        return;
      }
      setDraft(null);
      await onRefresh();
      onToast('ok', isNew ? 'Akun mitra berhasil ditambahkan.' : 'Data mitra berhasil diperbarui.');
    } catch {
      setFormError('Gagal terhubung ke server.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (mitra: MitraPublic) => {
    try {
      const res = await fetch(`/api/admin/mitra/${mitra.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        onToast('err', 'Gagal menghapus mitra.');
        return;
      }
      await onRefresh();
      onToast('ok', `Akun mitra "${mitra.name}" dihapus.`);
    } catch {
      onToast('err', 'Gagal menghapus mitra.');
    }
  };

  const toggleActive = async (mitra: MitraPublic) => {
    try {
      const res = await fetch(`/api/admin/mitra/${mitra.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ active: !mitra.active }),
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (res.ok) {
        await onRefresh();
        onToast(
          'ok',
          !mitra.active ? `Mitra "${mitra.name}" diaktifkan.` : `Mitra "${mitra.name}" dinonaktifkan.`
        );
      }
    } catch {
      onToast('err', 'Gagal mengubah status mitra.');
    }
  };

  return (
    <section className="mt-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6b8792]" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama, username, agensi..."
            className="h-8 w-full rounded-lg border border-[#c3d9d5] bg-white pl-8 pr-3 text-xs text-[#173142] focus:border-[#0a7e8c] focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError('');
            setDraft({ ...EMPTY_DRAFT });
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#14845b] px-3 text-xs font-semibold text-white hover:bg-[#0f6b49]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Tambah Mitra
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#d4e5e2] bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-[#d4e5e2] bg-[#f4f9f8] text-[11px] font-semibold uppercase tracking-wide text-[#4a6572]">
              <tr>
                <th className="px-4 py-3">Mitra &amp; Agensi</th>
                <th className="px-4 py-3">Login / Kontak</th>
                <th className="px-4 py-3">Fee / Pax</th>
                <th className="px-4 py-3">Performa</th>
                <th className="px-4 py-3">Komisi</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebf2f0]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#4a6572]">
                    Belum ada akun mitra. Klik <strong>Tambah Mitra</strong> untuk membuat user mitra pertama.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => {
                  const mBookings = bookings.filter((b) => b.mitraId === m.id);
                  const totalPax = mBookings.reduce((sum, b) => sum + b.guests, 0);
                  const totalComm = mBookings.reduce(
                    (sum, b) =>
                      sum +
                      (b.commissionTotalIdr ??
                        calculateCommission(b.feePerPaxIdr ?? m.feePerPaxIdr, b.guests)),
                    0
                  );
                  const paidComm = mBookings
                    .filter((b) => b.commissionPaid)
                    .reduce(
                      (sum, b) =>
                        sum +
                        (b.commissionTotalIdr ??
                          calculateCommission(b.feePerPaxIdr ?? m.feePerPaxIdr, b.guests)),
                      0
                    );
                  return (
                    <tr key={m.id} className="transition-colors hover:bg-[#f7fbfa]">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#062844]">{m.name}</p>
                        <p className="text-[11px] text-[#4a6572]">
                          {m.agencyName || 'Mitra Independen'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono text-[11px] font-medium text-[#062844]">
                          @{m.username}
                        </p>
                        <p className="text-[11px] text-[#4a6572]">
                          {m.email}
                          {m.phone ? ` · ${m.phone}` : ''}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] font-semibold text-[#0a7e8c] tabular-nums">
                        {formatIdr(m.feePerPaxIdr)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[11px] text-[#173142] tabular-nums">
                        {mBookings.length} booking · <strong>{totalPax} pax</strong>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <p className="font-mono text-[11px] font-semibold text-[#062844] tabular-nums">
                          {formatIdr(totalComm)}
                        </p>
                        <p className="font-mono text-[10px] text-[#14845b] tabular-nums">
                          Dibayar: {formatIdr(paidComm)}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleActive(m)}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold ${
                            m.active
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : 'border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {m.active ? (
                            <>
                              <UserCheck className="h-3 w-3" aria-hidden="true" />
                              Aktif
                            </>
                          ) : (
                            <>
                              <UserX className="h-3 w-3" aria-hidden="true" />
                              Nonaktif
                            </>
                          )}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setFormError('');
                              setDraft({
                                id: m.id,
                                name: m.name,
                                username: m.username,
                                email: m.email,
                                phone: m.phone,
                                agencyName: m.agencyName,
                                feePerPaxIdr: String(m.feePerPaxIdr),
                                password: '',
                                active: m.active,
                                notes: m.notes,
                              });
                            }}
                            aria-label={`Edit mitra ${m.name}`}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-[#c3d9d5] px-2 text-[11px] font-medium text-[#062844] hover:bg-[#edf5f4]"
                          >
                            <Edit2 className="h-3 w-3" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(m)}
                            aria-label={`Hapus mitra ${m.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-red-200 text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Mitra Modal */}
      {draft && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center bg-[#041b30]/70 p-3 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDraft(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#d4e5e2] bg-[#f6faf9] px-5 py-3">
              <h3 className="font-display text-lg font-semibold text-[#062844]">
                {draft.id ? 'Edit Akun Mitra' : 'Tambah Akun Mitra'}
              </h3>
              <button
                type="button"
                onClick={() => setDraft(null)}
                aria-label="Tutup"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#4a6572] hover:bg-[#e0f2f4]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3 p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#062844]">
                    Nama Mitra *
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder="Contoh: Yohanes W."
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs text-[#173142]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#062844]">
                    Nama Travel / Agensi
                  </label>
                  <input
                    type="text"
                    value={draft.agencyName}
                    onChange={(e) => setDraft({ ...draft, agencyName: e.target.value })}
                    placeholder="Contoh: Papua Explore Tour"
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs text-[#173142]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#062844]">
                    Username Login *
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.username}
                    onChange={(e) => setDraft({ ...draft, username: e.target.value })}
                    placeholder="contoh: mitra1"
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 font-mono text-xs text-[#173142]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#062844]">
                    Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={draft.email}
                    onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                    placeholder="mitra@email.com"
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs text-[#173142]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#062844]">
                    Nomor WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={draft.phone}
                    onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                    placeholder="+62 812..."
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs text-[#173142]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#062844]">
                    Fee / Komisi per Pax (IDR) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={draft.feePerPaxIdr}
                    onChange={(e) => setDraft({ ...draft, feePerPaxIdr: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 font-mono text-xs text-[#173142] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#062844]">
                  {draft.id ? 'Kata Sandi Baru (kosongkan jika tidak diubah)' : 'Kata Sandi Login *'}
                </label>
                <input
                  type="password"
                  minLength={draft.id ? undefined : 6}
                  required={!draft.id}
                  value={draft.password}
                  onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                  placeholder="Minimal 6 karakter"
                  autoComplete="new-password"
                  className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs text-[#173142]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#062844]">
                  Catatan
                </label>
                <textarea
                  rows={2}
                  value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  placeholder="Rekening komisi mitra atau catatan kerjasama..."
                  className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-1.5 text-xs text-[#173142]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[#062844]">
                <input
                  type="checkbox"
                  checked={draft.active}
                  onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
                />
                Akun mitra aktif (dapat login &amp; mendaftarkan tamu)
              </label>

              {formError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-[#ebf2f0] pt-3">
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="h-8 rounded-lg border border-[#c3d9d5] bg-white px-3 text-xs font-medium text-[#062844]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#14845b] px-3.5 text-xs font-semibold text-white hover:bg-[#0f6b49] disabled:opacity-60"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {saving ? 'Menyimpan...' : draft.id ? 'Simpan Perubahan' : 'Buat Akun Mitra'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
