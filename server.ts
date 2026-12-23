import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import dotenv from 'dotenv';
import {
  SEED_ABOUT,
  SEED_BOOKINGS,
  SEED_CATALOG,
  SEED_UPDATES,
  SEED_YOUTUBE,
} from './src/data/seedData';
import type {
  AboutPillar,
  AboutSettings,
  AdminNotification,
  AuthRole,
  Booking,
  BookingStatus,
  CatalogData,
  DivingPackage,
  Homestay,
  ItemCategory,
  Language,
  MitraPublic,
  PaymentType,
  PopupPromo,
  TravelUpdateEntry,
  TripPackage,
  UpdateSection,
  UpdateSectionKey,
  YouTubeSettings,
} from './src/types';
import {
  calculateBookingTotal,
  calculateCommission,
  generateBookingCode,
  isSafeUrl,
  validateBookingInput,
} from './src/utils/booking';
import {
  deriveChannelHandle,
  extractYouTubeVideoId,
  sanitizeYouTubeChannelUrl,
} from './src/utils/youtube';

dotenv.config();

interface PasswordCredential {
  salt: string;
  hash: string;
}

interface MitraAccount extends MitraPublic {
  credential: PasswordCredential;
}

interface StoreSchema {
  catalog: CatalogData;
  bookings: Booking[];
  adminCredential: PasswordCredential | null;
  mitras: MitraAccount[];
  notifications: AdminNotification[];
}

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'public', 'uploads');
const PRIVATE_UPLOADS_DIR = path.resolve(DATA_DIR, 'private_uploads');

// Ensure directories exist on startup
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(PRIVATE_UPLOADS_DIR, { recursive: true });

function cloneSeed(): StoreSchema {
  return {
    catalog: JSON.parse(JSON.stringify(SEED_CATALOG)) as CatalogData,
    bookings: JSON.parse(JSON.stringify(SEED_BOOKINGS)) as Booking[],
    adminCredential: null,
    mitras: [],
    notifications: [],
  };
}

function loadStore(): StoreSchema {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      const initial = cloneSeed();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreSchema>;
    const seed = cloneSeed();
    const catalog: CatalogData = parsed.catalog ?? seed.catalog;
    if (!catalog.youtube) {
      catalog.youtube = JSON.parse(JSON.stringify(SEED_YOUTUBE)) as YouTubeSettings;
    }
    if (!Array.isArray(catalog.updates) || catalog.updates.length === 0) {
      catalog.updates = JSON.parse(JSON.stringify(SEED_UPDATES)) as UpdateSection[];
    }
    if (!catalog.about) {
      catalog.about = JSON.parse(JSON.stringify(SEED_ABOUT)) as AboutSettings;
    }
    return {
      catalog,
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : seed.bookings,
      adminCredential: parsed.adminCredential ?? null,
      mitras: Array.isArray(parsed.mitras) ? parsed.mitras : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
    };
  } catch (err) {
    console.error('[store] failed to load store.json, starting from seed:', err);
    return cloneSeed();
  }
}

let store: StoreSchema = loadStore();

function persistStore(): void {
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

// Scrypt password hashing & verification
function hashPassword(password: string): PasswordCredential {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, cred: PasswordCredential): boolean {
  const computed = crypto.scryptSync(password, cred.salt, 64);
  const storedBuf = Buffer.from(cred.hash, 'hex');
  if (computed.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(computed, storedBuf);
}

function toPublicMitra(account: MitraAccount): MitraPublic {
  const { credential: _cred, ...pub } = account;
  return pub;
}

function getConfiguredEnvPassword(): string | null {
  const raw = process.env.ADMIN_PASSWORD;
  if (!raw) return null;
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed === '""' ||
    trimmed === "''" ||
    /^MY_/i.test(trimmed)
  ) {
    return null;
  }
  return trimmed;
}

function verifyEnvPassword(candidate: string): boolean {
  const envPass = getConfiguredEnvPassword();
  if (!envPass) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(envPass);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// Ephemeral in-memory session tokens (role-aware: admin | mitra)
interface SessionRecord {
  role: AuthRole;
  userId?: string;
  expiresAt: number;
}
const activeSessions = new Map<string, SessionRecord>();
const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours

interface AuthenticatedRequest extends Request {
  session?: SessionRecord;
  mitraAccount?: MitraAccount;
}

function createSessionToken(role: AuthRole = 'admin', userId?: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, { role, userId, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

function revokeMitraSessions(mitraId: string): void {
  for (const [tok, rec] of activeSessions.entries()) {
    if (rec.role === 'mitra' && rec.userId === mitraId) {
      activeSessions.delete(tok);
    }
  }
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function resolveSession(req: Request): SessionRecord | null {
  const token = getBearerToken(req);
  if (!token) return null;
  const session = activeSessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    activeSessions.delete(token);
    return null;
  }
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return session;
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const session = resolveSession(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (session.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required' });
    return;
  }
  req.session = session;
  next();
}

function requireMitra(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const session = resolveSession(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (session.role !== 'mitra' || !session.userId) {
    res.status(403).json({ error: 'Mitra access required' });
    return;
  }
  const mitra = store.mitras.find((m) => m.id === session.userId && m.active);
  if (!mitra) {
    const token = getBearerToken(req);
    if (token) activeSessions.delete(token);
    res.status(401).json({ error: 'Akun mitra tidak aktif atau telah dihapus.' });
    return;
  }
  req.session = session;
  req.mitraAccount = mitra;
  next();
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const session = resolveSession(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (session.role === 'mitra') {
    const mitra = store.mitras.find((m) => m.id === session.userId && m.active);
    if (!mitra) {
      res.status(401).json({ error: 'Akun mitra tidak aktif atau telah dihapus.' });
      return;
    }
    req.mitraAccount = mitra;
  }
  req.session = session;
  next();
}

// Magic byte validation for uploaded images
function detectImageExtension(buffer: Buffer): { ext: string; mime: string } | null {
  if (buffer.length < 12) return null;
  // PNG
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // JPEG
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // WebP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

// Magic byte validation for private booking documents (PNG, JPEG, WebP, or PDF)
function detectDocumentFormat(buffer: Buffer): { ext: string; mime: string } | null {
  const img = detectImageExtension(buffer);
  if (img) return img;
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { ext: 'pdf', mime: 'application/pdf' };
  }
  return null;
}

const MAX_DOC_BYTES = 5 * 1024 * 1024; // 5 MB per document
const SAFE_PRIVATE_FILENAME_RE = /^[a-f0-9-]+\.(png|jpg|webp|pdf)$/i;

interface SavedDocument {
  file: string;
  name: string;
  mime: string;
}

function savePrivateDocument(dataUrl: unknown, rawName: unknown): SavedDocument | { error: string } {
  if (typeof dataUrl !== 'string' || !dataUrl.trim()) {
    return { error: 'Dokumen wajib diunggah.' };
  }
  const match = /^data:(image\/(png|jpeg|jpg|webp)|application\/pdf);base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) {
    return { error: 'Format dokumen harus PNG, JPG, WebP, atau PDF.' };
  }
  const buffer = Buffer.from(match[3], 'base64');
  if (buffer.length === 0) {
    return { error: 'File dokumen kosong.' };
  }
  if (buffer.length > MAX_DOC_BYTES) {
    return { error: 'Ukuran dokumen maksimal 5 MB per file.' };
  }
  const detected = detectDocumentFormat(buffer);
  if (!detected) {
    return { error: 'Isi file bukan gambar PNG/JPG/WebP atau PDF yang valid.' };
  }
  const filename = `${crypto.randomUUID()}.${detected.ext}`;
  const resolvedPath = path.resolve(PRIVATE_UPLOADS_DIR, filename);
  if (!resolvedPath.startsWith(PRIVATE_UPLOADS_DIR + path.sep)) {
    return { error: 'Nama file tidak valid.' };
  }
  fs.writeFileSync(resolvedPath, buffer);
  const cleanName =
    typeof rawName === 'string' && rawName.trim()
      ? path.basename(rawName.trim()).replace(/[^\w.\- ()]/g, '').slice(0, 80)
      : `dokumen.${detected.ext}`;
  return { file: filename, name: cleanName || `dokumen.${detected.ext}`, mime: detected.mime };
}

function removePrivateFileSafe(filename?: string): void {
  if (!filename || !SAFE_PRIVATE_FILENAME_RE.test(filename)) return;
  const resolvedPath = path.resolve(PRIVATE_UPLOADS_DIR, filename);
  if (!resolvedPath.startsWith(PRIVATE_UPLOADS_DIR + path.sep)) return;
  try {
    if (fs.existsSync(resolvedPath)) fs.unlinkSync(resolvedPath);
  } catch (err) {
    console.error('[private_uploads] failed to delete file:', filename, err);
  }
}

function resolveCatalogItem(
  category: ItemCategory,
  itemId: string,
  requestedNights: number,
  guests: number,
  applyPromo: boolean
): { unitPriceIdr: number; itemTitle: string; resolvedNights: number; discountPercent: number } | null {
  let resolvedNights = Math.max(1, Math.min(30, Math.floor(requestedNights || 1)));
  let discountPercent = 0;

  if (category === 'trip') {
    const trip = store.catalog.trips.find((t) => t.id === itemId);
    if (!trip) return null;
    resolvedNights = trip.nights;
    if (
      applyPromo &&
      store.catalog.promo.enabled &&
      store.catalog.promo.tripId === trip.id &&
      guests >= 2
    ) {
      discountPercent = store.catalog.promo.discountPercent;
    }
    return { unitPriceIdr: trip.priceIdr, itemTitle: trip.title.id || trip.title.en, resolvedNights, discountPercent };
  }
  if (category === 'homestay') {
    const stay = store.catalog.homestays.find((h) => h.id === itemId);
    if (!stay) return null;
    return {
      unitPriceIdr: stay.pricePerNightIdr,
      itemTitle: stay.title.id || stay.title.en,
      resolvedNights,
      discountPercent: 0,
    };
  }
  const dive = store.catalog.diving.find((d) => d.id === itemId);
  if (!dive) return null;
  return {
    unitPriceIdr: dive.priceIdr,
    itemTitle: dive.title.id || dive.title.en,
    resolvedNights: 1,
    discountPercent: 0,
  };
}

function sanitizeImageUrl(rawUrl: unknown, fallback: string): string {
  if (typeof rawUrl === 'string' && isSafeUrl(rawUrl)) {
    return rawUrl.trim();
  }
  return fallback;
}

function sanitizeLocalized(raw: unknown, fallback: string) {
  if (typeof raw === 'string') {
    const clean = raw.trim() || fallback;
    return { id: clean, en: clean, de: clean, ja: clean };
  }
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const idVal = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : fallback;
  return {
    id: idVal,
    en: typeof obj.en === 'string' && obj.en.trim() ? obj.en.trim() : idVal,
    de: typeof obj.de === 'string' && obj.de.trim() ? obj.de.trim() : idVal,
    ja: typeof obj.ja === 'string' && obj.ja.trim() ? obj.ja.trim() : idVal,
  };
}

function sanitizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
    .slice(0, 20);
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '18mb' }));
app.use((err: { type?: string; status?: number }, _req: Request, res: Response, next: NextFunction) => {
  if (err?.type === 'entity.too.large') {
    res.status(413).json({ error: 'Ukuran total file terlalu besar. Maksimal 5 MB per dokumen.' });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid JSON payload' });
    return;
  }
  next(err);
});

// Serve uploaded images safely
app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');
    },
  })
);

