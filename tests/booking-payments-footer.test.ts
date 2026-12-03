import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BOOKING_PAYMENTS_CREDIT_HINT,
  bookingPaymentsFooter,
} from '../src/lib/booking-payments-footer';

test('payments footer: Incomplete ≠ invent; Paid when balance cleared; credit hint', () => {
  assert.equal(bookingPaymentsFooter({ paid: 1, customer_balance: 0, canSale: false }), null);

  const open = bookingPaymentsFooter({
    paid: 250000,
    customer_balance: 90000,
    canSale: true,
  });
  assert.equal(open?.paid_cents, 250000);
  assert.equal(open?.balance_cents, 90000);
  assert.equal(open?.balance_tone, 'warn');
  assert.equal(open?.credit_hint, BOOKING_PAYMENTS_CREDIT_HINT);

  const cleared = bookingPaymentsFooter({
    paid: 340000,
    customer_balance: 0,
    canSale: true,
  });
  assert.equal(cleared?.balance_display, 'Paid');
  assert.equal(cleared?.balance_tone, 'ok');

  const unknown = bookingPaymentsFooter({
    paid: null,
    customer_balance: null,
    canSale: true,
  });
  assert.equal(unknown?.paid_display, 'Incomplete');
  assert.equal(unknown?.balance_display, 'Incomplete');
  assert.equal(unknown?.balance_tone, 'neutral');
});

test('booking Payments tab wires Paid · Balance footer + credit hint', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /bookingPaymentsFooter/);
  assert.match(workspace, /booking-payments-footer/);
  assert.match(workspace, /foot\.credit_hint/);
  assert.match(BOOKING_PAYMENTS_CREDIT_HINT, /customer's credit/);
});
