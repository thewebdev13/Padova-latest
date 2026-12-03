import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test('Vouchers tab matches mock shell: table + Add; Voucherize secondary', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const start = workspace.indexOf("bookingDetailTab === 'vouchers' ? (");
  assert.ok(start > 0);
  const next = workspace.indexOf('bookingDetailTab ===', start + 1);
  const chunk = workspace.slice(start, next > 0 ? next : start + 8000);
  assert.doesNotMatch(chunk, /title="Vouchers and credits"/);
  assert.match(chunk, /\+ Voucher or credit/);
  assert.match(chunk, /booking-vouchers-table/);
  assert.match(chunk, /Face value/);
  assert.match(chunk, /Cost to me/);
  assert.match(chunk, /Voucherize/);
  assert.match(chunk, /booking-tab-plan-more/);
  assert.doesNotMatch(chunk, /Linked inventory purchases/);
  assert.doesNotMatch(chunk, /Points rewards & transfers/);
  assert.doesNotMatch(chunk, /expected-event-card/);
  assert.doesNotMatch(chunk, /assetAcquisitions/);
});

test('Vouchers / Costs booking chrome drops inventory + source-balance overviews', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.doesNotMatch(workspace, /Linked inventory purchases/);
  assert.doesNotMatch(workspace, /Points rewards & transfers/);
  assert.doesNotMatch(workspace, /Source payments & balances/);
});
