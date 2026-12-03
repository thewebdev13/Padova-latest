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

test('Simple New booking submit posts sale + cost + Paid now allocate', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Submit test customer',
      kind: 'person',
      roles: ['customer'],
    });
    const traveler = await run('party', {
      name: 'Submit test traveler',
      kind: 'person',
      roles: ['traveler'],
    });
    const method = (await db.query("SELECT * FROM booking_source_methods WHERE name='GDS'"))
      .rows[0];
    const booking = await run('booking', {
      customer_id: customer.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'TLV to JNB RT',
      booked_on: '2026-11-01',
      travel_start: '2026-12-10',
      travel_end: '2026-12-20',
      traveler_ids: [traveler.id],
      confirmations: ['ABC123'],
      sale: 340000,
      travel_components_input: [
        {
          product: 'Flight',
          summary: 'TLV to JNB RT',
          travel_start: '2026-12-10',
          travel_end: '2026-12-20',
          details: {
            origin: 'TLV',
            destination: 'JNB',
            trip_type: 'Round Trip',
            route: 'TLV to JNB RT',
            primary_reference: 'ABC123',
          },
        },
      ],
      itinerary: { cost_status: 'Pending', sale_known: true },
      operational: {
        version: 1,
        sale_known: true,
        how_booked: 'Cash / GDS',
        source_method_id: method.id,
        notes: 'submit path',
        components: [
          {
            type: 'Padova payment',
            unit: 'money',
            cost: 210000,
            method: 'Cash',
            date: '2026-11-01',
            payment_status: 'Unpaid',
          },
        ],
      },
      customer_payment: {
        amount: 250000,
        date: '2026-11-01',
        method: 'Zelle',
        allocate_to_booking: true,
      },
    });
    const e = await economics(db, booking.id);
    assert.equal(e.sale, 340000);
    assert.equal(e.funding_cost, 210000);
    assert.equal(e.profit, 130000);
    assert.equal(e.customer_balance, 90000);
    const payments = (
      await db.query(
        `SELECT p.amount, p.method, p.direction
         FROM payments p
         JOIN payment_allocations a ON a.payment_id = p.id
         WHERE a.booking_id = $1`,
        [booking.id],
      )
    ).rows;
    assert.equal(payments.length, 1);
    assert.equal(Number(payments[0].amount), 250000);
    assert.equal(payments[0].method, 'Zelle');
  } finally {
    await db.close();
  }
});

test('Edit booking submit revises travel without changing money', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Revise submit customer',
      kind: 'person',
      roles: ['customer'],
    });
    const traveler = await run('party', {
      name: 'Revise submit traveler',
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
      confirmations: ['OLDREF'],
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
            primary_reference: 'OLDREF',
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
    const paidCents = before.sale - before.customer_balance;
    const seeded = buildBookingReviseEntryDefaults({
      booking: {
        ...d.booking,
        paid: paidCents,
        funding_cost: before.funding_cost,
      },
      travelerIds: [traveler.id],
      primaryTravel: d.travelComponents?.[0] ?? null,
    });
    assert.equal(seeded.revise_money_readonly, false);
    assert.equal(seeded.sale, '2000.00');
    assert.equal(seeded.received, '1000.00');
    const submit = buildBookingReviseSubmit({
      values: {
        ...seeded,
        route: 'JFK to CDG',
        origin: 'JFK',
        destination: 'CDG',
        travel_start: '2026-12-05',
        travel_end: '2026-12-12',
        primary_reference: 'NEWREF',
        reason: 'Correct airports and dates',
      },
      bookingId: booking.id,
      channelName: 'GDS',
      today: '2026-11-27',
    });
    await run('revise', submit);
    const after = await economics(db, booking.id);
    assert.equal(after.sale, before.sale);
    assert.equal(after.funding_cost, before.funding_cost);
    assert.equal(after.customer_balance, before.customer_balance);
    assert.equal(after.profit, before.profit);
    const updated = await detail(db, testOwner, 'booking', booking.id);
    assert.equal(updated.booking.travel_start, '2026-12-05');
    assert.equal(updated.booking.travel_end, '2026-12-12');
    assert.match(String(updated.booking.summary || ''), /JFK to CDG/);
  } finally {
    await db.close();
  }
});

test('BookingEntry wires create Paid now allocate and revise submit', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /allocate_to_booking: allocate/);
  assert.match(entry, /customer_payment:/);
  assert.match(entry, /buildBookingReviseSubmit/);
  assert.match(entry, /if \(isRevise\)/);
  assert.doesNotMatch(
    entry.slice(entry.indexOf('if (isRevise)'), entry.indexOf('if (isRevise)') + 1200),
    /customer_payment/,
  );
});
