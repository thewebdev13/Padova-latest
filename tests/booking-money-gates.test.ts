import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import {
  hotelCommissionEntryTerms,
  postedRetainedCents,
} from '../src/lib/booking-commission-split';
import {
  buildCommissionArrivalTodos,
  COMMISSION_ARRIVAL_DAYS_AFTER_STAY,
} from '../src/lib/hotel-checkout-commission';
import { bookingReferrerTabRows } from '../src/lib/booking-referrer-tab';
import { referralCancelEffect } from '../src/lib/referral-cancel';
import {
  referralGateBlocksPayable,
  referralHoldForPayableWhen,
} from '../src/lib/referrer-payable';
import {
  supplierReceiptIsCreditOrVoucher,
  supplierReceiptPostsCash,
} from '../src/lib/refund-receipt-kind';
import { gdsCommissionExpectedSeed } from '../src/lib/gds-commissionable';
import { createDatabase, migrate, Database, one } from '../src/lib/db';
import { bootstrapOwner, login, sessionActor } from '../src/lib/users';
import { Actor } from '../src/lib/permissions';
import { execute, economics } from '../src/lib/finance';
import { payableStates } from '../src/lib/commission-payables';
import { businessDate } from '../src/lib/business-date';
import { declareNoSupplierCost } from './helpers';

test('10/90 only on an explicit IATA collecting-agency booking', () => {
  const iata = hotelCommissionEntryTerms({
    collectingAgency: true,
    grossCents: 10000,
    splitChanged: false,
  });
  assert.equal(iata.agency_retained, 1000);
  assert.equal(iata.agency_keep_bps, 1000);
  assert.equal(iata.collecting_agency, true);
  assert.equal((iata as { notes?: string }).notes, undefined);
  assert.equal(10000 - 1000, 9000);

  const hotel = hotelCommissionEntryTerms({
    collectingAgency: false,
    grossCents: 10000,
    splitChanged: false,
  });
  assert.equal(hotel.agency_retained, undefined);
  assert.equal(hotel.collecting_agency, undefined);

  const cash = gdsCommissionExpectedSeed('No');
  assert.equal(cash?.expected, 'No');
  assert.equal((cash as { agency_retained?: number } | undefined)?.agency_retained, undefined);
  assert.equal(
    postedRetainedCents({
      grossCents: 10000,
      isIataPartner: false,
      retainedCents: 0,
      splitChanged: false,
    }),
    0,
  );
  assert.notEqual(
    postedRetainedCents({
      grossCents: 10000,
      isIataPartner: false,
      retainedCents: 0,
      splitChanged: false,
    }),
    1000,
  );
});

test('St Regis 9% and Fallview fixed amount stay on that booking', () => {
  const stRegis = hotelCommissionEntryTerms({
    collectingAgency: true,
    grossCents: 100000,
    splitChanged: true,
    keepBps: 900,
  });
  assert.equal(stRegis.agency_retained, 9000);
  assert.notEqual(stRegis.agency_retained, 10000);

  const martyRoom = hotelCommissionEntryTerms({
    collectingAgency: false,
    grossCents: 100000,
    splitChanged: true,
    keepBps: 1000,
  });
  assert.equal(martyRoom.collecting_agency, undefined);
  assert.equal(martyRoom.agency_retained, 10000);

  const fallview = hotelCommissionEntryTerms({
    collectingAgency: false,
    grossCents: 80000,
    splitChanged: true,
    fixedRetainedCents: 2500,
  });
  assert.equal(fallview.agency_retained, 2500);
  assert.notEqual(fallview.agency_retained, 8000);
});

