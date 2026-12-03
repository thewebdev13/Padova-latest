/**
 * Prompt 1/9 — voucher / hotel credit / points / mixed funding / Cap1 BRWS5J.
 * Engine + UI proof; Unknown ≠ $0; no second sale on price-match.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { financialDatabase, testOwner } from './helpers';
import { execute, economics } from '../src/lib/finance';
import { detail } from '../src/lib/queries';
import {
  SHEET_CAP1_BRWS5J,
  sheetCap1NoDoubleProfitOnReuse,
  sheetCap1OriginalFundingOk,
  sheetCap1TravelCreditCents,
} from '../src/lib/sheet-cap1-brws5j';
import { fundingCostNumberRows } from '../src/lib/funding-cost-numbers';
import { bookingVoucherCreditRows } from '../src/lib/booking-vouchers-tab';
import { bookingFactsStripItems } from '../src/lib/booking-facts-strip';
import { howBookedShowsPortalRewardPath, howBookedVisibility } from '../src/lib/how-booked';
import { remainingAfterFaceUse } from '../src/lib/voucher-face-basis';

const date = '2026-12-01';

async function run(db: Awaited<ReturnType<typeof financialDatabase>>, kind: any, data: any) {
  return execute(db, testOwner, { id: randomUUID(), kind, data });
}

test('voucher face 1000 / paid 800 / use 500 → basis cost 400, remaining 500/400', async () => {
  const db = await financialDatabase();
  try {
    const customer = await run(db, 'party', {
      name: 'Voucher face customer',
      kind: 'person',
      roles: ['customer'],
    });
    const seller = await run(db, 'party', {
      name: 'Seller X voucher',
      kind: 'person',
      roles: ['seller'],
    });
    const airline = await run(db, 'party', {
      name: 'United Airlines synthetic',
      kind: 'supplier',
      roles: ['seller', 'airline'],
    });
    const voucher = await run(db, 'acquire_asset', {
      name: 'United voucher 1000',
      kind: 'Voucher',
      issuer: 'United',
      seller_id: seller.id,
      quantity: 100_000,
      cost: 80_000,
      date,
      reference: 'UV-1000-800',
    });
    const booking = await run(db, 'booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: 'Partial voucher use face≠cost',
      booked_on: date,
      travel_start: '2026-12-20',
      travel_end: '2026-12-22',
      sale: 90_000,
      create_initial_travel: true,
      confirmations: ['UV-PARTIAL'],
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [
        {
          kind: 'Voucher',
          asset_id: voucher.id,
          face_amount: 50_000,
          date,
        },
      ],
    });

    const e = await economics(db, booking.id);
    assert.equal(Number(e.funding_cost), 40_000); // basis, not face 500
    assert.equal(Number(e.sale), 90_000);
    assert.equal(Number(e.profit), 50_000);

    const bal = (
      await db.query('SELECT balance, remaining_basis FROM asset_balances WHERE id=$1', [
        voucher.id,
      ])
    ).rows[0];
    assert.equal(Number(bal.balance), 50_000);
    assert.equal(Number(bal.remaining_basis), 40_000);

    const funding = (
      await db.query(
        'SELECT face_amount, cost FROM funding_components WHERE booking_id=$1 AND asset_id=$2',
        [booking.id, voucher.id],
      )
    ).rows[0];
    assert.equal(Number(funding.face_amount), 50_000);
    assert.equal(Number(funding.cost), 40_000);

    const numbers = fundingCostNumberRows({
      kind: 'Voucher',
      face_amount: funding.face_amount,
      cost_cents: funding.cost,
      unit: 'money',
      asset_balance: bal.balance,
      asset_remaining_basis_cents: bal.remaining_basis,
      asset_unit: 'money',
    });
    assert.equal(numbers.find((r) => r.label === 'Face used on booking')?.value, '$500.00');
    assert.equal(numbers.find((r) => r.label === 'Cost (basis) on this booking')?.value, '$400.00');
    assert.equal(numbers.find((r) => r.label === 'Remaining face in stock')?.value, '$500.00');
    assert.equal(numbers.find((r) => r.label === 'Remaining basis in stock')?.value, '$400.00');

    assert.deepEqual(
      remainingAfterFaceUse({
        opening_face_cents: 100_000,
        opening_basis_cents: 80_000,
        face_used_cents: 50_000,
      }),
      { remaining_face_cents: 50_000, remaining_basis_cents: 40_000 },
    );
  } finally {
    await db.close();
  }
});

test('hotel credit 500/350 partial use — seller Purchased From ≠ hotel supplier', async () => {
  const db = await financialDatabase();
  try {
    const customer = await run(db, 'party', {
      name: 'Hotel credit customer',
      kind: 'person',
      roles: ['customer'],
    });
    const seller = await run(db, 'party', {
      name: 'Credit seller person',
      kind: 'person',
      roles: ['seller'],
    });
    const hotel = await run(db, 'party', {
      name: 'Marriott synthetic hotel',
      kind: 'supplier',
      roles: ['seller', 'property'],
    });
    const credit = await run(db, 'acquire_asset', {
      name: 'Hotel credit 500',
      kind: 'Hotel credit',
      issuer: 'Marriott',
      seller_id: seller.id,
      quantity: 50_000,
      cost: 35_000,
      date,
    });
    const booking = await run(db, 'booking', {
      customer_id: customer.id,
      supplier_id: hotel.id,
      product: 'Hotel',
      channel: 'Direct',
      summary: 'Hotel credit partial',
      booked_on: date,
      travel_start: '2026-12-10',
      travel_end: '2026-12-12',
      sale: 60_000,
      create_initial_travel: true,
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [
        { kind: 'Hotel credit', asset_id: credit.id, face_amount: 20_000, date },
        { kind: 'Card', face_amount: 15_000, cost: 15_000, date },
      ],
    });

    const e = await economics(db, booking.id);
    // basis 14000 + card 15000 = 29000 — not face 20000 + card
    assert.equal(Number(e.funding_cost), 29_000);

    const bal = (
      await db.query('SELECT balance, remaining_basis FROM asset_balances WHERE id=$1', [
        credit.id,
      ])
    ).rows[0];
    assert.equal(Number(bal.balance), 30_000);
    assert.equal(Number(bal.remaining_basis), 21_000);

    const asset = (await db.query('SELECT seller_id FROM assets WHERE id=$1', [credit.id])).rows[0];
    assert.equal(asset.seller_id, seller.id);
    assert.notEqual(asset.seller_id, hotel.id);

    const d = await detail(db, testOwner, 'booking', booking.id);
    assert.equal(d.booking.supplier_id, hotel.id);
    const fundingRows = (
      await db.query('SELECT kind FROM funding_components WHERE booking_id=$1 ORDER BY kind', [
        booking.id,
      ])
    ).rows;
    assert.equal(fundingRows.length, 2);
  } finally {
    await db.close();
  }
});

test('outside / customer points do not become Padova inventory or Padova cost', async () => {
  const db = await financialDatabase();
  try {
    const customer = await run(db, 'party', {
      name: 'Outside points customer',
      kind: 'person',
      roles: ['customer'],
    });
    const airline = await run(db, 'party', {
      name: 'Outside points airline',
      kind: 'supplier',
      roles: ['seller', 'airline'],
    });
    const customerPts = await run(db, 'acquire_asset', {
      name: 'Customer miles batch',
      kind: 'Points',
      issuer: 'Delta',
      ownership: 'Customer',
      holder_id: customer.id,
      quantity: 80_000,
      cost: 0,
      date,
    });
    const booking = await run(db, 'booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: 'Customer points + cash taxes',
      booked_on: date,
      travel_start: '2026-12-15',
      travel_end: '2026-12-16',
      sale: 50_000,
      create_initial_travel: true,
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [
        {
          kind: 'Points',
          asset_id: customerPts.id,
          face_amount: 40_000,
          date,
        },
        { kind: 'Card', face_amount: 5_500, cost: 5_500, date },
      ],
    });

    const e = await economics(db, booking.id);
    assert.equal(Number(e.funding_cost), 5_500); // customer points ≠ Padova cost
    const ptsFunding = (
      await db.query(
        'SELECT cost, face_amount FROM funding_components WHERE booking_id=$1 AND asset_id=$2',
        [booking.id, customerPts.id],
      )
    ).rows[0];
    assert.equal(Number(ptsFunding.face_amount), 40_000);
    assert.equal(Number(ptsFunding.cost), 0);

    const asset = (await db.query('SELECT ownership FROM assets WHERE id=$1', [customerPts.id]))
      .rows[0];
    assert.equal(asset.ownership, 'Customer');

    // Customer points stay Customer — never invent a Padova-owned stock row for this batch.
    const padovaOwned = (
      await db.query(
        `SELECT count(*)::int AS c FROM assets WHERE id=$1 AND ownership='Padova'`,
        [customerPts.id],
      )
    ).rows[0];
    assert.equal(Number(padovaOwned.c), 0);
    void booking;
  } finally {
    await db.close();
  }
});

test('mixed card + Padova credit + voucher keeps three funding components', async () => {
  const db = await financialDatabase();
  try {
    const customer = await run(db, 'party', {
      name: 'Mixed funding customer',
      kind: 'person',
      roles: ['customer'],
    });
    const airline = await run(db, 'party', {
      name: 'Mixed funding airline',
      kind: 'supplier',
      roles: ['seller', 'airline'],
    });
    // Existing Padova credit (sheet Payed TC style) — Airline credit keeps face=basis inventory.
    const credit = await run(db, 'acquire_asset', {
      name: 'Existing Padova travel credit',
      kind: 'Airline credit',
      issuer: 'Capital One',
      quantity: 30_000,
      cost: 30_000,
      date,
    });
    const voucher = await run(db, 'acquire_asset', {
      name: 'Mixed voucher',
      kind: 'Voucher',
      issuer: 'Airline',
      quantity: 20_000,
      cost: 16_000,
      date,
    });
    const booking = await run(db, 'booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: 'Mixed card + credit + voucher',
      booked_on: date,
      travel_start: '2026-12-18',
      travel_end: '2026-12-20',
      sale: 100_000,
      create_initial_travel: true,
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [
        { kind: 'Card', face_amount: 40_000, cost: 40_000, date },
        { kind: 'Airline credit', asset_id: credit.id, face_amount: 30_000, date },
        { kind: 'Voucher', asset_id: voucher.id, face_amount: 20_000, date },
      ],
    });

    const components = (
      await db.query(
        'SELECT kind, face_amount, cost FROM funding_components WHERE booking_id=$1 ORDER BY kind',
        [booking.id],
      )
    ).rows;
    assert.equal(components.length, 3);
    const byKind = Object.fromEntries(components.map((r: any) => [r.kind, r]));
    assert.equal(Number(byKind.Card.cost), 40_000);
    assert.equal(Number(byKind['Airline credit'].cost), 30_000);
    assert.equal(Number(byKind.Voucher.cost), 16_000); // full face use → full basis
    const e = await economics(db, booking.id);
    assert.equal(Number(e.funding_cost), 86_000); // not flattened face sum alone
    assert.notEqual(Number(e.funding_cost), 90_000); // would be if voucher face used as cost
  } finally {
    await db.close();
  }
});

test('BRWS5J Cap1 identities + reuse of $197.92 does not double profit', async () => {
  const f = SHEET_CAP1_BRWS5J;
  assert.equal(
    sheetCap1TravelCreditCents(f.original_rate_cents, f.new_rate_cents),
    f.travel_credit_cents,
  );
  assert.equal(
    sheetCap1OriginalFundingOk({
      original_rate_cents: f.original_rate_cents,
      payed_cc_cents: f.payed_cc_cents,
      payed_tc_cents: f.payed_tc_cents,
    }),
    true,
  );

  const db = await financialDatabase();
  try {
    const customer = await run(db, 'party', {
      name: 'Cap1 BRWS5J customer',
      kind: 'person',
      roles: ['customer'],
    });
    const airline = await run(db, 'party', {
      name: 'El Al synthetic',
      kind: 'supplier',
      roles: ['seller', 'airline'],
    });
    // Existing Payed TC $178.08 — Padova inventory at face=basis.
    const oldCredit = await run(db, 'acquire_asset', {
      name: 'Existing TC 178.08',
      kind: 'Airline credit',
      issuer: 'Capital One',
      quantity: f.payed_tc_cents,
      cost: f.payed_tc_cents,
      date,
    });
    const booking = await run(db, 'booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Capital One',
      summary: 'BRWS5J Cap1 price match',
      booked_on: date,
      travel_start: '2026-01-04',
      travel_end: '2026-01-18',
      sale: f.original_rate_cents,
      create_initial_travel: true,
      confirmations: [f.airline_confirmation],
      itinerary: {
        cost_status: 'Confirmed',
        sale_known: true,
        booking_source_confirmation: 'H-IFCGWM',
        primary_reference: f.airline_confirmation,
      },
      funding: [
        {
          kind: 'Card',
          face_amount: f.payed_cc_cents,
          cost: f.payed_cc_cents,
          seller_id: airline.id,
          date,
        },
        {
          kind: 'Airline credit',
          asset_id: oldCredit.id,
          face_amount: f.payed_tc_cents,
          date,
        },
      ],
    });

    const funded = await economics(db, booking.id);
    assert.equal(Number(funded.funding_cost), f.original_rate_cents);

    // Price-match benefit recognized once on this booking (new credit face).
    // original − final = travel credit (sheet identity). No second sale.
    const benefit = await run(db, 'benefit', {
      booking_id: booking.id,
      name: 'Cap1 price match Travel Credit',
      amount: f.travel_credit_cents,
      date,
      reference: f.airline_confirmation,
      original_rate: f.original_rate_cents,
      final_rate: f.new_rate_cents,
    });
    assert.equal(benefit.source_booking_id, booking.id);
    assert.equal(benefit.kind, 'Capital One credit');

    const saleRows = (
      await db.query(
        `SELECT count(*)::int AS c FROM profit_movements
         WHERE booking_id=$1 AND kind='sale'`,
        [booking.id],
      )
    ).rows[0];
    assert.ok(Number(saleRows.c) <= 1);
    const earnedOnSource = (
      await db.query(
        `SELECT count(*)::int AS c FROM profit_movements
         WHERE booking_id=$1 AND kind='earned_credit'`,
        [booking.id],
      )
    ).rows[0];
    assert.equal(Number(earnedOnSource.c), 1);

    // Reuse the generated credit on a later booking — must not recognize face as new profit again.
    const later = await run(db, 'booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: 'Reuse Cap1 PM credit',
      booked_on: '2026-12-05',
      travel_start: '2026-12-20',
      travel_end: '2026-12-22',
      sale: 25_000,
      create_initial_travel: true,
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [
        {
          kind: 'Capital One credit',
          asset_id: benefit.id,
          face_amount: f.travel_credit_cents,
          date: '2026-12-05',
        },
      ],
    });
    const reuse = await economics(db, later.id);
    // Cost = prior basis of credit (face at creation); profit = sale − that cost — not sale + face.
    assert.equal(Number(reuse.funding_cost), f.travel_credit_cents);
    assert.equal(Number(reuse.profit), 25_000 - f.travel_credit_cents);
    const earnedOnReuse = (
      await db.query(
        `SELECT count(*)::int AS c FROM profit_movements
         WHERE booking_id=$1 AND kind='earned_credit'`,
        [later.id],
      )
    ).rows[0];
    assert.equal(Number(earnedOnReuse.c), 0);
    assert.equal(
      sheetCap1NoDoubleProfitOnReuse({
        first_recognition_done: true,
        reuse_adds_face_to_profit: Number(reuse.profit) > 25_000,
      }),
      true,
    );

    const facts = bookingFactsStripItems({
      product: 'Flight',
      channel: 'Capital One',
      travel_supplier: 'El Al synthetic',
      source_confirmation: 'H-IFCGWM',
      type_confirmation: f.airline_confirmation,
      travel_start: '2026-01-04',
      travel_end: '2026-01-18',
      trip_type: 'Round Trip',
    });
    assert.equal(facts.find((i) => i.id === 'through')?.value, 'Capital One');
    assert.equal(facts.find((i) => i.id === 'travel_supplier')?.value, 'El Al synthetic');
    assert.notEqual(
      facts.find((i) => i.id === 'through')?.value,
      facts.find((i) => i.id === 'travel_supplier')?.value,
    );

    // Blank cost stays Incomplete on UI helpers (no invent $0).
    const blank = fundingCostNumberRows({ kind: 'Card', cost_cents: null, unit: 'money' });
    assert.equal(blank.find((r) => r.label === 'Cost on this booking')?.value, 'Incomplete');
  } finally {
    await db.close();
  }
});

test('progressive disclosure: cash booking hides portal-reward / voucher / points paths', () => {
  const cash = howBookedVisibility('Cash / GDS');
  assert.equal(cash.showVoucherFunding, false);
  assert.equal(cash.showPointsFunding, false);
  assert.equal(cash.showFhrHints, false);
  assert.equal(cash.showCap1Hints, false);
  assert.equal(howBookedShowsPortalRewardPath('Cash / GDS'), false);
  assert.equal(howBookedShowsPortalRewardPath('Hotel at program rate (FHR)'), true);
  assert.equal(howBookedVisibility('Voucher / credit').showVoucherFunding, true);
  assert.equal(howBookedVisibility('Points (Padova-owned)').showPointsFunding, true);

  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /howVis\.showVoucherFunding/);
  assert.match(entry, /howVis\.showPointsFunding/);
  assert.match(entry, /ownedValueFaceBasisCue/);
  assert.match(entry, /Amex Business Platinum|Amex credit \/ points/);

  const form = readFileSync(join(process.cwd(), 'src/components/command-form.tsx'), 'utf8');
  assert.match(form, /Amex Business Platinum Pay With Points/);
  assert.match(form, /Chase Points Boost/);

  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(ws, /Remaining face/);
  assert.match(ws, /Remaining basis/);
  assert.match(ws, /Face used/);
  assert.match(ws, /face ≠ cost/);
  assert.match(ws, /travel_supplier/);
  assert.match(ws, /New credit on stock/);
});

test('vouchers tab rows expose remaining face/basis for View read-back', () => {
  const rows = bookingVoucherCreditRows({
    canViewCost: true,
    assets: [
      {
        id: 'a1',
        name: 'United voucher 1000',
        kind: 'Voucher',
        ownership: 'Padova',
        balance: 50_000,
        remaining_basis: 40_000,
        opening_quantity: 100_000,
        cost: 80_000,
        seller_name: 'Seller X',
      },
    ],
    funding: [
      {
        id: 'f1',
        kind: 'Voucher',
        asset_id: 'a1',
        face_amount: 50_000,
        unit: 'money',
        cost: 40_000,
      },
    ],
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].face_cents, 50_000);
  assert.equal(rows[0].cost_cents, 40_000);
  assert.equal(rows[0].remaining_face_cents, 50_000);
  assert.equal(rows[0].remaining_basis_cents, 40_000);
  assert.equal(rows[0].acquisition_percent_label, '80% of face');
  assert.equal(rows[0].from_label, 'My stock');
});
