import assert from 'node:assert/strict';
import test from 'node:test';
import { bookingHowBookedCostFacts } from '../src/lib/booking-how-booked-facts';

test('blank How booked stays Incomplete and adds no preset fields', () => {
  const facts = bookingHowBookedCostFacts(null);
  assert.deepEqual(facts, [
    { id: 'how', label: 'How booked', value: 'Incomplete', incomplete: true },
  ]);
});

test('Cash / GDS shows commissionable; blank extra stays Incomplete', () => {
  const facts = bookingHowBookedCostFacts({
    how_booked: 'Cash / GDS',
    gds_commissionable: 'Yes',
  });
  assert.equal(facts[0]?.value, 'Cash / GDS');
  assert.equal(facts[0]?.incomplete, false);
  assert.deepEqual(facts[1], {
    id: 'gds',
    label: 'Commissionable',
    value: 'Yes',
    incomplete: false,
  });
  const missing = bookingHowBookedCostFacts({ how_booked: 'Hotel with commission' });
  assert.equal(missing.find((f) => f.id === 'hotel_paid')?.value, 'Incomplete');
  assert.equal(missing.find((f) => f.id === 'hotel_paid')?.incomplete, true);
});

test('FHR shows program and only filled perks', () => {
  const facts = bookingHowBookedCostFacts({
    how_booked: 'Hotel at program rate (FHR)',
    program_rate_name: 'FHR',
    program_perks: 'Breakfast',
  });
  assert.equal(facts.find((f) => f.id === 'program_rate')?.value, 'FHR');
  assert.equal(facts.find((f) => f.id === 'perks')?.value, 'Breakfast');
});
