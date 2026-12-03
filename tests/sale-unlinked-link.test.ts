/**
 * Prompt 6/9 — Sale without linked receipt.
 * The gap is not a receivable. One confirmed source posts one receipt. Bulk save is refused.
 */
import assert from 'node:assert/strict';
import test, { before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createDatabase, migrate, type Database } from '../src/lib/db';
import { bootstrapOwner, login, sessionActor } from '../src/lib/users';
import { execute } from '../src/lib/finance';
import type { Actor } from '../src/lib/permissions';
import { buildUnresolvedRegister, UNRESOLVED_SECTION_LABELS } from '../src/lib/unresolved-register';
import {
  UNLINKED_GAP_LABEL,
  blockedLinkReason,
  findSourceForGap,
  oneBookingLinkOnly,
  promisedProviderRefundFixture,
  saveConfirmedGapLink,
  supplierCostOrUnknown,
  unlinkedReceiptGapCents,
  type LinkCandidate,
  type LinkReceipt,
} from '../src/lib/sale-unlinked';

const booking = { id: 'b1', code: 'PDV-1' };

function bank(id = 'bank-1', bookingId = 'b1'): LinkCandidate {
  return {
    id,
    evidence: 'bank_line',
    amount_cents: 4_000,
    date: '2026-12-01',
    reference: id,
    raw_text: `Bank credit ${bookingId}`,
    booking_ids: [bookingId],
    payment_method: 'Bank',
  };
}

test('the gap is labeled unlinked and is not a receivable', () => {
  assert.equal(supplierCostOrUnknown(null), null);
  assert.equal(supplierCostOrUnknown(undefined), null);
  assert.equal(
    unlinkedReceiptGapCents({ sale: 8_000, paid: null, funding_cost: null } as never),
    null,
  );
  assert.equal(
    unlinkedReceiptGapCents({
      sale: 8_000,
      paid: 0,
      reservation_status: 'Cancelled',
    }),
    null,
  );
  assert.equal(
    unlinkedReceiptGapCents({
      sale: 8_000,
      paid: 0,
      itinerary: { sale_known: false },
    }),
    null,
  );

  const register = buildUnresolvedRegister({
    bookings: [
      {
        id: 'gap-a',
        code: 'PDV-A',
        customer: 'Ada',
        sale: 8_000,
        paid: 1_000,
        funding_cost: null,
        itinerary: { sale_known: true },
        // A stored balance must not replace the unlinked difference.
        customer_balance: 99_999,
      } as never,
      {
        id: 'gap-b',
        code: 'PDV-B',
        customer: 'Ada',
        sale: 5_000,
        paid: 0,
        funding_cost: null,
        itinerary: { sale_known: true },
      },
      {
        id: 'unknown-paid',
        code: 'PDV-U',
        customer: 'Ada',
        sale: 5_000,
        paid: null,
        funding_cost: null,
      },
    ],
  });

  assert.equal(register.counts.sale_unlinked, 2);
  const rows = register.sections.find((section) => section.id === 'sale_unlinked')!.rows;
  assert.equal(rows.length, 2);
  assert.equal(rows[0].customer_label, 'Ada');
  assert.equal(rows[1].customer_label, 'Ada');
  assert.notEqual(rows[0].booking_id, rows[1].booking_id);
  assert.equal(rows.find((row) => row.booking_id === 'gap-a')!.amount_cents, 7_000);
  assert.equal(rows.find((row) => row.booking_id === 'gap-a')!.supplier_cost_cents, null);
  for (const row of rows) {
    assert.equal(row.difference_label, UNLINKED_GAP_LABEL);
    assert.equal(row.detail, UNLINKED_GAP_LABEL);
    const text = JSON.stringify(row);
    assert.equal(text.includes('receivable'), false);
    assert.equal(text.includes('owes'), false);
    assert.equal(text.includes(UNLINKED_GAP_LABEL), true);
  }
  assert.equal(
    rows.some((row) => row.id.includes('all') || /total/i.test(row.title)),
    false,
  );
});

test('no candidate does not create a receipt', () => {
  const sheet: LinkCandidate = {
    id: 'sheet-1',
    evidence: 'sheet_paid_text',
    amount_cents: 4_000,
    raw_text: 'Paid Via Zelle',
    booking_ids: ['b1'],
  };
  const whatsapp: LinkCandidate = {
    id: 'wa-1',
    evidence: 'whatsapp',
    amount_cents: 4_000,
    raw_text: 'PDV-1 paid',
    booking_ids: ['b1'],
  };
  const byName: LinkCandidate = {
    id: 'name-1',
    evidence: 'name_match',
    amount_cents: 4_000,
    raw_text: 'Ada',
    booking_ids: ['b1', 'b2'],
  };
  assert.equal(findSourceForGap(booking, [sheet, whatsapp, byName]).action, 'review');
  assert.equal(findSourceForGap({ id: 'b2', code: 'PDV-2' }, [byName]).action, 'review');
  const saved = saveConfirmedGapLink([], booking, [sheet, whatsapp, byName], {
    source_id: 'sheet-1',
    amount_cents: 4_000,
    allocate_cents: 4_000,
  });
  assert.equal(saved.inserted, 0);
  assert.equal(saved.allocated, 0);
  assert.equal(saved.receipts.length, 0);
  assert.match(saved.error || '', /not a source payment/i);
});

