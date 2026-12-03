import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  hydrateWorkspaceSnapshot,
  prepareSnapshotForWire,
  slimListItinerary,
  slimPaymentForSnapshot,
  SNAPSHOT_DERIVED_VIEW_KEYS,
  SNAPSHOT_DEFERRED_KEYS,
  emptyDeferredSnapshotFields,
  emptyCoverageListFields,
  pageNeedsDeferredSnapshot,
} from '../src/lib/snapshot-wire';

test('slimListItinerary keeps money flags and drops historical evidence blobs', () => {
  const slim = slimListItinerary({
    sale_known: true,
    recorded_cost_cents: 192100,
    historical_sources: [{ huge: 'x'.repeat(1000) }],
    notes: 'very long note',
    operational_entry: {
      how_booked: 'Amex FHR',
      components: [
        {
          id: 'c1',
          product: 'Hotel',
          status: 'Booked',
          cost: 100,
          paid: 50,
          secret_blob: 'drop-me',
        },
      ],
    },
    price_match_history: [{ id: 'pm1' }],
  });
  assert.equal(slim?.sale_known, true);
  assert.equal(slim?.recorded_cost_cents, 192100);
  assert.equal(slim?.operational_entry?.how_booked, 'Amex FHR');
  // Components + price_match stay on booking detail / deferred — not boot list.
  assert.equal(slim?.operational_entry?.components, undefined);
  assert.equal(slim?.price_match_history, undefined);
  assert.equal(slim?.historical_sources, undefined);
  assert.equal(slim?.notes, undefined);
});

test('prepareSnapshotForWire omits derived ops views and hydrates them back', () => {
  const actor = {
    id: 'a1',
    name: 'Owner',
    role: 'OWNER',
    permissions: [
      'operations',
      'view_sale_price',
      'view_supplier_cost',
      'view_commissions',
      'view_refunds',
    ],
  };
  const wire = prepareSnapshotForWire({
    actor,
    today: '2026-11-30',
    attention: [{ key: 'k1', title: 'T', kind: 'Missing sale price', booking_id: 'b1' }],
    bookings: [
      {
        id: 'b1',
        code: 'QA-1',
        summary: 'Stay',
        customer: 'Pat',
        customer_balance: 100,
        recorded_supplier_balance: 50,
        cost_incomplete: false,
        supplier_cost_incomplete: true,
        itinerary: { sale_known: false, historical_sources: [1], notes: 'x' },
        search_notes: 'abc',
      },
    ],
    parties: [
      {
        id: 'p1',
        kind: 'Person',
        name: 'Pat',
        email: 'p@x',
        phone: null,
        roles: [],
        details: { big: true },
        archived_at: null,
        created_at: '2026-01-01',
      },
    ],
    travelerLinks: [{ booking_id: 'b1', person_id: 'p1', status: 'Active', extra: 1 }],
    sales: [],
    assets: [],
    commissions: [],
    referrals: [],
    refunds: [],
    expectedEvents: [],
    operationalViews: {
      'Needs Attention': [{ id: 'dup' }],
      'Customer Owes': [{ id: 'dup2' }],
      'Missing Cost': [{ id: 'dup3' }],
      'Padova Owes Sellers': [{ id: 'dup4' }],
      'Pending Refunds': [],
    },
  });
  for (const key of SNAPSHOT_DERIVED_VIEW_KEYS) {
    assert.equal((wire.operationalViews as any)[key], undefined);
  }
  assert.equal(wire.snapshot_wire, 'slim-v4');
  assert.equal((wire.bookings as any)[0].itinerary.historical_sources, undefined);
  assert.equal((wire.bookings as any)[0].commission_payables, undefined);
  assert.equal((wire.bookings as any)[0].document_status, undefined);
  assert.equal((wire.parties as any)[0].details, undefined);
  assert.equal((wire.parties as any)[0].created_at, undefined);
  // Empty deferred inventories omitted from wire.
  assert.equal(wire.assets, undefined);
  assert.equal(wire.movements, undefined);

  const hydrated = hydrateWorkspaceSnapshot(wire);
  assert.deepEqual(hydrated.assets, []);
  assert.deepEqual(hydrated.movements, []);
  assert.equal((hydrated.operationalViews as any)['Needs Attention'].length, 1);
  assert.equal((hydrated.operationalViews as any)['Needs Attention'][0].id, 'k1');
  assert.equal((hydrated.operationalViews as any)['Customer Owes'].length, 1);
  assert.equal((hydrated.operationalViews as any)['Customer Owes'][0].amount, 100);
  assert.equal((hydrated.operationalViews as any)['Missing Cost'].length, 1);
  assert.equal((hydrated.operationalViews as any)['Padova Owes Sellers'].length, 1);
  assert.ok(Array.isArray((hydrated.operationalViews as any)['Pending Refunds']));
  assert.ok(Array.isArray((hydrated.operationalViews as any)['Pending Credits']));
});

test('deferred snapshot keys have empty defaults for critical paint', () => {
  const empty = emptyDeferredSnapshotFields();
  for (const key of SNAPSHOT_DEFERRED_KEYS) {
    assert.deepEqual(empty[key], []);
  }
  assert.ok(SNAPSHOT_DEFERRED_KEYS.includes('referralOrganizations'));
  assert.ok(SNAPSHOT_DEFERRED_KEYS.includes('assets'));
  assert.ok(SNAPSHOT_DEFERRED_KEYS.includes('commissions'));
  assert.ok(SNAPSHOT_DEFERRED_KEYS.includes('instruments'));
});

test('coverage shell empties include bookings and deferred keys', () => {
  const empty = emptyCoverageListFields();
  assert.deepEqual(empty.bookings, []);
  assert.deepEqual(empty.parties, []);
  assert.deepEqual(empty.payments, []);
  for (const key of SNAPSHOT_DEFERRED_KEYS) {
    assert.deepEqual(empty[key], []);
  }
});

test('boot pages skip deferred; Payments + advanced modules hydrate deferred', () => {
  assert.equal(pageNeedsDeferredSnapshot('Dashboard'), false);
  assert.equal(pageNeedsDeferredSnapshot('Bookings'), false);
  assert.equal(pageNeedsDeferredSnapshot('New booking'), false);
  // Payments stays boot-interactive for receipts but still hydrates cash activity.
  assert.equal(pageNeedsDeferredSnapshot('Payments'), true);
  assert.equal(pageNeedsDeferredSnapshot('People & Families'), false);
  assert.equal(pageNeedsDeferredSnapshot('Partnerships'), true);
  assert.equal(pageNeedsDeferredSnapshot('Accounting'), true);
  assert.equal(pageNeedsDeferredSnapshot('Credits & points'), true);
  assert.equal(pageNeedsDeferredSnapshot('Trade desk'), true);
  assert.equal(pageNeedsDeferredSnapshot('Expected commissions'), true);
});

test('slimPaymentForSnapshot keeps receipt summary only', () => {
  const slim = slimPaymentForSnapshot({
    id: 'p1',
    party_id: 'c1',
    party: 'Pat',
    direction: 'customer',
    method: 'Zelle',
    reference: 'Z1',
    paid_on: '2026-01-01',
    current_amount: 10000,
    allocated: 4000,
    commission_allocated: 0,
    secret_ledger_blob: 'drop',
  });
  assert.equal(slim.current_amount, 10000);
  assert.equal(slim.secret_ledger_blob, undefined);
});
