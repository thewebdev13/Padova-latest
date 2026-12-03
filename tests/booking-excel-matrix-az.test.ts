/**
 * Prompt 7/8 — Excel-like bookings A–Z matrix (local; QA-ready patterns).
 * Sale authoritative; Paid never invents sale; Unknown ≠ $0; Cap1 ≠ second booking.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { financialDatabase, testOwner } from './helpers';
import { execute, economics } from '../src/lib/finance';
import { detail } from '../src/lib/queries';
import {
  travelDateLabels,
  bookingTypeConfirmationLabel,
} from '../src/lib/booking-derived';
import { buildCap1PmEvidenceFields } from '../src/lib/cap1-pm-entry';
import { collectSheetEvidenceHints } from '../src/lib/sheet-evidence';
import { bookingSheetEvidenceSources } from '../src/lib/cap1-pm-entry';
import {
  buildBookingReviseEntryDefaults,
  buildBookingReviseSubmit,
  buildBookingReviseMoneyFollowups,
} from '../src/lib/booking-revise-entry';
import { bookingListBookingSubline } from '../src/lib/booking-list';

/** Locked QA/All-time sheet coverage (never invent; live creates are non-sheet). */
export const SHEET_COVERAGE_LOCK = {
  priced: 783,
  nonzero: 772,
  zero: 11,
  sale_cents: 105_311_100,
} as const;

test('S8 lock: 772+11=783 and sale cents constant documented', () => {
  assert.equal(SHEET_COVERAGE_LOCK.nonzero + SHEET_COVERAGE_LOCK.zero, SHEET_COVERAGE_LOCK.priced);
  assert.equal(SHEET_COVERAGE_LOCK.sale_cents, 105311100);
  const cov = readFileSync(join(process.cwd(), 'src/lib/sheet-column-coverage.ts'), 'utf8');
  assert.match(cov, /783 \/ 105311100/);
  const analytics = readFileSync(join(process.cwd(), 'src/lib/dashboard-analytics.ts'), 'utf8');
  assert.match(analytics, /loadSheetSaleCoverage|sheetSaleCoverage|sheet_sale/);
});

test('S1 Flight RT + sale + cost + airline conf + Paid now Zelle', async () => {
  assert.deepEqual(travelDateLabels('Flight', 'Round Trip'), { start: 'Depart', end: 'Return' });
  assert.equal(bookingTypeConfirmationLabel('Flight'), 'Airline confirmation');

  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Matrix Flight customer',
      kind: 'person',
      roles: ['customer'],
    });
    const traveler = await run('party', {
      name: 'Matrix Flight traveler',
      kind: 'person',
      roles: ['traveler'],
    });
    const method = (await db.query("SELECT * FROM booking_source_methods WHERE name='GDS'"))
      .rows[0];
    const sale = 50000;
    const cost = 30000;
    const paid = 10000;
    const booking = await run('booking', {
      customer_id: customer.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'EWR to MIA RT',
      booked_on: '2026-12-01',
      travel_start: '2026-12-20',
      travel_end: '2026-12-27',
      traveler_ids: [traveler.id],
      confirmations: ['AIRLINEPNR1'],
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
            primary_reference: 'AIRLINEPNR1',
            confirmations: ['AIRLINEPNR1'],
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
            cost,
            method: 'Cash',
            date: '2026-12-01',
            payment_status: 'Unpaid',
          },
        ],
      },
      customer_payment: {
        amount: paid,
        date: '2026-12-01',
        method: 'Zelle',
        reference: 'zelle-matrix-1',
        allocate_to_booking: true,
      },
    });
    const e = await economics(db, booking.id);
    assert.equal(e.sale, sale);
    assert.equal(e.funding_cost, cost);
    assert.equal(e.paid, paid);
    assert.equal(e.customer_balance, sale - paid);
    const d = await detail(db, testOwner, 'booking', booking.id);
    assert.match(String(d.booking.confirmations || ''), /AIRLINEPNR1/);
    assert.equal(d.travelComponents?.[0]?.details?.trip_type, 'Round Trip');
    const pay = (
      await db.query(
        `SELECT method, reference FROM payments WHERE party_id=$1 AND direction='customer'`,
        [customer.id],
      )
    ).rows[0];
    assert.equal(pay.method, 'Zelle');
    assert.equal(pay.reference, 'zelle-matrix-1');
  } finally {
    await db.close();
  }
});