// Public Catalog
app.get('/api/catalog', (_req, res) => {
  res.json(store.catalog);
});

// Public Online Booking Creation (computes authoritative price server-side, requires KTP/Visa & transfer proof)
app.post('/api/bookings', (req, res) => {
  const savedFiles: string[] = [];
  try {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const category = body.category as ItemCategory;
    if (!['trip', 'homestay', 'diving'].includes(category)) {
      res.status(400).json({ error: 'Invalid booking category' });
      return;
    }

    const itemId = typeof body.itemId === 'string' ? body.itemId.trim() : '';
    const guests = Number(body.guests);
    const nights = Number(body.nights || 1);
    const guestName = typeof body.guestName === 'string' ? body.guestName.trim().slice(0, 120) : '';
    const email = typeof body.email === 'string' ? body.email.trim().slice(0, 120) : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : '';
    const nationality =
      typeof body.nationality === 'string' ? body.nationality.trim().slice(0, 80) : '';
    const checkInDate = typeof body.checkInDate === 'string' ? body.checkInDate.trim() : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 1000) : '';
    const applyPromo = Boolean(body.applyPromo);
    const paymentType: PaymentType = body.paymentType === 'dp' ? 'dp' : 'full';
    const langCandidate = body.language;
    const language: Language =
      langCandidate === 'en' || langCandidate === 'de' || langCandidate === 'ja'
        ? langCandidate
        : 'id';

    const hasIdDocument = typeof body.idDocumentDataUrl === 'string' && body.idDocumentDataUrl.trim().length > 0;
    const hasTransferProof =
      typeof body.transferProofDataUrl === 'string' && body.transferProofDataUrl.trim().length > 0;

    // Use UTC-1 day floor so travelers in eastern/western timezones (e.g. Papua UTC+9) can book same-day trips
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const minDateIso = yesterday.toISOString().slice(0, 10);
    const validation = validateBookingInput(
      {
        guestName,
        email,
        phone,
        nationality,
        requireNationality: true,
        checkInDate,
        guests,
        nights,
        category,
        hasIdDocument,
        hasTransferProof,
        requireDocuments: true,
      },
      minDateIso
    );
    if (!validation.valid) {
      res.status(400).json({ error: 'Lengkapi semua data wajib termasuk KTP/Visa dan bukti transfer.', errors: validation.errors });
      return;
    }

    const resolvedItem = resolveCatalogItem(category, itemId, nights, guests, applyPromo);
    if (!resolvedItem) {
      res.status(404).json({ error: 'Selected package not found' });
      return;
    }

    const savedIdDoc = savePrivateDocument(body.idDocumentDataUrl, body.idDocumentName);
    if ('error' in savedIdDoc) {
      res.status(400).json({ error: `KTP/Visa: ${savedIdDoc.error}`, errors: { idDocument: 'id_document_required' } });
      return;
    }
    savedFiles.push(savedIdDoc.file);

    const savedTransfer = savePrivateDocument(body.transferProofDataUrl, body.transferProofName);
    if ('error' in savedTransfer) {
      savedFiles.forEach(removePrivateFileSafe);
      res.status(400).json({
        error: `Bukti Transfer: ${savedTransfer.error}`,
        errors: { transferProof: 'transfer_proof_required' },
      });
      return;
    }
    savedFiles.push(savedTransfer.file);

    const { totalIdr, totalUsd } = calculateBookingTotal({
      unitPriceIdr: resolvedItem.unitPriceIdr,
      category,
      guests,
      nights: resolvedItem.resolvedNights,
      discountPercent: resolvedItem.discountPercent,
    });

    const rawPaid = Number(body.paidAmountIdr);
    const paidAmountIdr =
      paymentType === 'full'
        ? totalIdr
        : Number.isFinite(rawPaid) && rawPaid > 0
          ? Math.min(totalIdr, Math.round(rawPaid))
          : Math.round(totalIdr * 0.3);

    const newBooking: Booking = {
      id: `bk-${crypto.randomUUID()}`,
      code: generateBookingCode(new Date(), crypto.randomInt(1000, 9999)),
      category,
      itemId,
      itemTitle: resolvedItem.itemTitle,
      guestName,
      email,
      phone,
      nationality,
      checkInDate,
      guests: Math.floor(guests),
      nights: resolvedItem.resolvedNights,
      totalIdr,
      totalUsd,
      notes,
      status: 'pending',
      language,
      createdAt: new Date().toISOString(),
      paymentType,
      paidAmountIdr,
      idDocumentFile: savedIdDoc.file,
      idDocumentName: savedIdDoc.name,
      idDocumentMime: savedIdDoc.mime,
      transferProofFile: savedTransfer.file,
      transferProofName: savedTransfer.name,
      transferProofMime: savedTransfer.mime,
    };

    store.bookings.unshift(newBooking);
    persistStore();

    // Return confirmation receipt without exposing internal file paths
    res.status(201).json({
      id: newBooking.id,
      code: newBooking.code,
      category: newBooking.category,
      itemId: newBooking.itemId,
      itemTitle: newBooking.itemTitle,
      guestName: newBooking.guestName,
      email: newBooking.email,
      phone: newBooking.phone,
      nationality: newBooking.nationality,
      checkInDate: newBooking.checkInDate,
      guests: newBooking.guests,
      nights: newBooking.nights,
      totalIdr: newBooking.totalIdr,
      totalUsd: newBooking.totalUsd,
      notes: newBooking.notes,
      status: newBooking.status,
      language: newBooking.language,
      createdAt: newBooking.createdAt,
      paymentType: newBooking.paymentType,
      paidAmountIdr: newBooking.paidAmountIdr,
      idDocumentName: newBooking.idDocumentName,
      transferProofName: newBooking.transferProofName,
    });
  } catch (err) {
    savedFiles.forEach(removePrivateFileSafe);
    console.error('[bookings] error creating booking:', err);
    res.status(500).json({ error: 'Unable to save booking' });
  }
});