test('referral stays blocked until the gating commission is received', () => {
  const base = {
    commissionConfirmed: false,
    commissionIncomplete: false,
    expectedCommission: 0,
    receivedCommission: 0,
    customerBalance: 0,
    travelEnd: '2026-10-01',
    today: '2026-12-01',
  };
  assert.equal(
    referralHoldForPayableWhen({ ...base, rule: 'After commission received' }),
    'Commission receipt pending',
  );
  assert.equal(
    referralHoldForPayableWhen({
      ...base,
      rule: 'After commission received',
      commissionConfirmed: true,
      expectedCommission: 9000,
      receivedCommission: 9000,
    }),
    '',
  );
  assert.equal(
    referralHoldForPayableWhen({
      ...base,
      rule: 'After commission confirmed',
      commissionConfirmed: true,
      expectedCommission: 9000,
      receivedCommission: 0,
    }),
    '',
  );
  assert.equal(
    referralGateBlocksPayable({
      payable_when: 'After commission received',
      hold_reason: 'Commission receipt pending',
      status: 'Commission receipt pending',
    }),
    true,
  );
  const [row] = bookingReferrerTabRows(
    [
      {
        id: 'r1',
        booking_id: 'b1',
        referrer: 'Ada',
        payable_when: 'After commission received',
        hold_reason: 'Commission receipt pending',
        status: 'Commission receipt pending',
        accrued: 2000,
        outstanding: 2000,
        paid: 0,
        rate_bps: 0,
      },
    ],
    'b1',
  );
  assert.equal(row?.status, 'expected');
  assert.notEqual(row?.status, 'confirmed');
  assert.notEqual(row?.status, 'received');
});

test('cancel drops unpaid referral math and keeps a paid referral for recovery', () => {
  assert.equal(referralCancelEffect({ cancellationRule: 'Realized economics', paidCents: 0 }), 'drop_unpaid');
  assert.equal(referralCancelEffect({ cancellationRule: 'Realized economics', paidCents: 2000 }), 'recover_paid');
  assert.equal(
    referralCancelEffect({ cancellationRule: 'Retain agreed amount', paidCents: 2000 }),
    'retain',
  );
});

test('expected airline credit is not a cash journal; fare difference is not a Padova fee', () => {
  assert.equal(supplierReceiptPostsCash('cash'), true);
  assert.equal(supplierReceiptPostsCash('Airline credit'), false);
  assert.equal(supplierReceiptIsCreditOrVoucher('Airline credit'), true);
  assert.equal(supplierReceiptIsCreditOrVoucher('Voucher'), true);
  assert.equal(supplierReceiptPostsCash('credit'), false);
});

test('commission arrival to-do is about 30 days after stay and is not a receipt', () => {
  assert.equal(COMMISSION_ARRIVAL_DAYS_AFTER_STAY, 30);
  const booking = {
    id: 'b1',
    code: 'H-1',
    product: 'Hotel',
    travel_end: '2026-10-01',
    itinerary: {
      operational_entry: {
        how_booked: 'Hotel with commission',
        commission: { expected: 'Yes' },
      },
    },
  };
  assert.equal(buildCommissionArrivalTodos([booking], [], '2026-10-20').length, 0);
  const due = buildCommissionArrivalTodos([booking], [], '2026-11-15');
  assert.equal(due.length, 1);
  assert.equal(due[0]?.due_on, '2026-10-31');
  assert.equal(due[0]?.kind, 'Commission');
  assert.match(due[0]?.detail || '', /not a receipt/i);
  assert.equal(due[0]?.amount, null);
  const dated = buildCommissionArrivalTodos(
    [
      {
        ...booking,
        itinerary: {
          operational_entry: {
            how_booked: 'Hotel with commission',
            commission: { expected: 'Yes', due_on: '2026-10-05', amount: 9000 },
          },
        },
      },
    ],
    [],
    '2026-10-06',
  );
  assert.equal(dated[0]?.due_on, '2026-10-05');
  assert.equal(dated[0]?.amount, 9000);
});

let db: Database, owner: Actor;
const date = '2026-11-25';

before(async () => {
  db = await createDatabase(true);
  await migrate(db);
  const u = await bootstrapOwner(db, {
    name: 'Money Gate Owner',
    email: 'money-gates@example.invalid',
    password: 'Synthetic owner password for money gate tests',
  });
  owner = (await sessionActor(
    db,
    (await login(db, { email: u.email, password: 'Synthetic owner password for money gate tests' }))
      .token,
  ))!;
});

