import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BOOKING_DETAIL_TABS,
  bookingDetailTabCount,
  bookingDetailTabVisible,
  isBookingDetailTabId,
} from '../src/lib/booking-detail-tabs';

test('mock booking tabs cover Payments through Documents (Money Back last / ACL)', () => {
  assert.deepEqual(
    BOOKING_DETAIL_TABS.map((t) => t.id),
    [
      'payments',
      'costs',
      'travelers',
      'vouchers',
      'extras',
      'referrer',
      'documents',
      'money_back',
    ],
  );
  assert.equal(BOOKING_DETAIL_TABS.find((t) => t.id === 'referrer')?.label, 'Referrer');
  assert.equal(BOOKING_DETAIL_TABS.find((t) => t.id === 'money_back')?.label, 'Money Back');
  assert.equal(isBookingDetailTabId('payments'), true);
  assert.equal(isBookingDetailTabId('nope'), false);
});

test('tab counts omit zero / Unknown; panels only show the active tab', () => {
  assert.equal(bookingDetailTabCount('payments', { payments: 2 }), 2);
  assert.equal(bookingDetailTabCount('payments', { payments: 0 }), null);
  assert.equal(bookingDetailTabCount('payments', { payments: null }), null);
  assert.equal(bookingDetailTabVisible('payments', 'payments'), true);
  assert.equal(bookingDetailTabVisible('payments', 'costs'), false);
});

test('booking page wires tab bar and Money came in on Payments tab', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /BookingDetailShell/);
  assert.match(workspace, /booking-detail-tabs/);
  assert.match(workspace, /setBookingDetailTab/);
  assert.match(workspace, /bookingDetailTab === 'payments'/);
  assert.match(workspace, /bookingDetailTab === 'referrer'/);
  assert.match(workspace, /bookingDetailTab === 'money_back'/);
  assert.match(workspace, /bookingHowBookedCostFacts/);
  assert.match(workspace, /openMoneyCameIn\(\)/);
});
