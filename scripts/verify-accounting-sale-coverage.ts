/**
 * Assert PRIMARY accounting CSV Sale Price coverage (783 / 772 / 11 / spreadsheet $1,053,110.99).
 * Memory rehearsal proves every priced row is represented (bookings + hold drafts).
 *
 *   npx tsx scripts/verify-accounting-sale-coverage.ts
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createDatabase, migrate } from '../src/lib/db';
import { rehearseAccountingRows } from '../src/lib/history-accounting-rehearsal';
import {
  assertPrimarySaleCoverage,
  FINAL_ACCOUNTING_CSV_RELATIVE,
  parseAccountingCsv,
  PRIMARY_SALE_SPREADSHEET_TOTAL_CENTS,
} from '../src/lib/history-accounting-sheet';

if (process.env.PADOVA_DATABASE_MODE === 'supabase')
  throw new Error('Coverage verification refuses a hosted database');

const source = path.resolve(process.argv[2] ?? FINAL_ACCOUNTING_CSV_RELATIVE);
const matrix = parseAccountingCsv(readFileSync(source, 'utf8'));
if (matrix[0]?.[3] !== 'Sale Price')
  throw new Error(`Expected Sale Price header; got ${JSON.stringify(matrix[0]?.[3])}`);

const coverage = assertPrimarySaleCoverage(matrix);
const db = await createDatabase(true);
try {
  await migrate(db);
  const report = await rehearseAccountingRows(db, matrix);
  if (report.representedSaleCents !== coverage.perRowSumCents)
    throw new Error(
      `represented ${report.representedSaleCents} ≠ per-row ${coverage.perRowSumCents}`,
    );
  if (report.saleCoverage.postableRows !== coverage.pricedRows)
    throw new Error('postable priced rows incomplete');
  process.stdout.write(
    `${JSON.stringify(
      {
        source,
        coverage,
        spreadsheet_total_usd: (PRIMARY_SALE_SPREADSHEET_TOTAL_CENTS / 100).toFixed(2),
        per_row_sum_usd: (coverage.perRowSumCents / 100).toFixed(2),
        rehearsal: {
          posted: report.posted,
          missingDatesDrafts: report.missingDatesDrafts,
          needsReviewDrafts: report.needsReviewDrafts,
          saleRoundedRows: report.saleRoundedRows,
          representedSaleCents: report.representedSaleCents,
          review: report.review,
          payments: report.payments,
        },
        ok: true,
      },
      null,
      2,
    )}\n`,
  );
} finally {
  await db.close();
}
