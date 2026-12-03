/**
 * Prompt 3/6: Paid now on New booking = real receipt + allocation (rule 08).
 * Sale stays on booking; never a second sale; Allocate only when left > 0.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { financialDatabase, testOwner } from './helpers';
import { execute, economics } from '../src/lib/finance';
import { detail } from '../src/lib/queries';
import { moneyCameInFillAllocations } from '../src/lib/money-came-in';
import { bookingPaymentsFooter } from '../src/lib/booking-payments-footer';

test('Paid now $100 on $500 sale: Sale 500 Paid 100 Balance 400; one receipt + allocation', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Paid now money customer',
      kind: 'person',
      roles: ['customer'],
    });
    const traveler = await run('party', {
      name: 'Paid now money traveler',
      kind: 'person',
      roles: ['traveler'],
    });
    const method = (await db.query("SELECT * FROM booking_source_methods WHERE name='GDS'"))
      .rows[0];

    const sale = 50000;
    const paid = 10000;
    const cost = 30000;

    const booking = await run('booking', {
      customer_id: customer.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'EWR to MIA RT',
      booked_on: '2026-11-10',
      travel_start: '2026-12-20',
      travel_end: '2026-12-27',
      traveler_ids: [traveler.id],
      confirmations: ['PAIDNOW1'],
      sale,
      travel_components_input: [
        {
          product: 'Flight',
          summary: 'EWR to MIA RT',
          travel_start: '2026-12-20',
          travel_end: '2026-12-27',
          details: {
            origin: 'EWR',
            destination: 'MIA',
            trip_type: 'Round Trip',
            route: 'EWR to MIA RT',
            primary_reference: 'PAIDNOW1',
            confirmations: ['PAIDNOW1'],
          },
        },
      ],
      itinerary: { cost_status: 'Pending', sale_known: true },
      operational: {
        version: 1,
        sale_known: true,
        how_booked: 'Cash / GDS',
        source_method_id: method.id,
        notes: 'paid now money path',
        components: [
          {
            type: 'Padova payment',
            unit: 'money',
            cost,
            method: 'Cash',
            date: '2026-11-10',
            payment_status: 'Unpaid',
          },
        ],
      },
      customer_payment: {
        amount: paid,
        date: '2026-11-10',
        method: 'Zelle',
        reference: 'zelle-paid-now-100',
        allocate_to_booking: true,
      },
    });

    const e = await economics(db, booking.id);
    assert.equal(e.sale, 50000, 'Sale 500.00');
    assert.equal(e.paid, 10000, 'Paid 100.00');
    assert.equal(e.customer_balance, 40000, 'Balance 400.00');
    assert.equal(e.funding_cost, cost);

    // Exactly one customer receipt; allocation linked to this booking.
    const payments = (
      await db.query(
        `SELECT p.id, p.amount, p.method, p.reference, p.direction, pb.allocated, pb.current_amount
         FROM payments p
         JOIN payment_balances pb ON pb.id = p.id
         WHERE p.party_id = $1 AND p.direction = 'customer'
         ORDER BY p.paid_on, p.id`,
        [customer.id],
      )
    ).rows;
    assert.equal(payments.length, 1, 'one customer receipt');
    assert.equal(Number(payments[0].amount), 10000);
    assert.equal(payments[0].method, 'Zelle');
    assert.equal(payments[0].reference, 'zelle-paid-now-100');
    assert.equal(Number(payments[0].allocated), 10000);
    assert.equal(Number(payments[0].current_amount) - Number(payments[0].allocated), 0);

    const allocs = (
      await db.query(
        `SELECT a.net_amount, a.booking_id, p.direction
         FROM net_allocations a
         JOIN payments p ON p.id = a.payment_id
         WHERE a.booking_id = $1`,
        [booking.id],
      )
    ).rows;
    assert.equal(allocs.length, 1);
    assert.equal(Number(allocs[0].net_amount), 10000);
    assert.equal(allocs[0].direction, 'customer');

    // Sale charge only once — Paid now must not invent a second sale.
    const saleCharges = (
      await db.query(
        `SELECT kind, amount FROM charges WHERE booking_id = $1 AND kind = 'sale'`,
        [booking.id],
      )
    ).rows;
    assert.equal(saleCharges.length, 1);
    assert.equal(Number(saleCharges[0].amount), 50000);

    // Detail / Payments tab footer agree with economics.
    const d = await detail(db, testOwner, 'booking', booking.id);
    assert.equal(d.booking.sale, 50000);
    assert.equal(d.booking.paid, 10000);
    assert.equal(d.booking.customer_balance, 40000);
    const footer = bookingPaymentsFooter({
      paid: d.booking.paid,
      customer_balance: d.booking.customer_balance,
      canSale: true,
    });
    assert.equal(footer?.paid_cents, 10000);
    assert.equal(footer?.balance_cents, 40000);
    assert.equal(footer?.balance_tone, 'warn');

    // Later Money came in: oldest-first fill for remaining $400 leaves $0 leftover.
    const fill = moneyCameInFillAllocations(
      40000,
      [
        {
          id: booking.id,
          booked_on: '2026-11-10',
          customer_id: customer.id,
          customer_balance: e.customer_balance,
        },
      ],
      [booking.id],
    );
    assert.deepEqual(fill.lines, [{ booking_id: booking.id, amount_cents: 40000 }]);
    assert.equal(fill.leftover_cents, 0);

    // Never Allocate $0 when nothing left.
    const zero = moneyCameInFillAllocations(
      0,
      [
        {
          id: booking.id,
          booked_on: '2026-11-10',
          customer_balance: 40000,
        },
      ],
      [booking.id],
    );
    assert.deepEqual(zero.lines, []);
  } finally {
    await db.close();
  }
});

test('Sheet Paid evidence stays evidence-only — never auto-posts a receipt', () => {
  const glance = readFileSync(join(process.cwd(), 'src/lib/booking-sheet-glance.ts'), 'utf8');
  const evidence = readFileSync(join(process.cwd(), 'src/lib/sheet-evidence.ts'), 'utf8');
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(glance, /Paid text stays evidence/);
  assert.match(evidence, /Sheet Paid/);
  assert.doesNotMatch(ws, /Sheet Paid columns stay evidence/);
});

test('Deposit $100 and balance $400 are two receipts on one sale', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Two payment lines customer',
      kind: 'person',
      roles: ['customer'],
    });
    const traveler = await run('party', {
      name: 'Two payment lines traveler',
      kind: 'person',
      roles: ['traveler'],
    });
    const booking = await run('booking', {
      customer_id: customer.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'EWR to MIA RT',
      booked_on: '2026-11-10',
      travel_start: '2026-12-20',
      travel_end: '2026-12-27',
      traveler_ids: [traveler.id],
      confirmations: ['TWOPAY1'],
      sale: 50000,
      travel_components_input: [
        {
          product: 'Flight',
          summary: 'EWR to MIA RT',
          travel_start: '2026-12-20',
          travel_end: '2026-12-27',
          details: {
            origin: 'EWR',
            destination: 'MIA',
            trip_type: 'Round Trip',
            route: 'EWR to MIA RT',
            confirmations: ['TWOPAY1'],
          },
        },
      ],
      itinerary: { cost_status: 'Pending', sale_known: true },
      operational: {
        version: 1,
        sale_known: true,
        how_booked: 'Cash / GDS',
        notes: 'two payment lines',
        components: [
          {
            type: 'Padova payment',
            unit: 'money',
            cost: 30000,
            method: 'Cash',
            date: '2026-11-10',
            payment_status: 'Unpaid',
          },
        ],
      },
      customer_payments: [
        {
          amount: 10000,
          date: '2026-11-10',
          method: 'Zelle',
          reference: 'deposit',
          allocate_to_booking: true,
        },
        {
          amount: 40000,
          date: '2026-11-11',
          method: 'Card',
          reference: 'balance',
          allocate_to_booking: true,
        },
      ],
    });
    const e = await economics(db, booking.id);
    assert.equal(e.sale, 50000);
    assert.equal(e.paid, 50000);
    assert.equal(e.customer_balance, 0);
    const payments = (
      await db.query(
        `SELECT amount, method, reference FROM payments
         WHERE party_id = $1 AND direction = 'customer'
         ORDER BY reference`,
        [customer.id],
      )
    ).rows;
    assert.equal(payments.length, 2);
    assert.equal(Number(payments.find((p) => p.reference === 'deposit')?.amount), 10000);
    assert.equal(Number(payments.find((p) => p.reference === 'balance')?.amount), 40000);
    const sales = (
      await db.query(`SELECT amount FROM charges WHERE booking_id = $1 AND kind = 'sale'`, [
        booking.id,
      ])
    ).rows;
    assert.equal(sales.length, 1);
    assert.equal(Number(sales[0].amount), 50000);
  } finally {
    await db.close();
  }
});

test('BookingEntry Paid now wires real customer_payment allocate (not fake paid)', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  const finance = readFileSync(join(process.cwd(), 'src/lib/finance.ts'), 'utf8');
  assert.match(entry, /customer_payment:/);
  assert.match(entry, /allocate_to_booking: allocate/);
  assert.match(entry, /stays as customer credit/);
  assert.match(finance, /Leftover stays unallocated = customer credit/);
  assert.match(finance, /Never allocate \$0/);
  assert.doesNotMatch(entry, /Amount received exceeds this sale/);
});
