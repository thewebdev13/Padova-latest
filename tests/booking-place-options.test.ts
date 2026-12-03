import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyPastRouteValue,
  bookingPastCarLocations,
  bookingPastCarPlaces,
  bookingPastHotelPlaces,
  bookingPastRoutes,
  carPlacePair,
} from '../src/lib/booking-place-options';

test('past hotel / car / route places dedupe and stay product-scoped', () => {
  const bookings = [
    {
      product: 'Hotel',
      summary: 'Fontainebleau Miami Beach',
      itinerary: { location: 'Miami Beach', hotel_name: 'Fontainebleau' },
    },
    {
      product: 'Hotel',
      itinerary: { location: 'Miami Beach' },
    },
    {
      product: 'Car',
      itinerary: { pickup_location: 'MIA', dropoff_location: 'Hotel' },
    },
    {
      product: 'Flight',
      itinerary: { origin: 'JFK', destination: 'TLV', route: 'JFK-TLV' },
    },
  ];
  assert.deepEqual(bookingPastHotelPlaces(bookings).slice(0, 2), [
    'Miami Beach',
    'Fontainebleau',
  ]);
  assert.ok(bookingPastCarPlaces(bookings).includes('MIA → Hotel'));
  assert.ok(bookingPastCarLocations(bookings).includes('MIA'));
  assert.ok(bookingPastCarLocations(bookings).includes('Hotel'));
  assert.ok(bookingPastRoutes(bookings).includes('JFK-TLV'));
  assert.equal(bookingPastHotelPlaces(bookings).includes('JFK-TLV'), false);
});

test('applyPastRouteValue parses From-To into origin and destination', () => {
  assert.deepEqual(applyPastRouteValue('JFK-TLV'), {
    origin: 'JFK',
    destination: 'TLV',
    route: 'JFK-TLV',
  });
  assert.deepEqual(applyPastRouteValue('EWR → LHR'), {
    origin: 'EWR',
    destination: 'LHR',
    route: 'EWR-LHR',
  });
});

test('switching Hotel → Car clears place bleed into pick-up', async () => {
  const { transitionBookingProduct } = await import('../src/lib/booking-entry-state');
  const hotel = {
    product: 'Hotel',
    location: 'Fontainebleau Miami',
    reservation_summary: 'Fontainebleau Miami',
  };
  const car = transitionBookingProduct(hotel, 'Car');
  assert.equal(car.location, undefined);
  assert.equal(car.reservation_summary, '');
  assert.deepEqual(carPlacePair(car), { pickup: '', dropoff: '' });
});

test('carPlacePair reads structured fields or legacy one-line summary', () => {
  assert.deepEqual(
    carPlacePair({ pickup_location: 'MIA', dropoff_location: 'Hotel' }),
    { pickup: 'MIA', dropoff: 'Hotel' },
  );
  assert.deepEqual(carPlacePair({ reservation_summary: 'MIA → Hotel' }), {
    pickup: 'MIA',
    dropoff: 'Hotel',
  });
});

test('car place suggestions never include travel dates', () => {
  const bookings = [
    {
      product: 'Car',
      summary: '2027-10-01 → 2027-10-04',
      itinerary: {
        pickup_location: '2027-10-01',
        dropoff_location: '2027-10-04',
        reservation_summary: '2027-10-01 → 2027-10-04',
      },
    },
    {
      product: 'Car',
      itinerary: { pickup_location: 'MIA airport', dropoff_location: 'Downtown' },
    },
  ];
  const locs = bookingPastCarLocations(bookings);
  assert.equal(locs.includes('2027-10-01'), false);
  assert.equal(locs.includes('2027-10-04'), false);
  assert.ok(locs.includes('MIA airport'));
  assert.deepEqual(
    carPlacePair({
      pickup_location: '2027-10-01',
      dropoff_location: '2027-10-04',
      reservation_summary: '2027-10-01 → 2027-10-04',
    }),
    { pickup: '', dropoff: '' },
  );
});
