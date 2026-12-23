import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { Save, X } from 'lucide-react';
import type {
  Booking,
  BookingStatus,
  CatalogData,
  ItemCategory,
  MitraPublic,
  PaymentType,
} from '../types';
import { calculateBookingTotal, calculateCommission, formatIdr } from '../utils/booking';
import { DocumentUploadField, type SelectedDocumentFile } from './DocumentUploadField';

interface AdminBookingEditModalProps {
  open: boolean;
  mode: 'admin' | 'mitra';
  booking: Booking | null; // null = create new
  catalog: CatalogData;
  mitras?: MitraPublic[];
  defaultFeePerPaxIdr?: number;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}

export function AdminBookingEditModal({
  open,
  mode,
  booking,
  catalog,
  mitras = [],
  defaultFeePerPaxIdr = 0,
  saving,
  error,
  onClose,
  onSave,
}: AdminBookingEditModalProps) {
  const isNew = !booking;
  const [category, setCategory] = useState<ItemCategory>('trip');
  const [itemId, setItemId] = useState('');
  const [guestName, setGuestName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [nationality, setNationality] = useState('Indonesia');
  const [checkInDate, setCheckInDate] = useState('');
  const [guests, setGuests] = useState(2);
  const [nights, setNights] = useState(2);
  const [paymentType, setPaymentType] = useState<PaymentType>('dp');
  const [paidAmountIdr, setPaidAmountIdr] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<BookingStatus>('pending');
  const [mitraId, setMitraId] = useState('');
  const [feePerPaxIdr, setFeePerPaxIdr] = useState('0');
  const [commissionPaid, setCommissionPaid] = useState(false);

  const [idDoc, setIdDoc] = useState<SelectedDocumentFile | null>(null);
  const [transferDoc, setTransferDoc] = useState<SelectedDocumentFile | null>(null);
  const [localError, setLocalError] = useState('');

  const itemsForCategory = useMemo(() => {
    if (category === 'trip') {
      return catalog.trips.map((t) => ({ id: t.id, label: t.title.id, priceIdr: t.priceIdr }));
    }
    if (category === 'homestay') {
      return catalog.homestays.map((h) => ({ id: h.id, label: h.title.id, priceIdr: h.pricePerNightIdr }));
    }
    return catalog.diving.map((d) => ({ id: d.id, label: d.title.id, priceIdr: d.priceIdr }));
  }, [category, catalog]);

  useEffect(() => {
    if (!open) return;
    setLocalError('');
    setIdDoc(null);
    setTransferDoc(null);

    if (booking) {
      setCategory(booking.category);
      setItemId(booking.itemId);
      setGuestName(booking.guestName);
      setEmail(booking.email);
      setPhone(booking.phone);
      setNationality(booking.nationality || 'Indonesia');
      setCheckInDate(booking.checkInDate);
      setGuests(booking.guests);
      setNights(booking.nights);
      setPaymentType(booking.paymentType ?? 'full');
      setPaidAmountIdr(booking.paidAmountIdr ? String(booking.paidAmountIdr) : '');
      setNotes(booking.notes || '');
      setStatus(booking.status);
      setMitraId(booking.mitraId || '');
      setFeePerPaxIdr(String(booking.feePerPaxIdr ?? defaultFeePerPaxIdr));
      setCommissionPaid(Boolean(booking.commissionPaid));
    } else {
      const defDate = new Date();
      defDate.setDate(defDate.getDate() + 14);
      setCategory('trip');
      setItemId(catalog.trips[0]?.id ?? '');
      setGuestName('');
      setEmail('');
      setPhone('');
      setNationality('Indonesia');
      setCheckInDate(defDate.toISOString().slice(0, 10));
      setGuests(2);
      setNights(2);
      setPaymentType('dp');
      setPaidAmountIdr('');
      setNotes('');
      setStatus('pending');
      setMitraId('');
      setFeePerPaxIdr(String(defaultFeePerPaxIdr));
      setCommissionPaid(false);
    }
  }, [open, booking, catalog, defaultFeePerPaxIdr]);

  useEffect(() => {
    if (!open) return;
    if (!itemsForCategory.some((i) => i.id === itemId)) {
      setItemId(itemsForCategory[0]?.id ?? '');
    }
  }, [open, itemsForCategory, itemId]);

  if (!open) return null;

  const activeItem = itemsForCategory.find((i) => i.id === itemId) ?? itemsForCategory[0];
  const estimate = calculateBookingTotal({
    unitPriceIdr: activeItem?.priceIdr ?? 0,
    category,
    guests,
    nights,
  });
  const feeNum = Math.max(0, Math.round(Number(feePerPaxIdr || 0)));
  const commissionEst =
    mode === 'mitra' || mitraId ? calculateCommission(feeNum, guests) : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');

    if (guestName.trim().length < 2) {
      setLocalError('Nama tamu wajib diisi.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setLocalError('Email tamu tidak valid.');
      return;
    }
    if (phone.replace(/[^\d+]/g, '').length < 8) {
      setLocalError('Nomor WhatsApp wajib diisi (minimal 8 digit).');
      return;
    }
    if (nationality.trim().length < 2) {
      setLocalError('Asal negara tamu wajib diisi.');
      return;
    }
    if (mode === 'mitra' && isNew) {
      if (!idDoc) {
        setLocalError('Wajib upload KTP / Visa tamu.');
        return;
      }
      if (!transferDoc) {
        setLocalError('Wajib upload bukti transfer.');
        return;
      }
    }

    const payload: Record<string, unknown> = {
      category,
      itemId: activeItem?.id ?? itemId,
      guestName: guestName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      nationality: nationality.trim(),
      checkInDate,
      guests,
      nights: category === 'homestay' ? nights : 1,
      paymentType,
      paidAmountIdr:
        paymentType === 'full'
          ? estimate.totalIdr
          : Number(paidAmountIdr) > 0
            ? Math.round(Number(paidAmountIdr))
            : Math.round(estimate.totalIdr * 0.3),
      notes: notes.trim(),
    };

    if (idDoc) {
      payload.idDocumentDataUrl = idDoc.dataUrl;
      payload.idDocumentName = idDoc.name;
    }
    if (transferDoc) {
      payload.transferProofDataUrl = transferDoc.dataUrl;
      payload.transferProofName = transferDoc.name;
    }

    if (mode === 'admin') {
      payload.status = status;
      payload.mitraId = mitraId;
      payload.feePerPaxIdr = feeNum;
      payload.commissionPaid = commissionPaid;
    }

    await onSave(payload);
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end justify-center bg-[#041b30]/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#d4e5e2] bg-[#f6faf9] px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#062844]">
              {isNew ? 'Daftarkan Tamu Booking' : `Edit Booking · ${booking.code}`}
            </h2>
            <p className="text-[11px] text-[#4a6572]">
              {mode === 'mitra'
                ? 'Setiap tamu wajib melampirkan KTP/Visa dan bukti transfer.'
                : 'Kelola detail tamu, dokumen, pembayaran, dan komisi mitra.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#4a6572] hover:bg-[#e0f2f4] hover:text-[#062844]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-3.5 overflow-y-auto p-4 sm:p-5">
            {/* Category & Package */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#062844]">
                  Kategori Paket
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ItemCategory)}
                  className="mt-1 w-full rounded-lg border border-[#c3d9d5] bg-white px-3 py-2 text-xs text-[#173142] focus:border-[#0a7e8c] focus:outline-none"
                >
                  <option value="trip">Paket Trip</option>
                  <option value="homestay">Akomodasi</option>
                  <option value="diving">Snorkeling &amp; Diving</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#062844]">
                  Pilih Paket
                </label>
                <select
                  value={itemId}
                  onChange={(e) => setItemId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#c3d9d5] bg-white px-3 py-2 text-xs text-[#173142] focus:border-[#0a7e8c] focus:outline-none"
                >
                  {itemsForCategory.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Guest Info */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#062844]">
                  Nama Lengkap Tamu *
                </label>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs text-[#173142] focus:border-[#0a7e8c] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#062844]">
                  Asal Negara *
                </label>
                <input
                  type="text"
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  placeholder="Indonesia / Germany / Japan"
                  className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs text-[#173142] focus:border-[#0a7e8c] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#062844]">
                  Nomor WhatsApp *
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+62 812..."
                  className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs text-[#173142] focus:border-[#0a7e8c] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#062844]">
                  Email *
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tamu@email.com"
                  className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs text-[#173142] focus:border-[#0a7e8c] focus:outline-none"
                />
              </div>
            </div>

            {/* Schedule & Pax */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#062844]">
                  Tanggal Berangkat *
                </label>
                <input
                  type="date"
                  value={checkInDate}
                  onChange={(e) => setCheckInDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs text-[#173142] tabular-nums focus:border-[#0a7e8c] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#062844]">
                  Jumlah Orang (Pax) *
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs text-[#173142] tabular-nums focus:border-[#0a7e8c] focus:outline-none"
                />
              </div>
              {category === 'homestay' && (
                <div>
                  <label className="block text-[11px] font-semibold text-[#062844]">
                    Jumlah Malam
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={nights}
                    onChange={(e) => setNights(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs text-[#173142] tabular-nums focus:border-[#0a7e8c] focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Payment Type */}
            <div className="grid gap-3 rounded-xl border border-[#d4e5e2] bg-[#f7fbfa] p-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#062844]">
                  Jenis Pembayaran
                </label>
                <div className="mt-1 grid grid-cols-2 gap-1 rounded-lg bg-[#e4f0ee] p-0.5">
                  {(['dp', 'full'] as const).map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => setPaymentType(pt)}
                      className={`rounded-md py-1.5 text-[11px] font-semibold transition-colors ${
                        paymentType === pt
                          ? 'bg-white text-[#062844] shadow-xs'
                          : 'text-[#4a6572]'
                      }`}
                    >
                      {pt === 'dp' ? 'DP (Uang Muka)' : 'Pelunasan'}
                    </button>
                  ))}
                </div>
              </div>
              {paymentType === 'dp' && (
                <div>
                  <label className="block text-[11px] font-semibold text-[#062844]">
                    Nominal DP (IDR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={paidAmountIdr}
                    onChange={(e) => setPaidAmountIdr(e.target.value)}
                    placeholder={`Default 30%: ${Math.round(estimate.totalIdr * 0.3)}`}
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] bg-white px-3 py-1.5 font-mono text-xs text-[#173142] tabular-nums focus:border-[#0a7e8c] focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Mandatory Documents */}
            <div className="grid gap-3 sm:grid-cols-2">
              <DocumentUploadField
                id="edit-id-doc"
                label="Upload KTP / Visa"
                required={mode === 'mitra' && isNew}
                existingFileName={booking?.idDocumentName}
                value={idDoc}
                onChange={setIdDoc}
              />
              <DocumentUploadField
                id="edit-transfer-doc"
                label="Upload Bukti Transfer"
                required={mode === 'mitra' && isNew}
                existingFileName={booking?.transferProofName}
                value={transferDoc}
                onChange={setTransferDoc}
              />
            </div>

            {/* Admin-only controls: Status, Mitra, Fee/Pax, Commission Paid */}
            {mode === 'admin' && (
              <div className="grid gap-3 rounded-xl border border-[#cde0e4] bg-[#eef6f8] p-3 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#062844]">
                    Status Booking
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as BookingStatus)}
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#062844]"
                  >
                    <option value="pending">Menunggu</option>
                    <option value="confirmed">Dikonfirmasi</option>
                    <option value="cancelled">Dibatalkan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#062844]">
                    Mitra Penginput
                  </label>
                  <select
                    value={mitraId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setMitraId(nextId);
                      const picked = mitras.find((m) => m.id === nextId);
                      if (picked) setFeePerPaxIdr(String(picked.feePerPaxIdr));
                    }}
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] bg-white px-2.5 py-1.5 text-xs text-[#062844]"
                  >
                    <option value="">Tamu Langsung (Tanpa Mitra)</option>
                    {mitras.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({formatIdr(m.feePerPaxIdr)}/pax)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#062844]">
                    Fee per Pax (IDR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={feePerPaxIdr}
                    onChange={(e) => setFeePerPaxIdr(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] bg-white px-2.5 py-1.5 font-mono text-xs text-[#062844] tabular-nums"
                  />
                </div>
                {mitraId && (
                  <label className="flex items-center gap-2 text-xs font-medium text-[#062844] sm:col-span-3">
                    <input
                      type="checkbox"
                      checked={commissionPaid}
                      onChange={(e) => setCommissionPaid(e.target.checked)}
                    />
                    Tandai komisi mitra ({formatIdr(commissionEst)}) sudah dibayar
                  </label>
                )}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-[#062844]">
                Catatan Tambahan
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Permintaan khusus, jadwal penerbangan, ukuran alat snorkeling..."
                className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-1.5 text-xs text-[#173142] focus:border-[#0a7e8c] focus:outline-none"
              />
            </div>

            {(localError || error) && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">
                {localError || error}
              </p>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#d4e5e2] bg-[#f6faf9] px-4 py-3 sm:px-5">
            <div className="text-[11px] text-[#4a6572]">
              <span>Total: </span>
              <span className="font-mono font-semibold text-[#062844] tabular-nums">
                {formatIdr(estimate.totalIdr)}
              </span>
              {commissionEst > 0 && (
                <span className="ml-2 text-[#14845b]">
                  · Komisi: <strong className="font-mono tabular-nums">{formatIdr(commissionEst)}</strong>
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-8 rounded-lg border border-[#c3d9d5] bg-white px-3 text-xs font-medium text-[#062844] hover:bg-[#edf5f4]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#14845b] px-3.5 text-xs font-semibold text-white hover:bg-[#0f6b49] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                {saving ? 'Menyimpan...' : isNew ? 'Simpan Booking' : 'Perbarui'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
