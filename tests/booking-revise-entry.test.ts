import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildBookingReviseEntryDefaults,
  buildBookingReviseMoneyFollowups,
  buildBookingReviseSubmit,
} from '../src/lib/booking-revise-entry';

test('revise entry seeds Simple fields without inventing $0', () => {
  const seeded = buildBookingReviseEntryDefaults({
    booking: {
      id: 'b1',
      product: 'Flight',
      customer_id: 'c1',
      sale: 340_000,
      paid: 250_000,
      funding_cost: 210_000,
      travel_start: '2026-06-01',
      travel_end: '2026-06-10',
      booked_on: '2026-01-15',
      reservation_status: 'Booked',
      confirmation_status: 'Confirmed',
      document_status: 'Not prepared',
      itinerary: {
        route: 'TLV to JNB RT',
        trip_type: 'Round Trip',
        operational_entry: { notes: 'points note', how_booked: 'Padova payment' },
      },
    },
    travelerIds: ['t1'],
    primaryTravel: {
      details: {
        origin: 'TLV',
        destination: 'JNB',
        trip_type: 'Round Trip',
        primary_reference: 'ABC123',
      },
    },
  });
  assert.equal(seeded.booking_id, 'b1');
  assert.equal(seeded.sale, '3400.00');
  assert.equal(seeded.received, '2500.00');
  assert.equal(seeded.components[0]?.cost, '2100.00');
  assert.equal(seeded.route, 'TLV to JNB RT');
  assert.equal(seeded.origin, 'TLV');
  assert.equal(seeded.destination, 'JNB');
  assert.equal(seeded.notes, 'points note');
  assert.equal(seeded.primary_reference, 'ABC123');
  assert.equal(seeded.revise_money_readonly, false);
  assert.equal(seeded.prior_sale_cents, 340_000);
  assert.equal(seeded.receipt_method, '');
  assert.equal(seeded.payments_explained_by_lines, false);
  assert.deepEqual(seeded.entry_payment_lines, []);
  assert.equal(
    (seeded.previous_itinerary as { route?: string }).route,
    'TLV to JNB RT',
  );
});

test('revise entry shows saved receipts and does not treat the date summary as the route', () => {
  const seeded = buildBookingReviseEntryDefaults({
    booking: {
      id: 'b3',
      product: 'Flight',
      customer_id: 'c3',
      sale: 20000,
      paid: 5000,
      funding_cost: 2000,
      travel_start: '2026-12-03',
      travel_end: '2026-12-30',
      booked_on: '2026-12-03',
      summary: '2026-12-03 – 2026-12-30',
      itinerary: {
        operational_entry: {
          notes: 'testing',
          components: [{ type: 'Padova payment', cost: 2000, method: 'Cash' }],
        },
      },
    },
    travelerIds: [],
    primaryTravel: {
      details: {
        trip_type: 'Round Trip',
        primary_reference: 'yesy',
        booking_source_confirmation: ['yesy'],
        reservation_summary: '2026-12-03 – 2026-12-30',
      },
    },
    allocations: [
      {
        id: 'a1',
        payment_id: 'p1',
        direction: 'customer',
        amount: 2000,
        method: 'Zelle',
        reference: 'Test1',
        paid_on: '2026-12-03',
      },
      {
        id: 'a2',
        payment_id: 'p2',
        direction: 'customer',
        amount: 3000,
        method: 'Zelle',
        reference: '',
        paid_on: '2026-12-03',
      },
    ],
  });
  assert.equal(seeded.route, '');
  assert.equal(seeded.origin, '');
  assert.equal(seeded.destination, '');
  assert.equal(seeded.sale, '200.00');
  assert.equal(seeded.received, '');
  assert.equal(seeded.components[0]?.cost, '20.00');
  assert.equal(seeded.components[0]?.method, 'Cash');
  assert.equal(seeded.notes, 'testing');
  assert.equal(seeded.primary_reference, 'yesy');
  assert.equal(seeded.booking_source_confirmation, 'yesy');
  assert.equal(seeded.payments_explained_by_lines, true);
  assert.equal(seeded.prior_paid_cents, 5000);
  assert.equal(seeded.entry_payment_lines.length, 2);
  assert.equal(seeded.entry_payment_lines[0]?.amount_cents, 2000);
  assert.equal(seeded.entry_payment_lines[0]?.reference, 'Test1');
  assert.equal(seeded.entry_payment_lines[0]?.payment_id, 'p1');
  assert.equal(seeded.entry_payment_lines[1]?.amount_cents, 3000);
  const extra = buildBookingReviseMoneyFollowups({
    bookingId: 'b3',
    customerId: 'c3',
    today: '2026-12-03',
    values: seeded as unknown as Record<string, unknown>,
  });
  assert.equal(extra.length, 0);
});