// Authenticated private document download/preview (Admin OR owning Mitra only)
app.get('/api/files/:filename', requireAuth, (req: AuthenticatedRequest, res) => {
  const filename = String(req.params.filename || '');
  if (!SAFE_PRIVATE_FILENAME_RE.test(filename)) {
    res.status(400).json({ error: 'Invalid filename' });
    return;
  }

  // Ownership check: Mitra may only access documents attached to their own bookings
  if (req.session?.role === 'mitra') {
    const owned = store.bookings.some(
      (b) =>
        b.mitraId === req.mitraAccount?.id &&
        (b.idDocumentFile === filename || b.transferProofFile === filename)
    );
    if (!owned) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
  }

  const resolvedPath = path.resolve(PRIVATE_UPLOADS_DIR, filename);
  if (!resolvedPath.startsWith(PRIVATE_UPLOADS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
    res.status(404).json({ error: 'File not found' });
    return;
  }

  const ext = path.extname(filename).toLowerCase();
  const mime =
    ext === '.pdf'
      ? 'application/pdf'
      : ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/jpeg';

  res.setHeader('Content-Type', mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  fs.createReadStream(resolvedPath).pipe(res);
});

// Admin Auth Status
app.get('/api/admin/status', (_req, res) => {
  const envManaged = Boolean(getConfiguredEnvPassword());
  const hasPassword = envManaged || Boolean(store.adminCredential);
  res.json({
    envManaged,
    hasPassword,
    needsSetup: !hasPassword,
  });
});

// One-time Admin First-Run Setup (locked once claimed or env configured)
app.post('/api/admin/setup', (req, res) => {
  const envManaged = Boolean(getConfiguredEnvPassword());
  if (envManaged || store.adminCredential) {
    res.status(403).json({ error: 'Admin password is already configured' });
    return;
  }
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters' });
    return;
  }
  store.adminCredential = hashPassword(password);
  persistStore();
  const token = createSessionToken();
  res.status(201).json({ token });
});

// Admin Login
app.post('/api/admin/login', (req, res) => {
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const envManaged = Boolean(getConfiguredEnvPassword());

  if (!envManaged && !store.adminCredential) {
    res.status(409).json({ error: 'Admin password not initialized yet' });
    return;
  }

  const valid = envManaged
    ? verifyEnvPassword(password)
    : store.adminCredential
      ? verifyPassword(password, store.adminCredential)
      : false;

  if (!valid) {
    res.status(401).json({ error: 'Invalid admin password' });
    return;
  }

  const token = createSessionToken();
  res.json({ token });
});

app.post('/api/admin/logout', (req, res) => {
  const token = getBearerToken(req);
  if (token) activeSessions.delete(token);
  res.json({ ok: true });
});

// Admin Image Upload (validates magic bytes, size cap, path traversal safe)
app.post('/api/upload', requireAdmin, (req, res) => {
  try {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only PNG, JPEG, or WebP images are supported' });
      return;
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 4 * 1024 * 1024) {
      res.status(413).json({ error: 'Image size must be 4 MB or smaller' });
      return;
    }

    const detected = detectImageExtension(buffer);
    if (!detected) {
      res.status(400).json({ error: 'Uploaded file is not a valid PNG, JPEG, or WebP image' });
      return;
    }

    const filename = `${crypto.randomUUID()}.${detected.ext}`;
    const resolvedPath = path.resolve(UPLOADS_DIR, filename);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path' });
      return;
    }

    fs.writeFileSync(resolvedPath, buffer);
    res.status(201).json({ url: `/uploads/${filename}` });
  } catch (err) {
    console.error('[upload] error saving image:', err);
    res.status(500).json({ error: 'Failed to store uploaded image' });
  }
});

// Mitra Auth Routes
app.post('/api/mitra/login', (req, res) => {
  const identifier = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!identifier || !password) {
    res.status(400).json({ error: 'Username/email dan kata sandi wajib diisi.' });
    return;
  }
  const account = store.mitras.find(
    (m) => m.username.toLowerCase() === identifier || m.email.toLowerCase() === identifier
  );
  if (!account || !verifyPassword(password, account.credential)) {
    res.status(401).json({ error: 'Username/email atau kata sandi mitra salah.' });
    return;
  }
  if (!account.active) {
    res.status(403).json({ error: 'Akun mitra ini sedang dinonaktifkan oleh admin.' });
    return;
  }
  const token = createSessionToken('mitra', account.id);
  res.json({ token, role: 'mitra', mitra: toPublicMitra(account) });
});

app.get('/api/mitra/me', requireMitra, (req: AuthenticatedRequest, res) => {
  res.json(toPublicMitra(req.mitraAccount!));
});

app.post('/api/mitra/logout', (req, res) => {
  const token = getBearerToken(req);
  if (token) activeSessions.delete(token);
  res.json({ ok: true });
});

// Mitra Bookings CRUD (strict ownership enforced)
app.get('/api/mitra/bookings', requireMitra, (req: AuthenticatedRequest, res) => {
  const mine = store.bookings.filter((b) => b.mitraId === req.mitraAccount!.id);
  res.json(mine);
});

app.post('/api/mitra/bookings', requireMitra, (req: AuthenticatedRequest, res) => {
  const savedFiles: string[] = [];
  try {
    const mitra = req.mitraAccount!;
    const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const category = b.category as ItemCategory;
    if (!['trip', 'homestay', 'diving'].includes(category)) {
      res.status(400).json({ error: 'Kategori paket tidak valid.' });
      return;
    }
    const itemId = typeof b.itemId === 'string' ? b.itemId.trim() : '';
    const guests = Math.max(1, Math.min(30, Math.floor(Number(b.guests || 1))));
    const nights = Math.max(1, Math.min(30, Math.floor(Number(b.nights || 1))));
    const guestName = typeof b.guestName === 'string' ? b.guestName.trim().slice(0, 120) : '';
    const email = typeof b.email === 'string' ? b.email.trim().slice(0, 120) : '';
    const phone = typeof b.phone === 'string' ? b.phone.trim().slice(0, 40) : '';
    const nationality = typeof b.nationality === 'string' ? b.nationality.trim().slice(0, 80) : '';
    const checkInDate = typeof b.checkInDate === 'string' ? b.checkInDate.trim() : '';
    const notes = typeof b.notes === 'string' ? b.notes.trim().slice(0, 1000) : '';
    const paymentType: PaymentType = b.paymentType === 'dp' ? 'dp' : 'full';

    const hasIdDocument = typeof b.idDocumentDataUrl === 'string' && b.idDocumentDataUrl.trim().length > 0;
    const hasTransferProof = typeof b.transferProofDataUrl === 'string' && b.transferProofDataUrl.trim().length > 0;
    const validation = validateBookingInput({
      guestName,
      email,
      phone,
      nationality,
      requireNationality: true,
      checkInDate,
      guests,
      nights,
      category,
      hasIdDocument,
      hasTransferProof,
      requireDocuments: true,
    });
    if (!validation.valid) {
      res.status(400).json({
        error: 'Lengkapi semua data tamu wajib termasuk KTP/Visa dan bukti transfer.',
        errors: validation.errors,
      });
      return;
    }

    const resolvedItem = resolveCatalogItem(category, itemId, nights, guests, false);
    if (!resolvedItem) {
      res.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }

    const savedIdDoc = savePrivateDocument(b.idDocumentDataUrl, b.idDocumentName);
    if ('error' in savedIdDoc) {
      res.status(400).json({ error: `KTP/Visa: ${savedIdDoc.error}` });
      return;
    }
    savedFiles.push(savedIdDoc.file);

    const savedTransfer = savePrivateDocument(b.transferProofDataUrl, b.transferProofName);
    if ('error' in savedTransfer) {
      savedFiles.forEach(removePrivateFileSafe);
      res.status(400).json({ error: `Bukti Transfer: ${savedTransfer.error}` });
      return;
    }
    savedFiles.push(savedTransfer.file);

    const { totalIdr, totalUsd } = calculateBookingTotal({
      unitPriceIdr: resolvedItem.unitPriceIdr,
      category,
      guests,
      nights: resolvedItem.resolvedNights,
      discountPercent: 0,
    });
    const rawPaid = Number(b.paidAmountIdr);
    const paidAmountIdr =
      paymentType === 'full'
        ? totalIdr
        : Number.isFinite(rawPaid) && rawPaid > 0
          ? Math.min(totalIdr, Math.round(rawPaid))
          : Math.round(totalIdr * 0.3);

    const feePerPaxIdr = Math.max(0, Math.round(mitra.feePerPaxIdr));
    const commissionTotalIdr = calculateCommission(feePerPaxIdr, guests);

    const newBooking: Booking = {
      id: `bk-${crypto.randomUUID()}`,
      code: generateBookingCode(new Date(), crypto.randomInt(1000, 9999)),
      category,
      itemId,
      itemTitle: resolvedItem.itemTitle,
      guestName,
      email,
      phone,
      nationality,
      checkInDate,
      guests,
      nights: resolvedItem.resolvedNights,
      totalIdr,
      totalUsd,
      notes,
      status: 'pending',
      language: 'id',
      createdAt: new Date().toISOString(),
      paymentType,
      paidAmountIdr,
      idDocumentFile: savedIdDoc.file,
      idDocumentName: savedIdDoc.name,
      idDocumentMime: savedIdDoc.mime,
      transferProofFile: savedTransfer.file,
      transferProofName: savedTransfer.name,
      transferProofMime: savedTransfer.mime,
      mitraId: mitra.id,
      mitraName: mitra.name,
      feePerPaxIdr,
      commissionTotalIdr,
      commissionPaid: false,
    };
    store.bookings.unshift(newBooking);
    persistStore();
    res.status(201).json(newBooking);
  } catch (err) {
    savedFiles.forEach(removePrivateFileSafe);
    console.error('[mitra/bookings] create failed:', err);
    res.status(500).json({ error: 'Gagal menyimpan booking mitra.' });
  }
});

