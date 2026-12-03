/**
 * Send the final client accounting CSV to hosted QA.
 * QA classifies it again and posts only rows with a customer, an exact Sale Price,
 * and both dates. Does not create payments. Refuses unless YES + QA seed token.
 *
 *   PADOVA_ACCOUNTING_SHEET_QA=YES \
 *   PADOVA_DIRECTORY_SEED_TOKEN=... \
 *   npx tsx scripts/accounting-sheet-qa.ts
 */
import { readFileSync } from 'node:fs';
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

const response = await fetch('https://qa.padovatravel.com/api/accounting-sheet-qa', {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    'x-directory-seed-token': token,
  },
  body: JSON.stringify({ matrix }),
});
const text = await response.text();
process.stdout.write(`${response.status}\n${text}\n`);
if (!response.ok) process.exit(1);
