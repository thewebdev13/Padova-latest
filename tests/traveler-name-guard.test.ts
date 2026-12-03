import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  isJunkTravelerCleanupCandidate,
  isKnownQaJunkTravelerName,
  looksLikePersonName,
  oddTravelerNameMessage,
} from '../src/lib/traveler-name-guard';

test('looksLikePersonName accepts normal people names', () => {
  assert.equal(looksLikePersonName('Ada Lovelace'), true);
  assert.equal(looksLikePersonName("Zoë O'Brien-Ünal"), true);
  assert.equal(looksLikePersonName('Test Newperson'), true);
});

test('looksLikePersonName rejects money / digits / phone-like junk', () => {
  assert.equal(looksLikePersonName('$189.49'), false);
  assert.equal(looksLikePersonName('1'), false);
  assert.equal(looksLikePersonName('2'), false);
  assert.equal(looksLikePersonName('3'), false);
  assert.equal(looksLikePersonName('366'), false);
  assert.equal(looksLikePersonName('335.27'), false);
  assert.equal(
    looksLikePersonName('335.27 337.50 341.70 583.35 536.94 589.19 858.65 544.5 850.35 4'),
    false,
  );
  assert.equal(looksLikePersonName('481.91 1'), false);
  assert.equal(looksLikePersonName('347-234-5839'), false);
});

test('known QA junk names from Feedback #6', () => {
  assert.equal(isKnownQaJunkTravelerName('Test Newperson'), true);
  assert.equal(isKnownQaJunkTravelerName('test p'), true);
  assert.equal(isJunkTravelerCleanupCandidate('$189.49'), true);
  assert.equal(isJunkTravelerCleanupCandidate('Ada Lovelace'), false);
  // Phone glued to a real-looking name is not auto-deleted.
  assert.equal(isJunkTravelerCleanupCandidate('Jin Loong +1 (213) 278-7561'), false);
  assert.match(oddTravelerNameMessage('335.27'), /doesn't look like a name/);
});

test('booking entry defers new travelers and shows odd/duplicate prompts', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /requestPendingTraveler/);
  assert.match(entry, /looksLikePersonName/);
  assert.match(entry, /Add anyway/);
  assert.match(entry, /Use existing/);
  assert.match(entry, /Add new anyway/);
  assert.match(entry, /skipDuplicateOffer/);
  assert.match(entry, /PDF #6: pending chip only/);
  assert.match(entry, /pageMode\) \{\s*pendingNames\.push/);
});
