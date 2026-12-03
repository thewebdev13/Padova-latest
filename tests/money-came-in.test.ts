import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  MONEY_CAME_IN_BOOKING_HASH_KEY,
  MONEY_CAME_IN_MODE,
  MONEY_CAME_IN_PARTY_HASH_KEY,
  moneyCameInCardFeeAllocationError,
  moneyCameInFillAllocations,
  moneyCameInOpenBookings,
  moneyCameInOwedCents,
  readMoneyCameInMode,
  readMoneyCameInSeed,
  withMoneyCameInMode,
} from '../src/lib/money-came-in';

const bookings = [
  {
    id: 'b-new',
    booked_on: '2026-11-20',
    customer_id: 'p1',
    customer: 'Cohen',
    customer_balance: 90_000,
    code: 'PDV-2',
  },
  {
    id: 'b-old',
    booked_on: '2026-11-01',
    customer_id: 'p1',
    customer: 'Cohen',
    customer_balance: 100_000,
    code: 'PDV-1',
  },
  {
    id: 'b-other',
    booked_on: '2026-10-01',
    customer_id: 'p2',
    customer: 'Weiss',
    customer_balance: 50_000,
    code: 'PDV-3',
  },
  {
    id: 'b-unknown',
    booked_on: '2026-09-01',
    customer_id: 'p1',
    customer: 'Cohen',
    customer_balance: null,
    code: 'PDV-X',
  },
  {
    id: 'b-paid',
    booked_on: '2026-08-01',
    customer_id: 'p1',
    customer: 'Cohen',
    customer_balance: 0,
    code: 'PDV-0',
  },
];

test('Unknown / zero balance never count as open owed', () => {
  assert.equal(moneyCameInOwedCents(bookings[3]), null);
  assert.equal(moneyCameInOwedCents(bookings[4]), null);
  assert.equal(moneyCameInOwedCents(bookings[1]), 100_000);
});

test('open bookings require From first, then that customer only (PDF #12c)', () => {
  assert.deepEqual(moneyCameInOpenBookings(bookings), []);
  assert.deepEqual(moneyCameInOpenBookings(bookings, ''), []);
  assert.deepEqual(moneyCameInOpenBookings(bookings, null), []);
  const p1 = moneyCameInOpenBookings(bookings, 'p1');
  assert.deepEqual(
    p1.map((b) => b.id),
    ['b-old', 'b-new'],
  );
  const p2 = moneyCameInOpenBookings(bookings, 'p2');
  assert.deepEqual(
    p2.map((b) => b.id),
    ['b-other'],
  );
});

test('fill oldest-first capped at owed; leftover is customer credit', () => {
  const full = moneyCameInFillAllocations(250_000, bookings, ['b-new', 'b-old']);
  assert.deepEqual(full.lines, [
    { booking_id: 'b-old', amount_cents: 100_000 },
    { booking_id: 'b-new', amount_cents: 90_000 },
  ]);
  assert.equal(full.leftover_cents, 60_000);

  const partial = moneyCameInFillAllocations(40_000, bookings, ['b-new', 'b-old']);
  assert.deepEqual(partial.lines, [{ booking_id: 'b-old', amount_cents: 40_000 }]);
  assert.equal(partial.leftover_cents, 0);

  const none = moneyCameInFillAllocations(50_000, bookings, []);
  assert.deepEqual(none.lines, []);
  assert.equal(none.leftover_cents, 50_000);

  const zero = moneyCameInFillAllocations(0, bookings, ['b-old']);
  assert.deepEqual(zero.lines, []);
});

test('Payments mode hash is money-came-in on same Payments route', () => {
  assert.equal(readMoneyCameInMode(''), false);
  assert.equal(readMoneyCameInMode('#mode=money-came-in'), true);
  assert.equal(readMoneyCameInMode('#payment=abc&mode=money-came-in'), true);
  assert.equal(withMoneyCameInMode('', true), `#mode=${MONEY_CAME_IN_MODE}`);
  assert.equal(withMoneyCameInMode('#mode=money-came-in', false), '');
  assert.match(withMoneyCameInMode('#payment=x', true), /mode=money-came-in/);
  assert.doesNotMatch(withMoneyCameInMode('#payment=x&mode=money-came-in', false), /mode=/);

  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /MoneyCameIn/);
  assert.match(workspace, /Money came in/);
  assert.match(workspace, /readMoneyCameInMode|withMoneyCameInMode/);
  assert.match(workspace, /direction: 'customer'/);
  assert.doesNotMatch(workspace, /nav-item-sub/);
  assert.match(workspace, /openMoneyCameIn\(\)/);
  const form = readFileSync(join(process.cwd(), 'src/components/money-came-in.tsx'), 'utf8');
  assert.match(form, /goes to customer credit/);
});

