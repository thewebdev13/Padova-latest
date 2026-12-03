/**
 * Prompt 4/6: Simple ↔ Expand keeps fields; Edit on same #booking=; sale revise updates list.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { financialDatabase, testOwner } from './helpers';
import { execute, economics } from '../src/lib/finance';
import { detail } from '../src/lib/queries';
import { bookingEntryValuesForDepth } from '../src/lib/booking-entry-state';
import { howBookedVisibility } from '../src/lib/how-booked';
import {
  buildBookingReviseEntryDefaults,
  buildBookingReviseMoneyFollowups,
  buildBookingReviseSubmit,
} from '../src/lib/booking-revise-entry';
import { BOOKING_ENTRY_PAGE, BOOKING_ENTRY_EXPAND_PREVIEW_TABS } from '../src/lib/booking-entry-shell';

test('Simple ↔ Expand keeps sale, cost, notes, travelers, confirmation (no field loss)', () => {
  const base = {
    product: 'Flight',
    trip_type: 'Round Trip',
    route: 'JFK to LAX RT',
    origin: '',
    destination: '',
    sale: '500.00',
    received: '100.00',
    notes: 'Expand desk note',
    primary_reference: 'EXPPNR1',
    new_travelers: ['Alex Traveler'],
    traveler_paste: '',
    how_booked: 'Cash / GDS',
  };
  const expanded = bookingEntryValuesForDepth(base, 'expand');
  assert.equal(expanded.sale, '500.00');
  assert.equal(expanded.received, '100.00');
  assert.equal(expanded.notes, 'Expand desk note');
  assert.equal(expanded.primary_reference, 'EXPPNR1');
  assert.deepEqual(expanded.new_travelers, ['Alex Traveler']);
  assert.equal(expanded.origin, 'JFK');
  assert.equal(expanded.destination, 'LAX');
  const back = bookingEntryValuesForDepth(expanded, 'simple');
  assert.equal(back.sale, '500.00');
  assert.equal(back.notes, 'Expand desk note');
  assert.equal(back.primary_reference, 'EXPPNR1');
  assert.match(String(back.route || ''), /JFK/);
});

test('How-booked presets expose Cap1 / points / outside / hotel / FHR extras', () => {
  assert.equal(howBookedVisibility('Capital One').showCap1Hints, true);
  assert.equal(howBookedVisibility('Points (Padova-owned)').showPointsFunding, true);
  assert.equal(howBookedVisibility('Outside seller').showOutsideSeller, true);
  assert.equal(howBookedVisibility('Hotel with commission').showHotelCommissionHints, true);
  assert.equal(howBookedVisibility('Voucher / credit').showVoucherFunding, true);
  assert.equal(howBookedVisibility('Hotel at program rate (FHR)').showFhrHints, true);
  const preview = readFileSync(
    join(process.cwd(), 'src/components/booking-entry-expand-preview.tsx'),
    'utf8',
  );
  assert.match(preview, /showCap1Hints/);
  assert.match(preview, /showPointsFunding/);
  assert.match(preview, /showOutsideSeller/);
  assert.match(preview, /showVoucherFunding/);
  assert.match(preview, /showFhrHints/);
  assert.match(preview, /Cost \$/);
  assert.match(preview, /change\('notes'/);
  assert.deepEqual([...BOOKING_ENTRY_EXPAND_PREVIEW_TABS], [
    'payments',
    'costs',
    'travelers',
    'vouchers',
    'extras',
    'referrer',
    'documents',
  ]);
});

test('Page Expand does not duplicate How booked essay panel; Edit stays on booking URL', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /Page Expand owns How booked on Costs tab/);
  assert.match(entry, /bookingEntrySectionVisible\(entryDepth, 'how'\) && !pageExpand/);
  assert.match(entry, /bookingEntrySectionVisible\(entryDepth, 'more'\) && !pageExpand/);
  assert.match(entry, /!pageMode \? \([\s\S]*id="booking-money"/);
  assert.doesNotMatch(entry, /pageExpand && expandPanel === 'cost'/);
  assert.match(entry, /onCostInput=/);
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(ws, /Plan\/mock rule 07: Edit booking stays on #booking=/);
  assert.match(ws, /booking-revise-route/);
  assert.match(ws, /presentation="page"/);
  assert.equal(
    BOOKING_ENTRY_PAGE.editHash('abc-123'),
    '/w/transactions#booking=abc-123',
  );
});

test('Simple create with Expand cost+note → Edit sale → list economics update', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Expand edit customer',
      kind: 'person',
      roles: ['customer'],
    });
    const traveler = await run('party', {
      name: 'Expand edit traveler',
      kind: 'person',
      roles: ['traveler'],
    });
    const method = (await db.query("SELECT * FROM booking_source_methods WHERE name='GDS'"))
      .rows[0];

    // New Simple (+ Expand cost/note fields) → Save
    const booking = await run('booking', {
      customer_id: customer.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'JFK to LAX RT',
      booked_on: '2026-11-12',
      travel_start: '2026-12-20',
      travel_end: '2026-12-27',
      traveler_ids: [traveler.id],
      confirmations: ['EXPPNR1'],
      sale: 50000,
      travel_components_input: [
        {
          product: 'Flight',
          summary: 'JFK to LAX RT',
          travel_start: '2026-12-20',
          travel_end: '2026-12-27',
          details: {
            origin: 'JFK',
            destination: 'LAX',
            trip_type: 'Round Trip',
            route: 'JFK to LAX RT',
            primary_reference: 'EXPPNR1',
            confirmations: ['EXPPNR1'],
          },
        },
      ],
      itinerary: { cost_status: 'Pending', sale_known: true },
      operational: {
        version: 1,
        sale_known: true,
        how_booked: 'Cash / GDS',
        source_method_id: method.id,
        notes: 'Expand desk note',
        components: [
          {
            type: 'Padova payment',
            unit: 'money',
            cost: 30000,
            method: 'Cash',
            date: '2026-11-12',
            payment_status: 'Unpaid',
          },
        ],
      },
    });

    let e = await economics(db, booking.id);
    assert.equal(e.sale, 50000);
    assert.equal(e.funding_cost, 30000);
    const d0 = await detail(db, testOwner, 'booking', booking.id);
    assert.match(String(d0.notes?.[0]?.body || d0.booking.itinerary?.operational_entry?.notes || ''), /Expand desk note/);

    // Edit on same booking id (no disposable temp id) — change sale 500 → 550
    const seeded = buildBookingReviseEntryDefaults({
      booking: d0.booking,
      travelerIds: [traveler.id],
      primaryTravel: d0.travelComponents?.[0] ?? null,
      reason: 'Raise sale',
    });
    assert.equal(seeded.booking_id, booking.id);
    assert.equal(seeded.sale, '500.00');
    assert.equal(seeded.notes, 'Expand desk note');
    assert.equal(seeded.primary_reference, 'EXPPNR1');

    const reviseBody = buildBookingReviseSubmit({
      bookingId: booking.id,
      today: '2026-11-30',
      channelName: 'GDS',
      previousItinerary: (d0.booking.itinerary as Record<string, unknown>) || {},
      values: {
        ...seeded,
        sale: '550.00',
        reason: 'Raise sale',
      },
    });
    await run('revise', reviseBody);
    const followups = buildBookingReviseMoneyFollowups({
      values: { ...seeded, sale: '550.00', reason: 'Raise sale' },
      components: seeded.components,
      bookingId: booking.id,
      customerId: customer.id,
      today: '2026-11-30',
    });
    assert.equal(followups.length, 1);
    assert.equal(followups[0]?.kind, 'charge');
    await run(followups[0]!.kind, followups[0]!.data);

    e = await economics(db, booking.id);
    assert.equal(e.sale, 55000, 'list/economics sale after edit');
    assert.equal(e.funding_cost, 30000);
    const d1 = await detail(db, testOwner, 'booking', booking.id);
    assert.equal(d1.booking.id, booking.id);
    assert.equal(d1.booking.sale, 55000);
    assert.equal(String(d1.booking.travel_start).slice(0, 10), '2026-12-20');
    assert.match(String(d1.booking.confirmations || ''), /EXPPNR1/);
  } finally {
    await db.close();
  }
});
