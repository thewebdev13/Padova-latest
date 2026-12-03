import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bookingMoneySumItems } from '../src/lib/booking-money-sum';

test('money strip: Incomplete sale/cost/profit ≠ invent $0; Paid when balance cleared', () => {
  const incomplete = bookingMoneySumItems({
    sale: null,
    paid: 100000,
    funding_cost: 200000,
    customer_balance: 50000,
    sale_known: false,
    cost_incomplete: true,
    profit_cents: null,
    expected_profit_cents: null,
    profit_incomplete: true,
    profit_incomplete_label: 'Cost incomplete',
    canSale: true,
    canCosts: true,
    canProfit: true,
  });
  assert.equal(incomplete.find((i) => i.id === 'sale')?.display, 'Incomplete');
  assert.equal(incomplete.find((i) => i.id === 'cost')?.display, 'Incomplete');
  // Strip shows plain Incomplete — no Confirmed/Expected essay wall.
  assert.equal(incomplete.find((i) => i.id === 'profit')?.display, 'Incomplete');
  assert.equal(incomplete.find((i) => i.id === 'profit')?.label, 'Profit');
  assert.equal(
    incomplete.some((i) => i.id === 'profit_confirmed' || i.id === 'profit_expected'),
    false,
  );
  assert.equal(incomplete.find((i) => i.id === 'balance')?.tone, 'warn');

  const paid = bookingMoneySumItems({
    sale: 340000,
    paid: 340000,
    funding_cost: 289500,
    customer_balance: 0,
    sale_known: true,
    cost_incomplete: false,
    profit_cents: 50500,
    expected_profit_cents: 70500,
    profit_incomplete: false,
    canSale: true,
    canCosts: true,
    canProfit: true,
  });
  assert.equal(paid.find((i) => i.id === 'sale')?.cents, 340000);
  assert.equal(paid.find((i) => i.id === 'profit')?.cents, 50500);
  assert.equal(paid.find((i) => i.id === 'profit')?.label, 'Profit');
  assert.equal(paid.find((i) => i.id === 'profit')?.tone, 'ok');

  const loss = bookingMoneySumItems({
    sale: 100000,
    paid: 100000,
    funding_cost: 200000,
    customer_balance: 0,
    sale_known: true,
    cost_incomplete: false,
    profit_cents: -100000,
    profit_incomplete: false,
    canSale: true,
    canCosts: true,
    canProfit: true,
  });
  assert.equal(loss.find((i) => i.id === 'profit')?.cents, -100000);
  assert.equal(loss.find((i) => i.id === 'profit')?.tone, 'loss');
  assert.equal(paid.find((i) => i.id === 'balance')?.display, 'Paid');
  assert.equal(paid.find((i) => i.id === 'balance')?.tone, 'ok');
  assert.deepEqual(
    paid.map((i) => i.id),
    ['sale', 'paid', 'cost', 'profit', 'balance'],
  );
});

test('money strip hides sale/cost/profit without permission', () => {
  const items = bookingMoneySumItems({
    sale: 1,
    paid: 1,
    funding_cost: 1,
    customer_balance: 0,
    canSale: false,
    canCosts: false,
    canProfit: false,
  });
  assert.deepEqual(items, []);
});

test('booking page wires Sale/Paid/Cost/Profit/Balance strip (not Confirmed/Expected)', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /bookingMoneySumItems/);
  assert.match(workspace, /booking-money-sum/);
  assert.match(workspace, /Sale Paid Cost Profit Balance/);
  assert.doesNotMatch(workspace, /Confirmed and Expected profit/);
  assert.doesNotMatch(workspace, /booking-sheet-glance/);
});
