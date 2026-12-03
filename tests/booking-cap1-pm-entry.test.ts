/**
 * Prompt 3/8: Cap1 / PM facts on booking — evidence only, never second sale.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { financialDatabase, testOwner } from './helpers';
import { execute } from '../src/lib/finance';
import { detail } from '../src/lib/queries';
import {
  buildCap1PmEvidenceFields,
  bookingSheetEvidenceSources,
  liveCap1EvidenceSource,
  seedCap1PmFormFromDetails,
  cap1PriceGivenAlignsWithSaleHint,
} from '../src/lib/cap1-pm-entry';
import { collectSheetEvidenceHints } from '../src/lib/sheet-evidence';
import { buildBookingReviseEntryDefaults } from '../src/lib/booking-revise-entry';

test('buildCap1PmEvidenceFields maps PM columns; never invents sale keys', () => {
  const fields = buildCap1PmEvidenceFields({
    booking_source_confirmation: 'H-TEST01',
    pm_account_under: 'Shmuel 6215',
    pm_website: 'cheapfaremart.com',
    pm_original_rate: '$1000',
    pm_new_rate: '$800',
    pm_payed_cc: '$700',
    pm_payed_tc: '$100',
    pm_travel_credit: '$200',
    pm_denied_rate: 'requested voucher',
    pm_denied_amount: 'Rob',
    pm_worked: 'Done',
    pm_notes: 'follow up',
    pm_good_agent: 'John',
    pm_agents_to_avoid: 'X',
    pm_not_cap1: false,
    sale: '999', // must not copy into evidence as sale
  });
  assert.equal(fields.cap1_reference, 'H-TEST01');
  assert.equal(fields.payed_cc_text, '$700');
  assert.equal(fields.travel_credit_text, '$200');
  assert.equal(fields.website, 'cheapfaremart.com');
  assert.equal((fields as Record<string, string>).sale, undefined);
  assert.equal((fields as Record<string, string>).sale_cents, undefined);
  assert.match(cap1PriceGivenAlignsWithSaleHint(), /Sale price/);
});

test('live Cap1 evidence → SheetEvidence hints; Payed* are CTAs not posted money', () => {
  const src = liveCap1EvidenceSource({
    booking_source_confirmation: 'H-ABC',
    pm_payed_cc: '612.52',
    pm_payed_tc: '178.08',
    pm_travel_credit: '197.92',
    pm_denied_rate: 'denied',
    pm_not_cap1: true,
    pm_good_agent: 'Paula',
  });
  assert.ok(src);
  assert.equal(src!.not_a_second_booking, true);
  const hints = collectSheetEvidenceHints([src!]);
  assert.ok(hints.some((h) => h.kind === 'payed_cc' && h.postReceiptCta));
  assert.ok(hints.some((h) => h.kind === 'payed_tc' && h.creditsCta));
  assert.ok(hints.some((h) => h.kind === 'travel_credit' && h.creditsCta));
  assert.ok(hints.some((h) => h.kind === 'denied' && h.reviewOnly));
  assert.ok(hints.some((h) => h.kind === 'not_cap1' && h.reviewOnly));
  assert.ok(hints.some((h) => h.kind === 'cap1_context' && h.label.includes('Cap1')));
});

test('Cap1 booking create persists pm_evidence; payments stay 0; revise seeds fields', async () => {
  const db = await financialDatabase();
  const run = (kind: any, data: any) => execute(db, testOwner, { id: randomUUID(), kind, data });
  try {
    const customer = await run('party', {
      name: 'Cap1 PM customer',
      kind: 'person',
      roles: ['customer'],
    });
    const traveler = await run('party', {
      name: 'Cap1 PM traveler',
      kind: 'person',
      roles: ['traveler'],
    });
    const methods = (
      await db.query('SELECT id, name, products FROM booking_source_methods')
    ).rows as Array<{ id: string; name: string; products: string[] }>;
    const cap1 =
      methods.find((m) => /capital\s*one/i.test(m.name) && m.products.includes('Flight')) ||
      methods.find((m) => m.products.includes('Flight'));
    assert.ok(cap1);

    const pm = buildCap1PmEvidenceFields({
      booking_source_confirmation: 'H-LIVE99',
      pm_website: 'skiplagged.com',
      pm_original_rate: '900',
      pm_new_rate: '750',
      pm_payed_cc: '600',
      pm_payed_tc: '150',
      pm_travel_credit: '50',
      pm_worked: 'Done',
      pm_notes: 'Cap1 live entry',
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
      confirmations: ['AIRPNR1'],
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
            primary_reference: 'AIRPNR1',
            booking_source_confirmation: ['H-LIVE99'],
            pm_evidence: pm,
          },
        },
      ],
      itinerary: { cost_status: 'Pending', sale_known: true },
      operational: {
        version: 1,
        sale_known: true,
        how_booked: 'Capital One',
        source_method_id: cap1!.id,
        notes: 'Cap1 PM entry test',
        pm_evidence: pm,
        components: [
          {
            type: 'Padova payment',
            unit: 'money',
            cost: 75000,
            method: 'Card',
            date: '2026-12-01',
            payment_status: 'Unpaid',
          },
        ],
      },
    });

    const d = await detail(db, testOwner, 'booking', booking.id);
    const b = d.booking;
    assert.equal(b.sale, 85000);
    assert.equal(Number(b.paid || 0), 0);
    const op = b.itinerary?.operational_entry || {};
    assert.equal(op.how_booked, 'Capital One');
    assert.deepEqual(op.pm_evidence?.cap1_reference, 'H-LIVE99');
    assert.equal(op.pm_evidence?.payed_cc_text, '600');
    assert.equal(op.pm_evidence?.travel_credit_text, '50');

    const sources = bookingSheetEvidenceSources({
      itinerary: {
        historical_sources: b.itinerary?.historical_sources,
        operational_entry: op,
        details: { pm_evidence: op.pm_evidence, booking_source_confirmation: 'H-LIVE99' },
      },
    });
    const hints = collectSheetEvidenceHints(sources);
    assert.ok(hints.some((h) => h.value === 'H-LIVE99'));
    assert.ok(hints.some((h) => h.kind === 'payed_cc'));

    const payCount = (
      await db.query('SELECT count(*)::int AS n FROM payments WHERE party_id=$1', [customer.id])
    ).rows[0].n;
    assert.equal(payCount, 0);

    const travel = (d.travel || d.travels || [])[0] || {};
    const seed = buildBookingReviseEntryDefaults({
      booking: b,
      primaryTravel: travel,
      travelerIds: [traveler.id],
      reason: 'edit',
    });
    assert.equal(String(seed.booking_source_confirmation || ''), 'H-LIVE99');
    assert.equal(String(seed.pm_payed_cc || ''), '600');
    assert.equal(String(seed.pm_website || ''), 'skiplagged.com');

    // Sheet KPI math untouched by Cap1 evidence (no sale invent from Payed*).
    assert.equal(b.sale, 85000);
  } finally {
    await db.close();
  }
});

test('UI: Cap1 group only when How booked Capital One; workspace uses bookingSheetEvidenceSources', () => {
  const expand = readFileSync(
    join(process.cwd(), 'src/components/booking-entry-expand-preview.tsx'),
    'utf8',
  );
  assert.match(expand, /Cap1PmFieldGroup/);
  assert.match(expand, /howVis\.showCap1Hints/);
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /Cap1PmFieldGroup/);
  assert.match(entry, /pm_evidence: buildCap1PmEvidenceFields/);
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(ws, /bookingSheetEvidenceSources/);
  const seeded = seedCap1PmFormFromDetails({
    booking_source_confirmation: 'H-1',
    pm_evidence: { payed_cc_text: '10', website: 'x.com' },
  });
  assert.equal(seeded.pm_payed_cc, '10');
  assert.equal(seeded.pm_website, 'x.com');
});
