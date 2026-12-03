/**
 * Attach PM Cap1 / price-match evidence onto existing bookings.
 * Never creates a sale, payment, or travel-credit asset from Payed CC / Payed TC / Travel Credit.
 */
import { createHash, randomUUID } from 'node:crypto';
import type { Database } from './db';
import { execute } from './finance';
import { OWNER_PERMISSIONS, type Actor } from './permissions';
import { PADOVA_QA_PROJECT } from './project';
import { classifyPmRow, type PmDecision } from './history-pm-sheet';

const rehearsalActor: Actor = {
  id: 'history-pm-rehearsal',
  name: 'History PM rehearsal',
  role: 'OWNER',
  permissions: [...OWNER_PERMISSIONS],
};

export type PmAttachReviewRow = {
  sheetRow: number;
  clientName: string;
  airlinePnr: string | null;
  cap1Reference: string | null;
  reason: string;
  matchCount?: number;
};

export type PmAttachReport = {
  rows: number;
  attached: number;
  alreadyAttached: number;
  unmatched: number;
  ambiguous: number;
  payments: number;
  review: Record<string, number>;
  /** Cap1/PNR link failures kept for Owner review — never force-posted as sales. */
  reviewRows: PmAttachReviewRow[];
};

/** r2 after Prompt 3 sheet clear — prior pm-attach keys pointed at cancelled bookings. */
function commandId(role: string, key: string, stable: boolean) {
  if (!stable) return randomUUID();
  const h = createHash('sha256').update(`2026-pm-accounting-r2|${role}|${key}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function sourcePayload(row: Extract<PmDecision, { action: 'attach' }>) {
  return {
    source_system: '2026-pm-accounting-csv',
    tab: '2026 accounting',
    row: row.sheetRow,
    original_fields: {
      client: row.clientName,
      price_given_to_client_cents: row.saleCents,
      original_rate_cents: row.originalRateCents,
      new_rate_cents: row.newRateCents,
      payed_cc_text: row.payedCcText,
      payed_tc_text: row.payedTcText,
      travel_credit_text: row.travelCreditText,
      airline_pnr: row.airlinePnr,
      cap1_reference: row.cap1Reference,
      account_under: row.accountUnder,
      website: row.website,
      worked: row.worked,
      notes: row.notes,
      denied_rate_text: row.deniedRateText,
      denied_amount_text: row.deniedAmountText,
      not_cap1_text: row.notCap1Text,
      agents_to_avoid_text: row.agentsToAvoidText,
      good_agent_text: row.goodAgentText,
      booked_on: row.bookedOn,
      travel_date: row.travelDate,
      route: row.route,
      pax: row.pax,
      money_note:
        'Payed CC / Payed TC / Travel Credit stay source text. Not posted as receipts or Cap1 assets in this attach.',
      review_note:
        'Denied / not cap1 / agent notes stay review text — never a second sale or Cap1 asset.',
    },
  };
}

async function findBookings(
  db: Database,
  row: Extract<PmDecision, { action: 'attach' }>,
): Promise<{ id: string; itinerary: Record<string, unknown>; summary: string }[]> {
  const refs = [row.airlinePnr, row.cap1Reference].filter(Boolean) as string[];
  if (!refs.length) return [];
  // Ignore Cancelled / sheet-cleared rows so prior QA clears do not make Cap1 look ambiguous.
  const found = (
    await db.query(
      `SELECT b.id, b.itinerary, b.summary
       FROM bookings b
       WHERE b.reservation_status IS DISTINCT FROM 'Cancelled'
         AND COALESCE(b.itinerary->>'sheet_import_cleared','') IS DISTINCT FROM 'true'
         AND (
           EXISTS (
             SELECT 1 FROM confirmations c
             WHERE c.booking_id = b.id
               AND upper(c.reference) = ANY($1::text[])
           )
           OR EXISTS (
             SELECT 1
             FROM jsonb_array_elements(COALESCE(b.itinerary->'historical_sources', '[]'::jsonb)) src
             WHERE upper(COALESCE(src->'original_fields'->>'cap1_confirmation','')) = ANY($1::text[])
                OR upper(COALESCE(src->'original_fields'->>'cap1_reference','')) = ANY($1::text[])
                OR upper(COALESCE(src->'original_fields'->>'airline_pnr','')) = ANY($1::text[])
           )
         )
       ORDER BY b.created_at`,
      [refs.map((r) => r.toUpperCase())],
    )
  ).rows;
  return found.map((r) => ({
    id: r.id,
    itinerary: (r.itinerary ?? {}) as Record<string, unknown>,
    summary: String(r.summary ?? ''),
  }));
}

export async function attachPmRows(
  db: Database,
  matrix: string[][],
  options?: { actor?: Actor; allowQa?: boolean },
): Promise<PmAttachReport> {
  const actor = options?.actor ?? rehearsalActor;
  const stable = Boolean(options?.allowQa);
  if (db.storage === 'padova') {
    if (!options?.allowQa) throw new Error('PM attach cannot post on QA or production without allowQa');
    const marker = (
      await db.query('SELECT project_ref, data_class FROM qa_environment')
    ).rows[0];
    if (marker?.project_ref !== PADOVA_QA_PROJECT.ref || marker?.data_class !== 'synthetic')
      throw new Error('PM attach requires the synthetic QA database');
    const gate = (
      await db.query(
        'SELECT operational_entry_enabled, backup_verified_at FROM settings WHERE id=true',
      )
    ).rows[0];
    if (!gate?.operational_entry_enabled || !gate?.backup_verified_at)
      throw new Error('QA operational entry is locked until backup verification');
  }

  const review: Record<string, number> = {};
  const reviewRows: PmAttachReviewRow[] = [];
  let attached = 0;
  let alreadyAttached = 0;
  let unmatched = 0;
  let ambiguous = 0;
  const paymentsBefore = Number(
    (await db.query('SELECT count(*)::int AS count FROM payments')).rows[0]?.count ?? 0,
  );

  for (let index = 1; index < matrix.length; index += 1) {
    const decision = classifyPmRow(index + 1, matrix[index] ?? []);
    if (decision.action === 'review') {
      review[decision.reason] = (review[decision.reason] ?? 0) + 1;
      if (decision.reason !== 'Empty PM row') {
        reviewRows.push({
          sheetRow: decision.sheetRow,
          clientName: '',
          airlinePnr: null,
          cap1Reference: null,
          reason: decision.reason,
        });
      }
      continue;
    }
    try {
      const matches = await findBookings(db, decision);
      if (!matches.length) {
        unmatched += 1;
        review['No booking match for PNR/Cap1'] = (review['No booking match for PNR/Cap1'] ?? 0) + 1;
        reviewRows.push({
          sheetRow: decision.sheetRow,
          clientName: decision.clientName,
          airlinePnr: decision.airlinePnr,
          cap1Reference: decision.cap1Reference,
          reason: 'No booking match for PNR/Cap1',
          matchCount: 0,
        });
        continue;
      }
      if (matches.length > 1) {
        ambiguous += 1;
        review['Ambiguous PNR/Cap1 match'] = (review['Ambiguous PNR/Cap1 match'] ?? 0) + 1;
        reviewRows.push({
          sheetRow: decision.sheetRow,
          clientName: decision.clientName,
          airlinePnr: decision.airlinePnr,
          cap1Reference: decision.cap1Reference,
          reason: 'Ambiguous PNR/Cap1 match',
          matchCount: matches.length,
        });
        continue;
      }
      const booking = matches[0];
      const sources = Array.isArray(booking.itinerary.historical_sources)
        ? [...(booking.itinerary.historical_sources as unknown[])]
        : [];
      const already = sources.some(
        (src) =>
          src &&
          typeof src === 'object' &&
          (src as { source_system?: string; tab?: string; row?: number }).source_system ===
            '2026-pm-accounting-csv' &&
          (src as { row?: number }).row === decision.sheetRow,
      );
      if (already) {
        alreadyAttached += 1;
        attached += 1;
        continue;
      }
      const payload = sourcePayload(decision);
      await execute(db, actor, {
        id: commandId('pm-attach', String(decision.sheetRow), stable),
        kind: 'attach_historical_source',
        data: {
          booking_id: booking.id,
          source: {
            source_system: payload.source_system,
            tab: payload.tab,
            row: payload.row,
            original_fields: payload.original_fields,
          },
          reason: 'Attach PM accounting Cap1 / price-match source evidence (no money invented)',
        },
      });
      attached += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'PM row could not attach';
      review[message] = (review[message] ?? 0) + 1;
    }
  }

  const payments =
    Number((await db.query('SELECT count(*)::int AS count FROM payments')).rows[0]?.count ?? 0) -
    paymentsBefore;
  if (payments !== 0) throw new Error('PM attach created a payment');
  return {
    rows: Math.max(0, matrix.length - 1),
    attached,
    alreadyAttached,
    unmatched,
    ambiguous,
    payments,
    review,
    reviewRows,
  };
}
