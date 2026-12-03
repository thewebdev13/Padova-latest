/**
 * Send the final client accounting CSV to hosted QA in batches (avoids client TLS idle timeout).
 * QA classifies it again and posts only priced rows. Does not create payments.
 *
 *   PADOVA_ACCOUNTING_SHEET_QA=YES \
 *   PADOVA_DIRECTORY_SEED_TOKEN=... \
 *   npx tsx scripts/accounting-sheet-qa.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  FINAL_ACCOUNTING_CSV_RELATIVE,
  parseAccountingCsv,
} from '../src/lib/history-accounting-sheet';

if (process.env.PADOVA_ACCOUNTING_SHEET_QA !== 'YES')
  throw new Error('Refusing QA accounting upload without PADOVA_ACCOUNTING_SHEET_QA=YES');
const token = process.env.PADOVA_DIRECTORY_SEED_TOKEN?.trim();
if (!token) throw new Error('PADOVA_DIRECTORY_SEED_TOKEN missing');

const source = path.resolve(process.argv[2] ?? FINAL_ACCOUNTING_CSV_RELATIVE);
const matrix = parseAccountingCsv(readFileSync(source, 'utf8'));
if (matrix[0]?.[3] !== 'Sale Price')
  throw new Error(`Expected accounting header Sale Price in column D; got ${JSON.stringify(matrix[0]?.[3])}`);

const BATCH = Number(process.env.PADOVA_ACCOUNTING_SHEET_BATCH || 40);
const START_OFFSET = Number(process.env.PADOVA_ACCOUNTING_SHEET_START_OFFSET || 0);
const header = matrix[0];
const data = matrix.slice(1);
const batches: { headerSheetRow: number; matrix: string[][]; label: string }[] = [];
for (let offset = START_OFFSET; offset < data.length; offset += BATCH) {
  const chunk = data.slice(offset, offset + BATCH);
  // header is Excel row 1; first data row in this chunk is Excel row (offset+2).
  // headerSheetRow + index(1) = offset+2 ⇒ headerSheetRow = offset+1.
  const headerSheetRow = offset + 1;
  batches.push({
    headerSheetRow,
    matrix: [header, ...chunk],
    label: `rows ${offset + 2}-${offset + 1 + chunk.length}`,
  });
}

const merged = {
  source,
  batches: batches.length,
  batchSize: BATCH,
  rows: data.length,
  posted: 0,
  missingDatesDrafts: 0,
  needsReviewDrafts: 0,
  saleRoundedRows: 0,
  alreadyPosted: 0,
  blankCostIncomplete: 0,
  explicitZeroCost: 0,
  knownCostUnposted: 0,
  repairedExisting: 0,
  payments: 0,
  representedSaleCents: 0,
  review: {} as Record<string, number>,
  batchReports: [] as unknown[],
};

async function postBatch(batch: (typeof batches)[number], attempt: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 280_000);
  try {
    return await fetch('https://qa.padovatravel.com/api/accounting-sheet-qa', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-directory-seed-token': token,
      },
      body: JSON.stringify({
        matrix: batch.matrix,
        headerSheetRow: batch.headerSheetRow,
      }),
      signal: controller.signal,
    });
  } catch (error) {
    if (attempt < 3) {
      process.stderr.write(
        `batch retry ${batch.label} attempt=${attempt + 1} err=${error instanceof Error ? error.message : error}\n`,
      );
      await new Promise((r) => setTimeout(r, 2000 * attempt));
      return postBatch(batch, attempt + 1);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

for (const batch of batches) {
  const response = await postBatch(batch, 1);
  const text = await response.text();
  if (!response.ok) {
    process.stdout.write(`${response.status}\n${text}\n`);
    process.exit(1);
  }
  const report = JSON.parse(text) as {
    posted?: number;
    missingDatesDrafts?: number;
    needsReviewDrafts?: number;
    saleRoundedRows?: number;
    alreadyPosted?: number;
    blankCostIncomplete?: number;
    explicitZeroCost?: number;
    knownCostUnposted?: number;
    repairedExisting?: number;
    payments?: number;
    representedSaleCents?: number;
    review?: Record<string, number>;
  };
  merged.posted += Number(report.posted ?? 0);
  merged.missingDatesDrafts += Number(report.missingDatesDrafts ?? 0);
  merged.needsReviewDrafts += Number(report.needsReviewDrafts ?? 0);
  merged.saleRoundedRows += Number(report.saleRoundedRows ?? 0);
  merged.alreadyPosted += Number(report.alreadyPosted ?? 0);
  merged.blankCostIncomplete += Number(report.blankCostIncomplete ?? 0);
  merged.explicitZeroCost += Number(report.explicitZeroCost ?? 0);
  merged.knownCostUnposted += Number(report.knownCostUnposted ?? 0);
  merged.repairedExisting += Number(report.repairedExisting ?? 0);
  merged.payments += Number(report.payments ?? 0);
  merged.representedSaleCents += Number(report.representedSaleCents ?? 0);
  for (const [reason, count] of Object.entries(report.review ?? {}))
    merged.review[reason] = (merged.review[reason] ?? 0) + Number(count);
  merged.batchReports.push({ label: batch.label, ...report });
  process.stderr.write(
    `batch ok ${batch.label} posted=${report.posted} already=${report.alreadyPosted}\n`,
  );
}

const outPath = process.env.PADOVA_ACCOUNTING_SHEET_REPORT || '';
if (outPath) writeFileSync(outPath, `${JSON.stringify(merged, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(merged, null, 2)}\n`);
