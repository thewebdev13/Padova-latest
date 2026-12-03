import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  bookingExtraAddDefaults,
  bookingExtraTabCount,
  bookingExtraTabRows,
  bookingExtraWhatLabel,
} from '../src/lib/booking-extras-tab';

test('extra what label strips Extra: prefix', () => {
  assert.equal(bookingExtraWhatLabel('Extra: Seat'), 'Seat');
  assert.equal(bookingExtraWhatLabel('Extra: Bag · 2 checked'), 'Bag · 2 checked');
  assert.equal(bookingExtraWhatLabel(''), 'Extra');
});

test('Add extra defaults seed Seat on booking', () => {
  assert.deepEqual(bookingExtraAddDefaults('b1'), { booking_id: 'b1', category: 'Seat' });
  assert.deepEqual(bookingExtraAddDefaults('b1', 's1'), {
    booking_id: 'b1',
    category: 'Seat',
    payee_id: 's1',
  });
});

test('table rows pair Extra charge+funding; Incomplete ≠ invent $0', () => {
  const rows = bookingExtraTabRows({
    canViewSale: true,
    canViewCost: true,
    tripShared: [
      {
        id: 'sh1',
        label: 'Trip shared · Seat',
        customer_amount_cents: 8000,
        cost_amount_cents: 6000,
        posted_booking_id: 'b1',
        charge_id: 'c-shared',
        funding_id: 'f-shared',
        effective_on: '2026-11-26',
      },
    ],
    charges: [
      {
        id: 'c1',
        kind: 'Extra: Bag',
        amount: 8000,
        effective_on: '2026-11-26',
        command_id: 'cmd1',
      },
      { id: 'c-shared', kind: 'Extra: Seat', amount: 8000, effective_on: '2026-11-26' },
      { id: 'c-base', kind: 'Sale', amount: 340000, effective_on: '2026-11-26' },
    ],
    funding: [
      {
        id: 'f1',
        kind: 'Extra: Bag',
        cost: 6000,
        effective_on: '2026-11-26',
        command_id: 'cmd1',
        reference: 'Extra bag',
      },
      {
        id: 'f2',
        kind: 'Extra: Other',
        cost: 2500,
        effective_on: '2026-11-26',
        reference: 'Priority board',
      },
      { id: 'f-shared', kind: 'Extra: Seat', cost: 6000, effective_on: '2026-11-26' },
    ],
  });
  assert.equal(rows.length, 3);
  assert.equal(rows[0].what, 'Trip shared · Seat');
  assert.equal(rows[0].sale_cents, 8000);
  assert.equal(rows[0].cost_cents, 6000);
  assert.equal(rows[1].what, 'Extra bag');
  assert.equal(rows[1].sale_cents, 8000);
  assert.equal(rows[1].cost_cents, 6000);
  assert.equal(rows[2].what, 'Priority board');
  assert.equal(rows[2].sale_cents, null);
  assert.equal(rows[2].cost_cents, 2500);
  assert.equal(
    bookingExtraTabCount({
      charges: [{ id: 'c1', kind: 'Extra: Seat', amount: 1 }],
      funding: [],
      tripShared: [],
    }),
    1,
  );
});

test('booking Extras tab wires mock What/Sale/Cost table + Extra', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /bookingExtraTabRows/);
  assert.match(workspace, /bookingExtraAddDefaults/);
  assert.match(workspace, /\+ Extra/);
  assert.match(workspace, /booking-extras-table/);
});
