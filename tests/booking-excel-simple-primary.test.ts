/**
 * Prompt 1/7 slim: Simple = Excel daily columns; depth on Expand.
 * Cap1 confirmation stays conditional on Simple.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  PRIMARY_SIMPLE_COVERAGE,
  isCap1BookingChannel,
  sheetSourceConfirmationLabel,
  travelDateLabels,
  bookingTypeConfirmationLabel,
} from '../src/lib/booking-derived';

test('PRIMARY_SIMPLE_COVERAGE: every column has simple or expand_cta or ignore', () => {
  assert.equal(PRIMARY_SIMPLE_COVERAGE.length, 20);
  for (const row of PRIMARY_SIMPLE_COVERAGE) {
    assert.ok(
      row.status === 'simple' || row.status === 'expand_cta' || row.status === 'ignore',
      `${row.column} bad status`,
    );
    assert.ok(row.place, `${row.column} needs place`);
  }
  const missing = PRIMARY_SIMPLE_COVERAGE.filter((r) => !(r as { status: string }).status);
  assert.equal(missing.length, 0);
  assert.ok(PRIMARY_SIMPLE_COVERAGE.some((r) => r.column === 'Sale Price' && r.status === 'simple'));
  assert.ok(PRIMARY_SIMPLE_COVERAGE.some((r) => r.column === 'sabre' && r.status === 'expand_cta'));
  assert.ok(PRIMARY_SIMPLE_COVERAGE.some((r) => r.column === '$$' && r.status === 'expand_cta'));
  assert.ok(
    PRIMARY_SIMPLE_COVERAGE.some((r) => r.column === 'TC voucher paid' && r.status === 'expand_cta'),
  );
  assert.ok(
    PRIMARY_SIMPLE_COVERAGE.some((r) => r.column === 'Paid Cash' && r.status === 'expand_cta'),
  );
  assert.ok(
    PRIMARY_SIMPLE_COVERAGE.some((r) => r.column === 'online price' && r.status === 'simple'),
  );
  assert.ok(
    PRIMARY_SIMPLE_COVERAGE.some((r) => r.column === 'account' && r.status === 'expand_cta'),
  );
});

test('Cap1 channel detection + Cap1 confirmation label', () => {
  assert.equal(isCap1BookingChannel({ howBooked: 'Capital One' }), true);
  assert.equal(isCap1BookingChannel({ methodName: 'Capital One Travel' }), true);
  assert.equal(isCap1BookingChannel({ methodName: 'GDS', howBooked: 'Cash / GDS' }), false);
  assert.equal(
    sheetSourceConfirmationLabel({ howBooked: 'Capital One', methodName: 'Capital One' }),
    'Cap1 confirmation',
  );
  assert.equal(
    sheetSourceConfirmationLabel({ methodName: 'GDS' }),
    'Confirmation at GDS',
  );
});

test('Type date + confirmation labels (rule 03) still Simple-ready', () => {
  assert.deepEqual(travelDateLabels('Flight', 'Round Trip'), {
    start: 'Depart',
    end: 'Return',
  });
  assert.deepEqual(travelDateLabels('Hotel'), { start: 'Check-in', end: 'Check-out' });
  assert.deepEqual(travelDateLabels('Car'), { start: 'Pick-up', end: 'Drop-off' });
  assert.equal(bookingTypeConfirmationLabel('Flight'), 'Airline confirmation');
  assert.equal(bookingTypeConfirmationLabel('Hotel'), 'Hotel confirmation');
  assert.equal(bookingTypeConfirmationLabel('Car'), 'Rental confirmation');
});

test('Simple shell = Excel columns only; Sabre/Account/Paid Cash/TC on Expand', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  const preview = readFileSync(
    join(process.cwd(), 'src/components/booking-entry-expand-preview.tsx'),
    'utf8',
  );
  assert.match(entry, /booking-mock-sheet-extras/);
  assert.match(entry, /Online price \(reference only\)/);
  assert.match(entry, /Cap1 confirmation/);
  assert.match(entry, /Travelers \(Pax\)/);
  // Expand is header Simple/Expand only (no duplicate bottom CTA).
  assert.match(entry, /BOOKING_ENTRY_DEPTH\.expand/);
  assert.doesNotMatch(entry, /booking-mock-expand-cta/);
  assert.match(entry, /Booked through/);
  // No instructional walls on Simple.
  assert.doesNotMatch(entry, /Never invent sale from Paid columns/);
  assert.doesNotMatch(entry, /Same Cap1 trip — not a second booking/);
  assert.doesNotMatch(entry, /Blank = Unknown \(not \$0\)/);
  assert.doesNotMatch(entry, /Does not override Sale price/);
  assert.doesNotMatch(entry, /for Costs \(How booked/);
  // Depth fields live on Expand, not Simple dump.
  const mockExtrasStart = entry.indexOf('booking-mock-sheet-extras');
  assert.ok(mockExtrasStart > 0);
  const mockExtrasSlice = entry.slice(mockExtrasStart, mockExtrasStart + 1200);
  assert.doesNotMatch(mockExtrasSlice, /Sabre \/ GDS \(optional\)/);
  assert.doesNotMatch(mockExtrasSlice, /Paid Cash evidence \(optional\)/);
  assert.doesNotMatch(mockExtrasSlice, /TC voucher paid \(optional\)/);
  assert.doesNotMatch(mockExtrasSlice, /Account \(optional\)/);
  assert.match(preview, /Sabre \/ GDS \(Expand\)/);
  assert.match(preview, /Paid Cash evidence \(Expand\)/);
  assert.match(preview, /TC voucher paid \(Expand\)/);
  assert.match(preview, /Account \(Expand\)/);
  assert.match(entry, /details\.sabre|sabre: String\(v\.sabre_reference/);
  assert.match(entry, /voucher_hotel_confirmation:/);
  assert.match(entry, /account: String\(v\.sheet_account/);
  // PDF #4: Simple and Expanded both edit trip type (One way hides Return).
  assert.match(entry, /FlightTripFields/);
  assert.match(preview, /FlightTripFields/);
  // Margin $$/% stay Expand helpers — not primary Sale fields on money row.
  const moneyStart = entry.indexOf('className="booking-mock-money-row"');
  assert.ok(moneyStart > 0);
  const moneySlice = entry.slice(moneyStart, moneyStart + 4500);
  assert.doesNotMatch(moneySlice, /fixed_margin/);
  assert.doesNotMatch(moneySlice, /discount_percent/);
});
