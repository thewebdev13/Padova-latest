import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  formatStillToComeCents,
  refundIsOutstanding,
  refundOutstandingStatus,
  refundOutstandingStatusLabel,
} from '../src/lib/refund-outstanding-status';

test('QA-1058 style partial supplier refund is still to come, not Paid', () => {
  const refund = {
    supplier_expected: 660_00,
    received: 600_00,
    received_forms: 'cash',
    customer_due: 600_00,
    paid: 600_00,
    handed_over: 0,
  };
  assert.equal(refundOutstandingStatusLabel(refund), '$60 still to come');
  assert.notEqual(refundOutstandingStatusLabel(refund), 'Paid');
  const status = refundOutstandingStatus(refund);
  assert.equal(status.supplier_shortfall_cents, 60_00);
  assert.equal(status.customer_status, 'paid');
});

test('customer shortfall also says still to come when supplier is settled', () => {
  const refund = {
    supplier_expected: 100_00,
    received: 100_00,
    customer_due: 200_00,
    paid: 50_00,
    handed_over: 0,
  };
  assert.equal(refundOutstandingStatusLabel(refund), '$150 still to come');
});

test('fully settled refund can say Paid', () => {
  const refund = {
    supplier_expected: 100_00,
    received: 100_00,
    customer_due: 80_00,
    paid: 80_00,
    handed_over: 0,
  };
  assert.equal(refundOutstandingStatusLabel(refund), 'Paid');
});

test('zero/zero supplier with settled customer is not Outstanding', () => {
  assert.equal(
    refundIsOutstanding({
      supplier_expected: 0,
      received: 0,
      customer_due: 0,
      paid: 0,
      handed_over: 0,
    }),
    false,
  );
  assert.equal(
    refundIsOutstanding({
      supplier_expected: 660_00,
      received: 600_00,
      customer_due: 600_00,
      paid: 600_00,
    }),
    true,
  );
});

test('still-to-come formatting matches SAMPLE whole dollars', () => {
  assert.equal(formatStillToComeCents(60_00), '$60 still to come');
  assert.equal(formatStillToComeCents(60_50), '$60.50 still to come');
});

test('Refunds page wires outstanding status (not customer-only Paid)', () => {
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(ws, /refundOutstandingStatusLabel/);
  assert.match(ws, /refund-outstanding-status/);
});
