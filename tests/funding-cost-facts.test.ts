import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dateLabel } from '../src/lib/display-date';
import {
  fundingCostCardTitle,
  fundingCostFactItems,
} from '../src/lib/funding-cost-facts';

test('mock Cost N · kind title', () => {
  assert.equal(fundingCostCardTitle(0, 'Bought points'), 'Cost 1 · Bought points');
  assert.equal(fundingCostCardTitle(2, ''), 'Cost 3 · Other');
});

test('Kind · Date bought · Seller · Program — blank Incomplete ≠ invent', () => {
  const full = fundingCostFactItems({
    kind_label: 'Bought points',
    effective_on: '2026-11-20',
    seller_name: 'Barry Newman',
    program: 'Delta SkyMiles',
    formatDate: dateLabel,
  });
  assert.deepEqual(
    full.map((i) => [i.id, i.value, !!i.incomplete]),
    [
      ['kind', 'Bought points', false],
      ['date_bought', dateLabel('2026-11-20'), false],
      ['seller', 'Barry Newman', false],
      ['program', 'Delta SkyMiles', false],
    ],
  );

  const blank = fundingCostFactItems({
    kind_label: null,
    effective_on: null,
    seller_name: null,
    program: null,
    formatDate: dateLabel,
  });
  assert.equal(blank.find((i) => i.id === 'kind')?.value, 'Other');
  assert.equal(blank.find((i) => i.id === 'date_bought')?.incomplete, true);
  assert.equal(blank.find((i) => i.id === 'seller')?.value, 'Incomplete');
  assert.equal(blank.find((i) => i.id === 'program')?.incomplete, true);

  const stock = fundingCostFactItems({
    kind_label: 'Points batch used',
    effective_on: '2026-11-26',
    seller_name: null,
    program: 'United batch',
    inventory_use: true,
    formatDate: dateLabel,
  });
  assert.equal(stock.find((i) => i.id === 'seller')?.value, 'My stock');
  assert.equal(stock.find((i) => i.id === 'seller')?.incomplete, false);
});

test('Costs tab wires cost facts strip', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /fundingCostFactItems/);
  assert.match(workspace, /fundingCostCardTitle/);
  assert.match(workspace, /booking-cost-facts/);
  assert.match(workspace, /On this booking/);
  const lib = readFileSync(join(process.cwd(), 'src/lib/funding-cost-facts.ts'), 'utf8');
  assert.match(lib, /Program or account/);
});