app.put('/api/mitra/bookings/:id', requireMitra, (req: AuthenticatedRequest, res) => {
  const savedFiles: string[] = [];
  try {
    const mitra = req.mitraAccount!;
    const { id } = req.params;
    const idx = store.bookings.findIndex((bk) => bk.id === id && bk.mitraId === mitra.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Booking tidak ditemukan atau bukan milik Anda.' });
      return;
    }
    const existing = store.bookings[idx];
    const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const category: ItemCategory =
      b.category === 'trip' || b.category === 'homestay' || b.category === 'diving'
        ? b.category
        : existing.category;
    const itemId = typeof b.itemId === 'string' && b.itemId.trim() ? b.itemId.trim() : existing.itemId;
    const guests = Math.max(1, Math.min(30, Math.floor(Number(b.guests ?? existing.guests))));
    const nights = Math.max(1, Math.min(30, Math.floor(Number(b.nights ?? existing.nights))));
    const resolvedItem = resolveCatalogItem(category, itemId, nights, guests, false);
    if (!resolvedItem) {
      res.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }

    let idDoc = {
      file: existing.idDocumentFile,
      name: existing.idDocumentName,
      mime: existing.idDocumentMime,
    };
    let transferDoc = {
      file: existing.transferProofFile,
      name: existing.transferProofName,
      mime: existing.transferProofMime,
    };
    const oldFilesToRemove: string[] = [];

    if (typeof b.idDocumentDataUrl === 'string' && b.idDocumentDataUrl.trim()) {
      const saved = savePrivateDocument(b.idDocumentDataUrl, b.idDocumentName);
      if ('error' in saved) {
        res.status(400).json({ error: `KTP/Visa: ${saved.error}` });
        return;
      }
      savedFiles.push(saved.file);
      if (existing.idDocumentFile) oldFilesToRemove.push(existing.idDocumentFile);
      idDoc = saved;
    }
    if (typeof b.transferProofDataUrl === 'string' && b.transferProofDataUrl.trim()) {
      const saved = savePrivateDocument(b.transferProofDataUrl, b.transferProofName);
      if ('error' in saved) {
        savedFiles.forEach(removePrivateFileSafe);
        res.status(400).json({ error: `Bukti Transfer: ${saved.error}` });
        return;
      }
      savedFiles.push(saved.file);
      if (existing.transferProofFile) oldFilesToRemove.push(existing.transferProofFile);
      transferDoc = saved;
    }

    const { totalIdr, totalUsd } = calculateBookingTotal({
      unitPriceIdr: resolvedItem.unitPriceIdr,
      category,
      guests,
      nights: resolvedItem.resolvedNights,
      discountPercent: 0,
    });
    const paymentType: PaymentType =
      b.paymentType === 'dp' || b.paymentType === 'full'
        ? b.paymentType
        : existing.paymentType ?? 'full';
    const rawPaid = Number(b.paidAmountIdr ?? existing.paidAmountIdr);
    const paidAmountIdr =
      paymentType === 'full'
        ? totalIdr
        : Number.isFinite(rawPaid) && rawPaid > 0
          ? Math.min(totalIdr, Math.round(rawPaid))
          : Math.round(totalIdr * 0.3);

    const feePerPaxIdr = existing.feePerPaxIdr ?? mitra.feePerPaxIdr;
    const updated: Booking = {
      ...existing,
      category,
      itemId,
      itemTitle: resolvedItem.itemTitle,
      guestName:
        typeof b.guestName === 'string' && b.guestName.trim()
          ? b.guestName.trim().slice(0, 120)
          : existing.guestName,
      email:
        typeof b.email === 'string' && b.email.trim()
          ? b.email.trim().slice(0, 120)
          : existing.email,
      phone:
        typeof b.phone === 'string' && b.phone.trim()
          ? b.phone.trim().slice(0, 40)
          : existing.phone,
      nationality:
        typeof b.nationality === 'string'
          ? b.nationality.trim().slice(0, 80)
          : existing.nationality,
      checkInDate:
        typeof b.checkInDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.checkInDate)
          ? b.checkInDate
          : existing.checkInDate,
      guests,
      nights: resolvedItem.resolvedNights,
      totalIdr,
      totalUsd,
      notes: typeof b.notes === 'string' ? b.notes.trim().slice(0, 1000) : existing.notes,
      paymentType,
      paidAmountIdr,
      idDocumentFile: idDoc.file,
      idDocumentName: idDoc.name,
      idDocumentMime: idDoc.mime,
      transferProofFile: transferDoc.file,
      transferProofName: transferDoc.name,
      transferProofMime: transferDoc.mime,
      feePerPaxIdr,
      commissionTotalIdr: calculateCommission(feePerPaxIdr, guests),
      updatedAt: new Date().toISOString(),
    };
    store.bookings[idx] = updated;
    persistStore();
    oldFilesToRemove.forEach(removePrivateFileSafe);
    res.json(updated);
  } catch (err) {
    savedFiles.forEach(removePrivateFileSafe);
    console.error('[mitra/bookings] update failed:', err);
    res.status(500).json({ error: 'Gagal memperbarui booking.' });
  }
});

app.delete('/api/mitra/bookings/:id', requireMitra, (req: AuthenticatedRequest, res) => {
  const mitra = req.mitraAccount!;
  const { id } = req.params;
  const target = store.bookings.find((bk) => bk.id === id && bk.mitraId === mitra.id);
  if (!target) {
    res.status(404).json({ error: 'Booking tidak ditemukan atau bukan milik Anda.' });
    return;
  }
  store.bookings = store.bookings.filter((bk) => bk.id !== id);
  removePrivateFileSafe(target.idDocumentFile);
  removePrivateFileSafe(target.transferProofFile);
  persistStore();
  res.json({ ok: true });
});

