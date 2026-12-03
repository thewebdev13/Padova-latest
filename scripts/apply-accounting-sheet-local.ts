/**
 * Apply PRIMARY 2026 accounting CSV onto the LOCAL PGlite database (.data/development).
 * Never opens QA/production. Stop `npm run dev` first (exclusive DB lock).
 *
 *   npx tsx scripts/apply-accounting-sheet-local.ts "/abs/path/to/2026 Accounting - accounting.csv"
 *   PADOVA_LOCAL_SHEET_PM=YES npx tsx scripts/apply-accounting-sheet-local.ts … [pm.csv]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createDatabase, migrate } from '../src/lib/db';
import { buildDashboardAnalytics } from '../src/lib/dashboard-analytics';
import { rehearseAccountingRows } from '../src/lib/history-accounting-rehearsal';
import {
  FINAL_ACCOUNTING_CSV_RELATIVE,
  FINAL_PM_ACCOUNTING_CSV_RELATIVE,
  parseAccountingCsv,
} from '../src/lib/history-accounting-sheet';
import { attachPmRows } from '../src/lib/history-pm-attach';
import { isPmHeader, parsePmAccountingCsv } from '../src/lib/history-pm-sheet';
import { OWNER_PERMISSIONS, type Actor } from '../src/lib/permissions';
import { loadSheetSaleCoverage } from '../src/lib/sheet-sale-coverage';
import { bootstrapOwner } from '../src/lib/users';

if (process.env.DATABASE_URL || process.env.PADOVA_DATABASE_MODE === 'supabase')
  throw new Error('Refusing local sheet apply against a hosted database');

const accountingPath = path.resolve(process.argv[2] ?? FINAL_ACCOUNTING_CSV_RELATIVE);
const pmPath = path.resolve(process.argv[3] ?? FINAL_PM_ACCOUNTING_CSV_RELATIVE);
const attachPm = process.env.PADOVA_LOCAL_SHEET_PM === 'YES';
const clearSeedBookings = process.env.PADOVA_LOCAL_CLEAR_SEED_BOOKINGS !== 'NO';

const matrix = parseAccountingCsv(readFileSync(accountingPath, 'utf8'));
if (matrix[0]?.[3] !== 'Sale Price')
  throw new Error(`Expected Sale Price header in column D; got ${JSON.stringify(matrix[0]?.[3])}`);

const db = await createDatabase();
try {
  await migrate(db);

  let staff = (
    await db.query(
      `SELECT id, name, role FROM staff WHERE active = true AND role = 'OWNER' ORDER BY created_at LIMIT 1`,
    )
  ).rows[0];
  if (!staff) {
    const owner = await bootstrapOwner(db, {
      email: 'local.sheet.owner@example.invalid',
      name: 'Local sheet Owner',
      // Stable local password (same as scripts/reset-local-user-password.mjs default).
      password: 'PadovaLocal-Owner14!',
    });
    staff = { id: owner.id, name: owner.name, role: 'OWNER' };
  }
  const actor: Actor = {
    id: String(staff.id),
    name: String(staff.name),
    role: 'OWNER',
    permissions: [...OWNER_PERMISSIONS],
  };

  let seedCleared = { bookings_cancelled: 0, before_bookings: 0 };
  if (clearSeedBookings) {
    const before = Number(
      (await db.query(`SELECT count(*)::int AS n FROM bookings`)).rows[0]?.n ?? 0,
    );
    seedCleared.before_bookings = before;
    // Soft-cancel prior fixture bookings so All-time sheet coverage is not mixed with Levin demo.
    const live = (
      await db.query(
        `SELECT id FROM bookings WHERE reservation_status IS DISTINCT FROM 'Cancelled'`,
      )
    ).rows;
    for (const row of live) {
      await db.query(
        `UPDATE bookings
         SET reservation_status = 'Cancelled',
             itinerary = coalesce(itinerary, '{}'::jsonb) || jsonb_build_object(
               'local_seed_cleared_for_sheet', true,
               'local_seed_cleared_at', $2::text
             )
         WHERE id = $1`,
        [row.id, new Date().toISOString()],
      );
      seedCleared.bookings_cancelled += 1;
    }
  }

  const accounting = await rehearseAccountingRows(db, matrix, { actor });
  let pm: unknown = null;
  if (attachPm) {
    const pmMatrix = parsePmAccountingCsv(readFileSync(pmPath, 'utf8'));
    if (!isPmHeader(pmMatrix[0])) throw new Error('PM CSV header mismatch');
    pm = await attachPmRows(db, pmMatrix, { actor });
  }

  const coverage = await loadSheetSaleCoverage(db);
  const otherLive = (
    await db.query(
      `SELECT count(*)::int AS n,
              coalesce(sum(bb.sale), 0)::bigint AS sale_sum
       FROM bookings b
       LEFT JOIN booking_balances bb ON bb.id = b.id
       WHERE b.reservation_status IS DISTINCT FROM 'Cancelled'
         AND COALESCE(b.itinerary->>'sheet_import_cleared','') IS DISTINCT FROM 'true'
         AND COALESCE(b.itinerary->>'local_seed_cleared_for_sheet','') IS DISTINCT FROM 'true'
         AND b.channel IS DISTINCT FROM '2026 accounting sheet'
         AND NOT (
           b.itinerary->'historical_sources' @> $1::jsonb
           OR b.itinerary->'historical_sources' @> $2::jsonb
         )`,
      [
        JSON.stringify([{ source_system: '2026-accounting-csv' }]),
        JSON.stringify([{ source_system: '2026-accounting-xlsx' }]),
      ],
    )
  ).rows[0];

  // Dashboard All-time from live non-cancelled bookings + sheet draft fold (same as UI).
  const liveRows = (
    await db.query(
      `SELECT b.id, b.booked_on::text, b.created_at::text, b.product, b.channel,
              b.reservation_status, bb.sale
       FROM bookings b
       LEFT JOIN booking_balances bb ON bb.id = b.id
       WHERE b.reservation_status IS DISTINCT FROM 'Cancelled'`,
    )
  ).rows;
  const analytics = buildDashboardAnalytics({
    today: new Date().toISOString().slice(0, 10),
    preset: 'all',
    bookings: liveRows.map((b) => ({
      id: String(b.id),
      booked_on: b.booked_on ? String(b.booked_on).slice(0, 10) : null,
      created_at: b.created_at ? String(b.created_at) : null,
      sale: b.sale == null ? null : Number(b.sale),
      product: b.product == null ? null : String(b.product),
      channel: b.channel == null ? null : String(b.channel),
      reservation_status: String(b.reservation_status ?? 'Booked'),
    })),
    sheetDrafts: {
      live_bookings: coverage.live_bookings,
      live_sale_cents: coverage.live_sale_cents,
      live_nonzero: coverage.live_nonzero,
      live_zero: coverage.live_zero,
      draft_count: coverage.draft_count,
      draft_sale_cents: coverage.draft_sale_cents,
      draft_nonzero: coverage.draft_nonzero,
      draft_zero: coverage.draft_zero,
      represented_rows: coverage.represented_rows,
      represented_sale_cents: coverage.represented_sale_cents,
      represented_nonzero: coverage.represented_nonzero,
      represented_zero: coverage.represented_zero,
      incomplete_reason: coverage.incomplete_reason,
    },
  });
  const mixTotal = analytics.products.reduce((n, p) => n + p.booking_count, 0);

  const proof = {
    at: new Date().toISOString(),
    mode: 'local-pglite',
    accountingPath,
    pmPath: attachPm ? pmPath : null,
    seedCleared,
    accounting: {
      posted: accounting.posted,
      missingDatesDrafts: accounting.missingDatesDrafts,
      needsReviewDrafts: accounting.needsReviewDrafts,
      payments: accounting.payments,
      representedSaleCents: accounting.representedSaleCents,
      alreadyPosted: accounting.alreadyPosted,
    },
    pm,
    sheetCoverage: coverage,
    otherNonSheetLive: {
      bookings: Number(otherLive?.n ?? 0),
      sale_sum_cents: Number(otherLive?.sale_sum ?? 0),
    },
    dashboardAllTime: {
      sales_cents: analytics.sales.current.known_cents,
      sales_usd: ((analytics.sales.current.known_cents ?? 0) / 100).toFixed(2),
      bookings_kpi: analytics.bookings.current,
      mix_total: mixTotal,
      bookings_eq_mix: mixTotal === analytics.bookings.current,
      incomplete: analytics.sales.current.incomplete,
      incomplete_reason: analytics.sales.current.incomplete_reason ?? null,
      sheet_drafts_included: analytics.sheet_drafts_included,
    },
    acceptance: {
      priced_783: coverage.represented_rows === 783,
      nonzero_772: coverage.represented_nonzero === 772,
      zero_11: coverage.represented_zero === 11,
      sale_105311100: coverage.represented_sale_cents === 105_311_100,
      payments_zero: accounting.payments === 0,
      bookings_eq_mix: mixTotal === analytics.bookings.current,
      incomplete_explains_drafts: Boolean(coverage.incomplete_reason) || coverage.draft_count === 0,
    },
    re_run: [
      'Stop npm run dev (local DB lock)',
      'rm -rf .data/development .data/development.lock',
      'npm run db:migrate && npm run db:seed',
      'npx tsx scripts/apply-accounting-sheet-local.ts "' + accountingPath + '"',
      'PADOVA_LOCAL_SHEET_PM=YES npx tsx scripts/apply-accounting-sheet-local.ts "' +
        accountingPath +
        '" "' +
        pmPath +
        '"',
      'npm run dev → Dashboard → All time',
    ],
  };

  const out =
    process.env.PADOVA_LOCAL_SHEET_PROOF ||
    path.resolve(process.cwd(), '.tmp/local-sheet-parity-proof.json');
  writeFileSync(out, `${JSON.stringify(proof, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(proof, null, 2)}\n`);
  const ok = Object.values(proof.acceptance).every(Boolean);
  if (!ok) process.exit(2);
} finally {
  await db.close();
}
