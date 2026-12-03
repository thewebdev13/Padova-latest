/**
 * Attach final PM Cap1 CSV evidence onto QA bookings matched by PNR/Cap1 ref.
 * Does not create payments or Cap1 credit assets.
 *
 *   PADOVA_ACCOUNTING_SHEET_QA=YES \
 *   PADOVA_DIRECTORY_SEED_TOKEN=... \
 *   npx tsx scripts/pm-accounting-sheet-qa.ts
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  FINAL_PM_ACCOUNTING_CSV_RELATIVE,
  isPmHeader,
  parsePmAccountingCsv,
} from '../src/lib/history-pm-sheet';

if (process.env.PADOVA_ACCOUNTING_SHEET_QA !== 'YES')
  throw new Error('Refusing QA PM upload without PADOVA_ACCOUNTING_SHEET_QA=YES');
const token = process.env.PADOVA_DIRECTORY_SEED_TOKEN?.trim();
if (!token) throw new Error('PADOVA_DIRECTORY_SEED_TOKEN missing');

const source = path.resolve(process.argv[2] ?? FINAL_PM_ACCOUNTING_CSV_RELATIVE);
const matrix = parsePmAccountingCsv(readFileSync(source, 'utf8'));
if (!isPmHeader(matrix[0])) throw new Error('Expected PM header PRICE GIVEN TO CLIENT');

const response = await fetch('https://qa.padovatravel.com/api/pm-accounting-sheet-qa', {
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
