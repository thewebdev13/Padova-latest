/**
 * Prompt 2/6: Simple create Flight / Hotel / Car — list + detail match entry facts.
 * Never invents PNR/dates; Unknown ≠ $0.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { financialDatabase, testOwner } from './helpers';
import { execute, economics } from '../src/lib/finance';
import { detail } from '../src/lib/queries';
import {
  bookingListBookingSubline,
  bookingListBookedOn,
  bookingListPrimaryFollowUp,
  bookingListFollowUpChips,
} from '../src/lib/booking-list';
import { travelDateLabels, bookingTypeConfirmationLabel } from '../src/lib/booking-derived';
import {
  buildBookingReviseEntryDefaults,
  buildBookingReviseSubmit,
} from '../src/lib/booking-revise-entry';

test('Type labels match rule 03 for Flight / Hotel / Car', () => {
  assert.deepEqual(travelDateLabels('Flight', 'Round Trip'), {
    start: 'Depart',
    end: 'Return',
  });
  assert.deepEqual(travelDateLabels('Hotel'), { start: 'Check-in', end: 'Check-out' });
  assert.deepEqual(travelDateLabels('Car'), { start: 'Pick-up', end: 'Drop-off' });
  assert.equal(bookingTypeConfirmationLabel('Flight'), 'Airline confirmation');
  assert.equal(bookingTypeConfirmationLabel('Hotel'), 'Hotel confirmation');
  assert.equal(bookingTypeConfirmationLabel('Car'), 'Rental confirmation');
});

test('Simple create Flight/Hotel/Car: list money + dates match entry; revise keeps dates', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Simple match customer',
      kind: 'person',
      roles: ['customer'],
    });
    const traveler = await run('party', {
      name: 'Simple match traveler',
      kind: 'person',
      roles: ['traveler'],
    });
    const methods = (
      await db.query('SELECT id, name, products FROM booking_source_methods')
    ).rows as Array<{ id: string; name: string; products: string[] }>;
    const methodFor = (product: string, preferred: string) => {
      const hit =
        methods.find((m) => m.name === preferred && m.products.includes(product)) ||
        methods.find((m) => m.products.includes(product));
      assert.ok(hit, `source method for ${product}`);
      return hit!;
    };

    const cases = [
      {
        product: 'Flight' as const,
        methodName: 'GDS',
        how_booked: 'Cash / GDS',
        sale: 111100,
        cost: 80000,
        paid: 50000,
        booked_on: '2026-11-02',
        travel_start: '2026-12-01',
        travel_end: '2026-12-15',
        summary: 'JFK to LAX RT',
        details: {
          origin: 'JFK',
          destination: 'LAX',
          trip_type: 'Round Trip',
          route: 'JFK to LAX RT',
          primary_reference: 'FLIGHTPNR1',
        },
        confirmations: ['FLIGHTPNR1'],
      },
      {
        product: 'Hotel' as const,
        methodName: 'Direct Hotel',
        how_booked: 'Hotel with commission',
        sale: 222200,
        cost: 150000,
        paid: 222200,
        booked_on: '2026-11-03',
        travel_start: '2026-12-05',
        travel_end: '2026-12-08',
        summary: 'Miami Beach stay',
        details: {
          location: 'Miami Beach',
          primary_reference: 'HOTELCONF2',
        },
        confirmations: ['HOTELCONF2'],
      },
      {
        product: 'Car' as const,
        methodName: 'Direct Provider',
        how_booked: 'Other',
        sale: 333300,
        cost: 200000,
        paid: 0,
        booked_on: '2026-11-04',
        travel_start: '2026-12-10',
        travel_end: '2026-12-12',
        summary: 'MIA airport pickup',
        details: {
          pickup_location: 'MIA Airport',
          dropoff_location: 'MIA Airport',
          primary_reference: 'RENTAL333',
        },
        confirmations: ['RENTAL333'],
      },
    ];

    const created: Array<{ id: string; product: string; sale: number; code: string }> = [];

    for (const c of cases) {
      const method = methodFor(c.product, c.methodName);
      const booking = await run('booking', {
        customer_id: customer.id,
        product: c.product,
        channel: method.name,
        summary: c.summary,
        booked_on: c.booked_on,
        travel_start: c.travel_start,
        travel_end: c.travel_end,
        traveler_ids: [traveler.id],
        confirmations: [...c.confirmations],
        sale: c.sale,
        travel_components_input: [
          {
            product: c.product,
            summary: c.summary,
            travel_start: c.travel_start,
            travel_end: c.travel_end,
            details: c.details,
          },
        ],
        itinerary: { cost_status: 'Pending', sale_known: true },
        operational: {
          version: 1,
          sale_known: true,
          how_booked: c.how_booked,
          source_method_id: method.id,
          notes: `${c.product} simple match`,
          components: [
            {
              type: 'Padova payment',
              unit: 'money',
              cost: c.cost,
              method: 'Cash',
              date: c.booked_on,
              payment_status: 'Unpaid',
            },
          ],
        },
        ...(c.paid > 0
          ? {
              customer_payment: {
                amount: c.paid,
                date: c.booked_on,
                method: 'Zelle',
                allocate_to_booking: true,
              },
            }
          : {}),
      });
      created.push({
        id: booking.id,
        product: c.product,
        sale: c.sale,
        code: String(booking.code || ''),
      });

      const e = await economics(db, booking.id);
      assert.equal(e.sale, c.sale, `${c.product} sale`);
      assert.equal(e.funding_cost, c.cost, `${c.product} cost`);
      assert.equal(e.paid, c.paid, `${c.product} paid`);
      assert.equal(e.customer_balance, c.sale - c.paid, `${c.product} balance`);

      const d = await detail(db, testOwner, 'booking', booking.id);
      const row = d.booking;
      assert.equal(String(row.booked_on).slice(0, 10), c.booked_on);
      assert.equal(String(row.travel_start).slice(0, 10), c.travel_start);
      assert.equal(String(row.travel_end).slice(0, 10), c.travel_end);
      assert.equal(row.product, c.product);
      assert.equal(row.summary, c.summary);
      assert.equal(bookingListBookedOn(row as any), c.booked_on);
      // Detail + list subline must show entered confirmation (never invent a different PNR).
      assert.match(String(row.confirmations || ''), new RegExp(c.confirmations[0]));
      const sub = bookingListBookingSubline({
        ...(row as any),
        channel: row.channel,
        confirmations: row.confirmations,
      });
      assert.match(sub, new RegExp(c.confirmations[0]));
      assert.match(sub, new RegExp(String(row.code || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      // Travel details keep primary_reference for revise seed.
      assert.equal(
        String(d.travelComponents?.[0]?.details?.primary_reference || ''),
        c.confirmations[0],
      );
      // Status helper exposes reservation + optional follow-ups (list renders both).
      const follow = bookingListPrimaryFollowUp({
        customer_balance: e.customer_balance,
        supplier_balance: e.supplier_balance,
        reservation_status: row.reservation_status,
        sale: e.sale,
        cost_incomplete: false,
      });
      assert.ok(follow.primary === null || typeof follow.primary === 'string');
      assert.ok(follow.more >= 0);
      assert.ok(
        Array.isArray(
          bookingListFollowUpChips({ sale: e.sale, customer_balance: e.customer_balance }),
        ),
      );

      // Distinct sales across the three creates.
      assert.equal(
        created.filter((x) => x.sale === c.sale).length,
        1,
        'each product has a distinct sale amount',
      );
    }

    assert.deepEqual(
      created.map((x) => x.sale).sort((a, b) => a - b),
      [111100, 222200, 333300],
    );

    // Edit revise: change Hotel travel dates — persist on revise command + detail.
    const hotel = created.find((x) => x.product === 'Hotel')!;
    const d = await detail(db, testOwner, 'booking', hotel.id);
    const seeded = buildBookingReviseEntryDefaults({
      booking: d.booking,
      travelerIds: [traveler.id],
      primaryTravel: d.travelComponents?.[0] ?? null,
      reason: 'Adjust stay dates',
    });
    assert.equal(seeded.booked_on, '2026-11-03');
    assert.equal(seeded.travel_start, '2026-12-05');
    assert.equal(seeded.travel_end, '2026-12-08');
    assert.equal(seeded.primary_reference, 'HOTELCONF2');
    const submit = buildBookingReviseSubmit({
      bookingId: hotel.id,
      today: '2026-11-30',
      channelName: String(d.booking.channel || ''),
      previousItinerary: (d.booking.itinerary as Record<string, unknown>) || {},
      values: {
        ...seeded,
        travel_start: '2026-12-06',
        travel_end: '2026-12-09',
        reason: 'Adjust stay dates',
      },
    });
    assert.equal(submit.travel_start, '2026-12-06');
    assert.equal(submit.travel_end, '2026-12-09');
    assert.equal(submit.booked_on, '2026-11-03');
    await run('revise', submit);
    const after = await detail(db, testOwner, 'booking', hotel.id);
    assert.equal(String(after.booking.booked_on).slice(0, 10), '2026-11-03');
    assert.equal(String(after.booking.travel_start).slice(0, 10), '2026-12-06');
    assert.equal(String(after.booking.travel_end).slice(0, 10), '2026-12-09');
    assert.match(String(after.booking.confirmations || ''), /HOTELCONF2/);
  } finally {
    await db.close();
  }
});
