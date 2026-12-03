/**
 * Prompt 4/8: online price reference + Paid Cash / TC voucher evidence +
 * sale + partial cash + voucher without double-counting profit (face ≠ basis).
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
  applyOnlinePriceReference,
  creditsPointsPath,
  moneyCameInPath,
  onlinePriceDetailsPatch,
  ownedValueFaceBasisCue,
  paidCashEvidencePatch,
  tcVoucherEvidencePatch,
} from '../src/lib/booking-credits-online';
import { bookingSheetEvidenceSources } from '../src/lib/cap1-pm-entry';
import { collectSheetEvidenceHints } from '../src/lib/sheet-evidence';
import { PRIMARY_SIMPLE_COVERAGE } from '../src/lib/booking-derived';
import { buildBookingReviseEntryDefaults } from '../src/lib/booking-revise-entry';

test('applyOnlinePriceReference never overrides a typed Sale', () => {
  const withSale = applyOnlinePriceReference(
    { sale: '850.00', sale_touched: true, pricing_method: 'Manual Customer Price' },
    '999.00',
  );
  assert.equal(withSale.comparable_price, '999.00');
  assert.equal(withSale.online_price_text, '999.00');
  assert.equal(withSale.record_comparable, true);
  assert.equal(withSale.pricing_method, 'Manual Customer Price');
  assert.equal(withSale.price_override, true);
  assert.equal(withSale.sale, '850.00');

  const blank = applyOnlinePriceReference({ sale: '100' }, '');
  assert.equal(blank.record_comparable, false);
  assert.equal(blank.comparable_price, '');
});

test('ownedValueFaceBasisCue separates face vs cost basis (Unknown ≠ $0)', () => {
  const cue = ownedValueFaceBasisCue({
    kind: 'Voucher',
    unit: 'money',
    balance: 50_000,
    remaining_basis: 32_000,
  });
  assert.ok(cue);
  assert.match(cue!.faceRemainingLabel, /\$500\.00 face left/);
  assert.match(cue!.basisRemainingLabel!, /\$320\.00 cost basis left/);
  assert.match(cue!.note, /Face is usable value/);
  assert.match(cue!.note, /never double-count|Never double-count/i);

  const incomplete = ownedValueFaceBasisCue({ kind: 'Travel Credit', balance: null });
  assert.equal(incomplete!.faceRemainingLabel, 'Incomplete');
  assert.equal(incomplete!.basisRemainingLabel, null);
});

test('details patches: Paid Cash → receipt CTA field; TC → Credits; online reference', () => {
  assert.deepEqual(paidCashEvidencePatch({ sheet_paid_cash: '612.52 card' }), {
    paid_cash_text: '612.52 card',
  });
  assert.equal(paidCashEvidencePatch({ sheet_paid_cash: '  ' }), undefined);
  assert.deepEqual(tcVoucherEvidencePatch({ sheet_tc_voucher: 'TC $178' }), {
    tc_voucher_paid_text: 'TC $178',
  });
  assert.deepEqual(onlinePriceDetailsPatch({ comparable_price: '999' }), {
    online_price_text: '999',
  });
  assert.match(creditsPointsPath(), /credits-points/);
  assert.match(moneyCameInPath(), /money-came-in/);
});

test('PRIMARY_SIMPLE_COVERAGE: online Simple; Paid Cash / TC Expand', () => {
  const online = PRIMARY_SIMPLE_COVERAGE.find((r) => r.column === 'online price');
  assert.ok(online);
  assert.equal(online!.status, 'simple');
  for (const col of ['Paid Cash', 'TC voucher paid']) {
    const row = PRIMARY_SIMPLE_COVERAGE.find((r) => r.column === col);
    assert.ok(row, col);
    assert.equal(row!.status, 'expand_cta', col);
  }
});

test('live PRIMARY evidence → SheetEvidence Paid Cash + TC CTAs; online review', () => {
  const sources = bookingSheetEvidenceSources({
    travel: {
      details: {
        paid_cash_text: '612.52',
        tc_voucher_paid_text: '178.08 TC',
        online_price_text: '950.00',
      },
    },
  });
  assert.equal(sources.length, 1);
  assert.equal(sources[0].kind, 'primary_sheet_entry');
  const hints = collectSheetEvidenceHints(sources as Array<Record<string, any>>);
  assert.ok(hints.some((h) => h.kind === 'paid_cash' && h.postReceiptCta));
  assert.ok(hints.some((h) => h.kind === 'tc_voucher' && h.creditsCta));
  assert.ok(hints.some((h) => h.label.includes('Online price') && h.reviewOnly));
});

test('Online on Simple; Paid Cash / TC + Credits paths on Expand / persist', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  const preview = readFileSync(
    join(process.cwd(), 'src/components/booking-entry-expand-preview.tsx'),
    'utf8',
  );
  assert.match(entry, /Online price \(reference only\)/);
  assert.match(entry, /applyOnlinePriceReference/);
  assert.match(entry, /paidCashEvidencePatch/);
  assert.match(entry, /tcVoucherEvidencePatch/);
  assert.match(entry, /ownedValueFaceBasisCue/);
  assert.match(entry, /creditsPointsPath\(\)/);
  assert.doesNotMatch(entry, /Paid Cash evidence \(optional\)/);
  assert.doesNotMatch(entry, /TC voucher paid \(optional\)/);
  assert.doesNotMatch(entry, /Does not override Sale price/);
  assert.match(preview, /Paid Cash evidence \(Expand\)/);
  assert.match(preview, /TC voucher paid \(Expand/);
  assert.match(preview, /Money came in stays on Payments/);
  assert.match(preview, /creditsPointsPath\(\)/);
});

test('sale + partial cash + voucher: funding_cost uses basis not face (no double profit)', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Credits online customer',
      kind: 'person',
      roles: ['customer'],
    });
    const provider = await run('party', {
      name: 'Credits airline',
      kind: 'supplier',
      roles: ['seller', 'airline'],
    });
    // Face $100 / basis $80 — spending $50 face must cost $40 basis (proportional).
    const voucher = await run('acquire_asset', {
      name: 'TC voucher batch',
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
      summary: 'Sale + cash + TC voucher',
      booked_on: '2026-12-01',
      travel_start: '2026-12-20',
      travel_end: '2026-12-22',
      sale: 20000, // $200 sale
      create_initial_travel: true,
      confirmations: ['TC-CASH-1'],
      itinerary: {
        cost_status: 'Confirmed',
        origin: 'JFK',
        destination: 'MIA',
        sale_known: true,
        historical_sources: [
          {
            source_system: 'live-sheet-entry',
            tab: 'PRIMARY',
            original_fields: {
              online_price_text: '250.00',
              paid_cash_text: '60 card',
              tc_voucher_paid_text: '50 face TC',
            },
          },
        ],
      },
      funding: [
        { kind: 'Voucher', asset_id: voucher.id, face_amount: 5000, date: '2026-12-01' },
        { kind: 'Card', face_amount: 6000, cost: 6000, date: '2026-12-01' },
      ],
      customer_payment: {
        amount: 6000,
        date: '2026-12-01',
        method: 'Cash',
        reference: 'paid-cash-partial',
        allocate_to_booking: true,
      },
    });

    const e = await economics(db, booking.id);
    // Cost = voucher basis 4000 + cash 6000 = 10000 — NOT face 5000 + cash 6000 + basis again.
    assert.equal(Number(e.funding_cost), 10000);
    assert.equal(Number(e.sale), 20000);
    assert.equal(Number(e.profit), 10000);
    assert.equal(Number(e.paid), 6000);
    assert.equal(Number(e.customer_balance), 14000);

    const bal = (
      await db.query('SELECT balance, remaining_basis FROM asset_balances WHERE id=$1', [
        voucher.id,
      ])
    ).rows[0];
    assert.equal(Number(bal.balance), 5000); // face left
    assert.equal(Number(bal.remaining_basis), 4000); // basis left

    const funding = (
      await db.query(
        'SELECT face_amount, cost FROM funding_components WHERE booking_id=$1 AND asset_id=$2',
        [booking.id, voucher.id],
      )
    ).rows[0];
    assert.equal(Number(funding.face_amount), 5000);
    assert.equal(Number(funding.cost), 4000); // basis, not face

    const d = await detail(db, testOwner, 'booking', booking.id);
    const b = d.booking;
    const sources = bookingSheetEvidenceSources({
      itinerary: b.itinerary,
    });
    const hints = collectSheetEvidenceHints(sources as Array<Record<string, any>>);
    assert.ok(hints.some((h) => h.kind === 'paid_cash' && h.postReceiptCta));
    assert.ok(hints.some((h) => h.kind === 'tc_voucher' && h.creditsCta));
    assert.ok(hints.some((h) => h.label.includes('Online price') && h.reviewOnly));

    // Revise seed restores PRIMARY evidence fields from travel.details (Simple persist shape).
    const seed = buildBookingReviseEntryDefaults({
      booking: b,
      primaryTravel: {
        details: {
          online_price_text: '250.00',
          paid_cash_text: '60 card',
          tc_voucher_paid_text: '50 face TC',
        },
      },
    });
    assert.equal(seed.sheet_paid_cash, '60 card');
    assert.equal(seed.sheet_tc_voucher, '50 face TC');
    assert.ok(seed.comparable_price === '250.00' || seed.online_price_text === '250.00');
  } finally {
    await db.close();
  }
});