test('one confirmed source inserts one receipt and a second save does not', () => {
  const source = bank();
  const choice = {
    source_id: source.id,
    amount_cents: 4_000,
    allocate_cents: 4_000,
  };
  assert.equal(findSourceForGap(booking, [source]).action, 'open');
  const first = saveConfirmedGapLink([], booking, [source], choice);
  assert.equal(first.inserted, 1);
  assert.equal(first.allocated, 1);
  assert.equal(first.receipts.length, 1);
  assert.equal(first.receipts[0].allocations.length, 1);
  const second = saveConfirmedGapLink(first.receipts, booking, [source], choice);
  assert.equal(second.inserted, 0);
  assert.equal(second.allocated, 0);
  assert.equal(second.receipts.length, 1);
  assert.equal(second.receipts[0].allocations.length, 1);
  assert.equal(findSourceForGap({ id: 'b2', code: 'PDV-2' }, [source]).action, 'review');
  const other = saveConfirmedGapLink(first.receipts, { id: 'b2', code: 'PDV-2' }, [source], {
    ...choice,
    allocate_cents: 4_000,
  });
  assert.equal(other.inserted, 0);
  assert.equal(other.receipts.length, 1);
});

test('a list of bookings cannot be saved as receipts', () => {
  const source = bank();
  assert.match(oneBookingLinkOnly(['b1', 'b2']) || '', /one booking/);
  const saved = saveConfirmedGapLink([], booking, [source], {
    source_id: source.id,
    amount_cents: 4_000,
    allocate_cents: 4_000,
    booking_ids: ['b1', 'b2', 'b3'],
  });
  assert.equal(saved.inserted, 0);
  assert.equal(saved.receipts.length, 0);
  assert.match(saved.error || '', /one booking/);
});

test('an existing receipt is allocated and not inserted again', () => {
  const source = bank('bank-existing');
  source.existing_receipt_id = 'receipt-existing';
  const already: LinkReceipt[] = [
    {
      source_id: source.id,
      receipt_id: 'receipt-existing',
      amount_cents: 5_000,
      allocations: [{ booking_id: 'other', amount_cents: 1_000 }],
    },
  ];
  const choice = { source_id: source.id, amount_cents: 5_000, allocate_cents: 4_000 };
  const first = saveConfirmedGapLink(already, booking, [source], choice);
  assert.equal(first.inserted, 0);
  assert.equal(first.allocated, 1);
  assert.equal(first.receipts.length, 1);
  assert.equal(first.receipts[0].allocations.length, 2);
  const second = saveConfirmedGapLink(first.receipts, booking, [source], choice);
  assert.equal(second.inserted, 0);
  assert.equal(second.allocated, 0);
  assert.equal(second.receipts[0].allocations.length, 2);
  const missingLedger = saveConfirmedGapLink([], booking, [source], choice);
  assert.equal(missingLedger.inserted, 0);
  assert.equal(missingLedger.receipts.length, 0);
  assert.match(missingLedger.error || '', /already one receipt/i);
});

test('a promised-only refund cannot be posted as received', () => {
  const fixture = promisedProviderRefundFixture('b1');
  assert.equal(findSourceForGap(booking, [fixture]).action, 'review');
  assert.match(blockedLinkReason('promised_provider_refund') || '', /not received/i);
  const saved = saveConfirmedGapLink([], booking, [fixture], {
    source_id: fixture.id,
    amount_cents: 100,
    allocate_cents: 100,
  });
  assert.equal(saved.inserted, 0);
  assert.equal(saved.allocated, 0);
  assert.equal(saved.receipts.length, 0);
  assert.match(saved.error || '', /not received/i);

  for (const evidence of [
    'purpose_unknown',
    'voucher_refund_date_unknown',
    'asset_not_yet_paid',
    'card_fee_batch',
  ] as const) {
    const candidate: LinkCandidate = {
      id: `blocked-${evidence}`,
      evidence,
      amount_cents: 100,
      booking_ids: ['b1'],
      raw_text: 'Blocked evidence. Not received cash.',
    };
    const result = saveConfirmedGapLink([], booking, [candidate], {
      source_id: candidate.id,
      amount_cents: 100,
      allocate_cents: 100,
    });
    assert.equal(result.inserted, 0, evidence);
    assert.equal(result.receipts.length, 0, evidence);
    assert.ok(result.error, evidence);
  }
});

