import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  normalizeQaIssueStatus,
  QA_ISSUE_STATUSES,
} from '../src/lib/qa-issue-status';

test('QA issue status defaults Open; known statuses preserved', () => {
  assert.equal(normalizeQaIssueStatus(null), 'Open');
  assert.equal(normalizeQaIssueStatus(''), 'Open');
  assert.equal(normalizeQaIssueStatus('bogus'), 'Open');
  assert.equal(normalizeQaIssueStatus('Fixed'), 'Fixed');
  assert.equal(normalizeQaIssueStatus("Won't fix"), "Won't fix");
  assert.deepEqual([...QA_ISSUE_STATUSES], ['Open', 'Looking', 'Fixed', "Won't fix"]);
});

test('Report a problem UI + API expose issue status (Owner PATCH)', () => {
  const ui = readFileSync(join(process.cwd(), 'src/components/qa-reports.tsx'), 'utf8');
  assert.match(ui, /QA_ISSUE_STATUSES/);
  assert.match(ui, /Issue status filter/);
  assert.match(ui, /method: 'PATCH'/);
  assert.match(ui, /Status for issue/);

  const api = readFileSync(join(process.cwd(), 'src/app/api/qa/issues/route.ts'), 'utf8');
  assert.match(api, /updateQAIssueStatus/);
  assert.match(api, /export async function PATCH/);

  const qa = readFileSync(join(process.cwd(), 'src/lib/qa.ts'), 'utf8');
  assert.match(qa, /updateQAIssueStatus/);
  assert.match(qa, /Only the Owner can set issue status/);
  assert.match(qa, /ensureQaIssueStatusColumn/);
});

test('Simple How paid Other shows New method field', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(
    entry,
    /How paid[\s\S]*PAYMENT_METHOD_OTHER[\s\S]*New How paid method[\s\S]*Reference \(optional\)/,
  );
});
