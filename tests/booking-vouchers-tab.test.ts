import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  bookingVoucherCreditAddDefaults,
  bookingVoucherCreditCount,
  bookingVoucherCreditRows,
  isBookingVoucherCreditFunding,
} from '../src/lib/booking-vouchers-tab';

test('voucher/credit funding detection excludes cash and Sruly fee', () => {
  assert.equal(isBookingVoucherCreditFunding({ kind: 'Voucher' }), true);
  assert.equal(isBookingVoucherCreditFunding({ kind: 'Airline credit' }), true);
  assert.equal(isBookingVoucherCreditFunding({ kind: 'Capital One credit' }), true);
  assert.equal(isBookingVoucherCreditFunding({ kind: 'Card' }), false);
  assert.equal(isBookingVoucherCreditFunding({ kind: 'Cash', notes: 'Sruly fee $50/PNR' }), false);
});

test('table rows: Incomplete face/cost ≠ invent $0; My stock when Padova asset', () => {
  const rows = bookingVoucherCreditRows({
    canViewCost: true,
    assets: [
      {
        id: 'a1',
        name: 'United travel voucher',
        kind: 'Voucher',
        ownership: 'Padova',
        balance: 60_000,
        remaining_basis: 48_000,
        opening_quantity: 100_000,
        cost: 80_000,
      },
    ],
    funding: [
      {
        id: 'f1',
        kind: 'Voucher',
        asset_id: 'a1',
        asset: 'United travel voucher',
        face_amount: 40000,
        unit: 'money',
        cost: 32000,
        reversed: false,
      },
      {
        id: 'f2',
        kind: 'Card',
        face_amount: 10000,
        unit: 'money',
        cost: 10000,
      },
      {
        id: 'f3',
        kind: 'Hotel credit',
        face_amount: null,
        cost: null,
        seller_name: 'Marriott',
      },
    ],
  });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].item, 'United travel voucher');
  assert.equal(rows[0].face_cents, 40000);
  assert.equal(rows[0].cost_cents, 32000);
  assert.equal(rows[0].remaining_face_cents, 60_000);
  assert.equal(rows[0].remaining_basis_cents, 48_000);
  assert.equal(rows[0].acquisition_percent_label, '80% of face');
  assert.equal(rows[0].from_label, 'My stock');
  assert.equal(rows[1].face_cents, null);
  assert.equal(rows[1].cost_cents, null);
  assert.equal(rows[1].from_label, 'Marriott');
  assert.equal(bookingVoucherCreditCount([{ id: 'f1', kind: 'Voucher', reversed: true }]), 0);
  assert.equal(bookingVoucherCreditCount([{ id: 'f1', kind: 'Voucher', reversed: false }]), 1);
});

test('Add voucher seeds fund kind Voucher on booking', () => {
  assert.deepEqual(bookingVoucherCreditAddDefaults('b1'), {
    booking_id: 'b1',
    kind: 'Voucher',
  });
});

test('booking Vouchers tab wires mock table + Add button', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /bookingVoucherCreditRows/);
  assert.match(workspace, /bookingVoucherCreditAddDefaults/);
  assert.match(workspace, /\+ Voucher or credit/);
  assert.match(workspace, /booking-vouchers-table/);
  assert.match(workspace, /Face used/);
  assert.match(workspace, /Cost to me/);
  assert.match(workspace, /Remaining face/);
  assert.match(workspace, /Remaining basis/);
});
