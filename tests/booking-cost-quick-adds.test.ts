import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BOOKING_COST_QUICK_ADDS,
  BOOKING_COST_CANCEL_DISPOSITIONS,
  bookingCostCancelDispositionById,
  bookingCostHasDetailLines,
  bookingCostSimpleSummaryCents,
} from '../src/lib/booking-cost-quick-adds';

test('mock cost quick-adds map to fund kinds (Points / stock / card / fee / other)', () => {
  assert.deepEqual(
    BOOKING_COST_QUICK_ADDS.map((q) => q.id),
    ['points', 'stock', 'cash_card', 'fee', 'other'],
  );
  assert.equal(BOOKING_COST_QUICK_ADDS.find((q) => q.id === 'points')?.fundDefaults.kind, 'Points');
  assert.equal(BOOKING_COST_QUICK_ADDS.find((q) => q.id === 'stock')?.fundDefaults.kind, 'Voucher');
  assert.equal(BOOKING_COST_QUICK_ADDS.find((q) => q.id === 'cash_card')?.fundDefaults.kind, 'Card');
  assert.equal(BOOKING_COST_QUICK_ADDS.find((q) => q.id === 'fee')?.fundDefaults.kind, 'Cash');
  assert.deepEqual(BOOKING_COST_QUICK_ADDS.find((q) => q.id === 'other')?.fundDefaults, {});
});

test('detail lines ignore reversed; simple cost cents omit Incomplete / Unknown', () => {
  assert.equal(bookingCostHasDetailLines([{ reversed: false }]), true);
  assert.equal(bookingCostHasDetailLines([{ reversed: true }]), false);
  assert.equal(bookingCostHasDetailLines([]), false);
  assert.equal(bookingCostHasDetailLines(null), false);
  assert.equal(bookingCostSimpleSummaryCents(false, 289500, false), 289500);
  assert.equal(bookingCostSimpleSummaryCents(true, 289500, false), null);
  assert.equal(bookingCostSimpleSummaryCents(false, 289500, true), null);
  assert.equal(bookingCostSimpleSummaryCents(false, null, false), null);
});

test('booking Costs tab wires mock quick-adds onto fund', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /BOOKING_COST_QUICK_ADDS/);
  assert.match(workspace, /booking-cost-quick-adds/);
  assert.match(workspace, /bookingCostHasDetailLines/);
  assert.match(workspace, /bookingCostSimpleSummaryCents/);
});

test('Plan/mock cancel cost dispositions seed existing commands ≠ invent $0', () => {
  assert.deepEqual(
    BOOKING_COST_CANCEL_DISPOSITIONS.map((d) => d.id),
    ['reuse', 'sell', 'seller_refund', 'write_off'],
  );
  assert.equal(bookingCostCancelDispositionById('reuse')?.kind, 'fund');
  assert.equal(bookingCostCancelDispositionById('sell')?.kind, 'sell_asset');
  assert.equal(bookingCostCancelDispositionById('seller_refund')?.kind, 'cancel');
  assert.equal(bookingCostCancelDispositionById('write_off')?.kind, 'note');
  const writeOff = BOOKING_COST_CANCEL_DISPOSITIONS.find((d) => d.id === 'write_off');
  assert.ok(writeOff);
  assert.match(String(writeOff.defaults('b1').body), /Unknown ≠ \$0/);
  assert.equal(bookingCostCancelDispositionById('nope'), null);

  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /BOOKING_COST_CANCEL_DISPOSITIONS/);
  assert.match(workspace, /If the booking is cancelled/);
  assert.match(workspace, /After cancel cost options/);
});
