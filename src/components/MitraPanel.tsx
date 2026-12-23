import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  CalendarCheck,
  CheckCheck,
  Edit2,
  Eye,
  LogOut,
  Plus,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import type { AdminNotification, Booking, CatalogData, MitraPublic } from '../types';
import { calculateCommission, formatIdr } from '../utils/booking';
import { AdminBookingEditModal } from './AdminBookingEditModal';
import { PrivateDocModal } from './PrivateDocModal';

const LOGO_SRC = '/assets/aistudio/Gemini_Generated_Image_79swl79swl79swl7_971165cb.png';

interface MitraPanelProps {
  catalog: CatalogData;
  token: string;
  mitra: MitraPublic;
  onLogout: () => void;
  onBackToSite: () => void;
}

export function MitraPanel({
  catalog,
  token,
  mitra,
  onLogout,
  onBackToSite,
}: MitraPanelProps) {
  const [tab, setTab] = useState<'bookings' | 'notifications'>('bookings');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [profile, setProfile] = useState<MitraPublic>(mitra);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');

  const [docPreview, setDocPreview] = useState<{
    filename: string;
    title: string;
    originalName?: string;
  } | null>(null);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  const fetchData = useCallback(async () => {
    try {
      const [meRes, bkRes, notifRes] = await Promise.all([
        fetch('/api/mitra/me', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/mitra/bookings', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/mitra/notifications', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (meRes.status === 401 || bkRes.status === 401) {
        onLogout();
        return;
      }
      if (meRes.ok) setProfile((await meRes.json()) as MitraPublic);
      if (bkRes.ok) setBookings((await bkRes.json()) as Booking[]);
      if (notifRes.ok) setNotifications((await notifRes.json()) as AdminNotification[]);
    } catch {
      showToast('err', 'Gagal memuat data dashboard mitra.');
    }
  }, [token, onLogout, showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSaveBooking = async (payload: Record<string, unknown>) => {
    setSaving(true);
    setModalError('');
    try {
      const isNew = !editingBooking;
      const url = isNew ? '/api/mitra/bookings' : `/api/mitra/bookings/${editingBooking.id}`;
      const res = await fetch(url, {
        method: isNew ? 'POST' : 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setModalError(data.error || 'Gagal menyimpan booking.');
        return;
      }
      setModalOpen(false);
      setEditingBooking(null);
      await fetchData();
      showToast(
        'ok',
        isNew ? 'Booking tamu berhasil didaftarkan!' : 'Data booking berhasil diperbarui.'
      );
    } catch {
      setModalError('Gagal terhubung ke server.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBooking = async (bk: Booking) => {
    try {
      const res = await fetch(`/api/mitra/bookings/${bk.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (!res.ok) {
        showToast('err', 'Gagal menghapus booking.');
        return;
      }
      await fetchData();
      showToast('ok', `Booking ${bk.code} dihapus.`);
    } catch {
      showToast('err', 'Gagal menghapus booking.');
    }
  };

  const handleMarkRead = async (notifId: string) => {
    try {
      const res = await fetch(`/api/mitra/notifications/${notifId}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) await fetchData();
    } catch {
      // ignore transient error
    }
  };

  const totalPax = bookings.reduce((sum, b) => sum + b.guests, 0);
  const totalCommission = bookings.reduce(
    (sum, b) =>
      sum +
      (b.commissionTotalIdr ??
        calculateCommission(b.feePerPaxIdr ?? profile.feePerPaxIdr, b.guests)),
    0
  );
  const paidCommission = bookings
    .filter((b) => b.commissionPaid)
    .reduce(
      (sum, b) =>
        sum +
        (b.commissionTotalIdr ??
          calculateCommission(b.feePerPaxIdr ?? profile.feePerPaxIdr, b.guests)),
      0
    );
  const unreadCount = notifications.filter((n) => !n.readByMitraIds.includes(profile.id)).length;

  return (
    <main className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-6 lg:px-8">
      {/* Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#062844] via-[#0a5b6e] to-[#14845b] p-4 text-white shadow-sm sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white p-0.5 shadow-sm">
            <img
              src={LOGO_SRC}
              alt="travelespapua.com logo"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#b9ebe0]">
              Portal Mitra · Fee {formatIdr(profile.feePerPaxIdr)} / pax
            </p>
            <h1 className="truncate font-display text-lg font-semibold leading-tight text-white sm:text-xl">
              {profile.name}
              {profile.agencyName ? ` — ${profile.agencyName}` : ''}
            </h1>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 text-xs font-medium text-white hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Lihat Website
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-semibold text-[#062844] hover:bg-[#e6f3f5]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Keluar
          </button>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            toast.type === 'ok'
              ? 'border-[#cde5da] bg-[#f2faf6] text-[#0f6b49]'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* KPI Strip */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <div className="flex items-center gap-3 rounded-xl border border-[#d4e5e2] bg-white p-3.5 shadow-xs">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e6f1f6] text-[#062844]">
            <CalendarCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#4a6572]">Booking Saya</p>
            <p className="font-display text-xl font-semibold text-[#062844] tabular-nums">
              {bookings.length}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-[#d4e5e2] bg-white p-3.5 shadow-xs">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e0f2f4] text-[#0a7e8c]">
            <Users className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#4a6572]">Total Pax</p>
            <p className="font-display text-xl font-semibold text-[#062844] tabular-nums">
              {totalPax}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-[#d4e5e2] bg-white p-3.5 shadow-xs">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e6f6ef] text-[#14845b]">
            <Wallet className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-[#4a6572]">Total Komisi</p>
            <p className="font-mono text-sm font-semibold text-[#14845b] tabular-nums sm:text-base">
              {formatIdr(totalCommission)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-[#d4e5e2] bg-white p-3.5 shadow-xs">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-[#4a6572]">Komisi Dibayar</p>
            <p className="font-mono text-sm font-semibold text-[#062844] tabular-nums sm:text-base">
              {formatIdr(paidCommission)}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-xl border border-[#d4e5e2] bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setTab('bookings')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'bookings' ? 'bg-[#062844] text-white' : 'text-[#4a6572] hover:bg-[#eef6f5]'
            }`}
          >
            <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Daftar Booking
          </button>
          <button
            type="button"
            onClick={() => setTab('notifications')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'notifications'
                ? 'bg-[#062844] text-white'
                : 'text-[#4a6572] hover:bg-[#eef6f5]'
            }`}
          >
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            Notifikasi Admin
            {unreadCount > 0 && (
              <span className="ml-0.5 rounded-full bg-rose-500 px-1.5 py-0.2 font-mono text-[10px] text-white">
                {unreadCount}
              </span>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setModalError('');
            setEditingBooking(null);
            setModalOpen(true);
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#14845b] px-3.5 text-xs font-semibold text-white hover:bg-[#0f6b49]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Daftarkan Tamu
        </button>
      </div>

      {/* Bookings Tab */}
      {tab === 'bookings' && (
        <section className="mt-4 overflow-hidden rounded-2xl border border-[#d4e5e2] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-xs">
              <thead className="border-b border-[#d4e5e2] bg-[#f4f9f8] text-[10px] font-semibold uppercase tracking-wide text-[#4a6572]">
                <tr>
                  <th className="px-4 py-3">Kode &amp; Tamu</th>
                  <th className="px-4 py-3">Asal &amp; WA</th>
                  <th className="px-4 py-3">Paket</th>
                  <th className="px-4 py-3">Pembayaran</th>
                  <th className="px-4 py-3">Dokumen</th>
                  <th className="px-4 py-3">Komisi</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebf2f0]">
                {bookings.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-[#4a6572]">
                      Belum ada tamu yang didaftarkan. Klik <strong>Daftarkan Tamu</strong> untuk memulai.
                    </td>
                  </tr>
                ) : (
                  bookings.map((b) => {
                    const comm =
                      b.commissionTotalIdr ??
                      calculateCommission(b.feePerPaxIdr ?? profile.feePerPaxIdr, b.guests);
                    return (
                      <tr key={b.id} className="hover:bg-[#f7fbfa]">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#062844]">{b.guestName}</p>
                          <p className="font-mono text-[10px] text-[#6b8792]">
                            {b.code} · {b.checkInDate}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-[#173142]">{b.nationality || '-'}</p>
                          <p className="font-mono text-[10px] text-[#4a6572]">{b.phone}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#173142]">{b.itemTitle}</p>
                          <p className="text-[10px] text-[#0a7e8c]">
                            {b.guests} pax · Total {formatIdr(b.totalIdr)}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                              b.paymentType === 'dp'
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            }`}
                          >
                            {b.paymentType === 'dp' ? 'DP' : 'Pelunasan'}
                          </span>
                          <p className="mt-0.5 font-mono text-[10px] text-[#4a6572] tabular-nums">
                            {formatIdr(b.paidAmountIdr ?? b.totalIdr)}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="flex items-center gap-1">
                            {b.idDocumentFile && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDocPreview({
                                    filename: b.idDocumentFile!,
                                    title: `KTP/Visa · ${b.guestName}`,
                                    originalName: b.idDocumentName,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded border border-[#c3d9d5] bg-[#f4f9f8] px-1.5 py-0.5 text-[10px] font-semibold text-[#062844]"
                              >
                                <Eye className="h-3 w-3" aria-hidden="true" />
                                KTP
                              </button>
                            )}
                            {b.transferProofFile && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDocPreview({
                                    filename: b.transferProofFile!,
                                    title: `Bukti Transfer · ${b.guestName}`,
                                    originalName: b.transferProofName,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded border border-[#b7ded4] bg-[#edf7f4] px-1.5 py-0.5 text-[10px] font-semibold text-[#0f6b49]"
                              >
                                <Eye className="h-3 w-3" aria-hidden="true" />
                                Bukti
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <p className="font-mono text-[11px] font-semibold text-[#14845b] tabular-nums">
                            {formatIdr(comm)}
                          </p>
                          <p className="text-[10px] text-[#4a6572]">
                            {b.commissionPaid ? 'Sudah dibayar' : 'Menunggu'}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                              b.status === 'confirmed'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : b.status === 'cancelled'
                                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                                  : 'border-amber-200 bg-amber-50 text-amber-800'
                            }`}
                          >
                            {b.status === 'confirmed'
                              ? 'Dikonfirmasi'
                              : b.status === 'cancelled'
                                ? 'Dibatalkan'
                                : 'Menunggu'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setModalError('');
                                setEditingBooking(b);
                                setModalOpen(true);
                              }}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-[#c3d9d5] px-2 text-[11px] font-medium text-[#062844] hover:bg-[#edf5f4]"
                            >
                              <Edit2 className="h-3 w-3" aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteBooking(b)}
                              aria-label={`Hapus booking ${b.code}`}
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
        </section>
      )}

      {/* Notifications Tab */}
      {tab === 'notifications' && (
        <section className="mt-4 space-y-2.5">
          {notifications.length === 0 ? (
            <div className="rounded-2xl border border-[#d4e5e2] bg-white p-8 text-center text-xs text-[#4a6572]">
              Belum ada notifikasi dari admin.
            </div>
          ) : (
            notifications.map((n) => {
              const isRead = n.readByMitraIds.includes(profile.id);
              return (
                <div
                  key={n.id}
                  className={`rounded-xl border p-4 shadow-xs ${
                    isRead
                      ? 'border-[#d4e5e2] bg-white'
                      : 'border-[#0a7e8c] bg-[#f1fafb]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                            n.priority === 'important'
                              ? 'border-rose-200 bg-rose-50 text-rose-800'
                              : n.priority === 'promo'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-[#c3d9d5] bg-[#eef6f8] text-[#062844]'
                          }`}
                        >
                          {n.priority === 'important'
                            ? 'Penting'
                            : n.priority === 'promo'
                              ? 'Promo'
                              : 'Info'}
                        </span>
                        <span className="font-mono text-[10px] text-[#6b8792]">
                          {n.createdAt.slice(0, 10)}
                        </span>
                        {!isRead && (
                          <span className="text-[10px] font-semibold text-[#0a7e8c]">· Baru</span>
                        )}
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-[#062844]">{n.title}</h3>
                      <p className="mt-0.5 whitespace-pre-line text-xs leading-relaxed text-[#4a6572]">
                        {n.message}
                      </p>
                    </div>
                    {!isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n.id)}
                        className="h-7 shrink-0 rounded-md border border-[#0a7e8c] bg-white px-2.5 text-[11px] font-semibold text-[#0a7e8c] hover:bg-[#e0f2f4]"
                      >
                        Tandai Dibaca
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      <AdminBookingEditModal
        open={modalOpen}
        mode="mitra"
        booking={editingBooking}
        catalog={catalog}
        defaultFeePerPaxIdr={profile.feePerPaxIdr}
        saving={saving}
        error={modalError}
        onClose={() => {
          setModalOpen(false);
          setEditingBooking(null);
        }}
        onSave={handleSaveBooking}
      />

      <PrivateDocModal
        open={Boolean(docPreview)}
        filename={docPreview?.filename ?? null}
        title={docPreview?.title ?? ''}
        originalName={docPreview?.originalName}
        token={token}
        onClose={() => setDocPreview(null)}
      />
    </main>
  );
}
