import assert from 'node:assert/strict';
import test from 'node:test';
import {
  draftListBookingSummary,
  draftListCostCents,
  draftListPaidCents,
  draftListSaleCents,
  draftListSourceChip,
  draftListStatusLabel,
} from '../src/lib/booking-list';

test('sheet draft sale_cents stay cents; blank sale stays unknown', () => {
  assert.equal(draftListSaleCents({ sale_cents: 125000 }), 125000);
  assert.equal(draftListSaleCents({ sale_cents: '125000' }), 125000);
  assert.equal(draftListSaleCents({ sale_cents: 0 }), 0);
  assert.equal(draftListSaleCents({ sale_cents: null, sale: null }), null);
  assert.equal(draftListSaleCents({ sale: '1,250.00' }), 125000);
});

test('sheet cost 0 is explicit; missing cost is unknown', () => {
  assert.equal(draftListCostCents({ cost: 0 }), 0);
  assert.equal(draftListCostCents({ cost: '44000' }), 44000);
  assert.equal(draftListCostCents({ cost: null }), null);
  assert.equal(draftListCostCents({}), null);
  assert.equal(draftListPaidCents({}), null);
});

test('Missing dates is the status pill; Email chip does not apply to sheet drafts', () => {
  assert.equal(
    draftListStatusLabel({ title: 'Missing dates · Ada', history_tag: 'Missing dates' }),
    'Missing dates',
  );
  assert.equal(draftListSourceChip(null), null);
  assert.equal(draftListSourceChip('email'), 'Email');
  assert.equal(draftListSourceChip('whatsapp'), 'WhatsApp');
  const row = draftListBookingSummary({
    title: 'Missing dates · Ada',
    route: 'JFK-TLV',
    confirmations: 'ABC123',
  });
  assert.equal(row.title, 'JFK-TLV');
  assert.equal(row.subline, 'ABC123');
});
