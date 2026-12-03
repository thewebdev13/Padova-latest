import { NextResponse } from 'next/server';
import { database } from '@/lib/db';
import { BOOKING_DRAFT_SOFT_DELETED_SQL } from '@/lib/booking-draft-soft-delete';
import {
  PRIMARY_SALE_NONZERO_ROWS,
  PRIMARY_SALE_PRICED_ROWS,
  PRIMARY_SALE_SPREADSHEET_TOTAL_CENTS,
  PRIMARY_SALE_ZERO_ROWS,
} from '@/lib/history-accounting-sheet';
import { PADOVA_QA_PROJECT } from '@/lib/project';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** QA only. Read-only sheet sale coverage from live bookings + active drafts. */
export async function GET(request: Request) {
  try {
    if (process.env.PADOVA_QA !== '1')
      return NextResponse.json({ error: 'Sheet verify only on QA' }, { status: 403 });
    if (process.env.PADOVA_QA_PROJECT_REF !== PADOVA_QA_PROJECT.ref)
      return NextResponse.json({ error: 'QA project ref mismatch' }, { status: 403 });
    const expected = process.env.PADOVA_DIRECTORY_SEED_TOKEN?.trim();
    if (!expected)
      return NextResponse.json({ error: 'PADOVA_DIRECTORY_SEED_TOKEN not configured' }, { status: 503 });
    const got = request.headers.get('x-directory-seed-token')?.trim();
    if (!got || got !== expected) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await database();
    if (db.storage !== 'padova')
      return NextResponse.json({ error: 'QA verify requires the hosted schema' }, { status: 403 });

    const gate = (
      await db.query(
        `SELECT s.operational_entry_enabled,
                (s.backup_verified_at IS NOT NULL) AS backup_verified,
                q.project_ref,
                q.data_class
         FROM settings s
         CROSS JOIN qa_environment q
         WHERE s.id = true
         LIMIT 1`,
      )
    ).rows[0];

    // $0 sheet sales may have no charge row → booking_balances.sale NULL.
    // Fall back to historical_sources.original_fields.sale_price_cents.
    const live = (
      await db.query(
        `WITH sheet AS (
           SELECT
             b.id,
             coalesce(
               bb.sale,
               (
                 SELECT (src->'original_fields'->>'sale_price_cents')::bigint
                 FROM jsonb_array_elements(coalesce(b.itinerary->'historical_sources', '[]'::jsonb)) src
                 WHERE src->>'source_system' IN ('2026-accounting-csv','2026-accounting-xlsx')
                 LIMIT 1
               )
             ) AS sale_cents
           FROM bookings b
           LEFT JOIN booking_balances bb ON bb.id = b.id
           WHERE b.reservation_status IS DISTINCT FROM 'Cancelled'
             AND COALESCE(b.itinerary->>'sheet_import_cleared','') IS DISTINCT FROM 'true'
             AND (
               b.channel = '2026 accounting sheet'
               OR b.itinerary->'historical_sources' @> $1::jsonb
               OR b.itinerary->'historical_sources' @> $2::jsonb
             )
         )
         SELECT
           count(*)::int AS bookings,
           count(*) FILTER (WHERE sale_cents IS NOT NULL AND sale_cents <> 0)::int AS nonzero,
           count(*) FILTER (WHERE sale_cents = 0)::int AS zero,
           count(*) FILTER (WHERE sale_cents IS NULL)::int AS null_sale,
           coalesce(sum(sale_cents) FILTER (WHERE sale_cents IS NOT NULL), 0)::bigint AS sale_sum_cents
         FROM sheet`,
        [
          JSON.stringify([{ source_system: '2026-accounting-csv' }]),
          JSON.stringify([{ source_system: '2026-accounting-xlsx' }]),
        ],
      )
    ).rows[0];

    const drafts = (
      await db.query(
        `SELECT
           count(*)::int AS drafts,
           count(*) FILTER (
             WHERE coalesce((entry->>'sale_cents')::bigint, 0) <> 0
           )::int AS nonzero,
           count(*) FILTER (
             WHERE coalesce((entry->>'sale_cents')::bigint, -1) = 0
           )::int AS zero,
           coalesce(sum((entry->>'sale_cents')::bigint), 0)::bigint AS sale_sum_cents
         FROM booking_drafts d
         WHERE entry->>'source_system' = '2026-accounting-csv'
           AND NOT (${BOOKING_DRAFT_SOFT_DELETED_SQL})`,
      )
    ).rows[0];

    const liveBookings = Number(live?.bookings ?? 0);
    const draftCount = Number(drafts?.drafts ?? 0);
    const liveSum = Number(live?.sale_sum_cents ?? 0);
    const draftSum = Number(drafts?.sale_sum_cents ?? 0);
    const represented = liveBookings + draftCount;
    const representedSum = liveSum + draftSum;
    const nonzero = Number(live?.nonzero ?? 0) + Number(drafts?.nonzero ?? 0);
    const zero = Number(live?.zero ?? 0) + Number(drafts?.zero ?? 0);

    const checklist = {
      priced_rows_783: represented === PRIMARY_SALE_PRICED_ROWS,
      nonzero_772: nonzero === PRIMARY_SALE_NONZERO_ROWS,
      zero_11: zero === PRIMARY_SALE_ZERO_ROWS,
      // Per-row half-up sum (what Prompt 2 stores); spreadsheet float-total is 1¢ lower.
      sum_per_row_cents: representedSum,
      spreadsheet_total_cents: PRIMARY_SALE_SPREADSHEET_TOTAL_CENTS,
      sum_matches_per_row_or_spreadsheet:
        representedSum === 105_311_100 ||
        representedSum === PRIMARY_SALE_SPREADSHEET_TOTAL_CENTS,
    };

    return NextResponse.json({
      gate: {
        operational_entry_enabled: Boolean(gate?.operational_entry_enabled),
        backup_verified: Boolean(gate?.backup_verified),
        project_ref: gate?.project_ref ?? null,
        data_class: gate?.data_class ?? null,
      },
      live: {
        bookings: liveBookings,
        nonzero: Number(live?.nonzero ?? 0),
        zero: Number(live?.zero ?? 0),
        null_sale: Number(live?.null_sale ?? 0),
        sale_sum_cents: liveSum,
        sale_sum_usd: (liveSum / 100).toFixed(2),
      },
      drafts: {
        count: draftCount,
        nonzero: Number(drafts?.nonzero ?? 0),
        zero: Number(drafts?.zero ?? 0),
        sale_sum_cents: draftSum,
        sale_sum_usd: (draftSum / 100).toFixed(2),
      },
      represented: {
        rows: represented,
        nonzero,
        zero,
        sale_sum_cents: representedSum,
        sale_sum_usd: (representedSum / 100).toFixed(2),
      },
      checklist,
      pass:
        checklist.priced_rows_783 &&
        checklist.nonzero_772 &&
        checklist.zero_11 &&
        checklist.sum_matches_per_row_or_spreadsheet,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Accounting sheet verify failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