test('S2 Hotel check-in/out + hotel conf + cost Unknown (Incomplete ≠ $0)', async () => {
  assert.deepEqual(travelDateLabels('Hotel'), { start: 'Check-in', end: 'Check-out' });
  assert.equal(bookingTypeConfirmationLabel('Hotel'), 'Hotel confirmation');

  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Matrix Hotel customer',
      kind: 'person',
      roles: ['customer'],
    });
    const traveler = await run('party', {
      name: 'Matrix Hotel traveler',
      kind: 'person',
      roles: ['traveler'],
    });
    const methods = (await db.query('SELECT id, name, products FROM booking_source_methods'))
      .rows as Array<{ id: string; name: string; products: string[] }>;
    const method =
      methods.find((m) => m.name === 'Direct Hotel' && m.products.includes('Hotel')) ||
      methods.find((m) => m.products.includes('Hotel'));
    assert.ok(method);

    const booking = await run('booking', {
      customer_id: customer.id,
      product: 'Hotel',
      channel: method!.name,
      summary: 'Miami Beach stay',
      booked_on: '2026-12-01',
      travel_start: '2026-12-05',
      travel_end: '2026-12-08',
      traveler_ids: [traveler.id],
      confirmations: ['HTL-CONF-9'],
      sale: 22000,
      travel_components_input: [
        {
          product: 'Hotel',
          summary: 'Miami Beach stay',
          travel_start: '2026-12-05',
          travel_end: '2026-12-08',
          details: {
            location: 'Miami Beach',
            primary_reference: 'HTL-CONF-9',
            voucher_hotel_confirmation: 'HTL-CONF-9',
            confirmations: ['HTL-CONF-9'],
          },
        },
      ],
      itinerary: { cost_status: 'Pending', sale_known: true },
      operational: {
        version: 1,
        sale_known: true,
        how_booked: 'Hotel with commission',
        source_method_id: method!.id,
        // No cost component — Unknown ≠ $0
        components: [],
      },
    });
    const e = await economics(db, booking.id);
    assert.equal(e.sale, 22000);
    assert.equal(e.funding_cost, null);
    assert.equal(e.cost_incomplete, true);
    assert.notEqual(e.funding_cost, 0);
    const d = await detail(db, testOwner, 'booking', booking.id);
    assert.equal(String(d.booking.travel_start).slice(0, 10), '2026-12-05');
    assert.equal(String(d.booking.travel_end).slice(0, 10), '2026-12-08');
    assert.match(String(d.booking.confirmations || ''), /HTL-CONF-9/);
  } finally {
    await db.close();
  }
});

test('S3 Car pick-up / drop-off + rental conf', async () => {
  assert.deepEqual(travelDateLabels('Car'), { start: 'Pick-up', end: 'Drop-off' });
  assert.equal(bookingTypeConfirmationLabel('Car'), 'Rental confirmation');

  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Matrix Car customer',
      kind: 'person',
      roles: ['customer'],
    });
    const traveler = await run('party', {
      name: 'Matrix Car traveler',
      kind: 'person',
      roles: ['traveler'],
    });
    const methods = (await db.query('SELECT id, name, products FROM booking_source_methods'))
      .rows as Array<{ id: string; name: string; products: string[] }>;
    const method =
      methods.find((m) => m.products.includes('Car')) ||
      methods.find((m) => /rental|provider/i.test(m.name));
    assert.ok(method);

    const booking = await run('booking', {
      customer_id: customer.id,
      product: 'Car',
      channel: method!.name,
      summary: 'MIA airport pickup',
      booked_on: '2026-12-01',
      travel_start: '2026-12-10',
      travel_end: '2026-12-12',
      traveler_ids: [traveler.id],
      confirmations: ['RENTAL-AZ'],
      sale: 15000,
      travel_components_input: [
        {
          product: 'Car',
          summary: 'MIA airport pickup',
          travel_start: '2026-12-10',
          travel_end: '2026-12-12',
          details: {
            pickup_location: 'MIA Airport',
            dropoff_location: 'MIA Airport',
            primary_reference: 'RENTAL-AZ',
            confirmations: ['RENTAL-AZ'],
          },
        },
      ],
      itinerary: { cost_status: 'Pending', sale_known: true },
      operational: {
        version: 1,
        sale_known: true,
        how_booked: 'Other',
        source_method_id: method!.id,
        components: [
          {
            type: 'Padova payment',
            unit: 'money',
            cost: 9000,
            method: 'Card',
            date: '2026-12-01',
            payment_status: 'Unpaid',
          },
        ],
      },
    });
    const e = await economics(db, booking.id);
    assert.equal(e.sale, 15000);
    assert.equal(e.funding_cost, 9000);
    const d = await detail(db, testOwner, 'booking', booking.id);
    assert.equal(d.travelComponents?.[0]?.details?.pickup_location, 'MIA Airport');
    assert.equal(d.travelComponents?.[0]?.details?.dropoff_location, 'MIA Airport');
    assert.match(String(d.booking.confirmations || ''), /RENTAL-AZ/);
  } finally {
    await db.close();
  }
});

