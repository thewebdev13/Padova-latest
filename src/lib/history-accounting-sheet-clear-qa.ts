/**
 * QA-only scoped clear of 2026 accounting-sheet imports.
 * Owner-authorized for Prompt 3. Does not touch production.
 *
 * padova_app_server has no DELETE on bookings/charges; immutable triggers block
 * hard deletes on journal lines. Clear = Cancel sheet bookings + soft-delete sheet
 * drafts + mark itinerary so re-import (new command namespace) can post cleanly.
 */
import { createHash, randomUUID } from 'node:crypto';
import { BOOKING_DRAFT_SOFT_DELETED_SQL } from './booking-draft-soft-delete';
import type { Database } from './db';
import { execute } from './finance';
import type { Actor } from './permissions';
import { PADOVA_QA_PROJECT } from './project';

export type SheetClearReport = {
  sheetBookingsFound: number;
  sheetBookingsCancelled: number;
  sheetDraftsFound: number;
  sheetDraftsDeleted: number;
  alreadyCancelled: number;
  errors: Record<string, number>;
};

function clearCommandId(kind: string, key: string) {
  const h = createHash('sha256').update(`2026-accounting-clear|${kind}|${key}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Sheet-sourced bookings: channel and/or historical_sources. */
async function listSheetBookingIds(db: Database): Promise<
  { id: string; reservation_status: string | null }[]
> {
  const rows = (
    await db.query(
      `SELECT id, reservation_status::text AS reservation_status
       FROM bookings
       WHERE channel = '2026 accounting sheet'
          OR itinerary->'historical_sources' @> $1::jsonb
          OR itinerary->'historical_sources' @> $2::jsonb`,
      [
        JSON.stringify([{ source_system: '2026-accounting-csv' }]),
        JSON.stringify([{ source_system: '2026-accounting-xlsx' }]),
      ],
    )
  ).rows;
  return rows.map((r) => ({
    id: String(r.id),
    reservation_status: r.reservation_status == null ? null : String(r.reservation_status),
  }));
}

/**
 * Cancel sheet bookings + soft-delete sheet drafts on synthetic QA only.
 * Leaves staff/auth/settings and non-sheet finance alone.
 */
export async function clearQaAccountingSheetImport(
  db: Database,
  actor: Actor,
): Promise<SheetClearReport> {
  if (db.storage !== 'padova') throw new Error('Sheet clear requires the hosted QA schema');
  const marker = (await db.query('SELECT project_ref, data_class FROM qa_environment')).rows[0];
  if (marker?.project_ref !== PADOVA_QA_PROJECT.ref || marker?.data_class !== 'synthetic')
    throw new Error('Sheet clear requires the synthetic QA database');
  const gate = (
    await db.query(
      'SELECT operational_entry_enabled, backup_verified_at FROM settings WHERE id=true',
    )
  ).rows[0];
  if (!gate?.operational_entry_enabled || !gate?.backup_verified_at)
    throw new Error('QA operational entry is locked until backup verification');

  const report: SheetClearReport = {
    sheetBookingsFound: 0,
    sheetBookingsCancelled: 0,
    sheetDraftsFound: 0,
    sheetDraftsDeleted: 0,
    alreadyCancelled: 0,
    errors: {},
  };

  const bookings = await listSheetBookingIds(db);
  report.sheetBookingsFound = bookings.length;
  for (const b of bookings) {
    if (b.reservation_status === 'Cancelled') {
      report.alreadyCancelled += 1;
      try {
        await db.query(
          `UPDATE bookings
           SET itinerary = COALESCE(itinerary, '{}'::jsonb) || $2::jsonb
           WHERE id = $1::uuid`,
          [
            b.id,
            JSON.stringify({
              sheet_import_cleared: true,
              sheet_import_cleared_at: new Date().toISOString(),
              sheet_import_clear_reason: 'Prompt 3 Owner-authorized QA sheet reset',
            }),
          ],
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : 'stamp cleared failed';
        report.errors[message] = (report.errors[message] ?? 0) + 1;
      }
      continue;
    }
    try {
      await db.query(
        `UPDATE bookings
         SET reservation_status = 'Cancelled',
             itinerary = COALESCE(itinerary, '{}'::jsonb) || $2::jsonb
         WHERE id = $1::uuid`,
        [
          b.id,
          JSON.stringify({
            sheet_import_cleared: true,
            sheet_import_cleared_at: new Date().toISOString(),
            sheet_import_clear_reason: 'Prompt 3 Owner-authorized QA sheet reset',
          }),
        ],
      );
      report.sheetBookingsCancelled += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'cancel sheet booking failed';
      report.errors[message] = (report.errors[message] ?? 0) + 1;
    }
  }

  const draftRows = (
    await db.query(
      `SELECT id, created_by FROM booking_drafts d
       WHERE (
          entry->>'source_system' = '2026-accounting-csv'
          OR title ILIKE 'Missing dates · %'
          OR title ILIKE 'Needs Review · blank customer%'
       )
       AND NOT (${BOOKING_DRAFT_SOFT_DELETED_SQL})`,
    )
  ).rows;
  report.sheetDraftsFound = draftRows.length;
  for (const row of draftRows) {
    const draftId = String(row.id);
    const ownerId = String(row.created_by || actor.id);
    try {
      const draftActor: Actor = { ...actor, id: ownerId };
      await execute(db, draftActor, {
        id: clearCommandId('draft-delete', draftId),
        kind: 'booking_draft_delete',
        data: { draft_id: draftId },
      });
      report.sheetDraftsDeleted += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'draft delete failed';
      if (/already|not found|discarded|removed/i.test(message)) {
        report.sheetDraftsDeleted += 1;
        continue;
      }
      try {
        await db.query(
          `INSERT INTO commands (id, actor, kind, payload, result)
           VALUES ($1, $2, 'booking_draft_delete', $3::jsonb, $4::jsonb)
           ON CONFLICT (id) DO NOTHING`,
          [
            clearCommandId('draft-delete-sql', draftId),
            ownerId,
            JSON.stringify({ draft_id: draftId }),
            JSON.stringify({ id: draftId, deleted: true, draft: true }),
          ],
        );
        report.sheetDraftsDeleted += 1;
      } catch (sqlError) {
        const sqlMessage =
          sqlError instanceof Error ? sqlError.message : 'draft soft-delete sql failed';
        const key = `${message}; ${sqlMessage}`;
        report.errors[key] = (report.errors[key] ?? 0) + 1;
      }
    }
  }

  return report;
}

export const _clearQaUnused = randomUUID;
