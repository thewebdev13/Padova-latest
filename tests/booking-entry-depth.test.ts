import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bookingEntryValuesForDepth } from '../src/lib/booking-entry-state';

test('Expand keeps Simple route and only fills blank From/To', () => {
  const expanded = bookingEntryValuesForDepth(
    {
      product: 'Flight',
      trip_type: 'Round Trip',
      route: 'TLV to JNB RT',
      sale: '3400',
      notes: 'points note',
      received: '2500',
      receipt_reference: 'ZELLE-9',
      receipt_method: 'Zelle',
    },
    'expand',
  );
  assert.equal(expanded.route, 'TLV to JNB RT');
  assert.equal(expanded.origin, 'TLV');
  assert.equal(expanded.destination, 'JNB');
  assert.equal(expanded.sale, '3400');
  assert.equal(expanded.notes, 'points note');
  assert.equal(expanded.received, '2500');
  assert.equal(expanded.receipt_reference, 'ZELLE-9');
  assert.equal(expanded.receipt_method, 'Zelle');
});

test('Expand does not invent one-sided From from free-text route', () => {
  const expanded = bookingEntryValuesForDepth(
    {
      product: 'Flight',
      trip_type: 'Round Trip',
      route: 'dsfsdf',
      origin: 'dsfsdf',
      destination: '',
    },
    'expand',
  );
  assert.equal(expanded.route, 'dsfsdf');
  assert.equal(expanded.origin, 'dsfsdf');
  assert.equal(String(expanded.destination || ''), '');
});

test('Expand does not copy a date span into From/To', () => {
  const expanded = bookingEntryValuesForDepth(
    {
      product: 'Flight',
      trip_type: 'Round Trip',
      route: '2026-12-03 – 2026-12-30',
      origin: '',
      destination: '',
      sale: '200.00',
      notes: 'testing',
    },
    'expand',
  );
  assert.equal(expanded.route, '');
  assert.equal(String(expanded.origin || ''), '');
  assert.equal(String(expanded.destination || ''), '');
  assert.equal(expanded.sale, '200.00');
  assert.equal(expanded.notes, 'testing');
  const back = bookingEntryValuesForDepth(expanded, 'simple');
  assert.equal(back.sale, '200.00');
  assert.equal(back.notes, 'testing');
  assert.equal(String(back.origin || ''), '');
});

test('Simple↔Expand preserves money + reference (no clear on toggle)', () => {
  const base = {
    product: 'Flight',
    trip_type: 'Round Trip',
    route: 'EWR to MIA',
    sale: '1200.50',
    received: '400',
    receipt_reference: 'CHK-12',
    receipt_method: 'Check',
    new_travelers: ['Ada'],
  };
  const toExpand = bookingEntryValuesForDepth(base, 'expand');
  const back = bookingEntryValuesForDepth(toExpand, 'simple');
  assert.equal(back.sale, '1200.50');
  assert.equal(back.received, '400');
  assert.equal(back.receipt_reference, 'CHK-12');
  assert.equal(back.receipt_method, 'Check');
  assert.deepEqual(back.new_travelers, ['Ada']);
  assert.equal(back.route, 'EWR to MIA');
});

test('Simple↔Expand preserves sheet extras + Cap1 + pricing helpers', () => {
  const base = {
    product: 'Flight',
    trip_type: 'Round Trip',
    route: 'EWR to MIA',
    sale: '850',
    sabre_reference: 'SABRE1',
    sheet_paid_cash: '612.52',
    sheet_tc_voucher: '178 TC',
    sheet_paid_text: 'zelle down',
    comparable_price: '999',
    discount_percent: '15',
    fixed_margin: '50',
    pm_website: 'skiplagged.com',
    pm_denied_rate: 'denied',
    document_label: 'eticket',
  };
  const toExpand = bookingEntryValuesForDepth(base, 'expand');
  const back = bookingEntryValuesForDepth(toExpand, 'simple');
  assert.equal(back.sabre_reference, 'SABRE1');
  assert.equal(back.sheet_paid_cash, '612.52');
  assert.equal(back.sheet_tc_voucher, '178 TC');
  assert.equal(back.sheet_paid_text, 'zelle down');
  assert.equal(back.comparable_price, '999');
  assert.equal(back.discount_percent, '15');
  assert.equal(back.fixed_margin, '50');
  assert.equal(back.pm_website, 'skiplagged.com');
  assert.equal(back.pm_denied_rate, 'denied');
  assert.equal(back.document_label, 'eticket');
  assert.equal(back.sale, '850');
});

test('Expand does not overwrite From/To already typed', () => {
  const expanded = bookingEntryValuesForDepth(
    {
      product: 'Flight',
      trip_type: 'Round Trip',
      route: 'TLV to JNB',
      origin: 'EWR',
      destination: 'LHR',
    },
    'expand',
  );
  assert.equal(expanded.origin, 'EWR');
  assert.equal(expanded.destination, 'LHR');
  assert.equal(expanded.route, 'TLV to JNB');
});

test('Simple keeps One way and Multi-city and does not clear sale', () => {
  const multi = bookingEntryValuesForDepth(
    {
      product: 'Flight',
      trip_type: 'Multi-City',
      origin: 'JFK',
      destination: 'TLV',
      route: '',
      sale: '900',
      segments: [
        { origin: 'EWR', destination: 'TLV', date: '2027-02-10' },
        { origin: 'TLV', destination: 'ATH', date: '2027-02-18' },
      ],
    },
    'simple',
  );
  assert.equal(multi.trip_type, 'Multi-City');
  assert.equal(multi.sale, '900');
  assert.equal(multi.segments.length, 2);
  const oneWay = bookingEntryValuesForDepth(
    {
      product: 'Flight',
      trip_type: 'One Way',
      origin: 'EWR',
      destination: 'TLV',
      route: 'EWR-TLV',
      sale: '400',
      travel_end: '',
    },
    'simple',
  );
  assert.equal(oneWay.trip_type, 'One Way');
  assert.equal(oneWay.sale, '400');
  assert.equal(oneWay.route, 'EWR-TLV');
});

test('New booking depth toggle syncs values without clearing', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /bookingEntryValuesForDepth\(old, BOOKING_ENTRY_DEPTH\.simple\)/);
  assert.match(entry, /bookingEntryValuesForDepth\(old, BOOKING_ENTRY_DEPTH\.expand\)/);
  // Expand is display-only — does not save and does not force More open.
  assert.match(entry, /Display-only switch — never save/);
});
