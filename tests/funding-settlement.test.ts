import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  fundingCostLineSettlement,
  fundingSettlementBadgeTone,
  fundingSettlementSummary,
  fundingSellerPayPaymentDefaults,
  fundingSellerPayRemainingCents,
  fundingSellerPayDetailItems,
} from '../src/lib/funding-settlement';

test('seller cost line Unpaid until obligation remaining is zero', () => {
  const unpaid = fundingCostLineSettlement({
    cost_cents: 50_000,
    seller_name: 'Outside Seller',
    effective_on: '2026-11-20',
    obligation_amount_cents: 50_000,
    obligation_remaining_cents: 50_000,
  });
  assert.equal(unpaid.status, 'Unpaid');
  assert.equal(unpaid.paid_on, null);
  assert.equal(unpaid.paid_to, 'Outside Seller');
  assert.equal(fundingSettlementSummary(unpaid), 'Unpaid · Outside Seller');
  assert.equal(fundingSettlementBadgeTone('Unpaid'), 'amber');

  const paid = fundingCostLineSettlement({
    cost_cents: 50_000,
    seller_name: 'Outside Seller',
    effective_on: '2026-11-20',
    obligation_amount_cents: 50_000,
    obligation_remaining_cents: 0,
    paid_on: '2026-11-21',
  });
  assert.equal(paid.status, 'Paid');
  assert.equal(paid.paid_on, '2026-11-21');
  assert.equal(fundingSettlementSummary(paid), 'Paid · 2026-11-21 · Outside Seller');
  assert.equal(fundingSettlementBadgeTone('Paid'), 'green');
});

test('inventory use counts as Paid on effective date — no invent', () => {
  const s = fundingCostLineSettlement({
    cost_cents: 12_000,
    asset_id: 'a1',
    inventory_use: true,
    effective_on: '2026-11-26',
  });
  assert.equal(s.status, 'Paid');
  assert.equal(s.paid_on, '2026-11-26');
  assert.equal(s.paid_to, 'Inventory');
});

test('unknown cost or reversed stays Incomplete ≠ invent Paid', () => {
  assert.equal(
    fundingCostLineSettlement({ cost_cents: null, seller_name: 'Sruly' }).status,
    'Incomplete',
  );
  assert.equal(
    fundingCostLineSettlement({
      cost_cents: 5000,
      reversed: true,
      seller_name: 'Sruly',
      obligation_remaining_cents: 0,
    }).status,
    'Incomplete',
  );
  assert.equal(
    fundingCostLineSettlement({
      cost_cents: 5000,
      seller_name: 'Sruly',
      obligation_amount_cents: 5000,
      // remaining unknown
    }).status,
    'Incomplete',
  );
});

test('mock Paying the seller seeds supplier payment without inventing $0', () => {
  const unpaid = fundingCostLineSettlement({
    cost_cents: 300_000,
    seller_name: 'Barry Newman',
    obligation_amount_cents: 300_000,
    obligation_remaining_cents: 300_000,
  });
  assert.deepEqual(
    fundingSellerPayPaymentDefaults({
      settlement: unpaid,
      seller_id: 'seller-1',
      booking_id: 'b1',
      obligation_remaining_cents: 300_000,
    }),
    {
      direction: 'supplier',
      party_id: 'seller-1',
      booking_id: 'b1',
      amount: '3000.00',
    },
  );
  assert.equal(fundingSellerPayRemainingCents(300_000), 300_000);
  assert.equal(fundingSellerPayRemainingCents(0), 0);
  assert.equal(fundingSellerPayRemainingCents(null), null);

  const paid = fundingCostLineSettlement({
    cost_cents: 300_000,
    seller_name: 'Barry Newman',
    obligation_remaining_cents: 0,
    paid_on: '2026-11-24',
  });
  assert.equal(
    fundingSellerPayPaymentDefaults({
      settlement: paid,
      seller_id: 'seller-1',
      booking_id: 'b1',
      obligation_remaining_cents: 0,
    }),
    null,
  );

  const incomplete = fundingCostLineSettlement({
    cost_cents: 5000,
    seller_name: 'Sruly',
    obligation_amount_cents: 5000,
  });
  assert.deepEqual(
    fundingSellerPayPaymentDefaults({
      settlement: incomplete,
      seller_id: 'seller-2',
      booking_id: 'b2',
      obligation_remaining_cents: null,
    }),
    {
      direction: 'supplier',
      party_id: 'seller-2',
      booking_id: 'b2',
    },
  );

  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /Paying the seller/);
  assert.match(workspace, /fundingSellerPayPaymentDefaults/);
  assert.match(workspace, /Pay seller/);
});

test('mock Paying the seller Amount · Date · How · Reference from evidence only', () => {
  const money = (c: number) => `$${(c / 100).toFixed(2)}`;
  const date = (d: string) => d;
  const unpaid = fundingCostLineSettlement({
    cost_cents: 300_000,
    seller_name: 'Barry Newman',
    obligation_remaining_cents: 300_000,
  });
  const unpaidRows = fundingSellerPayDetailItems({
    settlement: unpaid,
    obligation_remaining_cents: 300_000,
    paid_amount_cents: null,
    paid_method: null,
    paid_reference: null,
    formatMoney: money,
    formatDate: date,
  });
  assert.equal(unpaidRows.find((r) => r.id === 'amount')?.value, '$3000.00');
  assert.equal(unpaidRows.find((r) => r.id === 'date_paid')?.value, 'Not yet paid');
  assert.equal(unpaidRows.find((r) => r.id === 'how')?.value, '—');
  assert.equal(unpaidRows.find((r) => r.id === 'reference')?.value, '—');

  const paid = fundingCostLineSettlement({
    cost_cents: 300_000,
    seller_name: 'Barry Newman',
    obligation_remaining_cents: 0,
    paid_on: '2026-11-24',
  });
  const paidRows = fundingSellerPayDetailItems({
    settlement: paid,
    obligation_remaining_cents: 0,
    paid_amount_cents: 300_000,
    paid_method: 'Zelle',
    paid_reference: 'Z-9920',
    formatMoney: money,
    formatDate: date,
  });
  assert.equal(paidRows.find((r) => r.id === 'amount')?.value, '$3000.00');
  assert.equal(paidRows.find((r) => r.id === 'date_paid')?.value, '2026-11-24');
  assert.equal(paidRows.find((r) => r.id === 'how')?.value, 'Zelle');
  assert.equal(paidRows.find((r) => r.id === 'reference')?.value, 'Z-9920');

  const incompleteRows = fundingSellerPayDetailItems({
    settlement: fundingCostLineSettlement({
      cost_cents: 5000,
      seller_name: 'Sruly',
      obligation_amount_cents: 5000,
    }),
    obligation_remaining_cents: null,
    formatMoney: money,
    formatDate: date,
  });
  assert.equal(incompleteRows.find((r) => r.id === 'amount')?.incomplete, true);

  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /fundingSellerPayDetailItems/);
  assert.match(workspace, /paid_amount_cents/);
});
