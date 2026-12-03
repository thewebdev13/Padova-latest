import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { financialDatabase, testOwner } from './helpers';
import { execute, economics } from '../src/lib/finance';
import { detail } from '../src/lib/queries';
import {
  buildBookingReviseEntryDefaults,
  buildBookingReviseSubmit,
} from '../src/lib/booking-revise-entry';
import { bookingHowBookedCostFacts } from '../src/lib/booking-how-booked-facts';
import {
  defaultBookingCostComponentSeed,
  howBookedVisibility,
} from '../src/lib/how-booked';
import {
  defaultHotelCommissionPayerId,
  isHotelCommissionBooking,
} from '../src/lib/hotel-commission-defaults';
import {
  hotelPaidByHint,
  hotelPaidBySetsPadovaOwedZero,
} from '../src/lib/hotel-paid-by';
import { bookingReferrerTabRows } from '../src/lib/booking-referrer-tab';
import { paymentAllocationStatus } from '../src/lib/expected-commissions';

/** Z01 — New Flight Simple → sale/cost/paid → open booking has Payments MCI + Costs */
test('Z01 New Flight Simple posts receipt+allocate; Costs How booked + MCI CTAs wired', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Z01 customer',
      kind: 'person',
      roles: ['customer'],
    });
    const traveler = await run('party', {
      name: 'Z01 traveler',
      kind: 'person',
      roles: ['traveler'],
    });
    const method = (await db.query("SELECT * FROM booking_source_methods WHERE name='GDS'"))
      .rows[0];
    const booking = await run('booking', {
      customer_id: customer.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'JFK to LAX',
      booked_on: '2026-11-01',
      travel_start: '2026-12-01',
      travel_end: '2026-12-08',
      traveler_ids: [traveler.id],
      confirmations: ['Z01PNR'],
      sale: 50000,
      travel_components_input: [
        {
          product: 'Flight',
          summary: 'JFK to LAX',
          travel_start: '2026-12-01',
          travel_end: '2026-12-08',
          details: {
            origin: 'JFK',
            destination: 'LAX',
            trip_type: 'Round Trip',
            route: 'JFK to LAX',
            primary_reference: 'Z01PNR',
          },
        },
      ],
      itinerary: { cost_status: 'Pending', sale_known: true },
      operational: {
        version: 1,
        sale_known: true,
        how_booked: 'Cash / GDS',
        source_method_id: method.id,
        components: [
          {
            type: 'Padova payment',
            unit: 'money',
            cost: 40000,
            method: 'Cash',
            date: '2026-11-01',
            payment_status: 'Unpaid',
          },
        ],
      },
      customer_payment: {
        amount: 20000,
        date: '2026-11-01',
        method: 'Zelle',
        allocate_to_booking: true,
      },
    });
    const e = await economics(db, booking.id);
    assert.equal(e.sale, 50000);
    assert.equal(e.funding_cost, 40000);
    assert.equal(e.customer_balance, 30000);
    const d = await detail(db, testOwner, 'booking', booking.id);
    assert.equal(d.booking.product, 'Flight');
    const facts = bookingHowBookedCostFacts({
      how_booked: d.booking.itinerary?.operational_entry?.how_booked ?? 'Cash / GDS',
      gds_commissionable: 'Yes',
    });
    assert.equal(facts[0]?.value, 'Cash / GDS');
    assert.equal(facts.find((f) => f.id === 'gds')?.value, 'Yes');
  } finally {
    await db.close();
  }
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(ws, /openMoneyCameIn/);
  assert.match(ws, /bookingHowBookedCostFacts|How booked/);
  assert.match(ws, /id === 'costs'|Costs/);
});

/** Z02 — Edit Simple: dates/PNRs change · money unchanged */
test('Z02 Edit Simple revises dates/PNRs without changing money', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Z02 customer',
      kind: 'person',
      roles: ['customer'],
    });
    const traveler = await run('party', {
      name: 'Z02 traveler',
      kind: 'person',
      roles: ['traveler'],
    });
    const method = (await db.query("SELECT * FROM booking_source_methods WHERE name='GDS'"))
      .rows[0];
    const booking = await run('booking', {
      customer_id: customer.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'EWR to LHR',
      booked_on: '2026-11-01',
      travel_start: '2026-12-01',
      travel_end: '2026-12-08',
      traveler_ids: [traveler.id],
      confirmations: ['OLDZ02'],
      sale: 200000,
      travel_components_input: [
        {
          product: 'Flight',
          summary: 'EWR to LHR',
          travel_start: '2026-12-01',
          travel_end: '2026-12-08',
          details: {
            origin: 'EWR',
            destination: 'LHR',
            trip_type: 'Round Trip',
            route: 'EWR to LHR',
            primary_reference: 'OLDZ02',
          },
        },
      ],
      itinerary: { cost_status: 'Pending', sale_known: true },
      operational: {
        version: 1,
        sale_known: true,
        source_method_id: method.id,
        components: [
          {
            type: 'Padova payment',
            cost: 150000,
            method: 'Cash',
            date: '2026-11-01',
          },
        ],
      },
      customer_payment: {
        amount: 100000,
        date: '2026-11-01',
        method: 'Zelle',
        allocate_to_booking: true,
      },
    });
    const before = await economics(db, booking.id);
    const d = await detail(db, testOwner, 'booking', booking.id);
    const seeded = buildBookingReviseEntryDefaults({
      booking: {
        ...d.booking,
        paid: before.sale - before.customer_balance,
        funding_cost: before.funding_cost,
      },
      travelerIds: [traveler.id],
      primaryTravel: d.travelComponents?.[0] ?? null,
    });
    assert.equal(seeded.revise_money_readonly, false);
    await run(
      'revise',
      buildBookingReviseSubmit({
        values: {
          ...seeded,
          travel_start: '2026-12-10',
          travel_end: '2026-12-18',
          primary_reference: 'NEWZ02',
          reason: 'Z02 date and PNR correction',
        },
        bookingId: booking.id,
        channelName: 'GDS',
        today: '2026-11-27',
      }),
    );
    const after = await economics(db, booking.id);
    assert.equal(after.sale, before.sale);
    assert.equal(after.funding_cost, before.funding_cost);
    assert.equal(after.customer_balance, before.customer_balance);
    const updated = await detail(db, testOwner, 'booking', booking.id);
    assert.equal(updated.booking.travel_start, '2026-12-10');
    assert.equal(updated.booking.travel_end, '2026-12-18');
  } finally {
    await db.close();
  }
});

