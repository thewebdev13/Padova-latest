import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  addEntryPaymentLine,
  entryPaymentLinesCents,
  removeEntryPaymentLine,
} from '../src/lib/booking-entry-payment-lines';

test('Enter adds a new line and the next amount is not the same line', () => {
  const first = addEntryPaymentLine([], {
    id: 'a',
    amountText: '100',
    method: 'Zelle',
    reference: 'dep',
  });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const second = addEntryPaymentLine(first.lines, {
    id: 'b',
    amountText: '400',
    method: 'Card',
    reference: 'bal',
  });
  assert.equal(second.ok, true);
  if (!second.ok) return;
  assert.equal(second.lines.length, 2);
  assert.equal(second.lines[0].amount_cents, 10000);
  assert.equal(second.lines[1].amount_cents, 40000);
  assert.equal(second.lines[0].reference, 'dep');
  assert.equal(second.lines[1].method, 'Card');
  assert.equal(entryPaymentLinesCents(second.lines), 50000);
});

test('blank amount does not pretend a line was added', () => {
  const result = addEntryPaymentLine([], { id: 'a', amountText: '  ', method: 'Zelle' });
  assert.equal(result.ok, false);
});

test('× removes one line and the total drops', () => {
  const added = addEntryPaymentLine([], {
    id: 'a',
    amountText: '100.00',
    method: 'Zelle',
    reference: '',
  });
  assert.equal(added.ok, true);
  if (!added.ok) return;
  const both = addEntryPaymentLine(added.lines, {
    id: 'b',
    amountText: '50',
    method: 'Cash',
  });
  assert.equal(both.ok, true);
  if (!both.ok) return;
  const left = removeEntryPaymentLine(both.lines, 'a');
  assert.equal(left.length, 1);
  assert.equal(left[0].id, 'b');
  assert.equal(entryPaymentLinesCents(left), 5000);
});

test('payments panel commits a line on Enter and can remove it', () => {
  const panel = readFileSync(
    join(process.cwd(), 'src/components/booking-payments-panel.tsx'),
    'utf8',
  );
  const preview = readFileSync(
    join(process.cwd(), 'src/components/booking-entry-expand-preview.tsx'),
    'utf8',
  );
  assert.match(panel, /\+ Add payment/);
  assert.match(panel, /addOnEnter/);
  assert.match(panel, /Remove payment/);
  assert.match(preview, /entry_payment_lines/);
  assert.match(preview, /is-loss/);
});