after(async () => {
  await db.close();
});

async function party(name: string, roles: string[]) {
  return execute(db, owner, {
    id: randomUUID(),
    kind: 'party',
    data: { kind: 'person', name, roles },
  });
}

async function bookingFor(customerId: string, supplierId: string, summary: string) {
  const booking = await execute(db, owner, {
    id: randomUUID(),
    kind: 'booking',
    data: {
      customer_id: customerId,
      supplier_id: supplierId,
      product: 'Hotel',
      channel: 'Direct',
      summary,
      booked_on: date,
      travel_start: '2026-10-01',
      travel_end: '2026-10-03',
      sale: 100000,
    },
  });
  await declareNoSupplierCost(db, booking.id, date);
  return booking;
}

async function statesFor(bookingId: string) {
  const today = await businessDate(db);
  const row = await one(db, 'SELECT * FROM bookings WHERE id=$1', [bookingId]);
  const bal = await one(db, 'SELECT * FROM booking_balances WHERE id=$1', [bookingId]);
  const eco = await economics(db, bookingId);
  return payableStates(db, { ...row, ...bal, ...eco }, today);
}

test('posted IATA keep is 10% and a normal commission is not rewritten to 10/90', async () => {
  const customer = await party('IATA Guest', ['customer', 'traveler']);
  const supplier = await party('IATA Hotel', ['seller']);
  const direct = await party('Direct Hotel', ['seller']);
  const booking = await bookingFor(customer.id, supplier.id, 'IATA split booking');
  const iata = await execute(db, owner, {
    id: randomUUID(),
    kind: 'commission',
    data: {
      booking_id: booking.id,
      payer_id: supplier.id,
      gross: 10000,
      retained: 0,
      is_iata_partner: true,
      due_on: date,
      date,
    },
  });
  assert.equal(Number(iata.retained), 1000);
  assert.equal(Boolean(iata.is_iata_partner), true);
  const plain = await execute(db, owner, {
    id: randomUUID(),
    kind: 'commission',
    data: {
      booking_id: booking.id,
      payer_id: direct.id,
      gross: 10000,
      retained: 0,
      is_iata_partner: false,
      due_on: date,
      date,
    },
  });
  assert.equal(Number(plain.retained), 0);
  assert.equal(Boolean(plain.is_iata_partner), false);
});

test('referral is not payable until the required commission receipt exists', async () => {
  const customer = await party('Gate Guest', ['customer', 'traveler']);
  const supplier = await party('Gate Hotel', ['seller']);
  const referrer = await party('Gate Referrer', ['referrer']);
  const booking = await bookingFor(customer.id, supplier.id, 'Referral gate booking');
  await execute(db, owner, {
    id: randomUUID(),
    kind: 'referral',
    data: {
      booking_id: booking.id,
      referrer_id: referrer.id,
      basis: 'fixed',
      rate_bps: 0,
      fixed_amount: 2000,
      percentage_basis: 'profit',
      due_on: date,
      date,
      reason: 'Payable only after commission arrives',
      earned: true,
      payable_when: 'After commission received',
      cancellation_rule: 'Realized economics',
    },
  });
  const before = await statesFor(booking.id);
  assert.equal(before[0].hold_reason, 'Commission receipt pending');
  assert.equal(Number(before[0].payable_now), 0);
  assert.notEqual(before[0].status, 'Payable');
  assert.notEqual(before[0].status, 'Paid');

  const commission = await execute(db, owner, {
    id: randomUUID(),
    kind: 'commission',
    data: {
      booking_id: booking.id,
      payer_id: supplier.id,
      gross: 10000,
      retained: 1000,
      is_iata_partner: true,
      due_on: date,
      date,
    },
  });
  const confirmed = await statesFor(booking.id);
  assert.equal(confirmed[0].hold_reason, 'Commission receipt pending');
  assert.notEqual(confirmed[0].status, 'Payable');
  assert.notEqual(confirmed[0].status, 'Paid');

  const payment = await execute(db, owner, {
    id: randomUUID(),
    kind: 'payment',
    data: {
      party_id: supplier.id,
      direction: 'commission',
      amount: 9000,
      date,
      method: 'ACH',
    },
  });
  await execute(db, owner, {
    id: randomUUID(),
    kind: 'commission_receipt',
    data: { commission_id: commission.id, payment_id: payment.id, amount: 9000, date },
  });
  const after = await statesFor(booking.id);
  assert.equal(after[0].hold_reason, '');
  assert.equal(Number(after[0].payable_now), 2000);
  assert.equal(after[0].status, 'Payable');
});

