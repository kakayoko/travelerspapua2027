import { type ChangeEvent, type FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Compass,
  Edit2,
  Eye,
  EyeOff,
  FileBarChart2,
  Home,
  ImagePlus,
  Info,
  Layers,
  Lock,
  LogIn,
  LogOut,
  Megaphone,
  Plus,
  Trash2,
  Users,
  Video,
  Waves,
  X,
} from 'lucide-react';
import type {
  AboutSettings,
  AdminAuthStatus,
  AdminNotification,
  Booking,
  BookingStatus,
  CatalogData,
  DivingPackage,
  Homestay,
  Language,
  MitraPublic,
  PopupPromo,
  TripPackage,
  UpdateSection,
  YouTubeSettings,
} from '../types';
import { SEED_ABOUT, SEED_UPDATES, SEED_YOUTUBE } from '../data/seedData';
import { TRANSLATIONS } from '../data/translations';
import { calculateCommission, formatIdr, formatUsd } from '../utils/booking';
import { ResilientImage } from './ResilientImage';
import { AdminYouTubeTab } from './AdminYouTubeTab';
import { AdminAboutTab, AdminUpdatesTab } from './AdminContentTabs';
import { AdminMitraTab } from './AdminMitraTab';
import { AdminNotificationsTab } from './AdminNotificationsTab';
import { AdminReportsTab } from './AdminReportsTab';
import { AdminBookingEditModal } from './AdminBookingEditModal';
import { PrivateDocModal } from './PrivateDocModal';

const LOGO_SRC = '/assets/aistudio/Gemini_Generated_Image_79swl79swl79swl7_971165cb.png';

type AdminTab =
  | 'bookings'
  | 'mitra'
  | 'reports'
  | 'notifications'
  | 'trips'
  | 'homestays'
  | 'diving'
  | 'updates'
  | 'about'
  | 'promo'
  | 'youtube';

