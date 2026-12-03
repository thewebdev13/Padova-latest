import assert from 'node:assert/strict';
import test from 'node:test';
import { bookingProductDetails } from '../src/lib/booking-entry-state';
import { carPlacePair } from '../src/lib/booking-place-options';
import { flightEndpointChange, flightEndpoints } from '../src/lib/booking-ux';
import { freeTextCommitValue } from '../src/lib/free-text-select';

test('fill Hotel property → product details include location for save/reload', () => {
  const typed = freeTextCommitValue('  Fontainebleau Miami  ', [
    { value: 'Miami Beach', label: 'Miami Beach' },
  ]);
  const details = bookingProductDetails({
    product: 'Hotel',
    location: typed,
  });
  assert.equal(details.location, 'Fontainebleau Miami');
  assert.equal(details.hotel_address, 'Fontainebleau Miami');
});

test('fill Car pick-up + drop-off → product details for save', () => {
  const pickup = freeTextCommitValue('MIA airport', []);
  const dropoff = freeTextCommitValue('Downtown hotel', []);
  const pair = carPlacePair({
    pickup_location: pickup,
    dropoff_location: dropoff,
  });
  assert.deepEqual(pair, { pickup: 'MIA airport', dropoff: 'Downtown hotel' });
  const details = bookingProductDetails({
    product: 'Car',
    pickup_location: pair.pickup,
    dropoff_location: pair.dropoff,
  });
  assert.equal(details.pickup_location, 'MIA airport');
  assert.equal(details.dropoff_location, 'Downtown hotel');
});

test('fill Flight From + To → endpoints stay separate fields', () => {
  let v: Record<string, unknown> = { product: 'Flight', trip_type: 'Round Trip' };
  v = flightEndpointChange(v, 'origin', 'JFK');
  v = flightEndpointChange(v, 'destination', 'TLV');
  const ends = flightEndpoints(v);
  assert.equal(ends.origin, 'JFK');
  assert.equal(ends.destination, 'TLV');
  const details = bookingProductDetails({
    product: 'Flight',
    trip_type: 'Round Trip',
    route: `${ends.origin}-${ends.destination}`,
    origin: ends.origin,
    destination: ends.destination,
  });
  assert.equal(details.route, 'JFK-TLV');
});
