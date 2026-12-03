/**
 * Owner-authorized QA clear of prior 2026 accounting-sheet imports.
 *
 *   PADOVA_ACCOUNTING_SHEET_CLEAR_QA=YES \
 *   PADOVA_DIRECTORY_SEED_TOKEN=... \
 *   npx tsx scripts/accounting-sheet-clear-qa.ts
 */
if (process.env.PADOVA_ACCOUNTING_SHEET_CLEAR_QA !== 'YES')
  throw new Error('Refusing QA sheet clear without PADOVA_ACCOUNTING_SHEET_CLEAR_QA=YES');
const token = process.env.PADOVA_DIRECTORY_SEED_TOKEN?.trim();
if (!token) throw new Error('PADOVA_DIRECTORY_SEED_TOKEN missing');

const response = await fetch('https://qa.padovatravel.com/api/accounting-sheet-clear-qa', {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    'x-directory-seed-token': token,
  },
  body: JSON.stringify({ confirm: 'CLEAR_QA_ACCOUNTING_SHEET' }),
});
const text = await response.text();
process.stdout.write(`${response.status}\n${text}\n`);
if (!response.ok) process.exit(1);