test('cancel drops an unpaid referral and records recovery without deleting a payout', async () => {
  const customer = await party('Cancel Guest', ['customer', 'traveler']);
  const supplier = await party('Cancel Hotel', ['seller']);
  const referrer = await party('Cancel Referrer', ['referrer']);
  const unpaidBooking = await bookingFor(customer.id, supplier.id, 'Unpaid referral cancel');
  await execute(db, owner, {
    id: randomUUID(),
    kind: 'referral',
    data: {
      booking_id: unpaidBooking.id,
      referrer_id: referrer.id,
      basis: 'fixed',
      rate_bps: 0,
      fixed_amount: 1500,
      due_on: date,
      date,
      reason: 'Unpaid share',
      earned: true,
      payable_when: 'When earned',
      cancellation_rule: 'Realized economics',
    },
  });
  await execute(db, owner, {
    id: randomUUID(),
    kind: 'cancel',
    data: {
      booking_id: unpaidBooking.id,
      supplier_expected: 0,
      customer_due: 0,
      charge_reduction: 0,
      due_on: date,
      date,
      reason: 'Guest cancelled before the referral was paid',
    },
  });
  const unpaid = await statesFor(unpaidBooking.id);
  assert.equal(Number(unpaid[0].accrued), 0);
  assert.equal(Number(unpaid[0].expected_due), 0);
  const drop = await one(
    db,
    `SELECT reason, active FROM commission_payable_revisions WHERE referral_id=$1 ORDER BY revision DESC LIMIT 1`,
    [unpaid[0].id],
  );
  assert.equal(drop.active, false);
  assert.match(String(drop.reason), /unpaid referral obligation dropped/i);

  const paidBooking = await bookingFor(customer.id, supplier.id, 'Paid referral cancel');
  const referral = await execute(db, owner, {
    id: randomUUID(),
    kind: 'referral',
    data: {
      booking_id: paidBooking.id,
      referrer_id: referrer.id,
      basis: 'fixed',
      rate_bps: 0,
      fixed_amount: 2000,
      due_on: date,
      date,
      reason: 'Already paid share',
      earned: true,
      payable_when: 'When earned',
      cancellation_rule: 'Realized economics',
    },
  });
  const payout = await execute(db, owner, {
    id: randomUUID(),
    kind: 'pay_referral',
    data: {
      referral_id: referral.id,
      amount: 2000,
      date,
      method: 'Zelle',
      reference: 'synthetic referral payout',
    },
  });
  const paymentId = (
    await one(db, 'SELECT payment_id FROM referral_payments WHERE id=$1', [payout.id])
  ).payment_id;
  const beforePay = await one(db, 'SELECT amount FROM payments WHERE id=$1', [paymentId]);
  await execute(db, owner, {
    id: randomUUID(),
    kind: 'cancel',
    data: {
      booking_id: paidBooking.id,
      supplier_expected: 0,
      customer_due: 0,
      charge_reduction: 0,
      due_on: date,
      date,
      reason: 'Economics reversed after the referral was paid',
    },
  });
  const still = await one(db, 'SELECT id, amount FROM payments WHERE id=$1', [paymentId]);
  assert.equal(still.id, paymentId);
  assert.equal(Number(still.amount), Number(beforePay.amount));
  const link = await one(
    db,
    'SELECT id FROM referral_payments WHERE referral_id=$1 AND payment_id=$2',
    [referral.id, paymentId],
  );
  assert.ok(link.id);
  const recovery = await one(
    db,
    `SELECT reason FROM commission_payable_revisions WHERE referral_id=$1 ORDER BY revision DESC LIMIT 1`,
    [referral.id],
  );
  assert.match(String(recovery.reason), /original payout kept/i);
  const paidState = await statesFor(paidBooking.id);
  assert.ok(Number(paidState[0].recovery_due) > 0);
  assert.equal(Number(paidState[0].paid), 2000);
});

