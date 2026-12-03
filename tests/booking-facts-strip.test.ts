import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bookingFactsStripItems } from '../src/lib/booking-facts-strip';

test('facts strip uses type-dependent labels and Not added ≠ invent', () => {
  const flight = bookingFactsStripItems({
    product: 'Flight',
    trip_type: 'Round Trip',
    channel: 'Expedia',
    travel_start: '2026-12-18',
    travel_end: '2027-01-02',
    source_confirmation: 'EXP-1',
    type_confirmation: 'ABC123',
  });
  assert.deepEqual(
    flight.map((i) => i.label),
    [
      'Booked through',
      'Travel supplier',
      'Confirmation at Expedia',
      'Airline confirmation',
      'Depart',
      'Return',
    ],
  );
  assert.equal(flight.find((i) => i.id === 'through')?.value, 'Expedia');
  assert.equal(flight.find((i) => i.id === 'travel_supplier')?.incomplete, true);
  assert.equal(
    flight.filter((i) => i.id !== 'travel_supplier').every((i) => !i.incomplete),
    true,
  );

  const hotelMissing = bookingFactsStripItems({
    product: 'Hotel',
    channel: '',
    travel_start: '',
    travel_end: '',
  });
  assert.equal(hotelMissing.find((i) => i.id === 'through')?.incomplete, true);
  assert.equal(hotelMissing.find((i) => i.id === 'through')?.value, 'Not added');
  assert.equal(hotelMissing.find((i) => i.id === 'travel_supplier')?.value, 'Not added');
  assert.equal(hotelMissing.find((i) => i.id === 'type_conf')?.value, 'Not added');
  assert.ok(hotelMissing.some((i) => i.label === 'Check-in'));
  assert.ok(hotelMissing.some((i) => i.label === 'Check-out'));
  assert.ok(hotelMissing.some((i) => i.label === 'Hotel confirmation'));
  assert.ok(hotelMissing.some((i) => i.label === 'Where booked'));

  const unknownChannel = bookingFactsStripItems({
    product: 'Flight',
    trip_type: 'Round Trip',
    channel: 'Unknown',
    travel_start: '2026-12-15',
    travel_end: '2026-12-19',
  });
  assert.equal(unknownChannel.find((i) => i.id === 'through')?.value, 'Not added');
  assert.equal(unknownChannel.find((i) => i.id === 'source_conf')?.label, 'Where booked');
});

test('One Way Flight omits Return; Cap1 Booked through ≠ Travel supplier; workspace wires', () => {
  const ow = bookingFactsStripItems({
    product: 'Flight',
    trip_type: 'One Way',
    channel: 'GDS',
    travel_start: '2026-12-01',
    type_confirmation: 'PNR1',
  });
  assert.ok(!ow.some((i) => i.label === 'Return'));
  const cap1 = bookingFactsStripItems({
    product: 'Flight',
    channel: 'Capital One',
    travel_supplier: 'El Al',
    type_confirmation: 'BRWS5J',
    travel_start: '2026-01-04',
  });
  assert.equal(cap1.find((i) => i.id === 'through')?.value, 'Capital One');
  assert.equal(cap1.find((i) => i.id === 'travel_supplier')?.value, 'El Al');
  assert.notEqual(
    cap1.find((i) => i.id === 'through')?.value,
    cap1.find((i) => i.id === 'travel_supplier')?.value,
  );
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(ws, /bookingFactsStripItems/);
  assert.match(ws, /booking-facts-strip/);
  assert.match(ws, /booking-expanded-head/);
  assert.match(ws, /travel_supplier/);
});
