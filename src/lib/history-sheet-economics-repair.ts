/**
 * Backfill sheet economics onto bookings that already have 2026-accounting-csv evidence.
 * - recorded_cost_cents from original_fields.cost (never invent a seller)
 * - sale delta via charge when sheet sale_price_cents differs from current sale
 * Never invents payments. Unknown stays Unknown.
 */

import { createHash, randomUUID } from 'node:crypto';
import type { Database, Row } from './db';
import { economics, execute } from './finance';
import type { Actor } from './permissions';
import type { AccountingDecision } from './history-accounting-sheet';

export type SheetEconomicsRepairReport = {
  scanned: number;
  costBackfilled: number;
  saleCorrected: number;
  skipped: number;
  errors: Record<string, number>;
};

function commandId(role: string, key: string, stable: boolean) {
  if (!stable) return randomUUID();
  const h = createHash('sha256').update(`2026-accounting-repair|${role}|${key}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function sheetFieldsFromItinerary(itinerary: Row | null | undefined): {
  saleCents: number | null;
  costCents: number | null;
  costExplicitZero: boolean;
} {
  const sources = Array.isArray(itinerary?.historical_sources)
    ? itinerary.historical_sources
    : [];
  for (const src of sources) {
    if (!src || typeof src !== 'object') continue;
    const system = String((src as Row).source_system || '');
    if (system && system !== '2026-accounting-csv') continue;
    const fields = ((src as Row).original_fields ?? {}) as Row;
    const saleRaw = fields.sale_price_cents;
    const saleCents =
      saleRaw != null && Number.isFinite(Number(saleRaw)) ? Number(saleRaw) : null;
    const costRaw = fields.cost;
    if (costRaw === null || costRaw === undefined || costRaw === '')
      return { saleCents, costCents: null, costExplicitZero: false };
    if (Number(costRaw) === 0) return { saleCents, costCents: 0, costExplicitZero: true };
    if (Number.isFinite(Number(costRaw)))
      return { saleCents, costCents: Number(costRaw), costExplicitZero: false };
    return { saleCents, costCents: null, costExplicitZero: false };
  }
  return { saleCents: null, costCents: null, costExplicitZero: false };
}

/** Apply sheet cost/sale corrections to one already-posted booking. */
export async function repairOneSheetBookingEconomics(
  db: Database,
  actor: Actor,
  bookingId: string,
  options?: {
    stable?: boolean;
    /** When re-importing, prefer the live sheet decision over stored original_fields. */
    decision?: Extract<AccountingDecision, { action: 'post' }>;
  },
): Promise<{ costBackfilled: boolean; saleCorrected: boolean }> {
  const stable = Boolean(options?.stable);
  const live = (
    await db.query(
      'SELECT id, summary, travel_start, travel_end, itinerary FROM bookings WHERE id=$1',
      [bookingId],
    )
  ).rows[0];
  if (!live) return { costBackfilled: false, saleCorrected: false };

  const fromItin = sheetFieldsFromItinerary(live.itinerary);
  const decision = options?.decision;
  const sheetSale =
    decision?.saleCents ??
    fromItin.saleCents;
  const sheetCost =
    decision != null
      ? decision.cost.kind === 'cents'
        ? decision.cost.cents
        : decision.cost.kind === 'zero'
          ? 0
          : null
      : fromItin.costCents;
  const costExplicitZero =
    decision != null ? decision.cost.kind === 'zero' : fromItin.costExplicitZero;

  const view = await economics(db, bookingId);
  let costBackfilled = false;
  let saleCorrected = false;

  const recorded =
    live.itinerary?.recorded_cost_cents != null &&
    Number.isFinite(Number(live.itinerary.recorded_cost_cents))
      ? Number(live.itinerary.recorded_cost_cents)
      : null;

  if (costExplicitZero && live.itinerary?.cost_status !== 'No supplier cost') {
    const priorItin =
      live.itinerary && typeof live.itinerary === 'object'
        ? { ...(live.itinerary as Record<string, unknown>) }
        : {};
    delete priorItin.historical_sources;
    delete priorItin.price_match_history;
    delete priorItin.operational_entry;
    await execute(db, actor, {
      id: commandId('zero-cost', bookingId, stable),
      kind: 'revise',
      data: {
        booking_id: bookingId,
        summary: live.summary,
        travel_start: live.travel_start,
        travel_end: live.travel_end,
        date: String(live.travel_start || view.booked_on || new Date().toISOString().slice(0, 10)),
        reason: 'Accounting sheet cost cell is explicit 0 (repair)',
        itinerary: {
          ...priorItin,
          sale_known: true,
          cost_status: 'No supplier cost',
          recorded_cost_cents: 0,
        },
      },
    });
    costBackfilled = true;
  } else if (
    sheetCost != null &&
    sheetCost > 0 &&
    recorded == null &&
    (view.funding_cost == null || view.supplier_cost_incomplete)
  ) {
    const fundingCount = Number(
      (
        await db.query('SELECT count(*)::int AS count FROM funding_components WHERE booking_id=$1', [
          bookingId,
        ])
      ).rows[0]?.count ?? 0,
    );
    if (fundingCount === 0) {
      const priorItin =
        live.itinerary && typeof live.itinerary === 'object'
          ? { ...(live.itinerary as Record<string, unknown>) }
          : {};
      delete priorItin.historical_sources;
      delete priorItin.price_match_history;
      delete priorItin.operational_entry;
      await execute(db, actor, {
        id: commandId('sheet-cost', bookingId, stable),
        kind: 'revise',
        data: {
          booking_id: bookingId,
          summary: live.summary,
          travel_start: live.travel_start,
          travel_end: live.travel_end,
          date: String(live.travel_start || view.booked_on || new Date().toISOString().slice(0, 10)),
          reason: 'Accounting sheet recorded cost repair (payee unnamed on sheet)',
          itinerary: {
            ...priorItin,
            sale_known: true,
            cost_status: 'Pending',
            recorded_cost_cents: sheetCost,
          },
        },
      });
      costBackfilled = true;
    }
  }

  if (
    sheetSale != null &&
    Number.isFinite(sheetSale) &&
    view.sale != null &&
    Number(view.sale) !== sheetSale &&
    view.itinerary?.sale_known !== false
  ) {
    const delta = sheetSale - Number(view.sale);
    if (delta !== 0) {
      await execute(db, actor, {
        id: commandId('sheet-sale', bookingId, stable),
        kind: 'charge',
        data: {
          booking_id: bookingId,
          amount: delta,
          kind: 'Accounting sheet sale correction',
          date: String(live.travel_start || view.booked_on || new Date().toISOString().slice(0, 10)),
        },
      });
      saleCorrected = true;
    }
  } else if (
    sheetSale != null &&
    Number.isFinite(sheetSale) &&
    (view.sale == null || view.itinerary?.sale_known === false)
  ) {
    await execute(db, actor, {
      id: commandId('sheet-confirm-sale', bookingId, stable),
      kind: 'confirm_sale',
      data: {
        booking_id: bookingId,
        total: sheetSale,
        date: String(live.travel_start || view.booked_on || new Date().toISOString().slice(0, 10)),
        reason: 'Accounting sheet sale repair',
      },
    });
    saleCorrected = true;
  }

  return { costBackfilled, saleCorrected };
}

/** Scan all 2026-accounting-csv bookings and backfill missing sheet economics. */
export async function repairAllSheetBookingEconomics(
  db: Database,
  actor: Actor,
  options?: { stable?: boolean },
): Promise<SheetEconomicsRepairReport> {
  const rows = (
    await db.query(
      `SELECT id::text AS id
       FROM bookings
       WHERE itinerary->'historical_sources' @> $1::jsonb
          OR itinerary->'historical_sources' @> $2::jsonb
       ORDER BY created_at`,
      [
        JSON.stringify([{ source_system: '2026-accounting-csv' }]),
        JSON.stringify([{ source_system: '2026-accounting-xlsx' }]),
      ],
    )
  ).rows;

  const report: SheetEconomicsRepairReport = {
    scanned: rows.length,
    costBackfilled: 0,
    saleCorrected: 0,
    skipped: 0,
    errors: {},
  };

  for (const row of rows) {
    try {
      const result = await repairOneSheetBookingEconomics(db, actor, String(row.id), {
        stable: options?.stable,
      });
      if (result.costBackfilled) report.costBackfilled += 1;
      if (result.saleCorrected) report.saleCorrected += 1;
      if (!result.costBackfilled && !result.saleCorrected) report.skipped += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Repair failed';
      report.errors[message] = (report.errors[message] ?? 0) + 1;
    }
  }
  return report;
}