test('S4 Cap1 how-booked + Cap1 ref + Travel Credit evidence (payments stay 0)', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Matrix Cap1 customer',
      kind: 'person',
      roles: ['customer'],
    });
    const traveler = await run('party', {
      name: 'Matrix Cap1 traveler',
      kind: 'person',
      roles: ['traveler'],
    });
    const methods = (await db.query('SELECT id, name, products FROM booking_source_methods'))
      .rows as Array<{ id: string; name: string; products: string[] }>;
    const cap1 =
      methods.find((m) => /capital\s*one/i.test(m.name) && m.products.includes('Flight')) ||
      methods.find((m) => m.products.includes('Flight'));
    assert.ok(cap1);
    const pm = buildCap1PmEvidenceFields({
      booking_source_confirmation: 'H-MATRIX1',
      pm_travel_credit: '197.92',
      pm_payed_tc: '50',
      pm_website: 'skiplagged.com',
    });
    const booking = await run('booking', {
      customer_id: customer.id,
      product: 'Flight',
      channel: cap1!.name,
      summary: 'EWR to MIA Cap1',
      booked_on: '2026-12-01',
      travel_start: '2026-12-20',
      travel_end: '2026-12-27',
      traveler_ids: [traveler.id],
      confirmations: ['CAP1AIR1'],
      sale: 85000,
      travel_components_input: [
        {
          product: 'Flight',
          summary: 'EWR to MIA Cap1',
          travel_start: '2026-12-20',
          travel_end: '2026-12-27',
          details: {
            origin: 'EWR',
            destination: 'MIA',
            trip_type: 'Round Trip',
            booking_source_confirmation: ['H-MATRIX1'],
            pm_evidence: pm,
            confirmations: ['CAP1AIR1'],
          },
        },
      ],
      itinerary: { cost_status: 'Pending', sale_known: true },
      operational: {
        version: 1,
        sale_known: true,
        how_booked: 'Capital One',
        source_method_id: cap1!.id,
        pm_evidence: pm,
        components: [
          {
            type: 'Padova payment',
            unit: 'money',
            cost: 70000,
            method: 'Card',
            date: '2026-12-01',
            payment_status: 'Unpaid',
          },
        ],
      },
    });
    const d = await detail(db, testOwner, 'booking', booking.id);
    assert.equal(d.booking.sale, 85000);
    assert.equal(Number(d.booking.paid || 0), 0);
    assert.equal(d.booking.itinerary?.operational_entry?.how_booked, 'Capital One');
    assert.equal(d.booking.itinerary?.operational_entry?.pm_evidence?.travel_credit_text, '197.92');
    const sources = bookingSheetEvidenceSources({
      itinerary: {
        operational_entry: d.booking.itinerary?.operational_entry,
        details: { pm_evidence: pm, booking_source_confirmation: 'H-MATRIX1' },
      },
    });
    const hints = collectSheetEvidenceHints(sources as Array<Record<string, any>>);
    assert.ok(hints.some((h) => h.kind === 'travel_credit' && h.creditsCta));
    assert.ok(hints.some((h) => h.value === 'H-MATRIX1' || h.label.includes('Cap1')));
    const payCount = (
      await db.query(`SELECT count(*)::int AS n FROM payments WHERE party_id=$1`, [customer.id])
    ).rows[0].n;
    assert.equal(payCount, 0);
  } finally {
    await db.close();
  }
});