test('revise entry leaves unknown money blank', () => {
  const seeded = buildBookingReviseEntryDefaults({
    booking: {
      id: 'b2',
      product: 'Hotel',
      customer_id: 'c2',
      travel_start: '2026-07-01',
      travel_end: '2026-07-05',
      booked_on: '2026-02-01',
      cost_incomplete: true,
      supplier_cost_incomplete: true,
      itinerary: { sale_known: false, cost_status: 'Pending' },
    },
  });
  assert.equal(seeded.sale, '');
  assert.equal(seeded.received, '');
  assert.equal(seeded.components[0]?.cost, '');
  assert.equal(seeded.revise_money_readonly, false);
  assert.equal(seeded.prior_sale_cents, null);
  assert.equal(seeded.prior_cost_cents, null);
});

test('revise submit sends travel details without sale or receipt', () => {
  const body = buildBookingReviseSubmit({
    bookingId: 'b1',
    today: '2026-11-27',
    channelName: 'Phone',
    previousItinerary: {
      cost_status: 'Confirmed',
      sale_known: true,
      operational_entry: { version: 1, notes: 'keep' },
      route: 'OLD',
    },
    values: {
      product: 'Flight',
      route: 'EWR to LHR',
      origin: 'EWR',
      destination: 'LHR',
      trip_type: 'Round Trip',
      travel_start: '2026-08-01',
      travel_end: '2026-08-10',
      traveler_ids: ['t1', 't2'],
      primary_reference: 'PNR1',
      booking_source_confirmation: 'CONF9',
      reservation_status: 'Booked',
      confirmation_status: 'Confirmed',
      document_status: 'Not prepared',
      reason: 'Correct airports',
      sale: '9999',
      received: '500',
    },
  });
  assert.equal(body.booking_id, 'b1');
  assert.equal(body.summary, 'EWR to LHR');
  assert.equal(body.channel, 'Phone');
  assert.deepEqual(body.traveler_ids, ['t1', 't2']);
  assert.deepEqual(body.confirmations, ['PNR1']);
  const itin = body.itinerary as Record<string, unknown>;
  assert.equal(itin.origin, 'EWR');
  assert.equal(itin.destination, 'LHR');
  assert.equal(itin.route, 'EWR to LHR');
  assert.equal(itin.cost_status, 'Confirmed');
  assert.equal(itin.sale_known, true);
  assert.equal(itin.primary_reference, 'PNR1');
  assert.deepEqual(itin.booking_source_confirmation, ['CONF9']);
  assert.equal(itin.operational_entry, undefined);
  assert.equal(body.sale, undefined);
  assert.equal(body.received, undefined);
  assert.equal(body.customer_payment, undefined);
});

test('revise submit persists notes, booked_on, and keeps type vs source confirmations separate', () => {
  const body = buildBookingReviseSubmit({
    bookingId: 'b9',
    today: '2026-11-27',
    channelName: 'Expedia',
    previousItinerary: {
      cost_status: 'Confirmed',
      operational_entry: { version: 1, components: [{ cost: 100 }] },
      notes: 'old',
    },
    values: {
      product: 'Flight',
      route: 'TLV to JNB',
      travel_start: '2026-12-01',
      travel_end: '2026-12-10',
      booked_on: '2026-11-20',
      primary_reference: 'ABC123',
      booking_source_confirmation: 'EXP-1',
      notes: '193k Delta points',
      traveler_ids: [],
      reason: 'Update desk facts',
    },
  });
  assert.equal(body.booked_on, '2026-11-20');
  assert.equal(body.channel, 'Expedia');
  assert.deepEqual(body.confirmations, ['ABC123']);
  const itin = body.itinerary as Record<string, unknown>;
  assert.equal(itin.notes, '193k Delta points');
  assert.deepEqual(itin.booking_source_confirmation, ['EXP-1']);
  assert.equal(itin.primary_reference, 'ABC123');
  assert.equal(itin.operational_entry, undefined);
  assert.equal(itin.cost_status, 'Confirmed');
});

