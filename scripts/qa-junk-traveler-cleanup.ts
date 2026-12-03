/**
 * Feedback #6 — list / archive junk travelers on QA.
 *
 * Dry-run (default):
 *   PADOVA_DIRECTORY_SEED_TOKEN=... npx tsx scripts/qa-junk-traveler-cleanup.ts
 *
 * Apply:
 *   PADOVA_JUNK_TRAVELER_CLEANUP_QA=YES \
 *   PADOVA_DIRECTORY_SEED_TOKEN=... \
 *   npx tsx scripts/qa-junk-traveler-cleanup.ts --apply
 */
const token = process.env.PADOVA_DIRECTORY_SEED_TOKEN?.trim();
if (!token) throw new Error('PADOVA_DIRECTORY_SEED_TOKEN missing');

const apply = process.argv.includes('--apply');
if (apply && process.env.PADOVA_JUNK_TRAVELER_CLEANUP_QA !== 'YES')
  throw new Error('Refusing apply without PADOVA_JUNK_TRAVELER_CLEANUP_QA=YES');

const response = await fetch('https://qa.padovatravel.com/api/qa-junk-traveler-cleanup', {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    'x-directory-seed-token': token,
  },
  body: JSON.stringify(
    apply
      ? { confirm: 'CLEAN_QA_JUNK_TRAVELERS', dryRun: false }
      : { dryRun: true },
  ),
});
const text = await response.text();
process.stdout.write(`${response.status}\n${text}\n`);
if (!response.ok) process.exit(1);