function linesToArray(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

interface AdminPanelProps {
  catalog: CatalogData;
  language: Language;
  token: string | null;
  onTokenChange: (token: string | null) => void;
  onMitraLogin: (token: string, mitra: MitraPublic) => void;
  onCatalogUpdated: (catalog: CatalogData) => void;
  onBackToSite: () => void;
}

function emptyLocalized(val = '') {
  return { id: val, en: val, de: val, ja: val };
}

async function readJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function AdminPanel({
  catalog,
  language,
  token,
  onTokenChange,
  onMitraLogin,
  onCatalogUpdated,
  onBackToSite,
}: AdminPanelProps) {
  const t = TRANSLATIONS[language];
  const [loginRole, setLoginRole] = useState<'admin' | 'mitra'>('admin');
  const [mitraIdentifier, setMitraIdentifier] = useState('');
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [tab, setTab] = useState<AdminTab>('bookings');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [mitras, setMitras] = useState<MitraPublic[]>([]);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [savingBooking, setSavingBooking] = useState(false);
  const [bookingModalError, setBookingModalError] = useState('');
  const [docPreview, setDocPreview] = useState<{
    filename: string;
    title: string;
    originalName?: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);

  // Modal Editors
  const [editingTrip, setEditingTrip] = useState<TripPackage | null>(null);
  const [isNewTrip, setIsNewTrip] = useState(false);
  const [editingHomestay, setEditingHomestay] = useState<Homestay | null>(null);
  const [isNewHomestay, setIsNewHomestay] = useState(false);
  const [editingDive, setEditingDive] = useState<DivingPackage | null>(null);
  const [isNewDive, setIsNewDive] = useState(false);
  const [promoDraft, setPromoDraft] = useState<PopupPromo>(catalog.promo);

  useEffect(() => {
    setPromoDraft(catalog.promo);
  }, [catalog.promo]);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const isId = language === 'id';

  const handleUnauthorized = (res: Response): boolean => {
    if (res.status === 401) {
      onTokenChange(null);
      setAuthError(
        isId
          ? 'Sesi admin berakhir. Silakan masuk kembali.'
          : 'Admin session expired. Please sign in again.'
      );
      return true;
    }
    return false;
  };

  const fetchAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/status');
      if (res.ok) {
        const data = (await res.json()) as AdminAuthStatus;
        setAuthStatus(data);
      }
    } catch {
      setAuthError(
        isId
          ? 'Tidak dapat memeriksa status autentikasi server.'
          : 'Unable to check server authentication status.'
      );
    }
  }, [isId]);

  const refreshCatalog = useCallback(async () => {
    const res = await fetch('/api/catalog');
    if (res.ok) {
      const data = (await res.json()) as CatalogData;
      onCatalogUpdated(data);
    }
  }, [onCatalogUpdated]);

  const fetchBookings = useCallback(
    async (activeToken: string) => {
      try {
        const [bkRes, mitraRes, notifRes] = await Promise.all([
          fetch('/api/admin/bookings', {
            headers: { Authorization: `Bearer ${activeToken}` },
          }),
          fetch('/api/admin/mitra', {
            headers: { Authorization: `Bearer ${activeToken}` },
          }),
          fetch('/api/admin/notifications', {
            headers: { Authorization: `Bearer ${activeToken}` },
          }),
        ]);
        if (bkRes.status === 401 || mitraRes.status === 401) {
          onTokenChange(null);
          return;
        }
        if (bkRes.ok) {
          setBookings((await bkRes.json()) as Booking[]);
        }
        if (mitraRes.ok) {
          setMitras((await mitraRes.json()) as MitraPublic[]);
        }
        if (notifRes.ok) {
          setNotifications((await notifRes.json()) as AdminNotification[]);
        }
      } catch {
        showToast('err', isId ? 'Gagal memuat data dashboard.' : 'Could not load dashboard data.');
      }
    },
    [onTokenChange, isId]
  );

  const handleSaveBookingAdmin = async (payload: Record<string, unknown>) => {
    if (!token) return;
    setSavingBooking(true);
    setBookingModalError('');
    try {
      const isNew = !editingBooking;
      const url = isNew ? '/api/admin/bookings' : `/api/admin/bookings/${editingBooking.id}`;
      const res = await fetch(url, {
        method: isNew ? 'POST' : 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (handleUnauthorized(res)) return;
      const data = await readJsonSafe<{ error?: string }>(res);
      if (!res.ok) {
        setBookingModalError(data?.error || 'Gagal menyimpan booking.');
        return;
      }
      setBookingModalOpen(false);
      setEditingBooking(null);
      await fetchBookings(token);
      showToast('ok', isNew ? 'Booking baru ditambahkan.' : 'Booking berhasil diperbarui.');
    } catch {
      setBookingModalError('Gagal terhubung ke server.');
    } finally {
      setSavingBooking(false);
    }
  };

  useEffect(() => {
    fetchAuthStatus();
  }, [fetchAuthStatus]);

  useEffect(() => {
    if (token) {
      fetchBookings(token);
    }
  }, [token, fetchBookings]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (loginRole === 'mitra') {
      if (!mitraIdentifier.trim() || !password) {
        setAuthError('Username/email dan kata sandi mitra wajib diisi.');
        return;
      }
      setAuthLoading(true);
      try {
        const res = await fetch('/api/mitra/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: mitraIdentifier.trim(), password }),
        });
        const data = await readJsonSafe<{ token?: string; mitra?: MitraPublic; error?: string }>(res);
        if (!res.ok || !data?.token || !data?.mitra) {
          setAuthError(data?.error || 'Username/email atau kata sandi mitra salah.');
          return;
        }
        setPassword('');
        setMitraIdentifier('');
        onMitraLogin(data.token, data.mitra);
      } catch {
        setAuthError('Terjadi gangguan jaringan saat masuk.');
      } finally {
        setAuthLoading(false);
      }
      return;
    }

    if (!authStatus) return;

    if (authStatus.needsSetup) {
      if (password.length < 6) {
        setAuthError(
          isId
            ? 'Kata sandi minimal 6 karakter.'
            : 'Password must be at least 6 characters.'
        );
        return;
      }
      if (password !== confirmPassword) {
        setAuthError(
          isId
            ? 'Konfirmasi kata sandi tidak cocok.'
            : 'Passwords do not match.'
        );
        return;
      }
    }

    setAuthLoading(true);
    try {
      const endpoint = authStatus.needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await readJsonSafe<{ token?: string; error?: string }>(res);
      if (!res.ok || !data?.token) {
        if (res.status === 401) {
          setAuthError(isId ? 'Kata sandi admin salah.' : data?.error || 'Invalid admin password.');
        } else {
          setAuthError(
            data?.error || (isId ? 'Autentikasi gagal.' : 'Authentication failed.')
          );
        }
        return;
      }
      onTokenChange(data.token);
      setPassword('');
      setConfirmPassword('');
      await fetchAuthStatus();
    } catch {
      setAuthError(
        isId
          ? 'Terjadi gangguan jaringan saat masuk.'
          : 'Network error while signing in.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    onTokenChange(null);
    setBookings([]);
  };

  const handleImageUpload = async (
    file: File | undefined,
    onUploaded: (url: string) => void
  ) => {
    if (!file || !token) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast(
        'err',
        isId ? 'Pilih file gambar PNG, JPEG, atau WebP.' : 'Please select a PNG, JPEG, or WebP image.'
      );
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      showToast(
        'err',
        isId ? 'Ukuran gambar maksimal 4 MB.' : 'Image size must be 4 MB or smaller.'
      );
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Read failed'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dataUrl }),
      });
      if (handleUnauthorized(res)) return;
      const data = await readJsonSafe<{ url?: string; error?: string }>(res);
      if (!res.ok || !data?.url) {
        showToast(
          'err',
          data?.error || (isId ? 'Unggah gambar gagal.' : 'Image upload failed.')
        );
        return;
      }
      onUploaded(data.url);
      showToast('ok', isId ? 'Gambar berhasil diunggah.' : 'Image uploaded successfully.');
    } catch {
      showToast('err', isId ? 'Gagal mengunggah gambar.' : 'Failed to upload image.');
    } finally {
      setUploading(false);
    }
  };

  const handleUpdateBookingStatus = async (id: string, status: BookingStatus) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/admin/bookings/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      if (handleUnauthorized(res)) return;
      if (res.ok) {
        setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
        showToast(
          'ok',
          isId ? `Status booking diubah ke ${status}.` : `Booking marked as ${status}.`
        );
      } else {
        showToast(
          'err',
          isId ? 'Gagal memperbarui status booking.' : 'Failed to update booking status.'
        );
      }
    } catch {
      showToast(
        'err',
        isId ? 'Gagal memperbarui status booking.' : 'Failed to update booking status.'
      );
    }
  };

  const handleDeleteBooking = async (id: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/admin/bookings/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (handleUnauthorized(res)) return;
      if (res.ok) {
        setBookings((prev) => prev.filter((b) => b.id !== id));
        showToast('ok', isId ? 'Booking dihapus.' : 'Booking removed.');
      } else {
        showToast('err', isId ? 'Gagal menghapus booking.' : 'Failed to remove booking.');
      }
    } catch {
      showToast('err', isId ? 'Gagal menghapus booking.' : 'Failed to remove booking.');
    }
  };

  const handleSaveTrip = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !editingTrip) return;
    const method = isNewTrip ? 'POST' : 'PUT';
    const url = isNewTrip
      ? '/api/admin/trips'
      : `/api/admin/trips/${editingTrip.id}`;
    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editingTrip),
      });
      if (handleUnauthorized(res)) return;
      if (res.ok) {
        await refreshCatalog();
        setEditingTrip(null);
        showToast(
          'ok',
          isId
            ? isNewTrip
              ? 'Paket trip berhasil ditambahkan.'
              : 'Paket trip berhasil diperbarui.'
            : isNewTrip
              ? 'Trip package added.'
              : 'Trip package updated.'
        );
      } else {
        showToast('err', isId ? 'Gagal menyimpan paket trip.' : 'Could not save trip package.');
      }
    } catch {
      showToast('err', isId ? 'Gagal menyimpan paket trip.' : 'Could not save trip package.');
    }
  };

  const handleDeleteTrip = async (id: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/admin/trips/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (handleUnauthorized(res)) return;
      if (res.ok) {
        await refreshCatalog();
        showToast('ok', isId ? 'Paket trip dihapus.' : 'Trip package deleted.');
      } else {
        showToast('err', isId ? 'Gagal menghapus paket trip.' : 'Could not delete trip package.');
      }
    } catch {
      showToast('err', isId ? 'Gagal menghapus paket trip.' : 'Could not delete trip package.');
    }
  };

  const handleSaveHomestay = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !editingHomestay) return;
    const method = isNewHomestay ? 'POST' : 'PUT';
    const url = isNewHomestay
      ? '/api/admin/homestays'
      : `/api/admin/homestays/${editingHomestay.id}`;
    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editingHomestay),
      });
      if (handleUnauthorized(res)) return;
      if (res.ok) {
        await refreshCatalog();
        setEditingHomestay(null);
        showToast(
          'ok',
          isId
            ? isNewHomestay
              ? 'Akomodasi berhasil ditambahkan.'
              : 'Akomodasi berhasil diperbarui.'
            : isNewHomestay
              ? 'Accommodation added.'
              : 'Accommodation updated.'
        );
      } else {
        showToast('err', isId ? 'Gagal menyimpan akomodasi.' : 'Could not save accommodation.');
      }
    } catch {
      showToast('err', isId ? 'Gagal menyimpan akomodasi.' : 'Could not save accommodation.');
    }
  };

  const handleDeleteHomestay = async (id: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/admin/homestays/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (handleUnauthorized(res)) return;
      if (res.ok) {
        await refreshCatalog();
        showToast('ok', isId ? 'Akomodasi dihapus.' : 'Accommodation deleted.');
      } else {
        showToast('err', isId ? 'Gagal menghapus akomodasi.' : 'Could not delete accommodation.');
      }
    } catch {
      showToast('err', isId ? 'Gagal menghapus akomodasi.' : 'Could not delete accommodation.');
    }
  };

  const handleSaveDive = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !editingDive) return;
    const method = isNewDive ? 'POST' : 'PUT';
    const url = isNewDive
      ? '/api/admin/diving'
      : `/api/admin/diving/${editingDive.id}`;
    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editingDive),
      });
      if (handleUnauthorized(res)) return;
      if (res.ok) {
        await refreshCatalog();
        setEditingDive(null);
        showToast(
          'ok',
          isId
            ? isNewDive
              ? 'Paket diving berhasil ditambahkan.'
              : 'Paket diving berhasil diperbarui.'
            : isNewDive
              ? 'Diving package added.'
              : 'Diving package updated.'
        );
      } else {
        showToast(
          'err',
          isId ? 'Gagal menyimpan paket diving.' : 'Could not save diving package.'
        );
      }
    } catch {
      showToast(
        'err',
        isId ? 'Gagal menyimpan paket diving.' : 'Could not save diving package.'
      );
    }
  };

  const handleDeleteDive = async (id: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/admin/diving/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (handleUnauthorized(res)) return;
      if (res.ok) {
        await refreshCatalog();
        showToast('ok', isId ? 'Paket diving dihapus.' : 'Diving package deleted.');
      } else {
        showToast(
          'err',
          isId ? 'Gagal menghapus paket diving.' : 'Could not delete diving package.'
        );
      }
    } catch {
      showToast(
        'err',
        isId ? 'Gagal menghapus paket diving.' : 'Could not delete diving package.'
      );
    }
  };

  const handleSavePromo = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      const res = await fetch('/api/admin/promo', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(promoDraft),
      });
      if (handleUnauthorized(res)) return;
      if (res.ok) {
        await refreshCatalog();
        showToast(
          'ok',
          isId ? 'Pengaturan popup promo disimpan.' : 'Promo popup settings saved.'
        );
      } else {
        showToast(
          'err',
          isId ? 'Gagal menyimpan popup promo.' : 'Failed to save promo popup.'
        );
      }
    } catch {
      showToast(
        'err',
        isId ? 'Gagal menyimpan popup promo.' : 'Failed to save promo popup.'
      );
    }
  };

  const handleSaveYouTube = async (draft: YouTubeSettings) => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/youtube', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(draft),
      });
      if (handleUnauthorized(res)) return;
      const data = await readJsonSafe<YouTubeSettings & { error?: string }>(res);
      if (res.ok) {
        await refreshCatalog();
        showToast(
          'ok',
          isId ? 'Pengaturan video YouTube disimpan.' : 'YouTube video settings saved.'
        );
      } else {
        showToast(
          'err',
          data?.error ||
            (isId ? 'Gagal menyimpan pengaturan YouTube.' : 'Failed to save YouTube settings.')
        );
      }
    } catch {
      showToast(
        'err',
        isId ? 'Gagal menyimpan pengaturan YouTube.' : 'Failed to save YouTube settings.'
      );
    }
  };

  const handleSaveUpdates = async (sections: UpdateSection[]) => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/updates', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ sections }),
      });
      if (handleUnauthorized(res)) return;
      const data = await readJsonSafe<{ error?: string }>(res);
      if (res.ok) {
        await refreshCatalog();
        showToast(
          'ok',
          isId ? 'Halaman Info 2026 berhasil disimpan.' : '2026 Guide page saved.'
        );
      } else {
        showToast(
          'err',
          data?.error ||
            (isId ? 'Gagal menyimpan Info 2026.' : 'Failed to save 2026 Guide.')
        );
      }
    } catch {
      showToast(
        'err',
        isId ? 'Gagal menyimpan Info 2026.' : 'Failed to save 2026 Guide.'
      );
    }
  };

  const handleSaveAbout = async (about: AboutSettings) => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/about', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(about),
      });
      if (handleUnauthorized(res)) return;
      const data = await readJsonSafe<{ error?: string }>(res);
      if (res.ok) {
        await refreshCatalog();
        showToast(
          'ok',
          isId ? 'Halaman Tentang berhasil disimpan.' : 'About page saved.'
        );
      } else {
        showToast(
          'err',
          data?.error ||
            (isId ? 'Gagal menyimpan halaman Tentang.' : 'Failed to save About page.')
        );
      }
    } catch {
      showToast(
        'err',
        isId ? 'Gagal menyimpan halaman Tentang.' : 'Failed to save About page.'
      );
    }
  };

  // Unauthenticated View (First-Run Setup or Login)
  if (!token) {
    return (
      <main className="flex min-h-[calc(100vh-140px)] items-center justify-center bg-gradient-to-br from-[#eef7f6] via-[#f6faf9] to-[#e4f0f5] px-4 py-10">
        <div className="w-full max-w-[360px] rounded-2xl border border-[#d4e5e2] bg-white p-6 shadow-lg shadow-[#062844]/6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#d4e5e2] bg-white p-0.5 shadow-xs">
                <img
                  src={LOGO_SRC}
                  alt="travelespapua.com logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0a7e8c]">
                  travelespapua.com
                </p>
                <h1 className="font-display text-xl font-semibold leading-tight text-[#062844]">
                  {authStatus?.needsSetup ? (isId ? 'Setup Admin' : 'Admin Setup') : 'Login'}
                </h1>
              </div>
            </div>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#e0f2f4] text-[#062844]">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[#4a6572]">
            {loginRole === 'mitra'
              ? isId
                ? 'Masuk sebagai mitra untuk mendaftarkan tamu, upload dokumen, dan memantau komisi per pax.'
                : 'Sign in as a partner to register guests, upload documents, and track commissions.'
              : authStatus?.needsSetup
                ? t.admin.setupSubtitle
                : t.admin.loginSubtitle}
          </p>

          {/* Compact Role Switcher: Admin | Mitra */}
          <div
            className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-[#e6f1ef] p-1"
            role="tablist"
            aria-label="Jenis akun login"
          >
            <button
              type="button"
              role="tab"
              aria-selected={loginRole === 'admin'}
              onClick={() => {
                setLoginRole('admin');
                setAuthError('');
              }}
              className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                loginRole === 'admin'
                  ? 'bg-white text-[#062844] shadow-xs'
                  : 'text-[#4a6572] hover:text-[#062844]'
              }`}
            >
              Admin
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={loginRole === 'mitra'}
              onClick={() => {
                setLoginRole('mitra');
                setAuthError('');
              }}
              className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                loginRole === 'mitra'
                  ? 'bg-white text-[#062844] shadow-xs'
                  : 'text-[#4a6572] hover:text-[#062844]'
              }`}
            >
              Mitra
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="mt-4 space-y-3.5">
            {loginRole === 'mitra' && (
              <div>
                <label
                  htmlFor="mitra-username"
                  className="block text-[11px] font-semibold text-[#062844]"
                >
                  {isId ? 'Username atau Email Mitra' : 'Partner Username or Email'}
                </label>
                <input
                  id="mitra-username"
                  type="text"
                  required
                  value={mitraIdentifier}
                  onChange={(e) => setMitraIdentifier(e.target.value)}
                  autoComplete="username"
                  placeholder={isId ? 'contoh: mitra1' : 'e.g. partner1'}
                  className="mt-1 w-full rounded-lg border border-[#c3d9d5] bg-[#f9fcfb] px-3 py-2 text-sm text-[#173142] transition-colors placeholder:text-[#86a1ab] focus:border-[#0a7e8c] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0a7e8c]/20"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="admin-password"
                className="block text-[11px] font-semibold text-[#062844]"
              >
                {t.admin.passwordLabel}
              </label>
              <div className="relative mt-1">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={
                    loginRole === 'admin' && authStatus?.needsSetup
                      ? 'new-password'
                      : 'current-password'
                  }
                  placeholder={isId ? 'Masukkan kata sandi' : 'Enter password'}
                  className="w-full rounded-lg border border-[#c3d9d5] bg-[#f9fcfb] py-2 pl-3 pr-9 text-sm text-[#173142] transition-colors placeholder:text-[#86a1ab] focus:border-[#0a7e8c] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0a7e8c]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? isId
                        ? 'Sembunyikan kata sandi'
                        : 'Hide password'
                      : isId
                        ? 'Tampilkan kata sandi'
                        : 'Show password'
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#4a6572] transition-colors hover:bg-[#e8f2f3] hover:text-[#062844]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {loginRole === 'admin' && authStatus?.needsSetup && (
              <div>
                <label
                  htmlFor="admin-confirm-password"
                  className="block text-[11px] font-semibold text-[#062844]"
                >
                  {t.admin.confirmPasswordLabel}
                </label>
                <input
                  id="admin-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  className="mt-1 w-full rounded-lg border border-[#c3d9d5] bg-[#f9fcfb] px-3 py-2 text-sm text-[#173142] transition-colors focus:border-[#0a7e8c] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0a7e8c]/20"
                />
              </div>
            )}

            {loginRole === 'admin' && authStatus?.envManaged && (
              <p className="rounded-lg border border-[#d4e5e2] bg-[#f2f9fa] px-3 py-2 text-[11px] leading-relaxed text-[#365160]">
                {isId
                  ? 'Kata sandi admin dikelola melalui Secret server (ADMIN_PASSWORD).'
                  : 'Admin password is managed by server secret (ADMIN_PASSWORD).'}
              </p>
            )}

            {authError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">
                {authError}
              </p>
            )}

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={onBackToSite}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4a6572] transition-colors hover:text-[#062844]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {isId ? 'Kembali' : 'Back'}
              </button>

              <button
                type="submit"
                disabled={authLoading || (loginRole === 'admin' && !authStatus)}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#062844] to-[#0a7e8c] px-4 text-xs font-semibold text-white shadow-sm transition-all hover:opacity-95 disabled:opacity-60"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                {authLoading
                  ? isId
                    ? 'Memproses...'
                    : 'Signing in...'
                  : loginRole === 'admin' && authStatus?.needsSetup
                    ? t.admin.setupButton
                    : t.admin.loginButton}
              </button>
            </div>
          </form>
        </div>
      </main>
    );
  }

  const pendingCount = bookings.filter((b) => b.status === 'pending').length;
  const confirmedCount = bookings.filter((b) => b.status === 'confirmed').length;

  return (
    <main className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-6 lg:px-8">
      {/* Modern Ocean-to-Green Admin Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#062844] via-[#0b3b5c] to-[#0f6b49] p-4 text-white shadow-sm sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white p-0.5 shadow-sm">
            <img
              src={LOGO_SRC}
              alt="travelespapua.com logo"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-semibold leading-tight text-white sm:text-xl">
              {t.admin.portalTitle}
            </h1>
            <p className="mt-0.5 text-[11px] text-[#c7e6e9] sm:text-xs">
              {isId
                ? 'Kelola booking, paket, akomodasi, dan konten website.'
                : 'Manage bookings, packages, stays, and site content.'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 text-xs font-medium text-white transition-colors hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Lihat Website' : 'View Site'}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-semibold text-[#062844] transition-colors hover:bg-[#e6f3f5]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.admin.logoutButton}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            feedback.type === 'ok'
              ? 'border-[#cde5da] bg-[#f2faf6] text-[#0f6b49]'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Compact Summary KPI Strip */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <div className="flex items-center gap-3 rounded-xl border border-[#d4e5e2] bg-white p-3.5 shadow-xs">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e6f1f6] text-[#062844]">
            <CalendarCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-[#4a6572]">
              {isId ? 'Total Booking' : 'Total Bookings'}
            </p>
            <p className="font-display text-xl font-semibold leading-tight text-[#062844] tabular-nums">
              {bookings.length}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-[#d4e5e2] bg-white p-3.5 shadow-xs">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
            <Clock className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-[#4a6572]">
              {isId ? 'Menunggu' : 'Pending'}
            </p>
            <p className="font-display text-xl font-semibold leading-tight text-amber-700 tabular-nums">
              {pendingCount}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-[#d4e5e2] bg-white p-3.5 shadow-xs">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e6f6ef] text-[#14845b]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-[#4a6572]">
              {isId ? 'Dikonfirmasi' : 'Confirmed'}
            </p>
            <p className="font-display text-xl font-semibold leading-tight text-[#14845b] tabular-nums">
              {confirmedCount}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-[#d4e5e2] bg-white p-3.5 shadow-xs">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e0f2f4] text-[#0a7e8c]">
            <Layers className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-[#4a6572]">
              {isId ? 'Daftar Tayang' : 'Listings'}
            </p>
            <p className="font-display text-xl font-semibold leading-tight text-[#062844] tabular-nums">
              {catalog.trips.length + catalog.homestays.length + catalog.diving.length}
            </p>
          </div>
        </div>
      </div>

      {/* Modern Single-Line Scrollable Section Tabs */}
      <div
        className="mt-4 flex gap-1 overflow-x-auto rounded-xl border border-[#d4e5e2] bg-white p-1 shadow-xs"
        role="tablist"
        aria-label="Admin sections"
      >
        {(
          [
            { key: 'bookings', label: t.admin.tabBookings, Icon: CalendarCheck },
            { key: 'mitra', label: `Mitra (${mitras.length})`, Icon: Users },
            { key: 'reports', label: isId ? 'Laporan' : 'Reports', Icon: FileBarChart2 },
            { key: 'notifications', label: isId ? 'Notifikasi' : 'Alerts', Icon: Bell },
            { key: 'trips', label: t.admin.tabTrips, Icon: Compass },
            { key: 'homestays', label: t.admin.tabHomestays, Icon: Home },
            { key: 'diving', label: t.admin.tabDiving, Icon: Waves },
            { key: 'updates', label: isId ? 'Info 2026' : '2026 Guide', Icon: Megaphone },
            { key: 'about', label: isId ? 'Tentang' : 'About', Icon: Info },
            { key: 'promo', label: t.admin.tabPromo, Icon: Layers },
            { key: 'youtube', label: t.admin.tabYouTube, Icon: Video },
          ] as const
        ).map((item) => {
          const TabIcon = item.Icon;
          return (
            <button
              key={item.key}
              role="tab"
              type="button"
              aria-selected={tab === item.key}
              onClick={() => setTab(item.key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === item.key
                  ? 'bg-[#062844] text-white shadow-xs'
                  : 'text-[#4a6572] hover:bg-[#eef6f5] hover:text-[#062844]'
              }`}
            >
              <TabIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Bookings Table */}
      {tab === 'bookings' && (
        <section className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#062844]">
              {isId ? 'Data Peserta Booking' : 'Guest Bookings'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setBookingModalError('');
                setEditingBooking(null);
                setBookingModalOpen(true);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#14845b] px-3 text-xs font-semibold text-white hover:bg-[#0f6b49]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {isId ? 'Tambah Booking' : 'Add Booking'}
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#d4e5e2] bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-xs">
                <thead className="border-b border-[#d4e5e2] bg-[#f4f9f8] text-[10px] font-semibold uppercase tracking-wide text-[#4a6572]">
                  <tr>
                    <th className="px-3.5 py-2.5">{isId ? 'Kode & Tamu' : 'Code & Guest'}</th>
                    <th className="px-3.5 py-2.5">{isId ? 'Asal & WA' : 'Origin & WA'}</th>
                    <th className="px-3.5 py-2.5">{isId ? 'Paket & Pax' : 'Package & Pax'}</th>
                    <th className="px-3.5 py-2.5">{isId ? 'Pembayaran' : 'Payment'}</th>
                    <th className="px-3.5 py-2.5">{isId ? 'Dokumen' : 'Docs'}</th>
                    <th className="px-3.5 py-2.5">{isId ? 'Mitra & Fee/Pax' : 'Partner & Fee'}</th>
                    <th className="px-3.5 py-2.5">Status</th>
                    <th className="px-3.5 py-2.5 text-right">{isId ? 'Aksi' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebf2f0]">
                  {bookings.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-[#4a6572]">
                        {t.common.emptyState}
                      </td>
                    </tr>
                  ) : (
                    bookings.map((bk) => {
                      const statusClass =
                        bk.status === 'confirmed'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : bk.status === 'cancelled'
                            ? 'border-rose-200 bg-rose-50 text-rose-800'
                            : 'border-amber-200 bg-amber-50 text-amber-800';
                      const commTotal = bk.mitraId
                        ? bk.commissionTotalIdr ?? calculateCommission(bk.feePerPaxIdr ?? 0, bk.guests)
                        : 0;
                      return (
                        <tr key={bk.id} className="transition-colors hover:bg-[#f7fbfa]">
                          <td className="px-3.5 py-2.5">
                            <p className="font-semibold text-[#062844]">{bk.guestName}</p>
                            <p className="font-mono text-[10px] text-[#6b8792] tabular-nums">
                              {bk.code} · {bk.checkInDate}
                            </p>
                          </td>
                          <td className="px-3.5 py-2.5">
                            <p className="text-[#173142]">{bk.nationality || '-'}</p>
                            <p className="font-mono text-[10px] text-[#4a6572] tabular-nums">
                              {bk.phone}
                            </p>
                          </td>
                          <td className="px-3.5 py-2.5">
                            <p className="font-medium text-[#173142]">{bk.itemTitle}</p>
                            <p className="text-[10px] text-[#0a7e8c]">
                              {bk.guests} pax · {formatIdr(bk.totalIdr)} ({formatUsd(bk.totalIdr)})
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-2.5">
                            <span
                              className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                bk.paymentType === 'dp'
                                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              }`}
                            >
                              {bk.paymentType === 'dp' ? 'DP' : 'Pelunasan'}
                            </span>
                            <p className="mt-0.5 font-mono text-[10px] text-[#4a6572] tabular-nums">
                              {formatIdr(bk.paidAmountIdr ?? bk.totalIdr)}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-2.5">
                            <div className="flex items-center gap-1">
                              {bk.idDocumentFile ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDocPreview({
                                      filename: bk.idDocumentFile!,
                                      title: `KTP/Visa · ${bk.guestName}`,
                                      originalName: bk.idDocumentName,
                                    })
                                  }
                                  className="inline-flex items-center gap-0.5 rounded border border-[#c3d9d5] bg-[#f4f9f8] px-1.5 py-0.5 text-[10px] font-semibold text-[#062844] hover:bg-[#e3f1ef]"
                                >
                                  <Eye className="h-3 w-3" aria-hidden="true" />
                                  KTP
                                </button>
                              ) : (
                                <span className="text-[10px] text-[#86a1ab]">-</span>
                              )}
                              {bk.transferProofFile ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDocPreview({
                                      filename: bk.transferProofFile!,
                                      title: `Bukti Transfer · ${bk.guestName}`,
                                      originalName: bk.transferProofName,
                                    })
                                  }
                                  className="inline-flex items-center gap-0.5 rounded border border-[#b7ded4] bg-[#edf7f4] px-1.5 py-0.5 text-[10px] font-semibold text-[#0f6b49] hover:bg-[#dcf0ea]"
                                >
                                  <Eye className="h-3 w-3" aria-hidden="true" />
                                  Bukti
                                </button>
                              ) : null}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-2.5">
                            {bk.mitraId ? (
                              <>
                                <p className="font-semibold text-[#062844]">
                                  {bk.mitraName || 'Mitra'}
                                </p>
                                <p className="font-mono text-[10px] text-[#14845b] tabular-nums">
                                  {formatIdr(bk.feePerPaxIdr ?? 0)}/pax · {formatIdr(commTotal)}
                                </p>
                              </>
                            ) : (
                              <span className="text-[10px] text-[#6b8792]">Langsung</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-2.5">
                            <select
                              aria-label={`Status for booking ${bk.code}`}
                              value={bk.status}
                              onChange={(e) =>
                                handleUpdateBookingStatus(bk.id, e.target.value as BookingStatus)
                              }
                              className={`rounded-md border px-2 py-1 text-[10px] font-semibold focus:outline-none ${statusClass}`}
                            >
                              <option value="pending">{isId ? 'Menunggu' : 'Pending'}</option>
                              <option value="confirmed">{isId ? 'Dikonfirmasi' : 'Confirmed'}</option>
                              <option value="cancelled">{isId ? 'Dibatalkan' : 'Cancelled'}</option>
                            </select>
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setBookingModalError('');
                                  setEditingBooking(bk);
                                  setBookingModalOpen(true);
                                }}
                                aria-label={`Edit booking ${bk.code}`}
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-[#c3d9d5] px-2 text-[10px] font-semibold text-[#062844] hover:bg-[#edf5f4]"
                              >
                                <Edit2 className="h-3 w-3" aria-hidden="true" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteBooking(bk.id)}
                                aria-label={`Delete booking ${bk.code}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-red-200 text-red-700 transition-colors hover:bg-red-50"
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
        </section>
      )}

      {/* Mitra Users CRUD Manager */}
      {tab === 'mitra' && token && (
        <AdminMitraTab
          mitras={mitras}
          bookings={bookings}
          token={token}
          onRefresh={() => fetchBookings(token)}
          onToast={showToast}
          onUnauthorized={() => onTokenChange(null)}
        />
      )}

      {/* Guest Booking Report */}
      {tab === 'reports' && (
        <AdminReportsTab
          bookings={bookings}
          mitras={mitras}
          onPreviewDoc={(filename, title, originalName) =>
            setDocPreview({ filename, title, originalName })
          }
        />
      )}

      {/* Admin Notifications to Mitra */}
      {tab === 'notifications' && token && (
        <AdminNotificationsTab
          notifications={notifications}
          mitras={mitras}
          token={token}
          onRefresh={() => fetchBookings(token)}
          onToast={showToast}
          onUnauthorized={() => onTokenChange(null)}
        />
      )}

      {/* Trips Manager */}
      {tab === 'trips' && (
        <section className="mt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#062844]">
              {t.admin.tabTrips}
            </h2>
            <button
              type="button"
              onClick={() => {
                setIsNewTrip(true);
                setEditingTrip({
                  id: '',
                  slug: '',
                  title: emptyLocalized('New Raja Ampat Trip'),
                  location: 'Raja Ampat',
                  durationLabel: emptyLocalized('4 Hari 3 Malam'),
                  nights: 3,
                  priceIdr: 5500000,
                  maxGuests: 10,
                  featured: false,
                  routeStyle: 'photo',
                  imageUrl: '/src/assets/images/trip_piaynemo_speedboat_1797865959373.jpg',
                  summary: emptyLocalized(''),
                  highlights: [],
                  includes: [],
                  excludes: [],
                  itinerary: [],
                });
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#14845b] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#0f6b49]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {isId ? 'Tambah Trip' : 'Add Trip'}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {catalog.trips.map((trip) => (
              <div
                key={trip.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[#d4e5e2] bg-white shadow-xs transition-shadow hover:shadow-sm"
              >
                <div className="h-32 w-full overflow-hidden">
                  <ResilientImage
                    src={trip.imageUrl}
                    alt={trip.title.en}
                    className="h-full w-full object-cover"
                    fallbackLabel={trip.title.en}
                  />
                </div>
                <div className="flex flex-1 flex-col p-3.5">
                  <p className="text-[11px] text-[#4a6572]">
                    {trip.location} · {trip.nights} {isId ? 'malam' : 'nights'}
                  </p>
                  <h3 className="mt-0.5 text-sm font-semibold leading-snug text-[#062844]">
                    {trip.title.id}
                  </h3>
                  <p className="mt-1 font-mono text-xs font-semibold text-[#0a7e8c] tabular-nums">
                    {formatIdr(trip.priceIdr)}
                  </p>
                  <div className="mt-auto flex items-center justify-end gap-1.5 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewTrip(false);
                        setEditingTrip(JSON.parse(JSON.stringify(trip)) as TripPackage);
                      }}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-[#c3d9d5] px-2.5 text-[11px] font-medium text-[#062844] transition-colors hover:bg-[#f2f9fa]"
                    >
                      <Edit2 className="h-3 w-3" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTrip(trip.id)}
                      aria-label={`Delete trip ${trip.title.id}`}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-red-200 px-2.5 text-[11px] font-medium text-red-700 transition-colors hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      {isId ? 'Hapus' : 'Delete'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Homestays Manager */}
      {tab === 'homestays' && (
        <section className="mt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#062844]">
              {t.admin.tabHomestays}
            </h2>
            <button
              type="button"
              onClick={() => {
                setIsNewHomestay(true);
                setEditingHomestay({
                  id: '',
                  title: emptyLocalized('New Island Homestay'),
                  island: 'Pulau Mansuar',
                  typeLabel: emptyLocalized('Beachfront Bungalow'),
                  pricePerNightIdr: 850000,
                  capacity: 2,
                  imageUrl: '/src/assets/images/homestay_beachfront_villa_1797865957317.jpg',
                  summary: emptyLocalized(''),
                  amenities: ['Makan 3x sehari', 'Dermaga snorkeling'],
                  mealsIncluded: true,
                });
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#14845b] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#0f6b49]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {isId ? 'Tambah Akomodasi' : 'Add Accommodation'}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {catalog.homestays.map((stay) => (
              <div
                key={stay.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[#d4e5e2] bg-white shadow-xs transition-shadow hover:shadow-sm"
              >
                <div className="h-32 w-full overflow-hidden">
                  <ResilientImage
                    src={stay.imageUrl}
                    alt={stay.title.en}
                    className="h-full w-full object-cover"
                    fallbackLabel={stay.title.en}
                  />
                </div>
                <div className="flex flex-1 flex-col p-3.5">
                  <p className="text-[11px] text-[#4a6572]">
                    {stay.island} · {stay.capacity} {isId ? 'tamu' : 'guests'}
                  </p>
                  <h3 className="mt-0.5 text-sm font-semibold leading-snug text-[#062844]">
                    {stay.title.id}
                  </h3>
                  <p className="mt-1 font-mono text-xs font-semibold text-[#0a7e8c] tabular-nums">
                    {formatIdr(stay.pricePerNightIdr)} / {isId ? 'malam' : 'night'}
                  </p>
                  <div className="mt-auto flex items-center justify-end gap-1.5 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewHomestay(false);
                        setEditingHomestay(JSON.parse(JSON.stringify(stay)) as Homestay);
                      }}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-[#c3d9d5] px-2.5 text-[11px] font-medium text-[#062844] transition-colors hover:bg-[#f2f9fa]"
                    >
                      <Edit2 className="h-3 w-3" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteHomestay(stay.id)}
                      aria-label={`Delete homestay ${stay.title.id}`}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-red-200 px-2.5 text-[11px] font-medium text-red-700 transition-colors hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      {isId ? 'Hapus' : 'Delete'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Diving Manager */}
      {tab === 'diving' && (
        <section className="mt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#062844]">
              {t.admin.tabDiving}
            </h2>
            <button
              type="button"
              onClick={() => {
                setIsNewDive(true);
                setEditingDive({
                  id: '',
                  title: emptyLocalized('New Dive Charter'),
                  site: 'Dampier Strait',
                  level: 'Open Water',
                  divesCount: 2,
                  maxDepthMeters: 22,
                  priceIdr: 2300000,
                  imageUrl: '/src/assets/images/diving_manta_coral_reef_1797865957885.jpg',
                  summary: emptyLocalized(''),
                  highlights: ['Local divemaster', 'Lunch on boat'],
                  gearIncluded: true,
                });
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#14845b] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#0f6b49]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {isId ? 'Tambah Snorkeling & Diving' : 'Add Snorkeling & Diving'}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {catalog.diving.map((dive) => (
              <div
                key={dive.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[#d4e5e2] bg-white shadow-xs transition-shadow hover:shadow-sm"
              >
                <div className="h-32 w-full overflow-hidden">
                  <ResilientImage
                    src={dive.imageUrl}
                    alt={dive.title.en}
                    className="h-full w-full object-cover"
                    fallbackLabel={dive.title.en}
                  />
                </div>
                <div className="flex flex-1 flex-col p-3.5">
                  <p className="text-[11px] text-[#4a6572]">
                    {dive.site} · {dive.divesCount} {isId ? 'sesi' : 'dives'} · {dive.maxDepthMeters}m
                  </p>
                  <h3 className="mt-0.5 text-sm font-semibold leading-snug text-[#062844]">
                    {dive.title.id}
                  </h3>
                  <p className="mt-1 font-mono text-xs font-semibold text-[#0a7e8c] tabular-nums">
                    {formatIdr(dive.priceIdr)}
                  </p>
                  <div className="mt-auto flex items-center justify-end gap-1.5 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewDive(false);
                        setEditingDive(JSON.parse(JSON.stringify(dive)) as DivingPackage);
                      }}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-[#c3d9d5] px-2.5 text-[11px] font-medium text-[#062844] transition-colors hover:bg-[#f2f9fa]"
                    >
                      <Edit2 className="h-3 w-3" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDive(dive.id)}
                      aria-label={`Delete diving package ${dive.title.id}`}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-red-200 px-2.5 text-[11px] font-medium text-red-700 transition-colors hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      {isId ? 'Hapus' : 'Delete'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Popup Promo Manager */}
      {tab === 'promo' && (
        <form
          onSubmit={handleSavePromo}
          className="mt-6 max-w-3xl space-y-5 rounded-2xl border border-[#d4e5e2] bg-white p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#062844]">
              Popup Promo Settings
            </h2>
            <label className="flex items-center gap-2 text-sm font-medium text-[#062844]">
              <input
                type="checkbox"
                checked={promoDraft.enabled}
                onChange={(e) =>
                  setPromoDraft((p) => ({ ...p, enabled: e.target.checked }))
                }
                className="h-4 w-4 accent-[#14845b]"
              />
              Enable Popup
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#062844]">
                Headline (Indonesian)
              </label>
              <input
                type="text"
                value={promoDraft.title.id}
                onChange={(e) =>
                  setPromoDraft((p) => ({
                    ...p,
                    title: { ...p.title, id: e.target.value },
                  }))
                }
                className="mt-1.5 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#062844]">
                Headline (English)
              </label>
              <input
                type="text"
                value={promoDraft.title.en}
                onChange={(e) =>
                  setPromoDraft((p) => ({
                    ...p,
                    title: { ...p.title, en: e.target.value },
                  }))
                }
                className="mt-1.5 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#062844]">
                Linked Trip
              </label>
              <select
                value={promoDraft.tripId}
                onChange={(e) =>
                  setPromoDraft((p) => ({ ...p, tripId: e.target.value }))
                }
                className="mt-1.5 w-full rounded-lg border border-[#c3d9d5] bg-white px-3 py-2 text-sm"
              >
                {catalog.trips.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.title.id}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#062844]">
                  Discount (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={promoDraft.discountPercent}
                  onChange={(e) =>
                    setPromoDraft((p) => ({
                      ...p,
                      discountPercent: Number(e.target.value),
                    }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#062844]">
                  Valid Until
                </label>
                <input
                  type="date"
                  value={promoDraft.validUntil}
                  onChange={(e) =>
                    setPromoDraft((p) => ({ ...p, validUntil: e.target.value }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#062844]">
              Description (Indonesian)
            </label>
            <textarea
              rows={2}
              value={promoDraft.subtitle.id}
              onChange={(e) =>
                setPromoDraft((p) => ({
                  ...p,
                  subtitle: { ...p.subtitle, id: e.target.value },
                }))
              }
              className="mt-1.5 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#062844]">
              Popup Image
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              <div className="h-20 w-32 overflow-hidden rounded-lg border border-[#d4e5e2]">
                <ResilientImage
                  src={promoDraft.imageUrl}
                  alt="Promo preview"
                  className="h-full w-full object-cover"
                />
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#0a7e8c] px-4 py-2 text-xs font-semibold text-[#0a7e8c] hover:bg-[#e0f2f4]">
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                {uploading ? 'Uploading...' : 'Upload Photo'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    handleImageUpload(e.target.files?.[0], (url) =>
                      setPromoDraft((p) => ({ ...p, imageUrl: url }))
                    )
                  }
                />
              </label>
            </div>
          </div>

          <button
            type="submit"
            className="rounded-lg bg-[#14845b] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#0f6b49]"
          >
            Save Promo Popup
          </button>
        </form>
      )}

      {/* Info 2026 Manager */}
      {tab === 'updates' && (
        <AdminUpdatesTab
          updates={catalog.updates ?? SEED_UPDATES}
          language={language}
          onSave={handleSaveUpdates}
        />
      )}

      {/* About Page Manager */}
      {tab === 'about' && (
        <AdminAboutTab
          about={catalog.about ?? SEED_ABOUT}
          language={language}
          onSave={handleSaveAbout}
        />
      )}

      {/* YouTube Video Manager */}
      {tab === 'youtube' && (
        <AdminYouTubeTab
          youtube={catalog.youtube ?? SEED_YOUTUBE}
          language={language}
          uploading={uploading}
          onUploadImage={handleImageUpload}
          onSave={handleSaveYouTube}
        />
      )}

      {/* Trip Edit/Add Modal */}
      {editingTrip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#041b30]/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveTrip}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#d4e5e2] px-6 py-4">
              <h3 className="font-display text-xl font-semibold text-[#062844]">
                {isNewTrip
                  ? isId ? 'Tambah Paket Trip' : 'Add Trip Package'
                  : isId ? 'Edit Paket Trip' : 'Edit Trip Package'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingTrip(null)}
                aria-label="Close"
                className="rounded-full p-1.5 text-[#4a6572] hover:bg-[#edf5f4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 overflow-y-auto p-5 sm:p-6">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Judul (ID)</label>
                  <input
                    required
                    type="text"
                    value={editingTrip.title.id}
                    onChange={(e) =>
                      setEditingTrip({
                        ...editingTrip,
                        title: { ...editingTrip.title, id: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Title (EN)</label>
                  <input
                    type="text"
                    value={editingTrip.title.en}
                    onChange={(e) =>
                      setEditingTrip({
                        ...editingTrip,
                        title: { ...editingTrip.title, en: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Durasi (ID)</label>
                  <input
                    type="text"
                    value={editingTrip.durationLabel.id}
                    onChange={(e) =>
                      setEditingTrip({
                        ...editingTrip,
                        durationLabel: { ...editingTrip.durationLabel, id: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Duration (EN)</label>
                  <input
                    type="text"
                    value={editingTrip.durationLabel.en}
                    onChange={(e) =>
                      setEditingTrip({
                        ...editingTrip,
                        durationLabel: { ...editingTrip.durationLabel, en: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Lokasi</label>
                  <input
                    type="text"
                    value={editingTrip.location}
                    onChange={(e) =>
                      setEditingTrip({ ...editingTrip, location: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Harga (IDR)</label>
                  <input
                    type="number"
                    min={0}
                    value={editingTrip.priceIdr}
                    onChange={(e) =>
                      setEditingTrip({ ...editingTrip, priceIdr: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#062844]">Malam</label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={editingTrip.nights}
                      onChange={(e) =>
                        setEditingTrip({ ...editingTrip, nights: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#062844]">Maks. Tamu</label>
                    <input
                      type="number"
                      min={1}
                      max={40}
                      value={editingTrip.maxGuests}
                      onChange={(e) =>
                        setEditingTrip({ ...editingTrip, maxGuests: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Visual Kartu</label>
                  <select
                    value={editingTrip.routeStyle}
                    onChange={(e) =>
                      setEditingTrip({
                        ...editingTrip,
                        routeStyle: e.target.value as TripPackage['routeStyle'],
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] bg-white px-3 py-2 text-sm"
                  >
                    <option value="photo">Uploaded Photo</option>
                    <option value="misool">Misool Route Map</option>
                    <option value="kabui">Kabui Bay Route Map</option>
                  </select>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#062844]">
                <input
                  type="checkbox"
                  checked={editingTrip.featured}
                  onChange={(e) =>
                    setEditingTrip({ ...editingTrip, featured: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#14845b]"
                />
                {isId ? 'Tandai sebagai Pilihan Utama' : 'Mark as Featured Route'}
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Ringkasan (ID)</label>
                  <textarea
                    rows={2}
                    value={editingTrip.summary.id}
                    onChange={(e) =>
                      setEditingTrip({
                        ...editingTrip,
                        summary: { ...editingTrip.summary, id: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Summary (EN)</label>
                  <textarea
                    rows={2}
                    value={editingTrip.summary.en}
                    onChange={(e) =>
                      setEditingTrip({
                        ...editingTrip,
                        summary: { ...editingTrip.summary, en: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">
                    Sorotan (1 baris = 1 poin)
                  </label>
                  <textarea
                    rows={4}
                    value={editingTrip.highlights.join('\n')}
                    onChange={(e) =>
                      setEditingTrip({
                        ...editingTrip,
                        highlights: linesToArray(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0f6b49]">
                    Termasuk (1 baris = 1 poin)
                  </label>
                  <textarea
                    rows={4}
                    value={editingTrip.includes.join('\n')}
                    onChange={(e) =>
                      setEditingTrip({
                        ...editingTrip,
                        includes: linesToArray(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#8c3a3a]">
                    Tidak Termasuk (1 baris = 1)
                  </label>
                  <textarea
                    rows={4}
                    value={editingTrip.excludes.join('\n')}
                    onChange={(e) =>
                      setEditingTrip({
                        ...editingTrip,
                        excludes: linesToArray(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              {/* Dynamic Itinerary Editor */}
              <div className="space-y-2 rounded-xl border border-[#e0eeec] bg-[#f8fbfa] p-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#062844]">
                    {isId ? 'Rencana Perjalanan (Itinerary)' : 'Day-by-Day Itinerary'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const nextDay = editingTrip.itinerary.length + 1;
                      setEditingTrip({
                        ...editingTrip,
                        itinerary: [
                          ...editingTrip.itinerary,
                          {
                            day: nextDay,
                            title: emptyLocalized(`Hari ${nextDay}`),
                            description: emptyLocalized(''),
                          },
                        ],
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#0a7e8c] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0a7e8c] hover:bg-[#e6f3f5]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    {isId ? 'Tambah Hari' : 'Add Day'}
                  </button>
                </div>
                {editingTrip.itinerary.map((day, idx) => (
                  <div
                    key={idx}
                    className="space-y-1.5 rounded-lg border border-[#e0eeec] bg-white p-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-semibold text-[#0a7e8c]">
                        {isId ? `Hari ${idx + 1}` : `Day ${idx + 1}`}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingTrip({
                            ...editingTrip,
                            itinerary: editingTrip.itinerary
                              .filter((_, j) => j !== idx)
                              .map((d, j) => ({ ...d, day: j + 1 })),
                          })
                        }
                        aria-label={`Remove day ${idx + 1}`}
                        className="rounded p-1 text-[#4a6572] hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      <input
                        type="text"
                        placeholder="Judul (ID)"
                        value={day.title.id}
                        onChange={(e) =>
                          setEditingTrip({
                            ...editingTrip,
                            itinerary: editingTrip.itinerary.map((d, j) =>
                              j === idx ? { ...d, title: { ...d.title, id: e.target.value } } : d
                            ),
                          })
                        }
                        className="rounded border border-[#c3d9d5] px-2 py-1 text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Title (EN)"
                        value={day.title.en}
                        onChange={(e) =>
                          setEditingTrip({
                            ...editingTrip,
                            itinerary: editingTrip.itinerary.map((d, j) =>
                              j === idx ? { ...d, title: { ...d.title, en: e.target.value } } : d
                            ),
                          })
                        }
                        className="rounded border border-[#c3d9d5] px-2 py-1 text-xs"
                      />
                      <textarea
                        rows={2}
                        placeholder="Deskripsi (ID)"
                        value={day.description.id}
                        onChange={(e) =>
                          setEditingTrip({
                            ...editingTrip,
                            itinerary: editingTrip.itinerary.map((d, j) =>
                              j === idx
                                ? { ...d, description: { ...d.description, id: e.target.value } }
                                : d
                            ),
                          })
                        }
                        className="rounded border border-[#c3d9d5] px-2 py-1 text-xs"
                      />
                      <textarea
                        rows={2}
                        placeholder="Description (EN)"
                        value={day.description.en}
                        onChange={(e) =>
                          setEditingTrip({
                            ...editingTrip,
                            itinerary: editingTrip.itinerary.map((d, j) =>
                              j === idx
                                ? { ...d, description: { ...d.description, en: e.target.value } }
                                : d
                            ),
                          })
                        }
                        className="rounded border border-[#c3d9d5] px-2 py-1 text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#062844]">Unggah Foto</label>
                <div className="mt-2 flex items-center gap-4">
                  <div className="h-16 w-24 overflow-hidden rounded-lg border border-[#d4e5e2]">
                    <ResilientImage
                      src={editingTrip.imageUrl}
                      alt="Trip preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#0a7e8c] px-4 py-2 text-xs font-semibold text-[#0a7e8c] hover:bg-[#e0f2f4]">
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    {uploading ? 'Uploading...' : 'Upload Image'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) =>
                        handleImageUpload(e.target.files?.[0], (url) =>
                          setEditingTrip((prev) =>
                            prev ? { ...prev, imageUrl: url, routeStyle: 'photo' } : prev
                          )
                        )
                      }
                    />
                  </label>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#d4e5e2] px-6 py-4">
              <button
                type="button"
                onClick={() => setEditingTrip(null)}
                className="rounded-lg border border-[#c3d9d5] px-4 py-2 text-sm font-medium text-[#365160]"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#14845b] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0f6b49]"
              >
                {isId ? 'Simpan Trip' : 'Save Trip'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Akomodasi Edit/Add Modal */}
      {editingHomestay && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#041b30]/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveHomestay}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#d4e5e2] px-6 py-4">
              <h3 className="font-display text-xl font-semibold text-[#062844]">
                {isNewHomestay
                  ? isId ? 'Tambah Akomodasi' : 'Add Accommodation'
                  : isId ? 'Edit Akomodasi' : 'Edit Accommodation'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingHomestay(null)}
                aria-label="Close"
                className="rounded-full p-1.5 text-[#4a6572] hover:bg-[#edf5f4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 overflow-y-auto p-5 sm:p-6">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Nama (ID)</label>
                  <input
                    required
                    type="text"
                    value={editingHomestay.title.id}
                    onChange={(e) =>
                      setEditingHomestay({
                        ...editingHomestay,
                        title: { ...editingHomestay.title, id: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Name (EN)</label>
                  <input
                    type="text"
                    value={editingHomestay.title.en}
                    onChange={(e) =>
                      setEditingHomestay({
                        ...editingHomestay,
                        title: { ...editingHomestay.title, en: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Tipe (ID)</label>
                  <input
                    type="text"
                    value={editingHomestay.typeLabel.id}
                    onChange={(e) =>
                      setEditingHomestay({
                        ...editingHomestay,
                        typeLabel: { ...editingHomestay.typeLabel, id: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Type (EN)</label>
                  <input
                    type="text"
                    value={editingHomestay.typeLabel.en}
                    onChange={(e) =>
                      setEditingHomestay({
                        ...editingHomestay,
                        typeLabel: { ...editingHomestay.typeLabel, en: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Pulau</label>
                  <input
                    type="text"
                    value={editingHomestay.island}
                    onChange={(e) =>
                      setEditingHomestay({ ...editingHomestay, island: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#062844]">
                      Tarif / Malam (IDR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editingHomestay.pricePerNightIdr}
                      onChange={(e) =>
                        setEditingHomestay({
                          ...editingHomestay,
                          pricePerNightIdr: Number(e.target.value),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#062844]">Kapasitas</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={editingHomestay.capacity}
                      onChange={(e) =>
                        setEditingHomestay({
                          ...editingHomestay,
                          capacity: Number(e.target.value),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#062844]">
                <input
                  type="checkbox"
                  checked={editingHomestay.mealsIncluded}
                  onChange={(e) =>
                    setEditingHomestay({
                      ...editingHomestay,
                      mealsIncluded: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-[#14845b]"
                />
                {isId ? 'Termasuk makan 3× sehari' : 'Includes 3 daily meals'}
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Ringkasan (ID)</label>
                  <textarea
                    rows={2}
                    value={editingHomestay.summary.id}
                    onChange={(e) =>
                      setEditingHomestay({
                        ...editingHomestay,
                        summary: { ...editingHomestay.summary, id: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Summary (EN)</label>
                  <textarea
                    rows={2}
                    value={editingHomestay.summary.en}
                    onChange={(e) =>
                      setEditingHomestay({
                        ...editingHomestay,
                        summary: { ...editingHomestay.summary, en: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#062844]">
                  {isId ? 'Daftar Fasilitas (1 baris = 1 fasilitas)' : 'Amenities (1 line per item)'}
                </label>
                <textarea
                  rows={4}
                  value={editingHomestay.amenities.join('\n')}
                  onChange={(e) =>
                    setEditingHomestay({
                      ...editingHomestay,
                      amenities: linesToArray(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#062844]">Unggah Foto</label>
                <div className="mt-2 flex items-center gap-4">
                  <div className="h-16 w-24 overflow-hidden rounded-lg border border-[#d4e5e2]">
                    <ResilientImage
                      src={editingHomestay.imageUrl}
                      alt="Accommodation preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#0a7e8c] px-4 py-2 text-xs font-semibold text-[#0a7e8c] hover:bg-[#e0f2f4]">
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    {uploading ? 'Uploading...' : 'Upload Image'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) =>
                        handleImageUpload(e.target.files?.[0], (url) =>
                          setEditingHomestay((prev) => (prev ? { ...prev, imageUrl: url } : prev))
                        )
                      }
                    />
                  </label>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#d4e5e2] px-6 py-4">
              <button
                type="button"
                onClick={() => setEditingHomestay(null)}
                className="rounded-lg border border-[#c3d9d5] px-4 py-2 text-sm font-medium text-[#365160]"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#14845b] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0f6b49]"
              >
                {isId ? 'Simpan Akomodasi' : 'Save Accommodation'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Snorkeling & Diving Edit/Add Modal */}
      {editingDive && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#041b30]/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveDive}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#d4e5e2] px-6 py-4">
              <h3 className="font-display text-xl font-semibold text-[#062844]">
                {isNewDive
                  ? isId ? 'Tambah Snorkeling & Diving' : 'Add Snorkeling & Diving'
                  : isId ? 'Edit Snorkeling & Diving' : 'Edit Snorkeling & Diving'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingDive(null)}
                aria-label="Close"
                className="rounded-full p-1.5 text-[#4a6572] hover:bg-[#edf5f4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 overflow-y-auto p-5 sm:p-6">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Judul (ID)</label>
                  <input
                    required
                    type="text"
                    value={editingDive.title.id}
                    onChange={(e) =>
                      setEditingDive({
                        ...editingDive,
                        title: { ...editingDive.title, id: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Title (EN)</label>
                  <input
                    type="text"
                    value={editingDive.title.en}
                    onChange={(e) =>
                      setEditingDive({
                        ...editingDive,
                        title: { ...editingDive.title, en: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Lokasi / Spot</label>
                  <input
                    type="text"
                    value={editingDive.site}
                    onChange={(e) =>
                      setEditingDive({ ...editingDive, site: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Level</label>
                  <input
                    type="text"
                    value={editingDive.level}
                    onChange={(e) =>
                      setEditingDive({ ...editingDive, level: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Harga (IDR)</label>
                  <input
                    type="number"
                    min={0}
                    value={editingDive.priceIdr}
                    onChange={(e) =>
                      setEditingDive({ ...editingDive, priceIdr: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#062844]">Jml. Selam</label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={editingDive.divesCount}
                      onChange={(e) =>
                        setEditingDive({ ...editingDive, divesCount: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#062844]">Kedalaman (m)</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={editingDive.maxDepthMeters}
                      onChange={(e) =>
                        setEditingDive({ ...editingDive, maxDepthMeters: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#062844]">
                <input
                  type="checkbox"
                  checked={editingDive.gearIncluded}
                  onChange={(e) =>
                    setEditingDive({ ...editingDive, gearIncluded: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#0a7e8c]"
                />
                {isId ? 'Termasuk sewa alat snorkeling / diving' : 'Includes rental gear'}
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Ringkasan (ID)</label>
                  <textarea
                    rows={2}
                    value={editingDive.summary.id}
                    onChange={(e) =>
                      setEditingDive({
                        ...editingDive,
                        summary: { ...editingDive.summary, id: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#062844]">Summary (EN)</label>
                  <textarea
                    rows={2}
                    value={editingDive.summary.en}
                    onChange={(e) =>
                      setEditingDive({
                        ...editingDive,
                        summary: { ...editingDive.summary, en: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#062844]">
                  {isId ? 'Sorotan & Aktivitas (1 baris = 1 poin)' : 'Highlights & Facilities (1 line per item)'}
                </label>
                <textarea
                  rows={4}
                  value={editingDive.highlights.join('\n')}
                  onChange={(e) =>
                    setEditingDive({
                      ...editingDive,
                      highlights: linesToArray(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[#c3d9d5] px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#062844]">Unggah Foto</label>
                <div className="mt-2 flex items-center gap-4">
                  <div className="h-16 w-24 overflow-hidden rounded-lg border border-[#d4e5e2]">
                    <ResilientImage
                      src={editingDive.imageUrl}
                      alt="Snorkeling and diving preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#0a7e8c] px-4 py-2 text-xs font-semibold text-[#0a7e8c] hover:bg-[#e0f2f4]">
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    {uploading ? 'Uploading...' : 'Upload Image'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) =>
                        handleImageUpload(e.target.files?.[0], (url) =>
                          setEditingDive((prev) => (prev ? { ...prev, imageUrl: url } : prev))
                        )
                      }
                    />
                  </label>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#d4e5e2] px-6 py-4">
              <button
                type="button"
                onClick={() => setEditingDive(null)}
                className="rounded-lg border border-[#c3d9d5] px-4 py-2 text-sm font-medium text-[#365160]"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#14845b] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0f6b49]"
              >
                {isId ? 'Simpan Snorkeling & Diving' : 'Save Snorkeling & Diving'}
              </button>
            </div>
          </form>
        </div>
      )}

      <AdminBookingEditModal
        open={bookingModalOpen}
        mode="admin"
        booking={editingBooking}
        catalog={catalog}
        mitras={mitras}
        saving={savingBooking}
        error={bookingModalError}
        onClose={() => {
          setBookingModalOpen(false);
          setEditingBooking(null);
        }}
        onSave={handleSaveBookingAdmin}
      />

      {token && (
        <PrivateDocModal
          open={Boolean(docPreview)}
          filename={docPreview?.filename ?? null}
          title={docPreview?.title ?? ''}
          originalName={docPreview?.originalName}
          token={token}
          onClose={() => setDocPreview(null)}
        />
      )}
    </main>
  );
}
