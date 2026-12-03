import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bookingMoneySumItems } from '../src/lib/booking-money-sum';

/** U01 — mock Simple structure after hybrid kill */
test('U01 mock Simple: paste travelers, money/dates/confirm rows, no Legal name', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(entry, /booking-mock-traveler-paste/);
  assert.match(entry, /booking-mock-people-row/);
  assert.match(entry, /booking-mock-money-row/);
  assert.match(entry, /booking-mock-dates-row/);
  assert.match(entry, /booking-mock-confirm-row/);
  assert.match(css, /\.booking-mock-people-row/);
  assert.match(css, /\.booking-mock-money-row/);
  const peopleAt = entry.indexOf('booking-mock-people-row');
  assert.ok(peopleAt > 0);
  const mockBranch = entry.slice(peopleAt, peopleAt + 12000);
  assert.doesNotMatch(entry, /placeholder="Legal name"/);
  assert.doesNotMatch(entry, /traveler-add-row/);
  assert.doesNotMatch(mockBranch, /Legal name/);
});

/** U05 — staff without sale/cost see Incomplete / — not invented $0 */
test('U05 money strip hides sale/cost/profit without permission (Incomplete ≠ $0)', () => {
  const items = bookingMoneySumItems({
    sale: 10000,
    paid: 5000,
    funding_cost: 8000,
    customer_balance: 5000,
    canSale: false,
    canCosts: false,
    canProfit: false,
  });
  assert.ok(
    !items.some(
      (i) => i.id === 'sale' || i.id === 'cost' || i.id === 'profit',
    ),
  );
  const withSale = bookingMoneySumItems({
    sale: null,
    paid: null,
    funding_cost: null,
    customer_balance: null,
    sale_known: false,
    cost_incomplete: true,
    canSale: true,
    canCosts: true,
    canProfit: true,
    profit_incomplete: true,
  });
  const sale = withSale.find((i) => i.id === 'sale');
  const cost = withSale.find((i) => i.id === 'cost');
  const profit = withSale.find((i) => i.id === 'profit');
  assert.equal(sale?.display, 'Incomplete');
  assert.equal(cost?.display, 'Incomplete');
  assert.equal(profit?.display, 'Incomplete');
  assert.ok(sale?.cents == null);
  assert.ok(cost?.cents == null);
});

test('U01 list + MCI + booking page shells stay wired', () => {
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const mci = readFileSync(join(process.cwd(), 'src/components/money-came-in.tsx'), 'utf8');
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(ws, /booking-list-seg/);
  assert.match(ws, /booking-list-more-filters/);
  assert.match(ws, /title="Payments & allocations"|page === 'Payments'/);
  assert.match(ws, /BookingPaymentsPanel/);
  const paymentsPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-payments-panel.tsx'),
    'utf8',
  );
  assert.match(paymentsPanel, /booking-payments-table/);
  assert.match(mci, /money-came-in-fields/);
  assert.match(css, /\.booking-list-seg\.on/);
  assert.match(css, /\.money-came-in-fields/);
});