test('S5 TC voucher / credit use + cash: basis on booking, not face double-count', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Matrix TC customer',
      kind: 'person',
      roles: ['customer'],
    });
    const provider = await run('party', {
      name: 'Matrix TC airline',
      kind: 'supplier',
      roles: ['seller', 'airline'],
    });
    const voucher = await run('acquire_asset', {
      name: 'Matrix TC batch',
      kind: 'Voucher',
      issuer: 'Travel Credit',
      quantity: 10000,
      cost: 8000,
      date: '2026-12-01',
    });
    const booking = await run('booking', {
      customer_id: customer.id,
      supplier_id: provider.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: 'TC + cash taxes',
      booked_on: '2026-12-01',
      travel_start: '2026-12-15',
      travel_end: '2026-12-18',
      sale: 20000,
      create_initial_travel: true,
      confirmations: ['TC-AZ-1'],
      itinerary: {
        cost_status: 'Confirmed',
        origin: 'JFK',
        destination: 'BOS',
        sale_known: true,
        historical_sources: [
          {
            source_system: 'matrix',
            original_fields: { tc_voucher_paid_text: '50 face', paid_cash_text: '60 taxes' },
          },
        ],
      },
      funding: [
        { kind: 'Voucher', asset_id: voucher.id, face_amount: 5000, date: '2026-12-01' },
        { kind: 'Card', face_amount: 6000, cost: 6000, date: '2026-12-01' },
      ],
    });
    const e = await economics(db, booking.id);
    assert.equal(Number(e.funding_cost), 10000); // basis 4000 + cash 6000
    assert.equal(Number(e.profit), 10000);
    const funding = (
      await db.query(
        'SELECT face_amount, cost FROM funding_components WHERE booking_id=$1 AND asset_id=$2',
        [booking.id, voucher.id],
      )
    ).rows[0];
    assert.equal(Number(funding.face_amount), 5000);
    assert.equal(Number(funding.cost), 4000);
    const hints = collectSheetEvidenceHints([
      {
        original_fields: { tc_voucher_paid_text: '50 face', paid_cash_text: '60 taxes' },
      },
    ]);
    assert.ok(hints.some((h) => h.kind === 'tc_voucher' && h.creditsCta));
    assert.ok(hints.some((h) => h.kind === 'paid_cash' && h.postReceiptCta));
  } finally {
    await db.close();
  }
});

test('S6 Edit revise sale; list/balance match', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Matrix revise customer',
      kind: 'person',
      roles: ['customer'],
    });
    const traveler = await run('party', {
      name: 'Matrix revise traveler',
      kind: 'person',
      roles: ['traveler'],
    });
    const method = (await db.query("SELECT * FROM booking_source_methods WHERE name='GDS'"))
      .rows[0];
    const booking = await run('booking', {
      customer_id: customer.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'JFK to LAX RT',
      booked_on: '2026-12-01',
      travel_start: '2026-12-20',
      travel_end: '2026-12-27',
      traveler_ids: [traveler.id],
      confirmations: ['REV-AZ'],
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
            primary_reference: 'REV-AZ',
            confirmations: ['REV-AZ'],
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
            cost: 30000,
            method: 'Cash',
            date: '2026-12-01',
            payment_status: 'Unpaid',
          },
        ],
      },
      customer_payment: {
        amount: 10000,
        date: '2026-12-01',
        method: 'Zelle',
        allocate_to_booking: true,
      },
    });
    let e = await economics(db, booking.id);
    assert.equal(e.sale, 50000);
    assert.equal(e.customer_balance, 40000);

    const d0 = await detail(db, testOwner, 'booking', booking.id);
    const seeded = buildBookingReviseEntryDefaults({
      booking: d0.booking,
      travelerIds: [traveler.id],
      primaryTravel: d0.travelComponents?.[0] ?? null,
      reason: 'Raise sale',
    });
    const reviseBody = buildBookingReviseSubmit({
      bookingId: booking.id,
      today: '2026-12-01',
      channelName: 'GDS',
      previousItinerary: (d0.booking.itinerary as Record<string, unknown>) || {},
      values: { ...seeded, sale: '550.00', reason: 'Raise sale' },
    });
    await run('revise', reviseBody);
    const followups = buildBookingReviseMoneyFollowups({
      values: { ...seeded, sale: '550.00', reason: 'Raise sale' },
      components: seeded.components,
      bookingId: booking.id,
      customerId: customer.id,
      today: '2026-12-01',
    });
    assert.equal(followups[0]?.kind, 'charge');
    await run(followups[0]!.kind, followups[0]!.data);

    e = await economics(db, booking.id);
    assert.equal(e.sale, 55000);
    assert.equal(e.paid, 10000);
    assert.equal(e.customer_balance, 45000);
    const d1 = await detail(db, testOwner, 'booking', booking.id);
    assert.equal(d1.booking.id, booking.id);
    assert.equal(d1.booking.sale, 55000);
    const sub = bookingListBookingSubline({
      ...(d1.booking as any),
      confirmations: d1.booking.confirmations,
    });
    assert.match(sub, /REV-AZ/);
  } finally {
    await db.close();
  }
});

