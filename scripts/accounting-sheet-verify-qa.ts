/**
 * Read-only QA sheet sale coverage check.
 *
 *   PADOVA_DIRECTORY_SEED_TOKEN=... npx tsx scripts/accounting-sheet-verify-qa.ts
 */
const token = process.env.PADOVA_DIRECTORY_SEED_TOKEN?.trim();
if (!token) throw new Error('PADOVA_DIRECTORY_SEED_TOKEN missing');

const response = await fetch('https://qa.padovatravel.com/api/accounting-sheet-verify-qa', {
  headers: { 'x-directory-seed-token': token },
});
const text = await response.text();
process.stdout.write(`${response.status}\n${text}\n`);
if (!response.ok) process.exit(1);
const body = JSON.parse(text) as { pass?: boolean };
if (!body.pass) process.exit(2);
