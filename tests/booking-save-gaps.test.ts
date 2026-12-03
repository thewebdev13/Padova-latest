import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bookingSaveGaps } from '../src/lib/booking-save-gaps';

test('empty Expanded flight lists Customer, Depart, and Return — not a silent save', () => {
  const gaps = bookingSaveGaps({
    product: 'Flight',
    trip_type: 'Round Trip',
    customer_id: '',
    travel_start: '',
    travel_end: '',
  });
  assert.deepEqual(
    gaps.map((g) => g.id),
    ['customer', 'travel_start', 'travel_end'],
  );
  assert.equal(gaps.find((g) => g.id === 'travel_start')?.label, 'Depart date');
  assert.match(gaps.find((g) => g.id === 'travel_end')?.label || '', /Return date \(or pick One way\)/);
});

test('One way does not require Return', () => {
  const gaps = bookingSaveGaps({
    product: 'Flight',
    trip_type: 'One Way',
    customer_id: 'cust',
    travel_start: '2026-12-20',
    travel_end: '',
  });
  assert.deepEqual(gaps, []);
});

test('round trip with customer and depart still lists Return', () => {
  const gaps = bookingSaveGaps({
    product: 'Flight',
    trip_type: 'Round Trip',
    customer_id: 'cust',
    travel_start: '2026-12-20',
    travel_end: '',
  });
  assert.deepEqual(
    gaps.map((g) => g.label),
    ['Return date (or pick One way)'],
  );
});

test('entry wires the missing-field banner, Save Draft, and loss color', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(entry, /booking-save-gaps/);
  assert.match(entry, /Can't save yet/);
  assert.match(entry, /Go to field/);
  assert.match(entry, /Save Draft/);
  assert.match(css, /tone-loss strong/);
});