test('S7 Zero sale intentional; nonzero normal — blank Incomplete ≠ invent $0', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Matrix zero sale customer',
      kind: 'person',
      roles: ['customer'],
    });
    const traveler = await run('party', {
      name: 'Matrix zero sale traveler',
      kind: 'person',
      roles: ['traveler'],
    });
    const method = (await db.query("SELECT * FROM booking_source_methods WHERE name='GDS'"))
      .rows[0];

    const nonzero = await run('booking', {
      customer_id: customer.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'Nonzero sale',
      booked_on: '2026-12-01',
      travel_start: '2026-12-20',
      travel_end: '2026-12-22',
      traveler_ids: [traveler.id],
      confirmations: ['NZ1'],
      sale: 10000,
      travel_components_input: [
        {
          product: 'Flight',
          summary: 'Nonzero sale',
          travel_start: '2026-12-20',
          travel_end: '2026-12-22',
          details: { origin: 'EWR', destination: 'BOS', trip_type: 'Round Trip', confirmations: ['NZ1'] },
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
            cost: 6000,
            method: 'Cash',
            date: '2026-12-01',
            payment_status: 'Unpaid',
          },
        ],
      },
    });
    assert.equal((await economics(db, nonzero.id)).sale, 10000);

    const zero = await run('booking', {
      customer_id: customer.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'Intentional zero sale',
      booked_on: '2026-12-01',
      travel_start: '2026-12-21',
      travel_end: '2026-12-23',
      traveler_ids: [traveler.id],
      confirmations: ['Z0'],
      sale: 0,
      travel_components_input: [
        {
          product: 'Flight',
          summary: 'Intentional zero sale',
          travel_start: '2026-12-21',
          travel_end: '2026-12-23',
          details: { origin: 'EWR', destination: 'BOS', trip_type: 'Round Trip', confirmations: ['Z0'] },
        },
      ],
      itinerary: { cost_status: 'Pending', sale_known: true },
      operational: {
        version: 1,
        sale_known: true,
        how_booked: 'Cash / GDS',
        source_method_id: method.id,
        // Intentional $0 sale — no fake $0 Padova payment line.
        components: [],
      },
    });
    const ez = await economics(db, zero.id);
    assert.equal(ez.sale, 0);
    assert.equal(ez.customer_balance, 0);

    // Unknown sale stays Incomplete — never invent $0 from blank.
    const unknown = await run('booking', {
      customer_id: customer.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'Unknown sale',
      booked_on: '2026-12-01',
      travel_start: '2026-12-22',
      travel_end: '2026-12-24',
      traveler_ids: [traveler.id],
      confirmations: ['UNK1'],
      travel_components_input: [
        {
          product: 'Flight',
          summary: 'Unknown sale',
          travel_start: '2026-12-22',
          travel_end: '2026-12-24',
          details: { origin: 'EWR', destination: 'BOS', trip_type: 'Round Trip', confirmations: ['UNK1'] },
        },
      ],
      itinerary: { cost_status: 'Pending', sale_known: false },
      operational: {
        version: 1,
        sale_known: false,
        how_booked: 'Cash / GDS',
        source_method_id: method.id,
        components: [],
      },
    });
    const eu = await economics(db, unknown.id);
    assert.equal(eu.sale, null);
    assert.notEqual(eu.sale, 0);
  } finally {
    await db.close();
  }
});

test('S8 Regression: sheet coverage lock untouched by booking-entry matrix code', () => {
  assert.equal(SHEET_COVERAGE_LOCK.priced, 783);
  assert.equal(SHEET_COVERAGE_LOCK.nonzero, 772);
  assert.equal(SHEET_COVERAGE_LOCK.zero, 11);
  assert.equal(SHEET_COVERAGE_LOCK.sale_cents, 105311100);
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  // Entry never hardcodes sheet KPI invent.
  assert.doesNotMatch(entry, /105311100/);
  assert.doesNotMatch(entry, /represented_nonzero:\s*772/);
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(ws, /sheetSaleCoverage/);
  assert.match(ws, /represented_zero/);
});
