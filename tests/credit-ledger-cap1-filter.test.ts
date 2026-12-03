import assert from 'node:assert/strict';
import test from 'node:test';
import {
  filterCap1ProfileBalanceRows,
  listCap1ProfileBalances,
  type Cap1ProfileBalanceRow,
} from '../src/lib/credit-ledger';

test('Cap1 profile rows sort positive → Incomplete → zero; hideKnownZeros keeps Incomplete', () => {
  const rows: Cap1ProfileBalanceRow[] = [
    {
      profile_id: 'z',
      name: 'Zero',
      provider: null,
      status: 'Active',
      balance_cents: 0,
      incomplete: false,
      credit_count: 0,
    },
    {
      profile_id: 'p',
      name: 'Positive',
      provider: null,
      status: 'Active',
      balance_cents: 5000,
      incomplete: false,
      credit_count: 1,
    },
    {
      profile_id: 'i',
      name: 'Incomplete',
      provider: null,
      status: 'Active',
      balance_cents: null,
      incomplete: true,
      credit_count: 1,
    },
  ];
  const sorted = listCap1ProfileBalances(
    [
      { id: 'p', name: 'Positive', status: 'Active' },
      { id: 'i', name: 'Incomplete', status: 'Active' },
      { id: 'z', name: 'Zero', status: 'Active' },
    ],
    [
      { profile_id: 'p', asset_id: 'a1' },
      { profile_id: 'i', asset_id: 'a2' },
    ],
    [
      { id: 'a1', kind: 'Capital One credit', balance: 5000 },
      { id: 'a2', kind: 'Capital One credit', balance: null },
    ],
  );
  assert.equal(sorted[0]?.profile_id, 'p');
  assert.ok(sorted.some((r) => r.balance_cents == null));
  const visible = filterCap1ProfileBalanceRows(rows, { hideKnownZeros: true });
  assert.equal(visible.length, 2);
  assert.ok(visible.every((r) => r.balance_cents !== 0));
  assert.ok(visible.some((r) => r.balance_cents == null));
});
