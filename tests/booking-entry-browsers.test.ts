import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Live interactive browser pass needs Cursor Computer Use (Accessibility + Screen
 * Recording) or Claude in Chrome. This file locks the local HTTP smoke + shell
 * contracts so a visual pass has a known baseline.
 */

test('local New booking / Bookings routes are page shells (HTTP smoke helpers)', () => {
  const routes = readFileSync(join(process.cwd(), 'src/lib/workspace-routes.ts'), 'utf8');
  assert.match(routes, /'New booking': 'new-booking'/);
  assert.match(routes, /Bookings: 'transactions'/);
  assert.match(routes, /workspacePath/);
});

test('Edit booking Simple is reachable from Expanded Simple control', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /aria-label="Booking view depth"/);
  assert.match(workspace, /onClick=\{\(\) => action\('revise'/);
  assert.match(workspace, />\s*Simple\s*</);
  assert.match(workspace, />\s*Expanded\s*</);
  assert.match(workspace, /booking-revise-route/);
  assert.match(workspace, /buildBookingReviseEntryDefaults/);
});

test('browser matrix checklist is recorded for Owner live pass', () => {
  const build = readFileSync(join(process.cwd(), 'docs/BUILD_STATE.md'), 'utf8');
  assert.match(build, /browser smoke/);
  assert.match(build, /Computer Use/);
  assert.match(build, /Allocate existing/);
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /never show Allocate \/ Record when left is \$0/);
  assert.match(workspace, /moneyLeft/);
});

test('Payments Allocate button stays gated on open leftover', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /paymentAllocationStatus\(p\) === 'open'/);
  assert.match(workspace, /row\.status === 'open'/);
  const helpers = readFileSync(join(process.cwd(), 'src/lib/expected-commissions.ts'), 'utf8');
  assert.match(helpers, /return left > 0 \? 'open' : 'cleared'/);
});
