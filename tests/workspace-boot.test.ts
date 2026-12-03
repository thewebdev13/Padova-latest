import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  WORKSPACE_BOOT_STAGES,
  workspaceBootDetail,
  workspaceBootStageIndex,
  workspaceBootStatus,
} from '../src/lib/workspace-boot';

test('boot statuses never say Please wait', () => {
  for (const phase of ['signing_in', 'coverage', 'bookings', 'ready', 'error'] as const) {
    const status = workspaceBootStatus(phase);
    assert.ok(status.length > 0);
    assert.equal(/please wait/i.test(status), false);
    assert.equal(/please wait/i.test(workspaceBootDetail(phase)), false);
  }
  assert.equal(workspaceBootStatus('signing_in'), 'Signing in…');
  assert.equal(workspaceBootStatus('coverage'), 'Loading All-time totals…');
  assert.equal(workspaceBootStatus('bookings'), 'Loading bookings…');
});

test('stage index advances through Prompt 5 phases', () => {
  assert.equal(WORKSPACE_BOOT_STAGES.length, 3);
  assert.equal(workspaceBootStageIndex('signing_in'), 0);
  assert.equal(workspaceBootStageIndex('coverage'), 1);
  assert.equal(workspaceBootStageIndex('bookings'), 2);
  assert.equal(workspaceBootStageIndex('ready'), 2);
  assert.equal(workspaceBootStageIndex('error', 'coverage'), 1);
});
