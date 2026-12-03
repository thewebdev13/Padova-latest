import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  SHEET_CAP1_BRWS5J,
  sheetCap1NoDoubleProfitOnReuse,
  sheetCap1OriginalFundingOk,
  sheetCap1TravelCreditCents,
} from '../src/lib/sheet-cap1-brws5j';
import { BOOKING_DETAIL_TABS } from '../src/lib/booking-detail-tabs';
import { BOOKING_ENTRY_EXPAND_PREVIEW_TABS } from '../src/lib/booking-entry-shell';

test('BRWS5J sheet identities: funding + Travel Credit', () => {
  const f = SHEET_CAP1_BRWS5J;
  assert.equal(
    sheetCap1TravelCreditCents(f.original_rate_cents, f.new_rate_cents),
    f.travel_credit_cents,
  );
  assert.equal(
    sheetCap1OriginalFundingOk({
      original_rate_cents: f.original_rate_cents,
      payed_cc_cents: f.payed_cc_cents,
      payed_tc_cents: f.payed_tc_cents,
    }),
    true,
  );
  assert.equal(
    sheetCap1NoDoubleProfitOnReuse({
      first_recognition_done: true,
      reuse_adds_face_to_profit: false,
    }),
    true,
  );
  assert.equal(
    sheetCap1NoDoubleProfitOnReuse({
      first_recognition_done: true,
      reuse_adds_face_to_profit: true,
    }),
    false,
  );
});

test('View and Expand share the same primary tab ids (Documents before Money Back)', () => {
  const primary = BOOKING_DETAIL_TABS.filter((t) => t.id !== 'money_back').map((t) => t.id);
  assert.deepEqual([...BOOKING_ENTRY_EXPAND_PREVIEW_TABS], primary);
});

test('Expand preview + View payments stay inline (no revise money lock)', () => {
  const expand = readFileSync(
    join(process.cwd(), 'src/components/booking-entry-expand-preview.tsx'),
    'utf8',
  );
  assert.match(expand, /BookingPaymentsPanel/);
  assert.match(expand, /BOOKING_COST_QUICK_ADDS/);
  assert.match(expand, /BookingTravelersPanel/);
  assert.match(expand, /BookingReferrerPanel/);
  assert.match(expand, /BookingDocumentsPanel/);
  const paymentsPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-payments-panel.tsx'),
    'utf8',
  );
  const docsPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-documents-panel.tsx'),
    'utf8',
  );
  assert.match(paymentsPanel, /\+ Add payment/);
  assert.match(docsPanel, /BookingDocumentsHistory/);
  assert.match(docsPanel, /<b>Documents<\/b>/);
  assert.match(expand, /booking-money-sum-label">Profit/);
  assert.match(expand, /Travel supplier/);
  assert.doesNotMatch(expand, /Change money on Payments after Save/);

  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(ws, /openBookingMoneyCameIn/);
  assert.match(ws, /bookingTravelerSearchOptions/);
  assert.match(ws, /BookingTravelersPanel/);
  assert.match(ws, /booking-facts-strip-label/);
  assert.match(ws, /Sale Paid Cost Profit Balance/);
  assert.match(ws, /travel_supplier/);
  assert.match(ws, /Remaining face/);
  assert.match(ws, /face ≠ cost/);
  assert.doesNotMatch(ws, /booking-sheet-glance/);
  assert.doesNotMatch(ws, /'Record details'/);
});
