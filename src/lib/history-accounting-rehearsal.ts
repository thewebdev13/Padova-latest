import { createHash, randomUUID } from 'node:crypto';
import type { Database } from './db';
import { execute, economics } from './finance';
import { OWNER_PERMISSIONS, type Actor } from './permissions';
import { PADOVA_QA_PROJECT } from './project';
import { BOOKING_DRAFT_SOFT_DELETED_SQL } from './booking-draft-soft-delete';
import {
  assertPrimarySaleCoverage,
  classifyAccountingRow,
  measureAccountingSaleCoverage,
  type AccountingDecision,
  type AccountingSaleCoverage,
} from './history-accounting-sheet';
import { repairOneSheetBookingEconomics } from './history-sheet-economics-repair';

const rehearsalActor: Actor = {
  id: 'history-sheet-rehearsal',
  name: 'History sheet rehearsal',
  role: 'OWNER',
  permissions: [...OWNER_PERMISSIONS],
};

export type RehearsalReport = {
  rows: number;
  posted: number;
  /** Known sale, incomplete dates — live booking tagged Missing dates for Owner fill. */
  missingDatesPosted: number;
  /** No usable calendar day at all — draft keeps the row without inventing a date. */
  missingDatesDrafts: number;
  /** Blank Customer + priced Sale Price — Needs Review draft (never invent a name). */
  needsReviewDrafts: number;
  /** Sale Price cells that had >2 decimals and were half-up rounded to cents. */
  saleRoundedRows: number;
  review: Record<string, number>;
  payments: number;
  alreadyPosted: number;
  blankCostIncomplete: number;
  explicitZeroCost: number;
  /** Numeric sheet cost posted as funding cost basis (payee still unnamed on sheet). */
  knownCostUnposted: number;
  /** Already-posted rows that received cost/sale backfill on this run. */
  repairedExisting: number;
  /** PRIMARY Sale Price coverage from the matrix (783 / spreadsheet total). */
  saleCoverage: AccountingSaleCoverage;
  /** Sum of sale cents represented this run (bookings + hold drafts). */
  representedSaleCents: number;
};

function sourceFields(row: Extract<AccountingDecision, { action: 'post' }>) {
  return {
    sale_price_cents: row.saleCents,
    sale_price_text: row.salePriceText,
    sale_rounded_from_extra_decimals: row.saleRoundedFromExtraDecimals,
    blank_customer: row.blankCustomer,
    cost:
      row.cost.kind === 'unknown' ? null : row.cost.kind === 'zero' ? 0 : row.cost.cents,
    paid_text: row.paidText,
    paid_cash_text: row.paidCashText,
    tc_voucher_paid_text: row.tcText,
    online_price_text: row.onlinePriceText,
    dollar_dollar_text: row.dollarDollarText,
    percent_text: row.percentText,
    sabre: row.sabreText,
    voucher_airline_hotel_confirmation: row.voucherConfirmationText,
    account: row.accountText,
    notes: row.notesText,
    cap1_confirmation: row.cap1Confirmation,
    airline_confirmation: row.confirmation,
    route_stay: row.route,
    pax: row.pax,
    missing_dates: row.missingDates,
    sheet_booked_on: row.bookedOn,
    sheet_travel_date: row.travelDate,
    money_note:
      'Paid / Paid Cash / TC voucher paid stay source text. Never auto-posted as receipts.',
    travel_end_note: row.travelDate
      ? 'Sheet has one Date of travel. End date is that same date.'
      : 'Travel date missing on sheet — Owner must fill. Tag: Missing dates.',
  };
}

/**
 * Prompt 3: bump namespace after QA sheet clear so stable command ids do not
 * collide with prior cancelled import generations (commands are append-only).
 */
const ACCOUNTING_COMMAND_NAMESPACE = '2026-accounting-r3';

