import { useMemo, useState } from 'react';
import { Download, Eye, FileText, Search } from 'lucide-react';
import type { Booking, MitraPublic } from '../types';
import { buildBookingsReportCsv, calculateCommission, formatIdr } from '../utils/booking';

interface AdminReportsTabProps {
  bookings: Booking[];
  mitras: MitraPublic[];
  onPreviewDoc: (filename: string, title: string, originalName?: string) => void;
}

export function AdminReportsTab({ bookings, mitras, onPreviewDoc }: AdminReportsTabProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'trip' | 'homestay' | 'diving'>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'dp' | 'full'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'confirmed' | 'cancelled'>('all');
  const [mitraFilter, setMitraFilter] = useState<string>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings.filter((b) => {
      if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
      if (paymentFilter !== 'all' && (b.paymentType ?? 'full') !== paymentFilter) return false;
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (mitraFilter === 'direct' && b.mitraId) return false;
      if (mitraFilter !== 'all' && mitraFilter !== 'direct' && b.mitraId !== mitraFilter) return false;
      if (!q) return true;
      return (
        b.code.toLowerCase().includes(q) ||
        b.guestName.toLowerCase().includes(q) ||
        (b.nationality || '').toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.itemTitle.toLowerCase().includes(q) ||
        (b.mitraName || '').toLowerCase().includes(q)
      );
    });
  }, [bookings, query, categoryFilter, paymentFilter, statusFilter, mitraFilter]);

  const totalPax = filtered.reduce((sum, b) => sum + b.guests, 0);
  const totalRevenue = filtered.reduce((sum, b) => sum + b.totalIdr, 0);
  const totalCommission = filtered.reduce(
    (sum, b) =>
      sum +
      (b.mitraId
        ? b.commissionTotalIdr ?? calculateCommission(b.feePerPaxIdr ?? 0, b.guests)
        : 0),
    0
  );
  const completeDocsCount = filtered.filter(
    (b) => Boolean(b.idDocumentFile) && Boolean(b.transferProofFile)
  ).length;

  const handleExportCsv = () => {
    const csv = buildBookingsReportCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-booking-travelespapua-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="mt-4 space-y-3">
      {/* Compact Summary Strip */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div className="rounded-xl border border-[#d4e5e2] bg-white p-3 shadow-xs">
          <p className="text-[11px] text-[#4a6572]">Total Peserta (Pax)</p>
          <p className="font-display text-xl font-semibold text-[#062844] tabular-nums">{totalPax}</p>
        </div>
        <div className="rounded-xl border border-[#d4e5e2] bg-white p-3 shadow-xs">
          <p className="text-[11px] text-[#4a6572]">Nilai Transaksi</p>
          <p className="font-mono text-sm font-semibold text-[#0a7e8c] tabular-nums sm:text-base">
            {formatIdr(totalRevenue)}
          </p>
        </div>
        <div className="rounded-xl border border-[#d4e5e2] bg-white p-3 shadow-xs">
          <p className="text-[11px] text-[#4a6572]">Total Komisi Mitra</p>
          <p className="font-mono text-sm font-semibold text-[#14845b] tabular-nums sm:text-base">
            {formatIdr(totalCommission)}
          </p>
        </div>
        <div className="rounded-xl border border-[#d4e5e2] bg-white p-3 shadow-xs">
          <p className="text-[11px] text-[#4a6572]">Dokumen Lengkap</p>
          <p className="font-display text-xl font-semibold text-[#062844] tabular-nums">
            {completeDocsCount}/{filtered.length}
          </p>
        </div>
      </div>

      {/* Filters + Export */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#d4e5e2] bg-white p-2.5 shadow-xs">
        <div className="relative min-w-[180px] flex-1">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6b8792]" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari tamu, negara, WA, kode..."
            className="h-8 w-full rounded-lg border border-[#c3d9d5] pl-8 pr-2.5 text-xs focus:border-[#0a7e8c] focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter kategori"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as typeof categoryFilter)}
          className="h-8 rounded-lg border border-[#c3d9d5] bg-white px-2 text-xs text-[#062844]"
        >
          <option value="all">Semua Paket</option>
          <option value="trip">Paket Trip</option>
          <option value="homestay">Akomodasi</option>
          <option value="diving">Snorkeling &amp; Diving</option>
        </select>
        <select
          aria-label="Filter pembayaran"
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value as typeof paymentFilter)}
          className="h-8 rounded-lg border border-[#c3d9d5] bg-white px-2 text-xs text-[#062844]"
        >
          <option value="all">DP &amp; Pelunasan</option>
          <option value="dp">DP saja</option>
          <option value="full">Pelunasan</option>
        </select>
        <select
          aria-label="Filter status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="h-8 rounded-lg border border-[#c3d9d5] bg-white px-2 text-xs text-[#062844]"
        >
          <option value="all">Semua Status</option>
          <option value="pending">Menunggu</option>
          <option value="confirmed">Dikonfirmasi</option>
          <option value="cancelled">Dibatalkan</option>
        </select>
        <select
          aria-label="Filter mitra"
          value={mitraFilter}
          onChange={(e) => setMitraFilter(e.target.value)}
          className="h-8 rounded-lg border border-[#c3d9d5] bg-white px-2 text-xs text-[#062844]"
        >
          <option value="all">Semua Sumber</option>
          <option value="direct">Tamu Langsung</option>
          {mitras.map((m) => (
            <option key={m.id} value={m.id}>
              Mitra: {m.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#062844] px-3 text-xs font-semibold text-white hover:bg-[#0a3673]"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Export CSV
        </button>
      </div>

      {/* Full Report Table */}
      <div className="overflow-hidden rounded-2xl border border-[#d4e5e2] bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] text-left text-xs">
            <thead className="border-b border-[#d4e5e2] bg-[#f4f9f8] text-[10px] font-semibold uppercase tracking-wide text-[#4a6572]">
              <tr>
                <th className="px-3.5 py-2.5">Nama &amp; Kode</th>
                <th className="px-3.5 py-2.5">Asal Negara</th>
                <th className="px-3.5 py-2.5">Nomor WA</th>
                <th className="px-3.5 py-2.5">Paket Diambil</th>
                <th className="px-3.5 py-2.5">Orang</th>
                <th className="px-3.5 py-2.5">DP / Pelunasan</th>
                <th className="px-3.5 py-2.5">KTP / Visa</th>
                <th className="px-3.5 py-2.5">Bukti Transfer</th>
                <th className="px-3.5 py-2.5">Mitra &amp; Fee/Pax</th>
                <th className="px-3.5 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebf2f0]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-[#4a6572]">
                    Tidak ada data booking sesuai filter.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => {
                  const categoryLabel =
                    b.category === 'trip'
                      ? 'Trip'
                      : b.category === 'homestay'
                        ? 'Akomodasi'
                        : 'Snorkel & Dive';
                  const comm = b.mitraId
                    ? b.commissionTotalIdr ?? calculateCommission(b.feePerPaxIdr ?? 0, b.guests)
                    : 0;
                  return (
                    <tr key={b.id} className="transition-colors hover:bg-[#f7fbfa]">
                      <td className="px-3.5 py-2.5">
                        <p className="font-semibold text-[#062844]">{b.guestName}</p>
                        <p className="font-mono text-[10px] text-[#6b8792] tabular-nums">
                          {b.code} · {b.checkInDate}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-[#173142]">
                        {b.nationality || '-'}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] text-[#173142] tabular-nums">
                        {b.phone}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <p className="font-medium text-[#173142]">{b.itemTitle}</p>
                        <p className="text-[10px] text-[#0a7e8c]">{categoryLabel}</p>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-semibold text-[#062844] tabular-nums">
                        {b.guests} pax
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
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
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        {b.idDocumentFile ? (
                          <button
                            type="button"
                            onClick={() =>
                              onPreviewDoc(
                                b.idDocumentFile!,
                                `KTP/Visa · ${b.guestName}`,
                                b.idDocumentName
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-[#c3d9d5] bg-[#f4f9f8] px-2 py-1 text-[10px] font-semibold text-[#062844] hover:bg-[#e3f1ef]"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            Lihat
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] text-[#86a1ab]">
                            <FileText className="h-3 w-3" aria-hidden="true" />
                            Belum ada
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        {b.transferProofFile ? (
                          <button
                            type="button"
                            onClick={() =>
                              onPreviewDoc(
                                b.transferProofFile!,
                                `Bukti Transfer · ${b.guestName}`,
                                b.transferProofName
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-[#b7ded4] bg-[#edf7f4] px-2 py-1 text-[10px] font-semibold text-[#0f6b49] hover:bg-[#dcf0ea]"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            Lihat
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] text-[#86a1ab]">
                            <FileText className="h-3 w-3" aria-hidden="true" />
                            Belum ada
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        {b.mitraId ? (
                          <>
                            <p className="font-semibold text-[#062844]">{b.mitraName || 'Mitra'}</p>
                            <p className="font-mono text-[10px] text-[#14845b] tabular-nums">
                              {formatIdr(b.feePerPaxIdr ?? 0)}/pax · {formatIdr(comm)}
                            </p>
                          </>
                        ) : (
                          <span className="text-[11px] text-[#6b8792]">Langsung</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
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
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