test('expected airline credit does not post cash; fare difference is not a Padova fee', async () => {
  const customer = await party('Refund Guest', ['customer', 'traveler']);
  const supplier = await party('Refund Airline', ['seller']);
  const booking = await bookingFor(customer.id, supplier.id, 'Airline credit expected');
  const refund = await execute(db, owner, {
    id: randomUUID(),
    kind: 'cancel',
    data: {
      booking_id: booking.id,
      supplier_expected: 4000,
      supplier_form: 'credit',
      customer_due: 0,
      charge_reduction: 0,
      due_on: date,
      date,
      reason: 'Airline promised a credit, not cash',
    },
  });
  assert.match(String(refund.reason), /Supplier return form: credit/);
  const expectedCash = await one(
    db,
    `SELECT count(*)::int n FROM journal_lines WHERE booking_id=$1 AND account='cash'`,
    [booking.id],
  );
  assert.equal(Number(expectedCash.n), 0);
  const movements = await one(
    db,
    'SELECT count(*)::int n FROM refund_movements WHERE refund_id=$1',
    [refund.id],
  );
  assert.equal(Number(movements.n), 0);
  const bank = await one(
    db,
    `SELECT count(*)::int n FROM payments WHERE direction='supplier_refund' AND party_id=$1`,
    [supplier.id],
  );
  assert.equal(Number(bank.n), 0);

  await execute(db, owner, {
    id: randomUUID(),
    kind: 'receive_refund',
    data: {
      refund_id: refund.id,
      amount: 4000,
      form: 'Airline credit',
      date,
      new_asset: { name: 'Synthetic airline credit', issuer: 'Test Air' },
    },
  });
  const afterCash = await one(
    db,
    `SELECT count(*)::int n FROM journal_lines WHERE booking_id=$1 AND account='cash'`,
    [booking.id],
  );
  assert.equal(Number(afterCash.n), 0);
  const creditMove = await one(
    db,
    `SELECT form, payment_id FROM refund_movements WHERE refund_id=$1 AND kind='supplier_received'`,
    [refund.id],
  );
  assert.equal(creditMove.form, 'Airline credit');
  assert.equal(creditMove.payment_id, null);

  const changeBooking = await execute(db, owner, {
    id: randomUUID(),
    kind: 'booking',
    data: {
      customer_id: customer.id,
      supplier_id: supplier.id,
      product: 'Flight',
      channel: 'Direct',
      summary: 'Fare difference change',
      booked_on: date,
      travel_start: '2026-10-01',
      travel_end: '2026-10-03',
      sale: 100000,
    },
  });
  await execute(db, owner, {
    id: randomUUID(),
    kind: 'booking_change',
    data: {
      booking_id: changeBooking.id,
      date,
      reason: 'Airline reticketed the fare',
      fare_difference: 4500,
    },
  });
  const fare = await one(
    db,
    `SELECT kind FROM funding_components WHERE booking_id=$1 AND kind='Fare difference'`,
    [changeBooking.id],
  );
  assert.equal(fare.kind, 'Fare difference');
  const fee = await one(
    db,
    `SELECT count(*)::int n FROM charges WHERE booking_id=$1 AND kind IN ('Padova change fee','booking fee')`,
    [changeBooking.id],
  );
  assert.equal(Number(fee.n), 0);
});