test('booking seed uses mci_booking/mci_party (not booking= record key)', () => {
  const seeded = withMoneyCameInMode('', true, {
    booking_id: 'b-1',
    party_id: 'p-1',
  });
  assert.match(seeded, new RegExp(`mode=${MONEY_CAME_IN_MODE}`));
  assert.match(seeded, new RegExp(`${MONEY_CAME_IN_BOOKING_HASH_KEY}=b-1`));
  assert.match(seeded, new RegExp(`${MONEY_CAME_IN_PARTY_HASH_KEY}=p-1`));
  assert.doesNotMatch(seeded, /(?:^|[?#&])booking=/);
  assert.deepEqual(readMoneyCameInSeed(seeded), {
    booking_id: 'b-1',
    party_id: 'p-1',
  });
  assert.equal(withMoneyCameInMode(seeded, false), '');
  assert.deepEqual(readMoneyCameInSeed(''), { booking_id: undefined, party_id: undefined });
});

test('Money came in is a Payments page action (not a second ledger or sidebar sub-link)', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /openMoneyCameIn\(\)/);
  assert.match(workspace, /Money came in/);
  assert.match(workspace, /setMoneyCameIn\(false\)/);
  assert.doesNotMatch(workspace, /go\('Money came in'\)/);
  assert.doesNotMatch(workspace, /nav-item-sub/);
});

test('booking Payments + Money came in opens Payments mode with seed (not payment modal)', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /openMoneyCameIn\(\{[\s\S]*booking_id:[\s\S]*party_id:/);
  assert.match(workspace, /seed=\{moneyCameInSeed\}/);
  const form = readFileSync(join(process.cwd(), 'src/components/money-came-in.tsx'), 'utf8');
  assert.match(form, /seed\?:/);
  assert.match(form, /seedBooking/);
});

test('person customer Money came in / deposit seed From (same Payments mode)', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /openMoneyCameIn\(\{\s*party_id: String\(p\.id\)\s*\}\)/);
  assert.match(
    workspace,
    /openMoneyCameIn\(\{[\s\S]*party_id: String\(p\.id\)[\s\S]*reference: 'Customer deposit'/,
  );
  assert.match(
    workspace,
    /person-payments-card[\s\S]*openMoneyCameIn\(\{\s*party_id: String\(p\.id\)/,
  );
});

test('paste sale forces Manual so cost cannot clobber customer price', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(
    entry,
    /if \(p\.sale !== undefined\) \{[\s\S]*sale_touched = true[\s\S]*sale_seeded_from_cost = false[\s\S]*pricing_method = 'Manual Customer Price'/,
  );
});

test('Money came in Card fee: exactly one booking; separate line ≠ sale', () => {
  assert.equal(moneyCameInCardFeeAllocationError(0, 0), null);
  assert.equal(moneyCameInCardFeeAllocationError(null, 2), null);
  assert.equal(moneyCameInCardFeeAllocationError(290, 1), null);
  assert.match(
    String(moneyCameInCardFeeAllocationError(290, 0)),
    /exactly one booking/,
  );
  assert.match(
    String(moneyCameInCardFeeAllocationError(290, 2)),
    /exactly one booking/,
  );

  const form = readFileSync(join(process.cwd(), 'src/components/money-came-in.tsx'), 'utf8');
  assert.match(form, /isCardPaymentMethod/);
  assert.match(form, /suggestPaymentCardFees/);
  assert.match(form, /Customer card fee/);
  assert.match(form, /Padova card cost/);
  assert.match(form, /customer_card_fee/);
  assert.match(form, /Separate booking charge/);

  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /feeSettings=\{s\.feeSettings\}/);
  assert.match(workspace, /customer_card_fee: data\.customer_card_fee/);
});
