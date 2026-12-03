/**
 * QA-only cleanup for Feedback #1 #6 junk people.
 * Archives clearly junk person rows with 0 booking links; never touches Production.
 * Audit “added contact” rows for those people are retagged so they leave Recent events.
 */
import type { Database } from './db';
import { PADOVA_QA_PROJECT } from './project';
import {
  isJunkTravelerCleanupCandidate,
  isJunkTravelerReviewCandidate,
} from './traveler-name-guard';

export type JunkPartyRow = {
  id: string;
  name: string;
  booking_links: number;
  roles: string[];
};

export type JunkCleanupReport = {
  dryRun: boolean;
  scanned: number;
  safeToRemove: JunkPartyRow[];
  needsHumanReview: JunkPartyRow[];
  archived: JunkPartyRow[];
  activityHidden: number;
};

async function assertSyntheticQa(db: Database): Promise<void> {
  if (db.storage !== 'padova') throw new Error('Junk cleanup requires the hosted QA schema');
  const marker = (await db.query('SELECT project_ref, data_class FROM qa_environment')).rows[0];
  if (marker?.project_ref !== PADOVA_QA_PROJECT.ref || marker?.data_class !== 'synthetic')
    throw new Error('Junk cleanup requires the synthetic QA database');
}

/** Active customer + traveler booking links (Cancelled traveler links ignored). */
async function listPersonBookingLinks(db: Database): Promise<JunkPartyRow[]> {
  const rows = (
    await db.query(
      `SELECT p.id::text AS id,
              p.name::text AS name,
              COALESCE(p.roles, '{}'::text[]) AS roles,
              (
                (SELECT count(*)::int FROM bookings b WHERE b.customer_id = p.id)
                +
                (SELECT count(*)::int
                 FROM booking_travelers bt
                 WHERE bt.person_id = p.id
                   AND COALESCE(bt.status::text, 'Active') IS DISTINCT FROM 'Cancelled')
              ) AS booking_links
       FROM parties p
       WHERE p.archived_at IS NULL
         AND p.kind = 'person'
       ORDER BY p.name`,
    )
  ).rows;
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name || ''),
    booking_links: Number(r.booking_links || 0),
    roles: Array.isArray(r.roles) ? r.roles.map(String) : [],
  }));
}

export async function planQaJunkTravelerCleanup(db: Database): Promise<{
  scanned: number;
  safeToRemove: JunkPartyRow[];
  needsHumanReview: JunkPartyRow[];
}> {
  await assertSyntheticQa(db);
  const people = await listPersonBookingLinks(db);
  const safeToRemove: JunkPartyRow[] = [];
  const needsHumanReview: JunkPartyRow[] = [];
  for (const person of people) {
    if (!isJunkTravelerReviewCandidate(person.name)) continue;
    // Auto-remove only clearly junk + 0 booking links.
    if (person.booking_links === 0 && isJunkTravelerCleanupCandidate(person.name)) {
      safeToRemove.push(person);
      continue;
    }
    needsHumanReview.push(person);
  }
  return { scanned: people.length, safeToRemove, needsHumanReview };
}

/**
 * Dry-run lists candidates. Apply archives 0-booking junk and hides matching party audit rows.
 */
export async function cleanupQaJunkTravelers(
  db: Database,
  opts: { dryRun: boolean },
): Promise<JunkCleanupReport> {
  const plan = await planQaJunkTravelerCleanup(db);
  const report: JunkCleanupReport = {
    dryRun: opts.dryRun,
    scanned: plan.scanned,
    safeToRemove: plan.safeToRemove,
    needsHumanReview: plan.needsHumanReview,
    archived: [],
    activityHidden: 0,
  };
  if (opts.dryRun || !plan.safeToRemove.length) return report;

  for (const person of plan.safeToRemove) {
    const details = (
      await db.query(`SELECT details FROM parties WHERE id = $1 AND archived_at IS NULL`, [
        person.id,
      ])
    ).rows[0]?.details;
    const nextDetails = {
      ...(details && typeof details === 'object' ? details : {}),
      junk_cleanup: {
        reason: 'PDF Feedback 1 #6 — junk traveler/customer with 0 bookings',
        at: new Date().toISOString(),
        original_name: person.name,
      },
    };
    const updated = (
      await db.query(
        `UPDATE parties
         SET archived_at = now(), details = $2::jsonb
         WHERE id = $1 AND archived_at IS NULL
         RETURNING id`,
        [person.id, JSON.stringify(nextDetails)],
      )
    ).rows[0];
    if (!updated) continue;
    report.archived.push(person);

    // Best-effort: hide matching “added contact” rows when the role allows UPDATE.
    // Some QA roles lack audit_events writes — party archive still succeeds.
    try {
      const hidden = await db.query(
        `UPDATE audit_events
         SET kind = 'padova.junk_party_cleanup'
         WHERE kind = 'party'
           AND record_id = $1
         RETURNING id`,
        [person.id],
      );
      report.activityHidden += hidden.rows.length;
    } catch {
      // Keep archived party; activity rows may remain until a privileged cleanup.
    }
  }
  return report;
}