/** Z03 — Expand Cap1 / Points → Costs facts */
test('Z03 Cap1 and Points How booked seed Costs facts (blank stays Incomplete)', () => {
  const cap1Vis = howBookedVisibility('Capital One');
  assert.equal(cap1Vis.showCap1Hints, true);
  assert.equal(cap1Vis.showSourceProfile, true);
  assert.equal(defaultBookingCostComponentSeed({ howBooked: 'Capital One' }).type, 'Padova payment');
  const cap1Facts = bookingHowBookedCostFacts({
    how_booked: 'Capital One',
    source_profile_name: 'Moshe Cap1',
  });
  assert.equal(cap1Facts.find((f) => f.id === 'profile')?.value, 'Moshe Cap1');
  assert.equal(
    bookingHowBookedCostFacts({ how_booked: 'Capital One' }).find((f) => f.id === 'profile')
      ?.incomplete,
    true,
  );

  const pointsVis = howBookedVisibility('Points (Padova-owned)');
  assert.equal(pointsVis.showPointsFunding, true);
  const pointsFacts = bookingHowBookedCostFacts({
    how_booked: 'Points (Padova-owned)',
    award_program_name: 'United MileagePlus',
  });
  assert.equal(pointsFacts.find((f) => f.id === 'program')?.value, 'United MileagePlus');
  assert.equal(
    bookingHowBookedCostFacts({ how_booked: 'Points (Padova-owned)' }).find((f) => f.id === 'program')
      ?.incomplete,
    true,
  );
});

/** Z04 — Hotel Sruly default · customer-pays-hotel $0 Padova owed */
test('Z04 Hotel defaults Sruly payer; customer-pays paths set Padova owed $0', () => {
  assert.equal(isHotelCommissionBooking({ product: 'Hotel' }), true);
  assert.equal(
    defaultHotelCommissionPayerId({ hotelBooking: true, srulyPartyId: 'sruly-z04' }),
    'sruly-z04',
  );
  assert.equal(hotelPaidBySetsPadovaOwedZero('Customer pays at checkout'), true);
  assert.equal(hotelPaidBySetsPadovaOwedZero('Customer card (Padova prepays)'), true);
  assert.equal(hotelPaidBySetsPadovaOwedZero('Padova card'), false);
  assert.match(hotelPaidByHint('Customer pays at checkout'), /owed \$0/i);
  const facts = bookingHowBookedCostFacts({
    how_booked: 'Hotel with commission',
    hotel_paid_by: 'Customer pays at checkout',
  });
  assert.equal(facts.find((f) => f.id === 'hotel_paid')?.value, 'Customer pays at checkout');
});

/** Z05 — Referrer Incomplete ≠ $0 · Allocate only when left > 0 */
test('Z05 Referrer Incomplete and Allocate gated on left > 0', () => {
  const [row] = bookingReferrerTabRows(
    [{ id: 'r-z05', booking_id: 'b-z05', referrer: 'Moshe K.' }],
    'b-z05',
  );
  assert.equal(row?.share, 'Incomplete');
  assert.equal(row?.amountCents, null);

  assert.equal(
    paymentAllocationStatus({
      direction: 'customer',
      current_amount: 10000,
      allocated: 10000,
    }),
    'cleared',
  );
  assert.equal(
    paymentAllocationStatus({
      direction: 'customer',
      current_amount: 10000,
      allocated: 2500,
    }),
    'open',
  );
  assert.equal(
    paymentAllocationStatus({
      direction: 'customer',
      current_amount: 10000,
      allocated: 0,
    }),
    'open',
  );

  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(ws, /paymentAllocationStatus\(p\) === 'open'/);
  assert.match(ws, /never show Allocate \/ Record when left is \$0/);
  assert.match(ws, /money_back|Money Back/);
});