function commandId(role: string, key: string, stable: boolean) {
  if (!stable) return randomUUID();
  const h = createHash('sha256')
    .update(`${ACCOUNTING_COMMAND_NAMESPACE}|${role}|${key}`)
    .digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Memory rehearsal by default. QA posting is opt-in and refuses the production project. */
export async function rehearseAccountingRows(
  db: Database,
  matrix: string[][],
  options?: {
    actor?: Actor;
    allowQa?: boolean;
    /**
     * Excel row number for matrix[0] (header). Default 1.
     * Batch uploads set this so matrix[1] maps to the real sheet row.
     */
    headerSheetRow?: number;
  },
): Promise<RehearsalReport> {
  const actor = options?.actor ?? rehearsalActor;
  const stable = Boolean(options?.allowQa);
  const headerSheetRow = options?.headerSheetRow ?? 1;
  if (db.storage === 'padova') {
    if (!options?.allowQa) throw new Error('Accounting sheet rehearsal cannot post on QA or production');
    const marker = (
      await db.query('SELECT project_ref, data_class FROM qa_environment')
    ).rows[0];
    if (marker?.project_ref !== PADOVA_QA_PROJECT.ref || marker?.data_class !== 'synthetic')
      throw new Error('Accounting sheet upload requires the synthetic QA database');
    const gate = (
      await db.query(
        'SELECT operational_entry_enabled, backup_verified_at FROM settings WHERE id=true',
      )
    ).rows[0];
    if (!gate?.operational_entry_enabled || !gate?.backup_verified_at)
      throw new Error('QA operational entry is locked until backup verification');
  }
  const saleCoverage = measureAccountingSaleCoverage(matrix);
  const review: Record<string, number> = {};
  let posted = 0;
  let alreadyPosted = 0;
  let repairedExisting = 0;
  const paymentsBefore = Number(
    (await db.query('SELECT count(*)::int AS count FROM payments')).rows[0]?.count ?? 0,
  );
  let blankCostIncomplete = 0;
  let explicitZeroCost = 0;
  let knownCostUnposted = 0;
  let missingDatesPosted = 0;
  let missingDatesDrafts = 0;
  let needsReviewDrafts = 0;
  let saleRoundedRows = 0;
  let representedSaleCents = 0;
  const parties = new Map<
    string,
    { id: string; roles: string[]; details: Record<string, unknown>; email: string; phone: string }
  >();
  const partyId = async (name: string, roles: string[]) => {
    const key = name.toLowerCase();
    let existing = parties.get(key);
    if (!existing && options?.allowQa) {
      const found = (
        await db.query(
          `SELECT id, roles, details, email, phone FROM parties
           WHERE lower(regexp_replace(trim(name), '\\s+', ' ', 'g')) = $1
             AND archived_at IS NULL
           ORDER BY created_at LIMIT 1`,
          [key],
        )
      ).rows[0];
      if (found)
        existing = {
          id: found.id,
          roles: [...(found.roles ?? [])],
          details: found.details ?? {},
          email: found.email ?? '',
          phone: found.phone ?? '',
        };
      if (existing) parties.set(key, existing);
    }
    if (existing) {
      const merged = [...new Set([...existing.roles, ...roles])];
      if (merged.length !== existing.roles.length) {
        await execute(db, actor, {
          id: commandId('party-role', `${key}|${merged.sort().join(',')}`, stable),
          kind: 'edit_party',
          data: {
            party_id: existing.id,
            name,
            email: existing.email,
            phone: existing.phone,
            roles: merged,
            details: existing.details,
            reason: 'The accounting sheet uses this name as another role',
          },
        });
        existing.roles = merged;
      }
      return existing.id;
    }
    const created = await execute(db, actor, {
      id: commandId('party', `${key}|${[...roles].sort().join(',')}`, stable),
      kind: 'party',
      data: { name, kind: 'person', roles },
    });
    parties.set(key, { id: created.id, roles: [...roles], details: {}, email: '', phone: '' });
    return created.id as string;
  };
  for (let index = 1; index < matrix.length; index += 1) {
    const sheetRow = headerSheetRow + index;
    const decision = classifyAccountingRow(sheetRow, matrix[index] ?? []);
    if (decision.action === 'review') {
      review[decision.reason] = (review[decision.reason] ?? 0) + 1;
      continue;
    }
    try {
      // Sheet-row dedup is QA-only (stable row ids). Fingerprint dedup+repair runs everywhere.
      const priorByRow = options?.allowQa
        ? (
            await db.query(
              `SELECT id FROM bookings
             WHERE reservation_status IS DISTINCT FROM 'Cancelled'
               AND COALESCE(itinerary->>'sheet_import_cleared','') IS DISTINCT FROM 'true'
               AND (
                 itinerary->'historical_sources' @> $1::jsonb
                 OR itinerary->'historical_sources' @> $2::jsonb
               )
             LIMIT 1`,
              [
                JSON.stringify([
                  {
                    source_system: '2026-accounting-csv',
                    tab: 'accounting',
                    row: decision.sheetRow,
                  },
                ]),
                JSON.stringify([
                  {
                    source_system: '2026-accounting-xlsx',
                    tab: 'accounting',
                    row: decision.sheetRow,
                  },
                ]),
              ],
            )
          ).rows[0]
        : undefined;
      const priorDraft = (
        await db.query(
          `SELECT id FROM booking_drafts d
             WHERE entry->>'source_system' = '2026-accounting-csv'
               AND (entry->>'sheet_row')::int = $1
               AND NOT (${BOOKING_DRAFT_SOFT_DELETED_SQL})
             LIMIT 1`,
          [decision.sheetRow],
        )
      ).rows[0];
      const conf = decision.confirmation ?? decision.cap1Confirmation ?? '';
      let priorByFingerprint: { id: string } | undefined;
      if (decision.bookedOn && decision.travelDate) {
        const fingerprintRow = conf
          ? (
              await db.query(
                `SELECT b.id
                   FROM bookings b
                   JOIN parties c ON c.id = b.customer_id
                   WHERE b.reservation_status IS DISTINCT FROM 'Cancelled'
                     AND COALESCE(b.itinerary->>'sheet_import_cleared','') IS DISTINCT FROM 'true'
                     AND lower(regexp_replace(trim(c.name), '\\s+', ' ', 'g')) = $1
                     AND b.booked_on = $2::date
                     AND b.travel_start = $3::date
                     AND EXISTS (
                       SELECT 1 FROM confirmations conf
                       WHERE conf.booking_id = b.id
                         AND upper(conf.reference) = upper($4)
                     )
                   ORDER BY b.created_at
                   LIMIT 1`,
                [
                  decision.customerName.toLowerCase(),
                  decision.bookedOn,
                  decision.travelDate,
                  conf,
                ],
              )
            ).rows[0]
          : (
              await db.query(
                `SELECT b.id
                   FROM bookings b
                   JOIN parties c ON c.id = b.customer_id
                   WHERE b.reservation_status IS DISTINCT FROM 'Cancelled'
                     AND COALESCE(b.itinerary->>'sheet_import_cleared','') IS DISTINCT FROM 'true'
                     AND lower(regexp_replace(trim(c.name), '\\s+', ' ', 'g')) = $1
                     AND b.booked_on = $2::date
                     AND b.travel_start = $3::date
                     AND EXISTS (
                       SELECT 1
                       FROM jsonb_array_elements(COALESCE(b.itinerary->'historical_sources', '[]'::jsonb)) src
                       WHERE COALESCE((src->'original_fields'->>'sale_price_cents')::bigint, -1) = $4::bigint
                     )
                   ORDER BY b.created_at
                   LIMIT 1`,
                [
                  decision.customerName.toLowerCase(),
                  decision.bookedOn,
                  decision.travelDate,
                  decision.saleCents,
                ],
              )
            ).rows[0];
        if (fingerprintRow?.id) priorByFingerprint = { id: String(fingerprintRow.id) };
      }
      if (decision.saleRoundedFromExtraDecimals) saleRoundedRows += 1;
      // Missing-dates / Needs-Review drafts must not be skipped just because an old xlsx booking
      // reused the same sheet row number with different content.
      if (decision.blankCustomer || decision.missingDates) {
        if (priorDraft && options?.allowQa) {
          alreadyPosted += 1;
          posted += 1;
          representedSaleCents += decision.saleCents;
          if (decision.blankCustomer) needsReviewDrafts += 1;
          if (decision.missingDates) missingDatesDrafts += 1;
          continue;
        }
      } else if (priorByRow || priorByFingerprint) {
        const existingId = String((priorByRow || priorByFingerprint)!.id);
        try {
          const repaired = await repairOneSheetBookingEconomics(db, actor, existingId, {
            stable,
            decision,
          });
          if (repaired.costBackfilled) {
            knownCostUnposted += 1;
            repairedExisting += 1;
          } else if (repaired.saleCorrected) {
            repairedExisting += 1;
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Existing row repair failed';
          review[message] = (review[message] ?? 0) + 1;
        }
        alreadyPosted += 1;
        posted += 1;
        representedSaleCents += decision.saleCents;
        continue;
      }

      // Blank Customer + priced sale → Needs Review draft (never invent a party name).
      if (decision.blankCustomer) {
        const tags = ['Needs Review', 'Blank customer'];
        if (decision.missingDates) tags.push('Missing dates');
        await execute(db, actor, {
          id: commandId('draft-blank-customer', String(decision.sheetRow), stable),
          kind: 'booking_draft',
          data: {
            title: `Needs Review · blank customer · row ${decision.sheetRow}`.slice(0, 200),
            entry: {
              history_tag: 'Needs Review',
              needs_review_reason: 'Customer cell is blank',
              source_system: '2026-accounting-csv',
              tab: 'accounting',
              sheet_row: decision.sheetRow,
              customer_id: null,
              customer_name: null,
              traveler_ids: [],
              sale_cents: decision.saleCents,
              cost:
                decision.cost.kind === 'unknown'
                  ? null
                  : decision.cost.kind === 'zero'
                    ? 0
                    : decision.cost.cents,
              booked_on: decision.bookedOn,
              travel_date: decision.travelDate,
              route: decision.route,
              confirmations: [
                ...new Set(
                  [decision.confirmation, decision.cap1Confirmation].filter(Boolean) as string[],
                ),
              ],
              original_fields: sourceFields(decision),
              tags,
              note: 'Owner must name the customer before posting. Sale cents preserved from sheet. No money invented.',
            },
          },
        });
        needsReviewDrafts += 1;
        if (decision.missingDates) missingDatesDrafts += 1;
        representedSaleCents += decision.saleCents;
        posted += 1;
        continue;
      }

      const customerIsTraveler = decision.pax.some(
        (name) => name.toLowerCase() === decision.customerName.toLowerCase(),
      );
      const customerId = await partyId(
        decision.customerName,
        customerIsTraveler ? ['customer', 'traveler'] : ['customer'],
      );
      const travelerIds: string[] = [];
      for (const name of decision.pax) {
        const id =
          name.toLowerCase() === decision.customerName.toLowerCase()
            ? customerId
            : await partyId(name, ['traveler']);
        if (!travelerIds.includes(id)) travelerIds.push(id);
      }
      // Incomplete dates → draft tagged Missing dates (never invent a day). Owner fills then books.
      if (decision.missingDates) {
        await execute(db, actor, {
          id: commandId('draft', String(decision.sheetRow), stable),
          kind: 'booking_draft',
          data: {
            title: `Missing dates · ${decision.customerName}`.slice(0, 200),
            entry: {
              history_tag: 'Missing dates',
              source_system: '2026-accounting-csv',
              tab: 'accounting',
              sheet_row: decision.sheetRow,
              customer_id: customerId,
              customer_name: decision.customerName,
              traveler_ids: travelerIds,
              sale_cents: decision.saleCents,
              cost:
                decision.cost.kind === 'unknown'
                  ? null
                  : decision.cost.kind === 'zero'
                    ? 0
                    : decision.cost.cents,
              booked_on: decision.bookedOn,
              travel_date: decision.travelDate,
              route: decision.route,
              confirmations: [
                ...new Set(
                  [decision.confirmation, decision.cap1Confirmation].filter(Boolean) as string[],
                ),
              ],
              original_fields: sourceFields(decision),
              note: 'Owner must fill booked-on and travel dates before posting as a booking. No money invented.',
            },
          },
        });
        missingDatesDrafts += 1;
        representedSaleCents += decision.saleCents;
        posted += 1;
        continue;
      }
      const booking = await execute(db, actor, {
        id: commandId('booking', String(decision.sheetRow), stable),
        kind: 'booking',
        data: {
          customer_id: customerId,
          product: 'Other',
          channel: '2026 accounting sheet',
          summary: (decision.route || decision.customerName).slice(0, 500),
          booked_on: decision.bookedOn,
          travel_start: decision.travelDate,
          travel_end: decision.travelDate,
          traveler_ids: travelerIds,
          confirmations: [
            ...new Set(
              [decision.confirmation, decision.cap1Confirmation].filter(Boolean) as string[],
            ),
          ],
          sale: decision.saleCents,
          funding: [],
          itinerary: {
            sale_known: true,
            cost_status: 'Pending',
            historical_sources: [
              {
                source_system: '2026-accounting-csv',
                tab: 'accounting',
                row: decision.sheetRow,
                original_fields: sourceFields(decision),
              },
            ],
          },
        },
      });
      if (decision.cost.kind === 'zero') {
        await execute(db, actor, {
          id: commandId('zero-cost', String(decision.sheetRow), stable),
          kind: 'revise',
          data: {
            booking_id: booking.id,
            summary: (decision.route || decision.customerName).slice(0, 500),
            travel_start: decision.travelDate,
            travel_end: decision.travelDate,
            date: decision.bookedOn,
            reason: 'Accounting sheet cost cell is explicit 0, not a blank',
            itinerary: { cost_status: 'No supplier cost', sale_known: true },
          },
        });
        explicitZeroCost += 1;
      } else if (decision.cost.kind === 'unknown') {
        const economicsRow = await economics(db, booking.id);
        if (!economicsRow.cost_incomplete)
          throw new Error('Blank sheet cost must stay Incomplete (Unknown ≠ $0)');
        if (economicsRow.funding_cost != null)
          throw new Error('Blank sheet cost must not invent a funding amount');
        blankCostIncomplete += 1;
      } else {
        // Known sheet cost without a named payee: store recorded_cost_cents (never invent seller).
        const live = (
          await db.query('SELECT summary, travel_start, travel_end, itinerary FROM bookings WHERE id=$1', [
            booking.id,
          ])
        ).rows[0];
        const priorItin =
          live.itinerary && typeof live.itinerary === 'object'
            ? { ...(live.itinerary as Record<string, unknown>) }
            : {};
        // Preserve historical_sources / operational_entry via finance revise merge — do not resend.
        delete priorItin.historical_sources;
        delete priorItin.price_match_history;
        delete priorItin.operational_entry;
        await execute(db, actor, {
          id: commandId('sheet-cost', String(decision.sheetRow), stable),
          kind: 'revise',
          data: {
            booking_id: booking.id,
            summary: live.summary,
            travel_start: live.travel_start,
            travel_end: live.travel_end,
            date: decision.bookedOn || decision.travelDate,
            reason: 'Accounting sheet recorded cost (payee unnamed on sheet)',
            itinerary: {
              ...priorItin,
              sale_known: true,
              // Keep Pending — Confirmed requires funding lines. recorded_cost_cents is the sheet amount.
              cost_status: 'Pending',
              recorded_cost_cents: decision.cost.cents,
            },
          },
        });
        const economicsRow = await economics(db, booking.id);
        if (Number(economicsRow.funding_cost) !== decision.cost.cents)
          throw new Error('Sheet cost did not persist as recorded cost');
        knownCostUnposted += 1;
      }
      representedSaleCents += decision.saleCents;
      posted += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Row could not be posted';
      review[message] = (review[message] ?? 0) + 1;
    }
  }
  const payments = Number(
    (await db.query('SELECT count(*)::int AS count FROM payments')).rows[0]?.count ?? 0,
  ) - paymentsBefore;
  if (payments !== 0) throw new Error('Accounting sheet upload created a payment');
  // Coverage gate for PRIMARY CSV: all priced rows represented (Prompt 2).
  if (
    saleCoverage.pricedRows === saleCoverage.postableRows &&
    representedSaleCents !== saleCoverage.perRowSumCents
  ) {
    throw new Error(
      `Represented sale cents ${representedSaleCents} ≠ per-row coverage ${saleCoverage.perRowSumCents}`,
    );
  }
  return {
    rows: Math.max(0, matrix.length - 1),
    posted,
    missingDatesPosted,
    missingDatesDrafts,
    needsReviewDrafts,
    saleRoundedRows,
    review,
    payments,
    alreadyPosted,
    blankCostIncomplete,
    explicitZeroCost,
    knownCostUnposted,
    repairedExisting,
    saleCoverage,
    representedSaleCents,
  };
}

/** Re-export coverage helpers for scripts/tests. */
export { assertPrimarySaleCoverage, measureAccountingSaleCoverage };
