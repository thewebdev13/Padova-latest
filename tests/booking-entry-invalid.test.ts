import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  alignSegmentDates,
  orderedDateChange,
  travelDateOrderIssue,
} from '../src/lib/booking-derived';
import { financialDatabase, testOwner } from './helpers';
import { execute, economics } from '../src/lib/finance';

test('return, check-out, and drop-off cannot be before the start date', () => {
  const flight = orderedDateChange('2026-12-12', '', 'later', '2026-12-11');
  assert.equal(flight.earlier, '2026-12-12');
  assert.equal(flight.later, '2026-12-12');
  const hotel = orderedDateChange('2026-07-05', '2026-07-08', 'earlier', '2026-07-10');
  assert.equal(hotel.earlier, '2026-07-10');
  assert.equal(hotel.later, '2026-07-10');
  const sameDay = orderedDateChange('2026-12-12', '2026-12-12', 'later', '2026-12-12');
  assert.equal(sameDay.later, '2026-12-12');
  const blankEnd = orderedDateChange('', '2026-12-20', 'earlier', '');
  assert.equal(blankEnd.earlier, '');
  assert.equal(blankEnd.later, '2026-12-20');
  const legs = alignSegmentDates(
    [{ date: '2026-12-12' }, { date: '2026-12-18' }, { date: '2026-12-20' }],
    0,
    '2026-12-19',
  );
  assert.equal(legs[0]?.date, '2026-12-19');
  assert.equal(legs[1]?.date, '2026-12-19');
  assert.equal(legs[2]?.date, '2026-12-20');
  const blocked = alignSegmentDates([{ date: '2026-12-12' }, { date: '' }], 1, '2026-12-11');
  assert.equal(blocked[1]?.date, '2026-12-12');
});

test('travel end before start is blocked (Unknown ≠ invent swap)', () => {
  assert.match(
    travelDateOrderIssue({
      product: 'Flight',
      trip_type: 'Round Trip',
      travel_start: '2026-12-10',
      travel_end: '2026-12-01',
    }) || '',
    /before/i,
  );
  assert.match(
    travelDateOrderIssue({
      product: 'Hotel',
      travel_start: '2026-07-05',
      travel_end: '2026-07-01',
    }) || '',
    /before/i,
  );
  assert.equal(
    travelDateOrderIssue({
      product: 'Flight',
      trip_type: 'Round Trip',
      travel_start: '2026-12-01',
      travel_end: '2026-12-10',
    }),
    null,
  );
  assert.equal(
    travelDateOrderIssue({
      product: 'Flight',
      trip_type: 'One Way',
      travel_start: '2026-12-10',
      travel_end: '2026-12-01',
    }),
    null,
  );
});

test('BookingEntry save guards invalid Simple/Expand data before post', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(entry, /Select a customer, or use Save Draft/);
  assert.match(entry, /Select a customer before saving/);
  assert.match(entry, /Enter the travel date, or use Save Draft/);
  assert.match(entry, /Enter the travel date before saving/);
  assert.match(entry, /Finish the traveler name/);
  assert.match(entry, /Enter what this booking is for/);
  assert.match(entry, /Choose How paid for Paid now, or clear Paid now/);
  // Paid now > sale → customer credit (not blocked); Save stays enabled.
  assert.match(entry, /stays as customer credit/);
  assert.match(entry, /paidExceedsSale/);
  assert.match(entry, /paidExceedsMessage/);
  assert.match(entry, /inlineMappedError/);
  assert.doesNotMatch(
    entry,
    /disabled=\{\s*[\s\S]{0,120}paidExceedsSale/,
  );
  // Historical bookings: past travel dates are allowed; date-order still validated.
  assert.match(entry, /Past travel dates are allowed/);
  assert.match(entry, /Held PNR requires a ticketing deadline date/);
  assert.match(entry, /bookingTravelEndMissingMessage/);
  assert.match(entry, /travelDateOrderIssue/);
  assert.match(entry, /Enter both From and To, or leave both unknown/);
  // Mock Simple: Depart/Return + Paid now errors inline — no pink outer is-invalid box.
  assert.match(entry, /travelStartInlineError/);
  assert.match(entry, /travelEndInlineError/);
  assert.doesNotMatch(
    entry,
    /booking-mock-date booking-field-wrap is-invalid/,
  );
  assert.match(css, /Invalid = red control border only/);
  assert.match(css, /\.booking-entry \.booking-field-wrap\.is-invalid \{[\s\S]{0,120}border: none/);
});

test('server rejects booking with travel end before start', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Invalid dates customer',
      kind: 'person',
      roles: ['customer'],
    });
    await assert.rejects(
      () =>
        run('booking', {
          customer_id: customer.id,
          product: 'Flight',
          channel: 'GDS',
          summary: 'Bad dates',
          booked_on: '2026-11-01',
          travel_start: '2026-12-20',
          travel_end: '2026-12-10',
          sale: 10000,
          travel_components_input: [
            {
              product: 'Flight',
              summary: 'Bad dates',
              travel_start: '2026-12-20',
              travel_end: '2026-12-10',
            },
          ],
          operational: {
            version: 1,
            sale_known: true,
            components: [
              { type: 'Padova payment', cost: 5000, method: 'Cash', date: '2026-11-01' },
            ],
          },
        }),
      /before/i,
    );
  } finally {
    await db.close();
  }
});

