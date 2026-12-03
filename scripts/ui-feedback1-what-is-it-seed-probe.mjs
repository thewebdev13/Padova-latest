import { buildBookingReviseEntryDefaults } from '../src/lib/booking-revise-entry.ts';

const seeded = buildBookingReviseEntryDefaults({
  booking: {
    id: 'probe',
    product: 'Other',
    customer_id: 'c',
    booked_on: '2026-12-01',
    travel_start: '2026-12-10',
    travel_end: '2026-12-12',
    itinerary: {},
  },
  primaryTravel: { details: { reservation_summary: 'Where/what tour only' } },
});

if (seeded.description !== 'Where/what tour only') {
  console.error('SEED_FAIL:' + seeded.description);
  process.exit(2);
}
console.log('SEED_OK');
