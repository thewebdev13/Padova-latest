import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bookingReferrerStatusLabel,
  bookingReferrerTabRows,
} from '../src/lib/booking-referrer-tab';

test('referrer tab is empty until a share is added; missing rate and amount stay Incomplete', () => {
  assert.deepEqual(bookingReferrerTabRows([], 'b1'), []);
  const [row] = bookingReferrerTabRows(
    [{ id: 'r1', booking_id: 'b1', referrer: 'Moshe K.' }],
    'b1',
  );
  assert.equal(row?.share, 'Incomplete');
  assert.equal(row?.shareIncomplete, true);
  assert.equal(row?.amountCents, null);
  assert.equal(row?.status, 'expected');
  assert.equal(bookingReferrerStatusLabel('expected'), 'Owed when commission is confirmed');
  assert.equal(row?.payableWhen, 'After commission confirmed');
});

test('known share and amount are kept; other bookings are ignored', () => {
  const rows = bookingReferrerTabRows(
    [
      {
        id: 'r1',
        booking_id: 'b1',
        referrer: 'Moshe K.',
        rate_bps: 2000,
        expected_due: 10100,
        paid: 0,
        outstanding: 10100,
      },
      { id: 'r2', booking_id: 'other', referrer: 'Skip', rate_bps: 1000, expected_due: 1 },
    ],
    'b1',
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.share, '20%');
  assert.equal(rows[0]?.amountCents, 10100);
  assert.equal(rows[0]?.shareIncomplete, false);
});

test('paid share is Paid; confirmed accrual is Payable', () => {
  const [paid] = bookingReferrerTabRows(
    [{ id: 'r1', booking_id: 'b1', referrer: 'A', rate_bps: 1500, paid: 500, outstanding: 0 }],
    'b1',
  );
  assert.equal(paid?.status, 'received');
  assert.equal(bookingReferrerStatusLabel('received'), 'Paid');
  const [ready] = bookingReferrerTabRows(
    [{ id: 'r2', booking_id: 'b1', referrer: 'B', rate_bps: 2000, accrued: 2000, outstanding: 2000 }],
    'b1',
  );
  assert.equal(ready?.status, 'confirmed');
  assert.equal(bookingReferrerStatusLabel('confirmed'), 'Payable');
});
