import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inlinePartyCreateDefaults } from '../src/lib/inline-party-defaults';

test('authorize payer Add new seeds payer role', () => {
  const d = inlinePartyCreateDefaults({
    fieldKey: 'party_id',
    commandKind: 'authorize_payer',
  });
  assert.equal(d.kind, 'person');
  assert.deepEqual(d.roles, ['payer']);
});

test('referrer Add new seeds referrer role', () => {
  const d = inlinePartyCreateDefaults({
    fieldKey: 'referrer_id',
    commandKind: 'referral',
  });
  assert.equal(d.kind, 'person');
  assert.deepEqual(d.roles, ['referrer']);
});

test('customer payment Add new seeds customer + payer', () => {
  const d = inlinePartyCreateDefaults({
    fieldKey: 'party_id',
    commandKind: 'payment',
    paymentDirection: 'customer',
  });
  assert.equal(d.kind, 'person');
  assert.deepEqual(d.roles, ['customer', 'payer']);
});

test('commission payer field seeds commission_payer company; supplier id stays supplier', () => {
  assert.deepEqual(
    inlinePartyCreateDefaults({ fieldKey: 'payer_id', commandKind: 'commission' }),
    { kind: 'company', roles: ['commission_payer'] },
  );
  assert.deepEqual(
    inlinePartyCreateDefaults({ fieldKey: 'referrer_id', commandKind: 'commission' }),
    { kind: 'person', roles: ['referrer'] },
  );
  assert.deepEqual(
    inlinePartyCreateDefaults({ fieldKey: 'supplier_id', commandKind: 'booking' }),
    { kind: 'supplier', roles: ['supplier'] },
  );
});

test('commission Add new payer/referrer stays in-form (no window.prompt)', () => {
  const src = readFileSync(
    join(process.cwd(), 'src/components/commission-bundle-form.tsx'),
    'utf8',
  );
  assert.doesNotMatch(src, /window\.prompt\(/);
  assert.match(src, /inlinePartyCreateDefaults/);
  assert.match(src, /commission-inline-create/);
  assert.match(src, /openInlineCreate\('payer'/);
  assert.match(src, /openInlineCreate\('referrer'\)/);
});
