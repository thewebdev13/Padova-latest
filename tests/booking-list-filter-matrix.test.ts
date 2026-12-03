/**
 * Prompt 5/6: After create, list filters & status chips match reality (rule 02).
 * Matrix of fixtures → which primary filters catch them.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { financialDatabase, testOwner } from './helpers';
import { execute, economics } from '../src/lib/finance';
import {
  BOOKING_PRIMARY_FILTERS,
  bookingListIsCancelled,
  bookingListIsOwed,
  bookingListNeedsReview,
  bookingListPrimaryFollowUp,
  bookingMatchesPrimaryFilter,
} from '../src/lib/booking-list';
import { reservationStatusLabel } from '../src/lib/booking-status';

test('Primary filters are All · Owed · Seller unpaid · Needs review · Drafts (Total owed separate)', () => {
  assert.deepEqual([...BOOKING_PRIMARY_FILTERS], [
    'All',
    'Owed',
    'Seller unpaid',
    'Needs review',
    'Drafts',
  ]);
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(ws, /Total owed to me/);
  assert.match(ws, /reservationStatusLabel\(b\.reservation_status\)/);
  assert.match(ws, /bookingListPrimaryFollowUp/);
  assert.match(ws, /is-cancelled/);
  assert.match(ws, /customer_balance == null[\s\S]{0,80}Incomplete/);
  // Drafts live in the primary filter row — no separate top strip.
  assert.match(ws, /showDraftsFilter/);
  assert.match(ws, /draftCount/);
  assert.doesNotMatch(ws, /intake-drafts-block/);
  assert.doesNotMatch(ws, /intake-drafts-summary-note/);
  assert.doesNotMatch(ws, /intake-draft-card/);
  assert.match(ws, /data-draft-table="bookings"/);
  assert.match(ws, /draftListStatusLabel/);
});

test('Created fixture matrix → filters + status chips', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Filter matrix customer',
      kind: 'person',
      roles: ['customer'],
    });
    const traveler = await run('party', {
      name: 'Filter matrix traveler',
      kind: 'person',
      roles: ['traveler'],
    });
    const seller = await run('party', {
      name: 'Filter matrix seller',
      kind: 'company',
      roles: ['seller'],
    });
    const method = (await db.query("SELECT * FROM booking_source_methods WHERE name='GDS'"))
      .rows[0];

    const createFlight = async (opts: {
      summary: string;
      conf: string;
      sale: number | null;
      cost: number | null;
      paid?: number;
      status?: string;
      sellerUnpaid?: boolean;
    }) => {
      const saleKnown = opts.sale != null;
      const booking = await run('booking', {
        customer_id: customer.id,
        product: 'Flight',
        channel: 'GDS',
        summary: opts.summary,
        booked_on: '2026-11-15',
        travel_start: '2026-12-20',
        travel_end: '2026-12-27',
        traveler_ids: [traveler.id],
        confirmations: [opts.conf],
        sale: opts.sale ?? 0,
        reservation_status: opts.status || 'Booked',
        ...(opts.status === 'Held'
          ? { itinerary: { cost_status: 'Pending', sale_known: saleKnown, ticketing_deadline: '2026-11-20' } }
          : { itinerary: { cost_status: 'Pending', sale_known: saleKnown } }),
        travel_components_input: [
          {
            product: 'Flight',
            summary: opts.summary,
            travel_start: '2026-12-20',
            travel_end: '2026-12-27',
            details: {
              origin: 'JFK',
              destination: 'MIA',
              trip_type: 'Round Trip',
              confirmations: [opts.conf],
              primary_reference: opts.conf,
            },
          },
        ],
        operational: {
          version: 1,
          sale_known: saleKnown,
          how_booked: 'Cash / GDS',
          source_method_id: method.id,
          notes: opts.summary,
          ...(opts.status === 'Held' ? { ticketing_deadline: '2026-11-20' } : {}),
          components:
            opts.cost == null
              ? [
                  {
                    type: 'Padova payment',
                    unit: 'money',
                    cost_is_estimate: true,
                    method: 'Cash',
                    date: '2026-11-15',
                    payment_status: 'Unpaid',
                  },
                ]
              : opts.sellerUnpaid
                ? [
                    {
                      type: 'Outside seller',
                      unit: 'money',
                      cost: opts.cost,
                      seller_id: seller.id,
                      supplied: 'Complete Booking / Ticket',
                      method: 'Cash',
                      date: '2026-11-15',
                      payment_status: 'Unpaid',
                    },
                  ]
                : [
                    {
                      type: 'Padova payment',
                      unit: 'money',
                      cost: opts.cost,
                      method: 'Cash',
                      date: '2026-11-15',
                      payment_status: 'Unpaid',
                    },
                  ],
        },
        ...(opts.paid && opts.sale != null
          ? {
              customer_payment: {
                amount: opts.paid,
                date: '2026-11-15',
                method: 'Zelle',
                allocate_to_booking: true,
              },
            }
          : {}),
      });
      const e = await economics(db, booking.id);
      return { id: booking.id, ...e };
    };

    const partial = await createFlight({
      summary: 'Partial pay',
      conf: 'MAT1',
      sale: 50000,
      cost: 30000,
      paid: 10000,
    });
    const paid = await createFlight({
      summary: 'Fully paid',
      conf: 'MAT2',
      sale: 40000,
      cost: 20000,
      paid: 40000,
    });
    const unknownSale = await createFlight({
      summary: 'Unknown sale',
      conf: 'MAT3',
      sale: null,
      cost: 15000,
    });
    const sellerOpen = await createFlight({
      summary: 'Seller unpaid',
      conf: 'MAT4',
      sale: 70000,
      cost: 45000,
      sellerUnpaid: true,
    });
    const held = await createFlight({
      summary: 'Held PNR',
      conf: 'MAT5',
      sale: 55000,
      cost: 35000,
      status: 'Held',
    });

    // Cancelled status — list Owed must exclude; row uses is-cancelled styling.
    const toCancel = await createFlight({
      summary: 'Will cancel',
      conf: 'MAT6',
      sale: 33000,
      cost: 20000,
      paid: 5000,
    });
    await db.query(
      `UPDATE bookings SET reservation_status='Cancelled', revision=revision+1 WHERE id=$1`,
      [toCancel.id],
    );
    const cancelled = await economics(db, toCancel.id);

    type Row = {
      label: string;
      row: any;
      expect: {
        All: boolean;
        Owed: boolean;
        'Seller unpaid': boolean;
        'Needs review': boolean;
        statusLabel: string;
        follow?: string | null;
        cancelled?: boolean;
      };
    };

    const cases: Row[] = [
      {
        label: 'partial pay $500/$100',
        row: partial,
        expect: {
          All: true,
          Owed: true,
          'Seller unpaid': false,
          'Needs review': false,
          statusLabel: 'Active',
          follow: 'Balance open',
        },
      },
      {
        label: 'fully paid',
        row: paid,
        expect: {
          All: true,
          Owed: false,
          'Seller unpaid': false,
          'Needs review': false,
          statusLabel: 'Active',
          follow: null,
        },
      },
      {
        label: 'unknown sale',
        row: unknownSale,
        expect: {
          All: true,
          Owed: false,
          'Seller unpaid': false,
          'Needs review': true,
          statusLabel: 'Active',
          follow: 'Needs price',
        },
      },
      {
        label: 'seller unpaid',
        row: sellerOpen,
        expect: {
          All: true,
          Owed: true,
          'Seller unpaid': true,
          'Needs review': false,
          statusLabel: 'Active',
          follow: 'Seller unpaid',
        },
      },
      {
        label: 'held',
        row: held,
        expect: {
          All: true,
          Owed: true,
          'Seller unpaid': false,
          'Needs review': false,
          statusLabel: 'Held',
          follow: 'Balance open',
        },
      },
      {
        label: 'cancelled',
        row: cancelled,
        expect: {
          All: true,
          Owed: false,
          'Seller unpaid': false,
          'Needs review': false,
          statusLabel: 'Cancelled',
          cancelled: true,
        },
      },
    ];

    const matrix: Record<string, string[]> = {
      All: [],
      Owed: [],
      'Seller unpaid': [],
      'Needs review': [],
    };

    for (const c of cases) {
      const row = c.row;
      assert.equal(reservationStatusLabel(row.reservation_status), c.expect.statusLabel, c.label);
      assert.equal(bookingMatchesPrimaryFilter(row, 'All'), c.expect.All, `${c.label} All`);
      assert.equal(bookingMatchesPrimaryFilter(row, 'Owed'), c.expect.Owed, `${c.label} Owed`);
      assert.equal(
        bookingMatchesPrimaryFilter(row, 'Seller unpaid'),
        c.expect['Seller unpaid'],
        `${c.label} Seller unpaid`,
      );
      assert.equal(
        bookingMatchesPrimaryFilter(row, 'Needs review'),
        c.expect['Needs review'],
        `${c.label} Needs review`,
      );
      assert.equal(bookingListIsOwed(row), c.expect.Owed, `${c.label} isOwed`);
      assert.equal(bookingListNeedsReview(row), c.expect['Needs review'], `${c.label} needsReview`);
      if (c.expect.cancelled) assert.equal(bookingListIsCancelled(row), true);
      if (c.expect.follow !== undefined) {
        assert.equal(
          bookingListPrimaryFollowUp(row).primary,
          c.expect.follow,
          `${c.label} follow chip`,
        );
      }
      // Unknown AR never displays as $0 — Incomplete path when sale unknown.
      if (c.label === 'unknown sale') {
        assert.equal(row.sale, null);
        assert.equal(row.customer_balance == null || !Number.isFinite(row.customer_balance), true);
      }
      for (const f of ['All', 'Owed', 'Seller unpaid', 'Needs review'] as const) {
        if (bookingMatchesPrimaryFilter(row, f)) matrix[f].push(c.label);
      }
    }

    assert.deepEqual(matrix.All.sort(), [
      'cancelled',
      'fully paid',
      'held',
      'partial pay $500/$100',
      'seller unpaid',
      'unknown sale',
    ]);
    assert.deepEqual(matrix.Owed.sort(), ['held', 'partial pay $500/$100', 'seller unpaid']);
    assert.deepEqual(matrix['Seller unpaid'], ['seller unpaid']);
    assert.deepEqual(matrix['Needs review'], ['unknown sale']);
  } finally {
    await db.close();
  }
});