// Mitra Notifications (read only notifications sent to 'all' or this Mitra)
app.get('/api/mitra/notifications', requireMitra, (req: AuthenticatedRequest, res) => {
  const mitraId = req.mitraAccount!.id;
  const visible = store.notifications
    .filter((n) => n.targetMitraId === 'all' || n.targetMitraId === mitraId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(visible);
});

app.patch('/api/mitra/notifications/:id/read', requireMitra, (req: AuthenticatedRequest, res) => {
  const mitraId = req.mitraAccount!.id;
  const notif = store.notifications.find(
    (n) =>
      n.id === req.params.id && (n.targetMitraId === 'all' || n.targetMitraId === mitraId)
  );
  if (!notif) {
    res.status(404).json({ error: 'Notifikasi tidak ditemukan.' });
    return;
  }
  if (!notif.readByMitraIds.includes(mitraId)) {
    notif.readByMitraIds.push(mitraId);
    persistStore();
  }
  res.json(notif);
});

// Protected Admin Bookings CRUD
app.get('/api/admin/bookings', requireAdmin, (_req, res) => {
  res.json(store.bookings);
});

app.post('/api/admin/bookings', requireAdmin, (req, res) => {
  const savedFiles: string[] = [];
  try {
    const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const category = b.category as ItemCategory;
    if (!['trip', 'homestay', 'diving'].includes(category)) {
      res.status(400).json({ error: 'Kategori tidak valid.' });
      return;
    }
    const itemId = typeof b.itemId === 'string' ? b.itemId.trim() : '';
    const guests = Math.max(1, Math.min(30, Math.floor(Number(b.guests || 1))));
    const nights = Math.max(1, Math.min(30, Math.floor(Number(b.nights || 1))));
    const guestName = typeof b.guestName === 'string' ? b.guestName.trim().slice(0, 120) : '';
    const email = typeof b.email === 'string' ? b.email.trim().slice(0, 120) : '';
    const phone = typeof b.phone === 'string' ? b.phone.trim().slice(0, 40) : '';
    const nationality = typeof b.nationality === 'string' ? b.nationality.trim().slice(0, 80) : '';
    const checkInDate = typeof b.checkInDate === 'string' ? b.checkInDate.trim() : '';
    const notes = typeof b.notes === 'string' ? b.notes.trim().slice(0, 1000) : '';
    const paymentType: PaymentType = b.paymentType === 'dp' ? 'dp' : 'full';
    const status: BookingStatus =
      b.status === 'confirmed' || b.status === 'cancelled' ? b.status : 'pending';

    const validation = validateBookingInput({
      guestName,
      email,
      phone,
      checkInDate,
      guests,
      nights,
      category,
    });
    if (!validation.valid) {
      res.status(400).json({ error: 'Periksa kembali data tamu.', errors: validation.errors });
      return;
    }

    const resolvedItem = resolveCatalogItem(category, itemId, nights, guests, false);
    if (!resolvedItem) {
      res.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }

    let idDoc: SavedDocument | null = null;
    if (typeof b.idDocumentDataUrl === 'string' && b.idDocumentDataUrl.trim()) {
      const saved = savePrivateDocument(b.idDocumentDataUrl, b.idDocumentName);
      if ('error' in saved) {
        res.status(400).json({ error: `KTP/Visa: ${saved.error}` });
        return;
      }
      savedFiles.push(saved.file);
      idDoc = saved;
    }
    let transferDoc: SavedDocument | null = null;
    if (typeof b.transferProofDataUrl === 'string' && b.transferProofDataUrl.trim()) {
      const saved = savePrivateDocument(b.transferProofDataUrl, b.transferProofName);
      if ('error' in saved) {
        savedFiles.forEach(removePrivateFileSafe);
        res.status(400).json({ error: `Bukti Transfer: ${saved.error}` });
        return;
      }
      savedFiles.push(saved.file);
      transferDoc = saved;
    }

    const { totalIdr, totalUsd } = calculateBookingTotal({
      unitPriceIdr: resolvedItem.unitPriceIdr,
      category,
      guests,
      nights: resolvedItem.resolvedNights,
      discountPercent: 0,
    });
    const rawPaid = Number(b.paidAmountIdr);
    const paidAmountIdr =
      paymentType === 'full'
        ? totalIdr
        : Number.isFinite(rawPaid) && rawPaid > 0
          ? Math.min(totalIdr, Math.round(rawPaid))
          : Math.round(totalIdr * 0.3);

    const mitraId = typeof b.mitraId === 'string' && b.mitraId.trim() ? b.mitraId.trim() : undefined;
    const mitra = mitraId ? store.mitras.find((m) => m.id === mitraId) : undefined;
    const rawFee = Number(b.feePerPaxIdr);
    const feePerPaxIdr = mitra
      ? Number.isFinite(rawFee) && rawFee >= 0
        ? Math.round(rawFee)
        : mitra.feePerPaxIdr
      : Number.isFinite(rawFee) && rawFee >= 0
        ? Math.round(rawFee)
        : 0;

    const newBooking: Booking = {
      id: `bk-${crypto.randomUUID()}`,
      code: generateBookingCode(new Date(), crypto.randomInt(1000, 9999)),
      category,
      itemId,
      itemTitle: resolvedItem.itemTitle,
      guestName,
      email,
      phone,
      nationality,
      checkInDate,
      guests,
      nights: resolvedItem.resolvedNights,
      totalIdr,
      totalUsd,
      notes,
      status,
      language: 'id',
      createdAt: new Date().toISOString(),
      paymentType,
      paidAmountIdr,
      idDocumentFile: idDoc?.file,
      idDocumentName: idDoc?.name,
      idDocumentMime: idDoc?.mime,
      transferProofFile: transferDoc?.file,
      transferProofName: transferDoc?.name,
      transferProofMime: transferDoc?.mime,
      mitraId: mitra?.id,
      mitraName: mitra?.name,
      feePerPaxIdr,
      commissionTotalIdr: mitra ? calculateCommission(feePerPaxIdr, guests) : 0,
      commissionPaid: Boolean(b.commissionPaid),
    };
    store.bookings.unshift(newBooking);
    persistStore();
    res.status(201).json(newBooking);
  } catch (err) {
    savedFiles.forEach(removePrivateFileSafe);
    console.error('[admin/bookings] create failed:', err);
    res.status(500).json({ error: 'Gagal menambahkan booking.' });
  }
});

app.put('/api/admin/bookings/:id', requireAdmin, (req, res) => {
  const savedFiles: string[] = [];
  try {
    const { id } = req.params;
    const idx = store.bookings.findIndex((bk) => bk.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Booking not found' });
      return;
    }
    const existing = store.bookings[idx];
    const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const category: ItemCategory =
      b.category === 'trip' || b.category === 'homestay' || b.category === 'diving'
        ? b.category
        : existing.category;
    const itemId = typeof b.itemId === 'string' && b.itemId.trim() ? b.itemId.trim() : existing.itemId;
    const guests = Math.max(1, Math.min(30, Math.floor(Number(b.guests ?? existing.guests))));
    const nights = Math.max(1, Math.min(30, Math.floor(Number(b.nights ?? existing.nights))));
    const resolvedItem = resolveCatalogItem(category, itemId, nights, guests, false);
    if (!resolvedItem) {
      res.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }

    let idDoc = {
      file: existing.idDocumentFile,
      name: existing.idDocumentName,
      mime: existing.idDocumentMime,
    };
    let transferDoc = {
      file: existing.transferProofFile,
      name: existing.transferProofName,
      mime: existing.transferProofMime,
    };
    const oldFilesToRemove: string[] = [];

    if (typeof b.idDocumentDataUrl === 'string' && b.idDocumentDataUrl.trim()) {
      const saved = savePrivateDocument(b.idDocumentDataUrl, b.idDocumentName);
      if ('error' in saved) {
        res.status(400).json({ error: `KTP/Visa: ${saved.error}` });
        return;
      }
      savedFiles.push(saved.file);
      if (existing.idDocumentFile) oldFilesToRemove.push(existing.idDocumentFile);
      idDoc = saved;
    }
    if (typeof b.transferProofDataUrl === 'string' && b.transferProofDataUrl.trim()) {
      const saved = savePrivateDocument(b.transferProofDataUrl, b.transferProofName);
      if ('error' in saved) {
        savedFiles.forEach(removePrivateFileSafe);
        res.status(400).json({ error: `Bukti Transfer: ${saved.error}` });
        return;
      }
      savedFiles.push(saved.file);
      if (existing.transferProofFile) oldFilesToRemove.push(existing.transferProofFile);
      transferDoc = saved;
    }

    const { totalIdr, totalUsd } = calculateBookingTotal({
      unitPriceIdr: resolvedItem.unitPriceIdr,
      category,
      guests,
      nights: resolvedItem.resolvedNights,
      discountPercent: 0,
    });
    const paymentType: PaymentType =
      b.paymentType === 'dp' || b.paymentType === 'full'
        ? b.paymentType
        : existing.paymentType ?? 'full';
    const rawPaid = Number(b.paidAmountIdr ?? existing.paidAmountIdr);
    const paidAmountIdr =
      paymentType === 'full'
        ? totalIdr
        : Number.isFinite(rawPaid) && rawPaid > 0
          ? Math.min(totalIdr, Math.round(rawPaid))
          : Math.round(totalIdr * 0.3);

    const status: BookingStatus =
      b.status === 'pending' || b.status === 'confirmed' || b.status === 'cancelled'
        ? b.status
        : existing.status;

    const rawMitraId = b.mitraId === '' ? '' : typeof b.mitraId === 'string' ? b.mitraId.trim() : existing.mitraId ?? '';
    const mitra = rawMitraId ? store.mitras.find((m) => m.id === rawMitraId) : undefined;
    const rawFee = b.feePerPaxIdr !== undefined ? Number(b.feePerPaxIdr) : existing.feePerPaxIdr ?? mitra?.feePerPaxIdr ?? 0;
    const feePerPaxIdr = Number.isFinite(rawFee) && rawFee >= 0 ? Math.round(rawFee) : 0;

    const updated: Booking = {
      ...existing,
      category,
      itemId,
      itemTitle: resolvedItem.itemTitle,
      guestName:
        typeof b.guestName === 'string' && b.guestName.trim()
          ? b.guestName.trim().slice(0, 120)
          : existing.guestName,
      email:
        typeof b.email === 'string' && b.email.trim()
          ? b.email.trim().slice(0, 120)
          : existing.email,
      phone:
        typeof b.phone === 'string' && b.phone.trim()
          ? b.phone.trim().slice(0, 40)
          : existing.phone,
      nationality:
        typeof b.nationality === 'string'
          ? b.nationality.trim().slice(0, 80)
          : existing.nationality,
      checkInDate:
        typeof b.checkInDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.checkInDate)
          ? b.checkInDate
          : existing.checkInDate,
      guests,
      nights: resolvedItem.resolvedNights,
      totalIdr,
      totalUsd,
      notes: typeof b.notes === 'string' ? b.notes.trim().slice(0, 1000) : existing.notes,
      status,
      paymentType,
      paidAmountIdr,
      idDocumentFile: idDoc.file,
      idDocumentName: idDoc.name,
      idDocumentMime: idDoc.mime,
      transferProofFile: transferDoc.file,
      transferProofName: transferDoc.name,
      transferProofMime: transferDoc.mime,
      mitraId: mitra?.id,
      mitraName: mitra?.name,
      feePerPaxIdr,
      commissionTotalIdr: mitra ? calculateCommission(feePerPaxIdr, guests) : 0,
      commissionPaid:
        typeof b.commissionPaid === 'boolean' ? b.commissionPaid : existing.commissionPaid,
      updatedAt: new Date().toISOString(),
    };
    store.bookings[idx] = updated;
    persistStore();
    oldFilesToRemove.forEach(removePrivateFileSafe);
    res.json(updated);
  } catch (err) {
    savedFiles.forEach(removePrivateFileSafe);
    console.error('[admin/bookings] update failed:', err);
    res.status(500).json({ error: 'Gagal memperbarui booking.' });
  }
});