test('the desk source has no bulk poster and does not name a receivable', () => {
  const src = readFileSync(join(process.cwd(), 'src/lib/sale-unlinked.ts'), 'utf8');
  assert.doesNotMatch(src, /function\s+linkAll|function\s+saveAll|markPaid|createBalance|receivable/);
  assert.doesNotMatch(src, /db\.query|INSERT INTO/);
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const desk = ws.slice(ws.indexOf("page === 'Unresolved'"), ws.indexOf("} else if (page === 'To-do')"));
  assert.equal(UNRESOLVED_SECTION_LABELS.sale_unlinked, 'Sale without linked receipt');
  assert.equal(UNLINKED_GAP_LABEL, 'Unlinked — not a balance');
  assert.match(desk, /sale_unlinked/);
  assert.match(desk, /UNLINKED_GAP_LABEL/);
  assert.match(desk, /Find source/);
  assert.match(desk, /data-find-source/);
  assert.doesNotMatch(desk, /Link all|Mark paid|Create balance|linkAll/);
  assert.doesNotMatch(desk, /receivable|customer owes/i);
  const finder = ws.slice(
    ws.indexOf('const openSaleUnlinkedSource'),
    ws.indexOf('const openUnresolvedRow'),
  );
  assert.doesNotMatch(finder, /command\(/);
  assert.match(ws, /link_source_id/);
});

let db: Database;
let owner: Actor;

before(async () => {
  db = await createDatabase(true);
  await migrate(db);
  const user = await bootstrapOwner(db, {
    name: 'Link Desk Owner',
    email: 'link-desk-owner@example.invalid',
    password: 'Synthetic owner password for the link desk',
  });
  owner = (await sessionActor(
    db,
    (
      await login(db, {
        email: user.email,
        password: 'Synthetic owner password for the link desk',
      })
    ).token,
  ))!;
});

after(async () => {
  await db.close();
});

test('server save of one source is one receipt; allocating it twice does not add another', async () => {
  const customer = await execute(db, owner, {
    id: randomUUID(),
    kind: 'party',
    data: { kind: 'person', name: 'Link Desk Guest', roles: ['customer', 'traveler'] },
  });
  const gapBooking = await execute(db, owner, {
    id: randomUUID(),
    kind: 'booking',
    data: {
      customer_id: customer.id,
      product: 'Hotel',
      channel: 'Direct',
      summary: 'Link desk booking',
      booked_on: '2026-11-01',
      travel_start: '2026-12-10',
      travel_end: '2026-12-12',
      sale: 10_000,
    },
  });
  const before = Number((await db.query('SELECT count(*)::int AS n FROM payments')).rows[0].n);
  const sourceId = `link-src-${randomUUID()}`;
  const saved = await execute(db, owner, {
    id: randomUUID(),
    kind: 'payment',
    data: {
      party_id: customer.id,
      direction: 'customer',
      amount: 10_000,
      date: '2026-12-01',
      method: 'Bank',
      reference: sourceId,
      match_source_id: sourceId,
      allocations: [{ booking_id: gapBooking.id, amount: 4_000 }],
    },
  });
  const afterPayment = Number((await db.query('SELECT count(*)::int AS n FROM payments')).rows[0].n);
  assert.equal(afterPayment, before + 1);
  const replay = await execute(db, owner, {
    id: randomUUID(),
    kind: 'payment',
    data: {
      party_id: customer.id,
      direction: 'customer',
      amount: 10_000,
      date: '2026-12-01',
      method: 'Bank',
      reference: sourceId,
      match_source_id: sourceId,
      allocations: [{ booking_id: gapBooking.id, amount: 6_000 }],
    },
  });
  assert.equal(replay.match_source_replayed, true);
  assert.equal(replay.id, saved.id);
  assert.equal(
    Number((await db.query('SELECT count(*)::int AS n FROM payments')).rows[0].n),
    afterPayment,
  );
  const allocated = await execute(db, owner, {
    id: randomUUID(),
    kind: 'allocate',
    data: {
      payment_id: saved.id,
      booking_id: gapBooking.id,
      amount: 6_000,
      date: '2026-12-01',
      link_source_id: sourceId,
    },
  });
  assert.equal(allocated.link_source_replayed, undefined);
  const lines = Number(
    (
      await db.query('SELECT count(*)::int AS n FROM payment_allocations WHERE payment_id=$1', [
        saved.id,
      ])
    ).rows[0].n,
  );
  assert.equal(lines, 2);
  const again = await execute(db, owner, {
    id: randomUUID(),
    kind: 'allocate',
    data: {
      payment_id: saved.id,
      booking_id: gapBooking.id,
      amount: 6_000,
      date: '2026-12-01',
      link_source_id: sourceId,
    },
  });
  assert.equal(again.link_source_replayed, true);
  assert.equal(
    Number(
      (
        await db.query('SELECT count(*)::int AS n FROM payment_allocations WHERE payment_id=$1', [
          saved.id,
        ])
      ).rows[0].n,
    ),
    lines,
  );
  assert.equal(
    Number((await db.query('SELECT count(*)::int AS n FROM payments')).rows[0].n),
    afterPayment,
  );
});
