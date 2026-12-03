import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  bookingInlineMoneyCameInSeed,
  bookingPaymentInlineDefaultAmount,
  bookingPaymentTabRows,
} from '../src/lib/booking-payments-tab';

test('payment tab rows are customer allocations only; never Incomplete as payment date', () => {
  const rows = bookingPaymentTabRows([
    {
      id: '1',
      direction: 'customer',
      amount: 100_00,
      method: 'Zelle',
      reference: 'Z-1',
      effective_on: '2026-11-26',
    },
    { id: '2', direction: 'supplier', amount: 50_00, method: 'Wire', effective_on: '2026-11-26' },
    { id: '3', direction: 'customer', amount: null, method: 'Card', effective_on: '' },
  ]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].amount_cents, 100_00);
  assert.equal(rows[0].method, 'Zelle');
  assert.equal(rows[0].date, '2026-11-26');
  assert.equal(rows[1].incomplete, true);
  assert.equal(rows[1].date, '');
  assert.notEqual(rows[1].date, 'Incomplete');
});

test('payment tab reads payments.paid_on from booking detail join', () => {
  const rows = bookingPaymentTabRows([
    {
      id: 'alloc-1',
      payment_id: 'pay-1',
      direction: 'customer',
      amount: 80_000,
      method: 'Zelle',
      reference: 'C1-ZELLE',
      paid_on: '2026-12-02',
    },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].date, '2026-12-02');
  assert.equal(rows[0].incomplete, false);
  assert.equal(rows[0].amount_cents, 80_000);
});

test('inline default amount uses positive balance only', () => {
  assert.equal(bookingPaymentInlineDefaultAmount(90_000), '900.00');
  assert.equal(bookingPaymentInlineDefaultAmount(0), '');
  assert.equal(bookingPaymentInlineDefaultAmount(null), '');
  assert.equal(bookingPaymentInlineDefaultAmount(-100), '');
});

test('workspace Payments tab wires table + Add payment inline on booking', () => {
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const paymentsPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-payments-panel.tsx'),
    'utf8',
  );
  const expand = readFileSync(
    join(process.cwd(), 'src/components/booking-entry-expand-preview.tsx'),
    'utf8',
  );
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  // View still inlines the Payments table; Expand uses the shared panel.
  assert.match(ws, /bookingPaymentTabRows/);
  assert.match(ws, /booking-payments-table/);
  assert.match(ws, /\+ Add payment/);
  assert.match(ws, /booking-payments-inline/);
  assert.match(ws, /openMoneyCameIn/);
  assert.match(ws, /booking-payments-plan-more/);
  assert.match(ws, /embeddedOnBooking/);
  assert.match(ws, /paid_on/);
  assert.match(paymentsPanel, /booking-payments-table/);
  assert.match(paymentsPanel, /addButtonLabel = '\+ Add payment'/);
  assert.match(expand, /BookingPaymentsPanel/);
  // Prompt 23 / SAMPLE #3: one consistent + Add payment on composer row (Simple + Expand + View).
  assert.match(expand, /addButtonLabel="\+ Add payment"/);
  assert.match(entry, /booking-mock-pay-add/);
  assert.match(entry, /\+ Add payment/);
  assert.doesNotMatch(entry, /booking-mock-payment-add/);
  // Same ledger — stay on booking (no Payments-page jump for booking tab).
  assert.doesNotMatch(
    ws,
    /newButton\('Add payment', 'payment', \{\s*party_id: b\.customer_id,\s*booking_id: b\.id/,
  );
});

test('inline Money came in seed helper keeps booking_id', () => {
  const seed = bookingInlineMoneyCameInSeed({
    booking_id: 'b1',
    party_id: 'p1',
    amount_text: '900.00',
    method: 'Zelle',
    reference: 'Z-1',
  });
  assert.equal(seed.booking_id, 'b1');
  assert.equal(seed.amount_text, '900.00');
  assert.equal(seed.method, 'Zelle');
});