app.patch('/api/admin/bookings/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const target = store.bookings.find((b) => b.id === id);
  if (!target) {
    res.status(404).json({ error: 'Booking not found' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  if (body.status !== undefined) {
    const status = body.status as BookingStatus;
    if (!['pending', 'confirmed', 'cancelled'].includes(status)) {
      res.status(400).json({ error: 'Invalid booking status' });
      return;
    }
    target.status = status;
  }
  if (typeof body.commissionPaid === 'boolean') {
    target.commissionPaid = body.commissionPaid;
  }
  if (body.feePerPaxIdr !== undefined) {
    const fee = Math.max(0, Math.round(Number(body.feePerPaxIdr || 0)));
    target.feePerPaxIdr = fee;
    target.commissionTotalIdr = target.mitraId ? calculateCommission(fee, target.guests) : 0;
  }
  target.updatedAt = new Date().toISOString();
  persistStore();
  res.json(target);
});

app.delete('/api/admin/bookings/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const target = store.bookings.find((b) => b.id === id);
  if (!target) {
    res.status(404).json({ error: 'Booking not found' });
    return;
  }
  store.bookings = store.bookings.filter((b) => b.id !== id);
  removePrivateFileSafe(target.idDocumentFile);
  removePrivateFileSafe(target.transferProofFile);
  persistStore();
  res.json({ ok: true });
});

// Protected Admin Mitra Users CRUD
app.get('/api/admin/mitra', requireAdmin, (_req, res) => {
  res.json(store.mitras.map(toPublicMitra));
});

app.post('/api/admin/mitra', requireAdmin, (req, res) => {
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 100) : '';
  const username = typeof b.username === 'string' ? b.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 50) : '';
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase().slice(0, 120) : '';
  const phone = typeof b.phone === 'string' ? b.phone.trim().slice(0, 40) : '';
  const agencyName = typeof b.agencyName === 'string' ? b.agencyName.trim().slice(0, 120) : '';
  const password = typeof b.password === 'string' ? b.password : '';
  const feePerPaxIdr = Math.max(0, Math.round(Number(b.feePerPaxIdr || 0)));
  const notes = typeof b.notes === 'string' ? b.notes.trim().slice(0, 500) : '';

  if (name.length < 2 || username.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    res.status(400).json({ error: 'Nama (min 2 karakter), username (min 3 karakter), dan email valid wajib diisi.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Kata sandi mitra minimal 6 karakter.' });
    return;
  }
  if (store.mitras.some((m) => m.username === username || m.email === email)) {
    res.status(409).json({ error: 'Username atau email mitra sudah terdaftar.' });
    return;
  }

  const newMitra: MitraAccount = {
    id: `mitra-${crypto.randomUUID().slice(0, 8)}`,
    name,
    username,
    email,
    phone,
    agencyName,
    feePerPaxIdr,
    active: b.active !== false,
    notes,
    createdAt: new Date().toISOString(),
    credential: hashPassword(password),
  };
  store.mitras.unshift(newMitra);
  persistStore();
  res.status(201).json(toPublicMitra(newMitra));
});

app.put('/api/admin/mitra/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const idx = store.mitras.findIndex((m) => m.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Mitra tidak ditemukan.' });
    return;
  }
  const existing = store.mitras[idx];
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const name = typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 100) : existing.name;
  const username =
    typeof b.username === 'string' && b.username.trim()
      ? b.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 50)
      : existing.username;
  const email =
    typeof b.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(b.email.trim())
      ? b.email.trim().toLowerCase().slice(0, 120)
      : existing.email;

  if (store.mitras.some((m) => m.id !== id && (m.username === username || m.email === email))) {
    res.status(409).json({ error: 'Username atau email sudah digunakan mitra lain.' });
    return;
  }

  let credential = existing.credential;
  if (typeof b.password === 'string' && b.password.length > 0) {
    if (b.password.length < 6) {
      res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
      return;
    }
    credential = hashPassword(b.password);
  }

  const active = typeof b.active === 'boolean' ? b.active : existing.active;
  const updated: MitraAccount = {
    ...existing,
    name,
    username,
    email,
    phone: typeof b.phone === 'string' ? b.phone.trim().slice(0, 40) : existing.phone,
    agencyName: typeof b.agencyName === 'string' ? b.agencyName.trim().slice(0, 120) : existing.agencyName,
    feePerPaxIdr:
      b.feePerPaxIdr !== undefined
        ? Math.max(0, Math.round(Number(b.feePerPaxIdr || 0)))
        : existing.feePerPaxIdr,
    active,
    notes: typeof b.notes === 'string' ? b.notes.trim().slice(0, 500) : existing.notes,
    updatedAt: new Date().toISOString(),
    credential,
  };
  store.mitras[idx] = updated;
  if (!active) revokeMitraSessions(id);
  // Keep mitraName in sync on linked bookings
  store.bookings.forEach((bk) => {
    if (bk.mitraId === id) bk.mitraName = updated.name;
  });
  persistStore();
  res.json(toPublicMitra(updated));
});

app.delete('/api/admin/mitra/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const before = store.mitras.length;
  store.mitras = store.mitras.filter((m) => m.id !== id);
  if (store.mitras.length === before) {
    res.status(404).json({ error: 'Mitra tidak ditemukan.' });
    return;
  }
  revokeMitraSessions(id);
  persistStore();
  res.json({ ok: true });
});

// Protected Admin Notifications CRUD
app.get('/api/admin/notifications', requireAdmin, (_req, res) => {
  const sorted = [...store.notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(sorted);
});

app.post('/api/admin/notifications', requireAdmin, (req, res) => {
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const title = typeof b.title === 'string' ? b.title.trim().slice(0, 120) : '';
  const message = typeof b.message === 'string' ? b.message.trim().slice(0, 1000) : '';
  const rawTarget = typeof b.targetMitraId === 'string' && b.targetMitraId.trim() ? b.targetMitraId.trim() : 'all';
  const priority =
    b.priority === 'important' || b.priority === 'promo' ? b.priority : 'info';

  if (title.length < 2 || message.length < 2) {
    res.status(400).json({ error: 'Judul dan isi notifikasi wajib diisi.' });
    return;
  }

  let targetMitraName = 'Semua Mitra';
  if (rawTarget !== 'all') {
    const targetMitra = store.mitras.find((m) => m.id === rawTarget);
    if (!targetMitra) {
      res.status(404).json({ error: 'Mitra tujuan tidak ditemukan.' });
      return;
    }
    targetMitraName = targetMitra.name;
  }

  const notif: AdminNotification = {
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    title,
    message,
    targetMitraId: rawTarget,
    targetMitraName,
    priority,
    readByMitraIds: [],
    createdAt: new Date().toISOString(),
  };
  store.notifications.unshift(notif);
  persistStore();
  res.status(201).json(notif);
});

app.delete('/api/admin/notifications/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const before = store.notifications.length;
  store.notifications = store.notifications.filter((n) => n.id !== id);
  if (store.notifications.length === before) {
    res.status(404).json({ error: 'Notifikasi tidak ditemukan.' });
    return;
  }
  persistStore();
  res.json({ ok: true });
});

