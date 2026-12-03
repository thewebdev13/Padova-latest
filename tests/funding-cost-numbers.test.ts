import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  formatFundingCostRate,
  fundingCostNumberRows,
  fundingCostRateCentsPerPoint,
} from '../src/lib/funding-cost-numbers';

test('points rate = cost cents / points used; blank either side stays Unknown', () => {
  assert.equal(fundingCostRateCentsPerPoint(289_500, 193_000), 1.5);
  assert.equal(formatFundingCostRate(1.5), '1.5');
  assert.equal(fundingCostRateCentsPerPoint(null, 193_000), null);
  assert.equal(fundingCostRateCentsPerPoint(289_500, null), null);
  assert.equal(fundingCostRateCentsPerPoint(289_500, 0), null);
});

test('mock The numbers rows for points use — leftover basis never invented', () => {
  const rows = fundingCostNumberRows({
    kind: 'Points',
    asset_kind: 'Points',
    face_amount: 193_000,
    cost_cents: 289_500,
    unit: 'points',
    asset_balance: 7_000,
    asset_remaining_basis_cents: 10_500,
    asset_unit: 'points',
  });
  assert.deepEqual(
    rows.map((r) => r.label),
    [
      'Points used',
      'Rate (cents per point)',
      'Cost on this booking',
      'Left over, goes to stock',
    ],
  );
  assert.equal(rows[0].value, '193,000 points');
  assert.equal(rows[1].value, '1.5');
  assert.equal(rows[2].value, '$2,895.00');
  assert.match(rows[3].value, /7,000 points/);
  assert.match(rows[3].value, /\$105\.00/);

  const noBasis = fundingCostNumberRows({
    kind: 'Points',
    face_amount: 193_000,
    cost_cents: 289_500,
    unit: 'points',
    asset_balance: 7_000,
    asset_remaining_basis_cents: null,
    asset_unit: 'points',
  });
  assert.equal(noBasis.find((r) => r.label.startsWith('Left'))?.value, '7,000 points left in stock');

  assert.deepEqual(fundingCostNumberRows({ reversed: true, cost_cents: 100 }), []);

  const incomplete = fundingCostNumberRows({
    kind: 'Card',
    cost_cents: null,
    unit: 'money',
  });
  assert.equal(incomplete.find((r) => r.label === 'Cost on this booking')?.value, 'Incomplete');
});

test('money voucher The numbers: face used ≠ basis cost; remaining face + basis', () => {
  const rows = fundingCostNumberRows({
    kind: 'Voucher',
    face_amount: 50_000,
    cost_cents: 40_000,
    unit: 'money',
    asset_balance: 50_000,
    asset_remaining_basis_cents: 40_000,
    asset_unit: 'money',
  });
  assert.deepEqual(
    rows.map((r) => r.label),
    [
      'Face used on booking',
      'Cost (basis) on this booking',
      'Remaining face in stock',
      'Remaining basis in stock',
    ],
  );
  assert.equal(rows[0].value, '$500.00');
  assert.equal(rows[1].value, '$400.00');
  assert.equal(rows[2].value, '$500.00');
  assert.equal(rows[3].value, '$400.00');
});

test('Costs tab wires The numbers helper', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /fundingCostNumberRows/);
  assert.match(workspace, /The numbers/);
  assert.match(workspace, /booking-cost-numbers/);
});
