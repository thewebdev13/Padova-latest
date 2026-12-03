/**
 * Isolated local rehearsal of the final client accounting CSV.
 * Memory database only. Does not open QA or production.
 *
 *   npx tsx scripts/rehearse-accounting-sheet.ts
 *   npx tsx scripts/rehearse-accounting-sheet.ts path/to/other.csv
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createDatabase, migrate } from '../src/lib/db';
import { rehearseAccountingRows } from '../src/lib/history-accounting-rehearsal';
import {
  FINAL_ACCOUNTING_CSV_RELATIVE,
  parseAccountingCsv,
} from '../src/lib/history-accounting-sheet';

const source = path.resolve(process.argv[2] ?? FINAL_ACCOUNTING_CSV_RELATIVE);
if (process.env.PADOVA_DATABASE_MODE === 'supabase')
  throw new Error('This rehearsal refuses a hosted database');

const matrix = parseAccountingCsv(readFileSync(source, 'utf8'));
if (matrix[0]?.[3] !== 'Sale Price')
  throw new Error(`Expected accounting header Sale Price in column D; got ${JSON.stringify(matrix[0]?.[3])}`);

const db = await createDatabase(true);
try {
  await migrate(db);
  const report = await rehearseAccountingRows(db, matrix);
  process.stdout.write(
    `${JSON.stringify({ source, ...report }, null, 2)}\n`,
  );
} finally {
  await db.close();
}
