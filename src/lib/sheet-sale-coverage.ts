/**
 * Live + draft Sale Price coverage for the 2026 accounting sheet.
 * Used by QA verify and Dashboard All-time / Year so drafts are not a silent undercount.
 */
import type { Database } from './db';
import { BOOKING_DRAFT_SOFT_DELETED_SQL } from './booking-draft-soft-delete';

export type SheetSaleCoverage = {
  live_bookings: number;
  live_nonzero: number;
  live_zero: number;
  live_sale_cents: number;
  draft_count: number;
  draft_nonzero: number;
  draft_zero: number;
  draft_sale_cents: number;
  represented_rows: number;
  represented_nonzero: number;
  represented_zero: number;
  represented_sale_cents: number;
  /** Honest Incomplete reason when drafts hold Sale Price off the live Bookings list. */
  incomplete_reason: string | null;
};

export async function loadSheetSaleCoverage(db: Database): Promise<SheetSaleCoverage> {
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
  const liveNonzero = Number(live?.nonzero ?? 0);
  const liveZero = Number(live?.zero ?? 0);
  const liveSale = Number(live?.sale_sum_cents ?? 0);
  const draftCount = Number(drafts?.drafts ?? 0);
  const draftNonzero = Number(drafts?.nonzero ?? 0);
  const draftZero = Number(drafts?.zero ?? 0);
  const draftSale = Number(drafts?.sale_sum_cents ?? 0);

  return {
    live_bookings: liveBookings,
    live_nonzero: liveNonzero,
    live_zero: liveZero,
    live_sale_cents: liveSale,
    draft_count: draftCount,
    draft_nonzero: draftNonzero,
    draft_zero: draftZero,
    draft_sale_cents: draftSale,
    represented_rows: liveBookings + draftCount,
    represented_nonzero: liveNonzero + draftNonzero,
    represented_zero: liveZero + draftZero,
    represented_sale_cents: liveSale + draftSale,
    incomplete_reason:
      draftCount > 0
        ? `${draftCount} sheet draft${draftCount === 1 ? '' : 's'} need dates/review — Sale Price included in All-time / This year, not live Bookings until Owner completes`
        : null,
  };
}