test('revise seeds and submits Amex profit drivers + online price', () => {
  const seeded = buildBookingReviseEntryDefaults({
    booking: {
      id: 'b-amex',
      product: 'Flight',
      customer_id: 'c1',
      sale: 100_00,
      travel_start: '2026-06-01',
      travel_end: '2026-06-10',
      booked_on: '2026-01-15',
      itinerary: {
        route: 'JFK to MIA',
        operational_entry: {
          version: 1,
          how_booked: 'Cash / GDS',
          draft_profit_drivers: {
            profit_credits_rewards_earned: '3',
            profit_extras: '4',
            profit_marriott_extra_10: '55',
          },
        },
      },
    },
    primaryTravel: {
      details: {
        online_price_text: '344',
        primary_reference: 'test',
        booking_source_confirmation: ['44'],
      },
    },
  });
  assert.equal(seeded.profit_credits_rewards_earned, '3');
  assert.equal(seeded.profit_extras, '4');
  assert.equal(seeded.profit_marriott_extra_10, '55');
  assert.equal(seeded.comparable_price, '344');
  assert.equal(seeded.primary_reference, 'test');

  const body = buildBookingReviseSubmit({
    bookingId: 'b-amex',
    today: '2026-12-03',
    channelName: 'Amex Travel / Business Platinum',
    previousItinerary: {
      cost_status: 'Confirmed',
      operational_entry: { version: 1, components: [{ cost: 8500 }] },
    },
    values: {
      product: 'Flight',
      route: 'JFK to MIA',
      travel_start: '2026-06-01',
      travel_end: '2026-06-10',
      primary_reference: 'test',
      booking_source_confirmation: '44',
      comparable_price: '344',
      online_price_text: '344',
      profit_credits_rewards_earned: '3',
      profit_extras: '4',
      profit_marriott_extra_10: '55',
      traveler_ids: [],
      reason: 'Keep Amex drivers',
    },
  });
  assert.equal(body.online_price_text, '344');
  assert.deepEqual(body.draft_profit_drivers, {
    profit_credits_rewards_earned: '3',
    profit_extras: '4',
    profit_marriott_extra_10: '55',
  });
  assert.equal((body.itinerary as Record<string, unknown>).operational_entry, undefined);
});

test('Edit booking page uses BookingEntry Simple with revise save', () => {
  const form = readFileSync(join(process.cwd(), 'src/components/command-form.tsx'), 'utf8');
  assert.match(form, /config\.kind === 'revise' && props\.presentation === 'page'/);
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /buildBookingReviseSubmit/);
  assert.match(entry, /reviseMoneyReadonly/);
  assert.match(entry, /isRevise/);
  assert.match(entry, /Edit booking/);
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /buildBookingReviseEntryDefaults/);
  assert.match(workspace, /booking-revise-route/);
});

test('Edit Expand keeps How booked chips read-only; money corrections via followups', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /buildBookingReviseMoneyFollowups/);
  assert.match(entry, /booking-how-readonly/);
  assert.match(entry, /Past travel dates are allowed/);
  const shell = readFileSync(join(process.cwd(), 'src/lib/booking-entry-shell.ts'), 'utf8');
  assert.match(shell, /edit_money_corrections_on_simple/);
  assert.match(shell, /historical_past_dates_allowed/);
});

test('sale correction followup posts charge delta; first cost lands on revise itinerary', () => {
  const saleFix = buildBookingReviseMoneyFollowups({
    bookingId: 'b1',
    customerId: 'c1',
    today: '2026-11-30',
    values: {
      sale: '1721.00',
      prior_sale_cents: 96050,
      prior_sale_known: true,
      prior_cost_cents: null,
      prior_paid_cents: 0,
      reason: 'Sheet sale',
    },
    components: [{ cost: '1921.00' }],
  });
  assert.equal(saleFix.length, 1);
  assert.equal(saleFix[0]?.kind, 'charge');
  assert.equal((saleFix[0]?.data as { amount: number }).amount, 172100 - 96050);
  const body = buildBookingReviseSubmit({
    bookingId: 'b1',
    today: '2026-11-30',
    previousItinerary: { cost_status: 'Pending', sale_known: true },
    values: {
      product: 'Hotel',
      travel_start: '2026-11-16',
      travel_end: '2026-11-18',
      prior_cost_cents: null,
      recorded_cost_input: '1921.00',
      traveler_ids: [],
      reason: 'Record sheet cost',
    },
  });
  const itin = body.itinerary as Record<string, unknown>;
  assert.equal(itin.recorded_cost_cents, 192100);
  assert.equal(itin.cost_status, 'Pending');
});
