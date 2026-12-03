import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  attentionIsMoneyCritical,
  attentionMoneyCount,
  filterAttentionByScope,
} from '../src/lib/attention-scope';

test('Plan QA #8: money-critical kinds vs soft ops; All keeps soft', () => {
  assert.equal(attentionIsMoneyCritical('Customer balance'), true);
  assert.equal(attentionIsMoneyCritical('Missing sale price'), true);
  assert.equal(attentionIsMoneyCritical('Commission'), true);
  assert.equal(attentionIsMoneyCritical('Refund'), true);
  assert.equal(attentionIsMoneyCritical('Traveler missing'), false);
  assert.equal(attentionIsMoneyCritical('Booking method'), false);
  assert.equal(attentionIsMoneyCritical('Missing end date'), false);
  assert.equal(attentionIsMoneyCritical('Held PNR deadline'), false);
  assert.equal(attentionIsMoneyCritical(null), false);

  const rows = [
    { key: '1', kind: 'Customer balance' },
    { key: '2', kind: 'Traveler missing' },
    { key: '3', kind: 'Missing sale price' },
    { key: '4', kind: 'Booking method' },
  ];
  assert.equal(attentionMoneyCount(rows), 2);
  assert.deepEqual(
    filterAttentionByScope(rows, 'money').map((r) => r.key),
    ['1', '3'],
  );
  assert.equal(filterAttentionByScope(rows, 'all').length, 4);
});

test('Needs attention UI defaults Money scope; soft under All', () => {
  const component = readFileSync(
    join(process.cwd(), 'src/components/operational-views.tsx'),
    'utf8',
  );
  assert.match(component, /filterAttentionByScope/);
  assert.match(component, /attentionScope/);
  assert.match(component, /useState<AttentionScope>\('money'\)/);
  assert.match(component, /Attention scope/);
  assert.match(component, /Soft follow-ups \(traveler, dates, method\) are under All/);

  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /attentionMoneyBadge/);
  assert.match(workspace, /setAttentionScope/);
  assert.match(workspace, /filterAttentionByScope\(attentionAll, attentionScope\)/);
  assert.match(workspace, /attention: attentionMoney/);
});
