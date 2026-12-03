/**
 * Local memory: post final accounting CSV, then attach PM Cap1 evidence.
 * Does not open QA or production.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createDatabase, migrate } from '../src/lib/db';
import { rehearseAccountingRows } from '../src/lib/history-accounting-rehearsal';
import {
  FINAL_ACCOUNTING_CSV_RELATIVE,
  parseAccountingCsv,
} from '../src/lib/history-accounting-sheet';
import { attachPmRows } from '../src/lib/history-pm-attach';
import {
  FINAL_PM_ACCOUNTING_CSV_RELATIVE,
  isPmHeader,
  parsePmAccountingCsv,
} from '../src/lib/history-pm-sheet';

if (process.env.PADOVA_DATABASE_MODE === 'supabase')
  throw new Error('This rehearsal refuses a hosted database');

const accountingPath = path.resolve(process.argv[2] ?? FINAL_ACCOUNTING_CSV_RELATIVE);
const pmPath = path.resolve(process.argv[3] ?? FINAL_PM_ACCOUNTING_CSV_RELATIVE);
const accounting = parseAccountingCsv(readFileSync(accountingPath, 'utf8'));
const pm = parsePmAccountingCsv(readFileSync(pmPath, 'utf8'));
if (accounting[0]?.[3] !== 'Sale Price') throw new Error('Accounting CSV header mismatch');
if (!isPmHeader(pm[0])) throw new Error('PM CSV header mismatch');

const db = await createDatabase(true);
try {
  await migrate(db);
  const accountingReport = await rehearseAccountingRows(db, accounting);
  const pmReport = await attachPmRows(db, pm);
  process.stdout.write(
    `${JSON.stringify({ accountingPath, pmPath, accounting: accountingReport, pm: pmReport }, null, 2)}\n`,
  );
} finally {
  await db.close();
}
