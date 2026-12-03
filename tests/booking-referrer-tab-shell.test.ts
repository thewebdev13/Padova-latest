import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test('Referrer tab matches mock shell: inline name · share · amount', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const start = workspace.indexOf("bookingDetailTab === 'referrer' ? (");
  assert.ok(start > 0);
  const next = workspace.indexOf('bookingDetailTab ===', start + 1);
  const chunk = workspace.slice(start, next > 0 ? next : start + 8000);
  assert.doesNotMatch(chunk, /title="Referrer"/);
  assert.match(chunk, /booking-referrer-fields/);
  assert.match(chunk, /Share of profit/);
  assert.match(chunk, /Shown in the referrer/);
  assert.match(chunk, /Off by default/);
  assert.match(chunk, /booking-tab-plan-more/);
});
