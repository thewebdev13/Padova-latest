import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  bulkImportKindLabel,
  collapseAuditEvents,
  isBulkImportAuditKind,
} from '../src/lib/activity-collapse';
import { summarizeActivity } from '../src/lib/activity-summary';
import type { Actor } from '../src/lib/permissions';

const owner = {
  id: 'owner',
  role: 'OWNER',
  permissions: ['view_sale_price'],
} as Actor;

test('isBulkImportAuditKind recognizes sheet attach noise', () => {
  assert.equal(isBulkImportAuditKind('attach_historical_source'), true);
  assert.equal(isBulkImportAuditKind('import_accounting_sheet'), true);
  assert.equal(isBulkImportAuditKind('payment'), false);
  assert.equal(bulkImportKindLabel('attach_historical_source'), 'sheet evidence attaches');
});

test('collapseAuditEvents groups consecutive bulk attaches; leaves other kinds alone', () => {
  const events = [
    { id: '1', kind: 'attach_historical_source', created_at: '2026-11-30T10:00:00Z' },
    { id: '2', kind: 'attach_historical_source', created_at: '2026-11-30T09:59:00Z' },
    { id: '3', kind: 'attach_historical_source', created_at: '2026-11-30T09:58:00Z' },
    { id: '4', kind: 'payment', created_at: '2026-11-30T09:00:00Z', summary: 'Paid' },
    { id: '5', kind: 'attach_historical_source', created_at: '2026-11-29T08:00:00Z' },
  ];
  const collapsed = collapseAuditEvents(events);
  assert.equal(collapsed.length, 3);
  assert.equal(collapsed[0]?.type, 'group');
  if (collapsed[0]?.type === 'group') {
    assert.equal(collapsed[0].count, 3);
    assert.match(collapsed[0].label, /3×/);
  }
  assert.equal(collapsed[1]?.type, 'single');
  assert.equal(collapsed[2]?.type, 'single');

  const expanded = collapseAuditEvents(events, { collapseBulk: false });
  assert.equal(expanded.length, 5);
  assert.ok(expanded.every((r) => r.type === 'single'));
});

test('attach_historical_source gets a human summary (not raw kind dump)', () => {
  const row = summarizeActivity(
    {
      kind: 'attach_historical_source',
      actor_name: 'Owner',
      after_value: { input: { booking_id: 'b1', source_label: 'PM accounting' } },
    },
    owner,
    [{ id: 'b1', code: 'PDV-9' }],
  );
  assert.match(String(row.summary), /attached PM accounting evidence against PDV-9/);
});

test('workspace Activity uses collapse + denser rows; Accounting paginates movements', () => {
  const src = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(src, /collapseAuditEvents/);
  assert.match(src, /activityCollapseBulk/);
  assert.match(src, /accountingMovementsPage/);
  assert.match(src, /settingsCatalogTab/);
  assert.match(src, /Programs, instruments/);
  const users = readFileSync(join(process.cwd(), 'src/components/user-administration.tsx'), 'utf8');
  assert.match(users, /ListSkeleton/);
  assert.doesNotMatch(users, /Loading accounts…/);
  const partnerships = readFileSync(
    join(process.cwd(), 'src/components/partnerships/workspace.tsx'),
    'utf8',
  );
  assert.match(partnerships, /PRIMARY_VIEW_KEYS/);
  assert.match(partnerships, /Work queue is clear/);
});