// Protected Admin Trips CRUD
app.post('/api/admin/trips', requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const title = sanitizeLocalized(b.title, 'New Raja Ampat Trip');
  const nights = Math.max(1, Math.min(30, Number(b.nights || 3)));
  const newTrip: TripPackage = {
    id: `trip-${crypto.randomUUID().slice(0, 8)}`,
    slug: title.en.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48),
    title,
    location: typeof b.location === 'string' && b.location.trim() ? b.location.trim() : 'Raja Ampat',
    durationLabel: sanitizeLocalized(b.durationLabel, `${nights + 1}D${nights}N`),
    nights,
    priceIdr: Math.max(0, Math.round(Number(b.priceIdr || 0))),
    maxGuests: Math.max(1, Math.min(50, Number(b.maxGuests || 10))),
    featured: Boolean(b.featured),
    routeStyle: b.routeStyle === 'misool' || b.routeStyle === 'kabui' ? b.routeStyle : 'photo',
    imageUrl: sanitizeImageUrl(
      b.imageUrl,
      '/src/assets/images/trip_piaynemo_speedboat_1797865959373.jpg'
    ),
    summary: sanitizeLocalized(b.summary, title.en),
    highlights: sanitizeStringArray(b.highlights),
    includes: sanitizeStringArray(b.includes),
    excludes: sanitizeStringArray(b.excludes),
    itinerary: Array.isArray(b.itinerary)
      ? b.itinerary.slice(0, 14).map((d, idx) => {
          const entry = d as Record<string, unknown>;
          return {
            day: Number(entry.day || idx + 1),
            title: sanitizeLocalized(entry.title, `Day ${idx + 1}`),
            description: sanitizeLocalized(entry.description, ''),
          };
        })
      : [],
  };
  store.catalog.trips.push(newTrip);
  persistStore();
  res.status(201).json(newTrip);
});

app.put('/api/admin/trips/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const idx = store.catalog.trips.findIndex((t) => t.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Trip not found' });
    return;
  }
  const existing = store.catalog.trips[idx];
  const b = req.body as Record<string, unknown>;
  const nights = Math.max(1, Math.min(30, Number(b.nights ?? existing.nights)));
  const updated: TripPackage = {
    ...existing,
    title: sanitizeLocalized(b.title ?? existing.title, existing.title.id),
    location:
      typeof b.location === 'string' && b.location.trim() ? b.location.trim() : existing.location,
    durationLabel: sanitizeLocalized(b.durationLabel ?? existing.durationLabel, existing.durationLabel.id),
    nights,
    priceIdr: Math.max(0, Math.round(Number(b.priceIdr ?? existing.priceIdr))),
    maxGuests: Math.max(1, Math.min(50, Number(b.maxGuests ?? existing.maxGuests))),
    featured: typeof b.featured === 'boolean' ? b.featured : existing.featured,
    routeStyle:
      b.routeStyle === 'misool' || b.routeStyle === 'kabui' || b.routeStyle === 'photo'
        ? b.routeStyle
        : existing.routeStyle,
    imageUrl: sanitizeImageUrl(b.imageUrl, existing.imageUrl),
    summary: sanitizeLocalized(b.summary ?? existing.summary, existing.summary.id),
    highlights: b.highlights ? sanitizeStringArray(b.highlights) : existing.highlights,
    includes: b.includes ? sanitizeStringArray(b.includes) : existing.includes,
    excludes: b.excludes ? sanitizeStringArray(b.excludes) : existing.excludes,
    itinerary: Array.isArray(b.itinerary)
      ? b.itinerary.slice(0, 14).map((d, i) => {
          const entry = d as Record<string, unknown>;
          return {
            day: Number(entry.day || i + 1),
            title: sanitizeLocalized(entry.title, `Day ${i + 1}`),
            description: sanitizeLocalized(entry.description, ''),
          };
        })
      : existing.itinerary,
  };
  store.catalog.trips[idx] = updated;
  persistStore();
  res.json(updated);
});

app.delete('/api/admin/trips/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const before = store.catalog.trips.length;
  store.catalog.trips = store.catalog.trips.filter((t) => t.id !== id);
  if (store.catalog.trips.length === before) {
    res.status(404).json({ error: 'Trip not found' });
    return;
  }
  persistStore();
  res.json({ ok: true });
});

// Protected Admin Homestays CRUD
app.post('/api/admin/homestays', requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const title = sanitizeLocalized(b.title, 'New Island Homestay');
  const newStay: Homestay = {
    id: `home-${crypto.randomUUID().slice(0, 8)}`,
    title,
    island: typeof b.island === 'string' && b.island.trim() ? b.island.trim() : 'Raja Ampat',
    typeLabel: sanitizeLocalized(b.typeLabel, 'Beachfront Bungalow'),
    pricePerNightIdr: Math.max(0, Math.round(Number(b.pricePerNightIdr || 0))),
    capacity: Math.max(1, Math.min(20, Number(b.capacity || 2))),
    imageUrl: sanitizeImageUrl(
      b.imageUrl,
      '/src/assets/images/homestay_beachfront_villa_1797865957317.jpg'
    ),
    summary: sanitizeLocalized(b.summary, title.en),
    amenities: sanitizeStringArray(b.amenities),
    mealsIncluded: Boolean(b.mealsIncluded ?? true),
  };
  store.catalog.homestays.push(newStay);
  persistStore();
  res.status(201).json(newStay);
});

app.put('/api/admin/homestays/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const idx = store.catalog.homestays.findIndex((h) => h.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Homestay not found' });
    return;
  }
  const existing = store.catalog.homestays[idx];
  const b = req.body as Record<string, unknown>;
  const updated: Homestay = {
    ...existing,
    title: sanitizeLocalized(b.title ?? existing.title, existing.title.id),
    island: typeof b.island === 'string' && b.island.trim() ? b.island.trim() : existing.island,
    typeLabel: sanitizeLocalized(b.typeLabel ?? existing.typeLabel, existing.typeLabel.id),
    pricePerNightIdr: Math.max(0, Math.round(Number(b.pricePerNightIdr ?? existing.pricePerNightIdr))),
    capacity: Math.max(1, Math.min(20, Number(b.capacity ?? existing.capacity))),
    imageUrl: sanitizeImageUrl(b.imageUrl, existing.imageUrl),
    summary: sanitizeLocalized(b.summary ?? existing.summary, existing.summary.id),
    amenities: b.amenities ? sanitizeStringArray(b.amenities) : existing.amenities,
    mealsIncluded:
      typeof b.mealsIncluded === 'boolean' ? b.mealsIncluded : existing.mealsIncluded,
  };
  store.catalog.homestays[idx] = updated;
  persistStore();
  res.json(updated);
});

app.delete('/api/admin/homestays/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const before = store.catalog.homestays.length;
  store.catalog.homestays = store.catalog.homestays.filter((h) => h.id !== id);
  if (store.catalog.homestays.length === before) {
    res.status(404).json({ error: 'Homestay not found' });
    return;
  }
  persistStore();
  res.json({ ok: true });
});

// Protected Admin Diving CRUD
app.post('/api/admin/diving', requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const title = sanitizeLocalized(b.title, 'New Diving Package');
  const newDive: DivingPackage = {
    id: `dive-${crypto.randomUUID().slice(0, 8)}`,
    title,
    site: typeof b.site === 'string' && b.site.trim() ? b.site.trim() : 'Dampier Strait',
    level:
      typeof b.level === 'string' && b.level.trim() ? b.level.trim() : 'Open Water / Advanced',
    divesCount: Math.max(1, Math.min(12, Number(b.divesCount || 2))),
    maxDepthMeters: Math.max(5, Math.min(50, Number(b.maxDepthMeters || 24))),
    priceIdr: Math.max(0, Math.round(Number(b.priceIdr || 0))),
    imageUrl: sanitizeImageUrl(
      b.imageUrl,
      '/src/assets/images/diving_manta_coral_reef_1797865957885.jpg'
    ),
    summary: sanitizeLocalized(b.summary, title.en),
    highlights: sanitizeStringArray(b.highlights),
    gearIncluded: Boolean(b.gearIncluded ?? true),
  };
  store.catalog.diving.push(newDive);
  persistStore();
  res.status(201).json(newDive);
});

