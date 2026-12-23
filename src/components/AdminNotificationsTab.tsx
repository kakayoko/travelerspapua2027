import { type FormEvent, useState } from 'react';
import { Bell, Send, Trash2 } from 'lucide-react';
import type { AdminNotification, MitraPublic } from '../types';

interface AdminNotificationsTabProps {
  notifications: AdminNotification[];
  mitras: MitraPublic[];
  token: string;
  onRefresh: () => Promise<void>;
  onToast: (type: 'ok' | 'err', text: string) => void;
  onUnauthorized: () => void;
}

export function AdminNotificationsTab({
  notifications,
  mitras,
  token,
  onRefresh,
  onToast,
  onUnauthorized,
}: AdminNotificationsTabProps) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [targetMitraId, setTargetMitraId] = useState('all');
  const [priority, setPriority] = useState<'info' | 'important' | 'promo'>('info');
  const [sending, setSending] = useState(false);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2 || message.trim().length < 2) {
      onToast('err', 'Judul dan isi notifikasi wajib diisi.');
      return;
    }
    setSending(true);
    try {
      const res = await fetch('/api/admin/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          message: message.trim(),
          targetMitraId,
          priority,
        }),
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        onToast('err', data.error || 'Gagal mengirim notifikasi.');
        return;
      }
      setTitle('');
      setMessage('');
      setPriority('info');
      setTargetMitraId('all');
      await onRefresh();
      onToast('ok', 'Notifikasi berhasil dikirim ke mitra.');
    } catch {
      onToast('err', 'Gagal mengirim notifikasi.');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/notifications/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (res.ok) {
        await onRefresh();
        onToast('ok', 'Notifikasi dihapus.');
      }
    } catch {
      onToast('err', 'Gagal menghapus notifikasi.');
    }
  };

  return (
    <section className="mt-4 grid gap-4 lg:grid-cols-5">
      {/* Compose form */}
      <form
        onSubmit={handleSend}
        className="space-y-3 rounded-2xl border border-[#d4e5e2] bg-white p-4 shadow-xs lg:col-span-2"
      >
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#e0f2f4] text-[#062844]">
            <Bell className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-[#062844]">
              Kirim Notifikasi ke Mitra
            </h2>
            <p className="text-[11px] text-[#4a6572]">
              Info jadwal, promo fee, atau pengingat dokumen.
            </p>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#062844]">Tujuan</label>
          <select
            value={targetMitraId}
            onChange={(e) => setTargetMitraId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#c3d9d5] bg-white px-3 py-2 text-xs text-[#173142]"
          >
            <option value="all">Semua Mitra</option>
            {mitras.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} (@{m.username})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#062844]">Prioritas</label>
          <div className="mt-1 grid grid-cols-3 gap-1 rounded-lg bg-[#edf5f4] p-0.5">
            {(
              [
                { k: 'info', label: 'Info' },
                { k: 'important', label: 'Penting' },
                { k: 'promo', label: 'Promo' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.k}
                type="button"
                onClick={() => setPriority(opt.k)}
                className={`rounded-md py-1.5 text-[11px] font-semibold transition-colors ${
                  priority === opt.k ? 'bg-white text-[#062844] shadow-xs' : 'text-[#4a6572]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#062844]">Judul *</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Update Fee Trip Piaynemo 2026"
            className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs text-[#173142]"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#062844]">Isi Pesan *</label>
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tuliskan instruksi atau pengumuman untuk mitra..."
            className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs text-[#173142]"
          />
        </div>

        <button
          type="submit"
          disabled={sending}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#062844] px-3.5 text-xs font-semibold text-white hover:bg-[#0a3673] disabled:opacity-60"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          {sending ? 'Mengirim...' : 'Kirim Notifikasi'}
        </button>
      </form>

      {/* Sent notifications list */}
      <div className="space-y-2.5 lg:col-span-3">
        <h3 className="font-display text-base font-semibold text-[#062844]">
          Riwayat Notifikasi ({notifications.length})
        </h3>
        {notifications.length === 0 ? (
          <div className="rounded-2xl border border-[#d4e5e2] bg-white p-8 text-center text-xs text-[#4a6572]">
            Belum ada notifikasi dikirim.
          </div>
        ) : (
          notifications.map((n) => {
            const badgeClass =
              n.priority === 'important'
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : n.priority === 'promo'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-[#c3d9d5] bg-[#eef6f8] text-[#062844]';
            return (
              <div
                key={n.id}
                className="rounded-xl border border-[#d4e5e2] bg-white p-3.5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${badgeClass}`}>
                        {n.priority === 'important' ? 'Penting' : n.priority === 'promo' ? 'Promo' : 'Info'}
                      </span>
                      <span className="text-[11px] font-medium text-[#0a7e8c]">
                        → {n.targetMitraName || (n.targetMitraId === 'all' ? 'Semua Mitra' : n.targetMitraId)}
                      </span>
                      <span className="font-mono text-[10px] text-[#6b8792]">
                        {n.createdAt.slice(0, 10)}
                      </span>
                    </div>
                    <h4 className="mt-1 text-sm font-semibold text-[#062844]">{n.title}</h4>
                    <p className="mt-0.5 whitespace-pre-line text-xs leading-relaxed text-[#4a6572]">
                      {n.message}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(n.id)}
                    aria-label={`Hapus notifikasi ${n.title}`}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#4a6572] hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <p className="mt-2 text-[10px] text-[#6b8792]">
                  Dibaca oleh {n.readByMitraIds.length} mitra
                </p>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
