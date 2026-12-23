import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBookingsReportCsv,
  calculateBookingTotal,
  calculateCommission,
  csvCell,
  formatEur,
  formatIdr,
  formatPrice,
  formatUsd,
  generateBookingCode,
  isSafeUrl,
  validateBookingInput,
} from './booking';

test('calculateBookingTotal multiplies guests for trip and diving packages', () => {
  const trip = calculateBookingTotal({
    unitPriceIdr: 4500000,
    category: 'trip',
    guests: 3,
    nights: 1,
  });
  assert.equal(trip.totalIdr, 13500000);
  assert.equal(trip.totalUsd, Math.round(13500000 / 15800));
});

test('calculateBookingTotal multiplies nights and guests for homestays and applies discount', () => {
  const stay = calculateBookingTotal({
    unitPriceIdr: 950000,
    category: 'homestay',
    guests: 2,
    nights: 4,
    discountPercent: 10,
  });
  assert.equal(stay.totalIdr, Math.round(950000 * 2 * 4 * 0.9));
});

test('formatIdr, formatUsd, formatEur, and formatPrice produce tabular friendly formatted strings', () => {
  assert.equal(formatIdr(4500000), 'Rp 4.500.000');
  assert.equal(formatUsd(1580000), 'USD $100');
  assert.equal(formatEur(1720000), 'EUR €100');
  assert.equal(formatPrice(1720000, 'EUR'), 'EUR €100');
  assert.equal(formatPrice(1580000, 'USD'), 'USD $100');
  assert.equal(formatPrice(4500000, 'IDR'), 'Rp 4.500.000');
});

test('generateBookingCode follows TEP-YYYY-XXXX format', () => {
  const code = generateBookingCode(new Date('2026-08-12T00:00:00Z'), 234);
  assert.equal(code, 'TEP-2026-1234');
});

test('isSafeUrl allows relative and http(s) URLs and rejects unsafe schemes', () => {
  assert.equal(isSafeUrl('/uploads/photo.jpg'), true);
  assert.equal(isSafeUrl('https://travelespapua.com/img.png'), true);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeUrl('//evil.example/x.png'), false);
});

test('validateBookingInput catches missing or invalid fields', () => {
  const invalid = validateBookingInput(
    {
      guestName: 'A',
      email: 'not-an-email',
      phone: '123',
      checkInDate: '2026-01-01',
      guests: 0,
      nights: 0,
      category: 'homestay',
    },
    '2026-12-21'
  );
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.guestName);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.phone);
  assert.ok(invalid.errors.checkInDate);
  assert.ok(invalid.errors.guests);
  assert.ok(invalid.errors.nights);

  const valid = validateBookingInput(
    {
      guestName: 'Budi Santoso',
      email: 'budi@example.com',
      phone: '+6281234567890',
      checkInDate: '2027-02-15',
      guests: 2,
      nights: 3,
      category: 'homestay',
    },
    '2026-12-21'
  );
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('calculateCommission multiplies fee per pax by guests and clamps negatives', () => {
  assert.equal(calculateCommission(250000, 4), 1000000);
  assert.equal(calculateCommission(-1000, 3), 0);
  assert.equal(calculateCommission(150000, -2), 0);
});

test('csvCell neutralizes spreadsheet formula injection and escapes double quotes', () => {
  assert.equal(csvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(csvCell('+cmd|calc'), `"'+cmd|calc"`);
  assert.equal(csvCell('-100'), `"'-100"`);
  assert.equal(csvCell('@evil'), `"'@evil"`);
  assert.equal(csvCell('He said "Hi"'), `"He said ""Hi"""`);
  assert.equal(csvCell('Raja Ampat'), '"Raja Ampat"');
});

test('buildBookingsReportCsv includes UTF-8 BOM, headers, and safe guest rows', () => {
  const csv = buildBookingsReportCsv([
    {
      id: 'b-1',
      code: 'TEP-2026-1001',
      category: 'trip',
      itemId: 'trip-1',
      itemTitle: 'Wayag 4D3N',
      guestName: '=Budi',
      nationality: 'Indonesia',
      email: 'budi@example.com',
      phone: '+628123456789',
      checkInDate: '2027-03-10',
      guests: 2,
      nights: 4,
      totalIdr: 9000000,
      totalUsd: 570,
      paymentType: 'dp',
      paidAmountIdr: 3000000,
      idDocumentFile: 'doc-1.png',
      idDocumentName: 'ktp-budi.png',
      transferProofFile: 'trf-1.png',
      transferProofName: 'bukti.png',
      mitraId: 'm-1',
      mitraName: 'Mitra Papua',
      feePerPaxIdr: 200000,
      commissionTotalIdr: 400000,
      commissionPaid: false,
      notes: 'Vegetarian',
      status: 'pending',
      language: 'id',
      createdAt: '2026-12-23T00:00:00Z',
    },
  ]);

  assert.ok(csv.startsWith('\uFEFF'));
  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[0].includes('"Asal Negara"'));
  assert.ok(lines[0].includes('"DP / Pelunasan"'));
  assert.ok(lines[0].includes('"Dokumen KTP/Visa"'));
  assert.ok(lines[0].includes('"Bukti Transfer"'));
  assert.ok(lines[0].includes('"Fee per Pax (IDR)"'));
  assert.ok(lines[1].includes(`"'=Budi"`));
  assert.ok(lines[1].includes('"Mitra Papua"'));
  assert.ok(lines[1].includes('"400000"'));
  assert.ok(lines[1].includes('"Belum dibayar"'));
});

test('validateBookingInput enforces nationality and document uploads when required', () => {
  const missing = validateBookingInput(
    {
      guestName: 'Siti Rahma',
      email: 'siti@example.com',
      phone: '+6281234567890',
      nationality: '',
      requireNationality: true,
      hasIdDocument: false,
      hasTransferProof: false,
      requireDocuments: true,
      checkInDate: '2027-04-01',
      guests: 2,
      nights: 1,
      category: 'trip',
    },
    '2026-12-23'
  );
  assert.equal(missing.valid, false);
  assert.equal(missing.errors.nationality, 'nationality_required');
  assert.equal(missing.errors.idDocument, 'id_document_required');
  assert.equal(missing.errors.transferProof, 'transfer_proof_required');

  const complete = validateBookingInput(
    {
      guestName: 'Siti Rahma',
      email: 'siti@example.com',
      phone: '+6281234567890',
      nationality: 'Indonesia',
      requireNationality: true,
      hasIdDocument: true,
      hasTransferProof: true,
      requireDocuments: true,
      checkInDate: '2027-04-01',
      guests: 2,
      nights: 1,
      category: 'trip',
    },
    '2026-12-23'
  );
  assert.equal(complete.valid, true);
  assert.deepEqual(complete.errors, {});
});

