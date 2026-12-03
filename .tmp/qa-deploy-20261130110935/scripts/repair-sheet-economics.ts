/**
 * Backfill recorded_cost_cents / sheet sale corrections onto existing
 * 2026-accounting-csv bookings (local memory DB by default).
 *
 *   npx tsx scripts/repair-sheet-economics.ts
 *
 * QA (requires seed token + QA flags — same gate as accounting upload):
 *   PADOVA_SHEET_ECONOMICS_REPAIR_QA=YES \
 *   PADOVA_DIRECTORY_SEED_TOKEN=... \
 *   npx tsx scripts/repair-sheet-economics.ts --qa
 */
import { createDatabase, database, migrate } from '../src/lib/db';
import { repairAllSheetBookingEconomics } from '../src/lib/history-sheet-economics-repair';
import { OWNER_PERMISSIONS, type Actor } from '../src/lib/permissions';
import { PADOVA_QA_PROJECT } from '../src/lib/project';

const qa = process.argv.includes('--qa');

if (qa) {
  if (process.env.PADOVA_SHEET_ECONOMICS_REPAIR_QA !== 'YES')
    throw new Error('Refusing QA repair without PADOVA_SHEET_ECONOMICS_REPAIR_QA=YES');
  const token = process.env.PADOVA_DIRECTORY_SEED_TOKEN?.trim();
  if (!token) throw new Error('PADOVA_DIRECTORY_SEED_TOKEN missing');
  const response = await fetch('https://qa.padovatravel.com/api/sheet-economics-repair-qa', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-directory-seed-token': token,
    },
    body: JSON.stringify({}),
  });
  const text = await response.text();
  process.stdout.write(`${response.status}\n${text}\n`);
  if (!response.ok) process.exit(1);
} else {
  const db = await createDatabase(true);
  await migrate(db);
  const actor: Actor = {
    id: 'sheet-economics-repair',
    name: 'Sheet economics repair',
    role: 'OWNER',
    permissions: [...OWNER_PERMISSIONS],
  };
  // Local script without prior sheet rows is a no-op scan — useful for smoke.
  const report = await repairAllSheetBookingEconomics(db, actor);
  console.log(JSON.stringify(report, null, 2));
  await db.close();
  // Keep hosted path import referenced for typecheck of QA branch tooling.
  void database;
  void PADOVA_QA_PROJECT;
}
