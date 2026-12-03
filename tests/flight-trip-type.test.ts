import assert from 'node:assert/strict';
import test from 'node:test';
import { bookingTravelEndRequired } from '../src/lib/booking-derived';
import { bookingProductDetails } from '../src/lib/booking-entry-state';
import { bookingSaveGaps } from '../src/lib/booking-save-gaps';
import {
  applyFlightTripType,
  flightDisplayRoute,
  flightRouteChain,
} from '../src/lib/booking-ux';

const segments = [
  { origin: 'EWR', destination: 'TLV', date: '2027-02-10' },
  { origin: 'TLV', destination: 'ATH', date: '2027-02-18' },
  { origin: 'ATH', destination: 'EWR', date: '2027-02-25' },
];

test('multi-city route chain is EWR → TLV → ATH → EWR', () => {
  assert.equal(flightRouteChain(segments), 'EWR → TLV → ATH → EWR');
  assert.equal(
    flightDisplayRoute({ product: 'Flight', trip_type: 'Multi-City', segments }),
    'EWR → TLV → ATH → EWR',
  );
  assert.equal(
    bookingProductDetails({ product: 'Flight', trip_type: 'Multi-City', segments }).route,
    'EWR → TLV → ATH → EWR',
  );
});

test('one way clears only the return date', () => {
  const next = applyFlightTripType(
    {
      product: 'Flight',
      trip_type: 'Round Trip',
      customer_id: 'cust',
      sale: '1000',
      origin: 'EWR',
      destination: 'TLV',
      route: 'EWR-TLV',
      travel_start: '2027-02-10',
      travel_end: '2027-02-20',
      notes: 'keep me',
    },
    'One Way',
  );
  assert.equal(next.trip_type, 'One Way');
  assert.equal(next.travel_end, '');
  assert.equal(next.travel_start, '2027-02-10');
  assert.equal(next.origin, 'EWR');
  assert.equal(next.destination, 'TLV');
  assert.equal(next.sale, '1000');
  assert.equal(next.customer_id, 'cust');
  assert.equal(next.notes, 'keep me');
  assert.equal(bookingTravelEndRequired(next), false);
  assert.deepEqual(
    bookingSaveGaps({
      product: 'Flight',
      trip_type: 'One Way',
      customer_id: 'cust',
      travel_start: '2027-02-10',
      travel_end: '',
      origin: 'EWR',
      destination: 'TLV',
    }),
    [],
  );
});

test('round trip still requires Return', () => {
  assert.equal(
    bookingTravelEndRequired({ product: 'Flight', trip_type: 'Round Trip' }),
    true,
  );
  assert.equal(
    bookingSaveGaps({
      product: 'Flight',
      trip_type: 'Round Trip',
      customer_id: 'cust',
      travel_start: '2027-02-10',
      travel_end: '',
    })[0]?.id,
    'travel_end',
  );
});

test('switching to multi-city keeps money and seeds a return leg', () => {
  const next = applyFlightTripType(
    {
      product: 'Flight',
      trip_type: 'Round Trip',
      sale: '2500',
      received: '100',
      origin: 'EWR',
      destination: 'TLV',
      travel_start: '2027-02-10',
      travel_end: '2027-02-20',
    },
    'Multi-City',
  );
  assert.equal(next.sale, '2500');
  assert.equal(next.received, '100');
  assert.equal(next.segments.length, 2);
  assert.equal(next.segments[0].origin, 'EWR');
  assert.equal(next.segments[0].destination, 'TLV');
  assert.equal(next.segments[1].origin, 'TLV');
  assert.equal(next.segments[1].destination, 'EWR');
  assert.equal(next.segments[1].date, '2027-02-20');
});

test('leaving multi-city keeps the first leg and does not wipe sale', () => {
  const next = applyFlightTripType(
    {
      product: 'Flight',
      trip_type: 'Multi-City',
      sale: '900',
      segments,
    },
    'One Way',
  );
  assert.equal(next.sale, '900');
  assert.equal(next.origin, 'EWR');
  assert.equal(next.destination, 'TLV');
  assert.equal(next.travel_start, '2027-02-10');
  assert.equal(next.travel_end, '');
  assert.equal(next.segments.length, 3);
});