app.put('/api/admin/diving/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const idx = store.catalog.diving.findIndex((d) => d.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Diving package not found' });
    return;
  }
  const existing = store.catalog.diving[idx];
  const b = req.body as Record<string, unknown>;
  const updated: DivingPackage = {
    ...existing,
    title: sanitizeLocalized(b.title ?? existing.title, existing.title.id),
    site: typeof b.site === 'string' && b.site.trim() ? b.site.trim() : existing.site,
    level: typeof b.level === 'string' && b.level.trim() ? b.level.trim() : existing.level,
    divesCount: Math.max(1, Math.min(12, Number(b.divesCount ?? existing.divesCount))),
    maxDepthMeters: Math.max(5, Math.min(50, Number(b.maxDepthMeters ?? existing.maxDepthMeters))),
    priceIdr: Math.max(0, Math.round(Number(b.priceIdr ?? existing.priceIdr))),
    imageUrl: sanitizeImageUrl(b.imageUrl, existing.imageUrl),
    summary: sanitizeLocalized(b.summary ?? existing.summary, existing.summary.id),
    highlights: b.highlights ? sanitizeStringArray(b.highlights) : existing.highlights,
    gearIncluded: typeof b.gearIncluded === 'boolean' ? b.gearIncluded : existing.gearIncluded,
  };
  store.catalog.diving[idx] = updated;
  persistStore();
  res.json(updated);
});

app.delete('/api/admin/diving/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const before = store.catalog.diving.length;
  store.catalog.diving = store.catalog.diving.filter((d) => d.id !== id);
  if (store.catalog.diving.length === before) {
    res.status(404).json({ error: 'Diving package not found' });
    return;
  }
  persistStore();
  res.json({ ok: true });
});

// Protected Admin Popup Promo Update
app.put('/api/admin/promo', requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const existing = store.catalog.promo;
  const updated: PopupPromo = {
    enabled: typeof b.enabled === 'boolean' ? b.enabled : existing.enabled,
    tripId: typeof b.tripId === 'string' && b.tripId.trim() ? b.tripId.trim() : existing.tripId,
    title: sanitizeLocalized(b.title ?? existing.title, existing.title.id),
    subtitle: sanitizeLocalized(b.subtitle ?? existing.subtitle, existing.subtitle.id),
    discountPercent: Math.max(0, Math.min(50, Number(b.discountPercent ?? existing.discountPercent))),
    validUntil:
      typeof b.validUntil === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.validUntil)
        ? b.validUntil
        : existing.validUntil,
    imageUrl: sanitizeImageUrl(b.imageUrl, existing.imageUrl),
    ctaLabel: sanitizeLocalized(b.ctaLabel ?? existing.ctaLabel, existing.ctaLabel.id),
  };
  store.catalog.promo = updated;
  persistStore();
  res.json(updated);
});

// Protected Admin YouTube Featured Video Update
app.put('/api/admin/youtube', requireAdmin, (req, res) => {
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const existing = store.catalog.youtube ?? (JSON.parse(JSON.stringify(SEED_YOUTUBE)) as YouTubeSettings);

  const rawVideoUrl = typeof b.videoUrl === 'string' ? b.videoUrl.trim() : existing.videoUrl;
  let videoUrl = '';
  if (rawVideoUrl) {
    const videoId = extractYouTubeVideoId(rawVideoUrl);
    if (!videoId) {
      res.status(400).json({
        error:
          'Link video YouTube tidak valid. Gunakan link youtube.com/watch?v=..., youtu.be/..., shorts/..., atau 11 karakter ID video.',
      });
      return;
    }
    videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
  }

  const rawChannelUrl =
    typeof b.channelUrl === 'string' ? b.channelUrl.trim() : existing.channelUrl;
  const channelUrl = sanitizeYouTubeChannelUrl(rawChannelUrl, existing.channelUrl);

  const rawHandle = typeof b.channelHandle === 'string' ? b.channelHandle.trim() : '';
  const channelHandle = rawHandle
    ? rawHandle.startsWith('@')
      ? rawHandle.slice(0, 60)
      : `@${rawHandle.slice(0, 59)}`
    : deriveChannelHandle(channelUrl, existing.channelHandle);

  const updated: YouTubeSettings = {
    enabled: typeof b.enabled === 'boolean' ? b.enabled : existing.enabled,
    channelHandle,
    channelUrl,
    videoUrl,
    title: sanitizeLocalized(b.title ?? existing.title, existing.title.id),
    description: sanitizeLocalized(b.description ?? existing.description, existing.description.id),
    posterUrl: sanitizeImageUrl(b.posterUrl, existing.posterUrl),
  };

  store.catalog.youtube = updated;
  persistStore();
  res.json(updated);
});

// Protected Admin Info 2026 Updates
app.put('/api/admin/updates', requireAdmin, (req, res) => {
  const rawSections = Array.isArray(req.body?.sections) ? req.body.sections : null;
  if (!rawSections || rawSections.length === 0) {
    res.status(400).json({ error: 'Invalid updates payload' });
    return;
  }

  const allowedKeys: UpdateSectionKey[] = ['fees', 'ferry', 'seasons'];
  const sanitized: UpdateSection[] = rawSections
    .slice(0, 6)
    .map((sec: unknown, sIdx: number) => {
      const sObj = (sec && typeof sec === 'object' ? sec : {}) as Record<string, unknown>;
      const rawKey = typeof sObj.key === 'string' ? sObj.key : '';
      const key: UpdateSectionKey = allowedKeys.includes(rawKey as UpdateSectionKey)
        ? (rawKey as UpdateSectionKey)
        : allowedKeys[sIdx % allowedKeys.length];
      const fallbackSec =
        SEED_UPDATES.find((item) => item.key === key) ?? SEED_UPDATES[0];
      const rawEntries = Array.isArray(sObj.entries) ? sObj.entries : [];
      const entries: TravelUpdateEntry[] = rawEntries
        .slice(0, 12)
        .map((entry: unknown, eIdx: number) => {
          const eObj = (entry && typeof entry === 'object'
            ? entry
            : {}) as Record<string, unknown>;
          const id =
            typeof eObj.id === 'string' && eObj.id.trim()
              ? eObj.id.trim().slice(0, 60)
              : `${key}-${eIdx + 1}`;
          return {
            id,
            label: sanitizeLocalized(eObj.label, `Info ${eIdx + 1}`),
            value: sanitizeLocalized(eObj.value, '-'),
            detail: sanitizeLocalized(eObj.detail, ''),
          };
        });
      return {
        key,
        label: sanitizeLocalized(sObj.label, fallbackSec.label.id),
        intro: sanitizeLocalized(sObj.intro, fallbackSec.intro.id),
        entries,
      };
    });

  store.catalog.updates = sanitized;
  persistStore();
  res.json(sanitized);
});

// Protected Admin About Page Update
app.put('/api/admin/about', requireAdmin, (req, res) => {
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const existing = store.catalog.about ?? (JSON.parse(JSON.stringify(SEED_ABOUT)) as AboutSettings);

  const rawEmail = typeof b.email === 'string' ? b.email.trim() : existing.email;
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail)
    ? rawEmail.slice(0, 120)
    : existing.email;

  const rawPhone = typeof b.phone === 'string' ? b.phone.trim() : existing.phone;
  const phone = rawPhone.replace(/[^+\d\s()-]/g, '').slice(0, 40) || existing.phone;

  const officeAddress =
    typeof b.officeAddress === 'string' && b.officeAddress.trim()
      ? b.officeAddress.trim().slice(0, 240)
      : existing.officeAddress;

  const rawPillars = Array.isArray(b.pillars) ? b.pillars : existing.pillars;
  const pillars: AboutPillar[] = rawPillars
    .slice(0, 6)
    .map((p: unknown, idx: number) => {
      const pObj = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
      return {
        id:
          typeof pObj.id === 'string' && pObj.id.trim()
            ? pObj.id.trim().slice(0, 50)
            : `pillar-${idx + 1}`,
        title: sanitizeLocalized(pObj.title, `Keunggulan ${idx + 1}`),
        text: sanitizeLocalized(pObj.text, ''),
      };
    });

  const updated: AboutSettings = {
    eyebrow: sanitizeLocalized(b.eyebrow ?? existing.eyebrow, existing.eyebrow.id),
    title: sanitizeLocalized(b.title ?? existing.title, existing.title.id),
    body: sanitizeLocalized(b.body ?? existing.body, existing.body.id),
    officeAddress,
    harborHours: sanitizeLocalized(b.harborHours ?? existing.harborHours, existing.harborHours.id),
    email,
    phone,
    pillars,
  };

  store.catalog.about = updated;
  persistStore();
  res.json(updated);
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.all('/api/*', (_req, res) => {
      res.status(404).json({ error: 'API endpoint not found' });
    });
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`travelespapua.com server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