test('Paid now over sale: one receipt, allocate capped, leftover customer credit', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Overpay customer',
      kind: 'person',
      roles: ['customer'],
    });
    const method = (await db.query("SELECT * FROM booking_source_methods WHERE name='GDS'"))
      .rows[0];
    const booking = await run('booking', {
      customer_id: customer.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'Overpay',
      booked_on: '2026-11-01',
      travel_start: '2026-12-10',
      travel_end: '2026-12-10',
      sale: 10000,
      travel_components_input: [
        {
          product: 'Flight',
          summary: 'Overpay',
          travel_start: '2026-12-10',
          travel_end: '2026-12-10',
          details: { trip_type: 'One Way', origin: 'JFK', destination: 'BOS' },
        },
      ],
      operational: {
        version: 1,
        sale_known: true,
        how_booked: 'Cash / GDS',
        source_method_id: method.id,
        components: [
          { type: 'Padova payment', cost: 5000, method: 'Cash', date: '2026-11-01' },
        ],
      },
      customer_payment: {
        amount: 50000,
        date: '2026-11-01',
        method: 'Zelle',
        allocate_to_booking: true,
      },
    });
    const e = await economics(db, booking.id);
    assert.equal(e.sale, 10000);
    assert.equal(e.paid, 10000);
    assert.equal(e.customer_balance, 0);
    const payments = (
      await db.query(
        `SELECT p.id, p.amount, p.direction, pb.allocated, pb.current_amount
         FROM payments p
         JOIN payment_balances pb ON pb.id = p.id
         WHERE p.party_id = $1 AND p.direction = 'customer'`,
        [customer.id],
      )
    ).rows;
    assert.equal(payments.length, 1);
    assert.equal(Number(payments[0].amount), 50000);
    assert.equal(Number(payments[0].allocated), 10000);
    assert.equal(Number(payments[0].current_amount) - Number(payments[0].allocated), 40000);
    const allocs = (
      await db.query(
        `SELECT a.net_amount FROM net_allocations a WHERE a.booking_id = $1 AND a.payment_id = $2`,
        [booking.id, payments[0].id],
      )
    ).rows;
    assert.equal(allocs.length, 1);
    assert.equal(Number(allocs[0].net_amount), 10000);
  } finally {
    await db.close();
  }
});

test('revise without reason is rejected', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'No reason customer',
      kind: 'person',
      roles: ['customer'],
    });
    const booking = await run('booking', {
      customer_id: customer.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'Keep',
      booked_on: '2026-11-01',
      travel_start: '2026-12-10',
      travel_end: '2026-12-10',
      sale: 10000,
      travel_components_input: [
        {
          product: 'Flight',
          summary: 'Keep',
          travel_start: '2026-12-10',
          travel_end: '2026-12-10',
        },
      ],
      operational: {
        version: 1,
        sale_known: true,
        components: [{ type: 'Padova payment', cost: 5000, method: 'Cash', date: '2026-11-01' }],
      },
    });
    await assert.rejects(
      () =>
        run('revise', {
          booking_id: booking.id,
          summary: 'Keep',
          travel_start: '2026-12-10',
          travel_end: '2026-12-10',
          date: '2026-11-27',
          reason: '',
          itinerary: booking.itinerary ?? {},
        }),
      /reason|required|String must contain|too small|min/i,
    );
  } finally {
    await db.close();
  }
});
