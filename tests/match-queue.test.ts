/**
 * Match queue: proposals do not post. Save is one receipt. Same source id posts once.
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
import {
  MATCH_EMPTY_LEDGER,
  MATCH_PAGE_COPY,
  buildMatchQueue,
  cardFeeSplitOrNull,
  centsToAmountText,
  confirmMatchReceipt,
  matchReviewSeed,
  syntheticMatchSources,
  type MatchCandidate,
  type MatchLedger,
  type MatchSource,
} from '../src/lib/match-queue';
import { workspacePageToSlug, workspaceSlugToPage } from '../src/lib/workspace-routes';

const bookings: MatchCandidate[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    code: 'PDV-1001',
    customer: 'Ada Cohen',
    customer_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    customer_balance: 40_000,
    booked_on: '2026-01-01',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    code: 'PDV-1002',
    customer: 'Ada Cohen',
    customer_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    customer_balance: 25_000,
    booked_on: '2026-02-01',
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    code: 'PDV-2002',
    customer: 'Ben Levy',
    customer_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    customer_balance: 10_000,
    booked_on: '2026-03-01',
  },
];

test('building suggestions does not insert a receipt', () => {
  const src = readFileSync(join(process.cwd(), 'src/lib/match-queue.ts'), 'utf8');
  assert.equal(MATCH_PAGE_COPY, 'Nothing is posted until you save the receipt.');
  assert.doesNotMatch(src, /execute\(|\/api\/commands|INSERT INTO payments/);
  let ledger: MatchLedger = MATCH_EMPTY_LEDGER;
  const rows = buildMatchQueue(syntheticMatchSources(bookings), bookings);
  assert.ok(rows.length >= 4);
  assert.equal(ledger.receipts.length, 0);
  const strong = rows.find((r) => r.source.id === 'synth-bank-PDV-1001');
  assert.ok(strong);
  assert.equal(strong.status, 'suggested');
  assert.equal(strong.suggested_booking_id, bookings[0].id);
  const seed = matchReviewSeed(strong);
  assert.ok(seed);
  assert.equal(seed.amount_text, '150.00');
  ledger = confirmMatchReceipt(ledger, {
    source_id: 'not-saved',
    amount_cents: 1,
    allocations: [],
    card_fee_batch: true,
  }).ledger;
  assert.equal(ledger.receipts.length, 0);
});

test('sheet Paid text and a weak line stay proposals', () => {
  const sheet: MatchSource = {
    id: 'sheet-1',
    method: 'sheet_note',
    date: '2026-04-15',
    amount_cents: null,
    raw_text: 'Paid Via Zelle 4/15/2026',
  };
  const weak: MatchSource = {
    id: 'weak-1',
    method: 'bank',
    date: '2026-12-01',
    amount_cents: 5_000,
    raw_text: 'ACH credit received',
    payment_method: 'ACH',
  };
  let ledger = MATCH_EMPTY_LEDGER;
  const rows = buildMatchQueue([sheet, weak], bookings);
  assert.equal(ledger.receipts.length, 0);
  assert.equal(rows[0].status, 'needs_review');
  assert.equal(rows[0].suggested_booking_id, null);
  assert.equal(centsToAmountText(rows[0].source.amount_cents), undefined);
  assert.equal(rows[1].status, 'needs_review');
  assert.equal(rows[1].suggested_booking_id, null);
  assert.equal(matchReviewSeed(rows[0]), null);
  assert.equal(matchReviewSeed(rows[1]), null);
  const sameName: MatchSource = {
    id: 'name-only',
    method: 'bank',
    amount_cents: 8_000,
    raw_text: 'Zelle from Ada Cohen',
    payment_method: 'Zelle',
  };
  const ambiguous = buildMatchQueue([sameName], bookings)[0];
  assert.equal(ambiguous.status, 'needs_review');
  assert.equal(ambiguous.suggested_customer, 'Ada Cohen');
  assert.equal(ambiguous.suggested_booking_id, null);
});

test('save inserts one receipt; the same source id inserts zero; two bookings stay one receipt', () => {
  const first = confirmMatchReceipt(MATCH_EMPTY_LEDGER, {
    source_id: 'bank-line-9',
    amount_cents: 30_000,
    allocations: [
      { booking_id: bookings[0].id, amount_cents: 18_000 },
      { booking_id: bookings[1].id, amount_cents: 12_000 },
    ],
  });
  assert.equal(first.inserted, 1);
  assert.equal(first.ledger.receipts.length, 1);
  assert.equal(first.ledger.receipts[0].allocations.length, 2);
  assert.equal(first.ledger.receipts[0].amount_cents, 30_000);
  const second = confirmMatchReceipt(first.ledger, {
    source_id: 'bank-line-9',
    amount_cents: 30_000,
    allocations: [{ booking_id: bookings[0].id, amount_cents: 30_000 }],
  });
  assert.equal(second.inserted, 0);
  assert.equal(second.ledger.receipts.length, 1);
  assert.equal(second.ledger, first.ledger);
});

test('dismiss posts nothing and keeps the source row', () => {
  const source: MatchSource = {
    id: 'bank-dismiss',
    method: 'bank',
    date: '2026-12-01',
    amount_cents: 10_000,
    raw_text: 'Bank credit Ben Levy',
    payment_method: 'Bank',
  };
  const before = buildMatchQueue([source], bookings)[0];
  assert.equal(before.status, 'suggested');
  assert.equal(before.suggested_booking_id, bookings[2].id);
  const dismissed = buildMatchQueue([source], bookings, { dismissed_ids: [source.id] })[0];
  assert.equal(dismissed.status, 'dismissed');
  assert.equal(dismissed.source.raw_text, source.raw_text);
  assert.equal(matchReviewSeed(dismissed), null);
  assert.equal(MATCH_EMPTY_LEDGER.receipts.length, 0);
});

test('ScanPay fee is not the sale and the card-fee batch is not replayed', () => {
  const sale: MatchSource = {
    id: 'sp-sale',
    method: 'scanpay',
    date: '2026-12-01',
    amount_cents: 20_000,
    fee_cents: 580,
    raw_text: 'ScanPay paid invoice PDV-2002. Fee is separate.',
    reference: 'sp-sale',
    payment_method: 'Card',
  };
  const fee: MatchSource = {
    id: 'sp-fee',
    method: 'scanpay',
    fee_only: true,
    fee_cents: 290,
    raw_text: 'ScanPay processing fee',
  };
  const batch: MatchSource = {
    id: 'sp-batch',
    method: 'scanpay',
    amount_cents: 10_000,
    card_fee_batch: true,
    raw_text: 'Proportional card-fee batch already posted',
  };
  const rows = buildMatchQueue([sale, fee, batch], bookings);
  const seed = matchReviewSeed(rows[0]);
  assert.equal(seed?.amount_text, '200.00');
  assert.notEqual(seed?.amount_text, '205.80');
  assert.equal(rows[1].blocked, true);
  assert.equal(matchReviewSeed(rows[1]), null);
  assert.equal(rows[2].blocked, true);
  assert.match(rows[2].why, /not replayed/i);
  const feeTry = confirmMatchReceipt(MATCH_EMPTY_LEDGER, {
    source_id: fee.id,
    amount_cents: 290,
    allocations: [],
    fee_only: true,
  });
  assert.equal(feeTry.inserted, 0);
  const batchTry = confirmMatchReceipt(MATCH_EMPTY_LEDGER, {
    source_id: batch.id,
    amount_cents: 10_000,
    allocations: [{ booking_id: bookings[2].id, amount_cents: 10_000 }],
    card_fee_batch: true,
  });
  assert.equal(batchTry.inserted, 0);
  assert.equal(
    cardFeeSplitOrNull({
      divide: false,
      fee_cents: 290,
      splits: [
        { booking_id: bookings[0].id, amount_cents: 145 },
        { booking_id: bookings[1].id, amount_cents: 145 },
      ],
    }),
    null,
  );
  const invented = confirmMatchReceipt(MATCH_EMPTY_LEDGER, {
    source_id: 'fee-guess',
    amount_cents: 20_000,
    allocations: [
      { booking_id: bookings[0].id, amount_cents: 10_000 },
      { booking_id: bookings[1].id, amount_cents: 10_000 },
    ],
    customer_card_fee_cents: 290,
    divide_fee: false,
  });
  assert.equal(invented.inserted, 0);
  const typed = confirmMatchReceipt(MATCH_EMPTY_LEDGER, {
    source_id: 'fee-typed',
    amount_cents: 20_000,
    allocations: [
      { booking_id: bookings[0].id, amount_cents: 10_000 },
      { booking_id: bookings[1].id, amount_cents: 10_000 },
    ],
    customer_card_fee_cents: 290,
    divide_fee: true,
    fee_splits: [
      { booking_id: bookings[0].id, amount_cents: 100 },
      { booking_id: bookings[1].id, amount_cents: 190 },
    ],
  });
  assert.equal(typed.inserted, 1);
  assert.equal(typed.ledger.receipts.length, 1);
  assert.equal(typed.ledger.receipts[0].amount_cents, 20_000);
  assert.equal(typed.ledger.receipts[0].customer_card_fee_cents, 290);
  assert.deepEqual(
    typed.ledger.receipts[0].card_fee_splits.map((s) => s.amount_cents),
    [100, 190],
  );
});

test('Match is a Payments route and Review stays on the booking', () => {
  assert.equal(workspacePageToSlug('Match'), 'match');
  assert.equal(workspaceSlugToPage('match'), 'Match');
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const finance = readFileSync(join(process.cwd(), 'src/lib/finance.ts'), 'utf8');
  assert.match(ws, /page === 'Match'/);
  assert.match(ws, /go\('Match'\)/);
  assert.match(ws, /MATCH_PAGE_COPY/);
  assert.match(ws, /data-match-confirm="open"/);
  assert.match(ws, /embeddedOnBooking/);
  const review = ws.slice(
    ws.indexOf('const reviewMatchSuggestion'),
    ws.indexOf('const openMoneyCameIn'),
  );
  assert.match(review, /openRecord\('booking'/);
  assert.doesNotMatch(review, /openMoneyCameIn/);
  assert.doesNotMatch(review, /setPage\('Payments'\)/);
  assert.match(finance, /match_source_id/);
  assert.match(finance, /match_source_replayed/);
  assert.match(finance, /Card fee splits must add up to the fee on this receipt/);
});

let db: Database;
let owner: Actor;

before(async () => {
  db = await createDatabase(true);
  await migrate(db);
  const user = await bootstrapOwner(db, {
    name: 'Match Owner',
    email: 'match-owner@example.invalid',
    password: 'Synthetic owner password for match queue tests',
  });
  owner = (await sessionActor(
    db,
    (
      await login(db, {
        email: user.email,
        password: 'Synthetic owner password for match queue tests',
      })
    ).token,
  ))!;
});

after(async () => {
  await db.close();
});

async function paymentCount() {
  const row = (await db.query('SELECT count(*)::int AS n FROM payments')).rows[0];
  return Number(row.n);
}

test('server save of one source id is one receipt even across two bookings', async () => {
  const customer = await execute(db, owner, {
    id: randomUUID(),
    kind: 'party',
    data: { kind: 'person', name: 'Match Guest', roles: ['customer', 'traveler'] },
  });
  const firstBooking = await execute(db, owner, {
    id: randomUUID(),
    kind: 'booking',
    data: {
      customer_id: customer.id,
      product: 'Hotel',
      channel: 'Direct',
      summary: 'Match booking one',
      booked_on: '2026-11-01',
      travel_start: '2026-12-10',
      travel_end: '2026-12-12',
      sale: 40_000,
    },
  });
  const secondBooking = await execute(db, owner, {
    id: randomUUID(),
    kind: 'booking',
    data: {
      customer_id: customer.id,
      product: 'Hotel',
      channel: 'Direct',
      summary: 'Match booking two',
      booked_on: '2026-11-02',
      travel_start: '2026-12-20',
      travel_end: '2026-12-22',
      sale: 25_000,
    },
  });
  const before = await paymentCount();
  const data = {
    party_id: customer.id,
    direction: 'customer' as const,
    amount: 30_000,
    date: '2026-12-01',
    method: 'Wire',
    reference: 'synth-bank-two',
    match_source_id: 'synth-bank-two',
    allocations: [
      { booking_id: firstBooking.id, amount: 18_000 },
      { booking_id: secondBooking.id, amount: 12_000 },
    ],
  };
  const saved = await execute(db, owner, {
    id: randomUUID(),
    kind: 'payment',
    data,
  });
  const mid = await paymentCount();
  assert.equal(mid, before + 1);
  const lines = (
    await db.query('SELECT count(*)::int AS n FROM payment_allocations WHERE payment_id=$1', [
      saved.id,
    ])
  ).rows[0];
  assert.equal(Number(lines.n), 2);
  const paymentsForSource = (
    await db.query(
      `SELECT count(*)::int AS n FROM commands
       WHERE kind='payment' AND result IS NOT NULL AND payload->>'match_source_id'=$1`,
      ['synth-bank-two'],
    )
  ).rows[0];
  assert.equal(Number(paymentsForSource.n), 1);
  const replay = await execute(db, owner, {
    id: randomUUID(),
    kind: 'payment',
    data,
  });
  assert.equal(replay.match_source_replayed, true);
  assert.equal(replay.id, saved.id);
  assert.equal(await paymentCount(), mid);
  const commandsAfter = (await db.query(`SELECT count(*)::int AS n FROM payments`)).rows[0];
  assert.equal(Number(commandsAfter.n), mid);
});
