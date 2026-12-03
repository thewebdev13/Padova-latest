/**
 * PDF Feedback 1 #11 — Type Other has exactly one “What is it?” field.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import BookingEntry from '../src/components/booking-entry';
import { otherWhatIsItText } from '../src/lib/booking-entry-state';
import { buildBookingReviseEntryDefaults } from '../src/lib/booking-revise-entry';
import { bookingSaveGaps } from '../src/lib/booking-save-gaps';

const state = {
  today: '2026-12-02',
  actor: { role: 'OWNER', permissions: [] },
  parties: [],
  assets: [],
  bookings: [],
  paymentAccounts: [],
  bookingSourceMethods: [],
  bookingSourceProfiles: [],
  programs: [],
  sourceProfilesEnabled: true,
};

const renderPage = (defaults: Record<string, unknown> = {}) =>
  renderToStaticMarkup(
    createElement(BookingEntry, {
      presentation: 'page',
      config: { defaults },
      state,
      onClose() {},
      async onSubmit() {},
      async onInlineCommand() {
        return {};
      },
    }),
  );

test('otherWhatIsItText prefers description then legacy Where/what', () => {
  assert.equal(otherWhatIsItText({ description: 'Cruise' }), 'Cruise');
  assert.equal(
    otherWhatIsItText({ other_description: 'Tour', reservation_summary: 'ignored' }),
    'Tour',
  );
  assert.equal(otherWhatIsItText({ reservation_summary: 'Insurance' }), 'Insurance');
  assert.equal(otherWhatIsItText({ route: 'Legacy route' }), 'Legacy route');
  assert.equal(otherWhatIsItText({}), '');
});

test('revise seed coalesces other_description and old Where/what into description', () => {
  const fromOps = buildBookingReviseEntryDefaults({
    booking: {
      id: 'o1',
      product: 'Other',
      customer_id: 'c1',
      booked_on: '2026-12-01',
      travel_start: '2026-12-10',
      travel_end: '2026-12-12',
      itinerary: {
        operational_entry: { other_description: 'Mediterranean cruise' },
      },
    },
  });
  assert.equal(fromOps.description, 'Mediterranean cruise');

  const fromWhereWhat = buildBookingReviseEntryDefaults({
    booking: {
      id: 'o2',
      product: 'Other',
      customer_id: 'c1',
      booked_on: '2026-12-01',
      travel_start: '2026-12-10',
      travel_end: '2026-12-12',
      itinerary: {},
    },
    primaryTravel: {
      details: { reservation_summary: 'Group tour Israel' },
    },
  });
  assert.equal(fromWhereWhat.description, 'Group tour Israel');
});

test('save gaps treat either Other field as filled', () => {
  assert.equal(
    bookingSaveGaps({ product: 'Other', customer_id: 'c1', travel_start: '2026-12-01' }).some(
      (g) => g.id === 'description',
    ),
    true,
  );
  assert.equal(
    bookingSaveGaps({
      product: 'Other',
      customer_id: 'c1',
      travel_start: '2026-12-01',
      reservation_summary: 'Cruise',
    }).some((g) => g.id === 'description'),
    false,
  );
});

test('page Other shows one What is it? and no Type-row What? / Where/what', () => {
  const html = renderPage({ product: 'Other' });
  // One visible field: a single #save-field-description (label + aria-label both say What is it?).
  const descInputs = [...html.matchAll(/id="save-field-description"/g)];
  assert.equal(descInputs.length, 1, `expected one description input, got ${descInputs.length}`);
  assert.equal(
    [...html.matchAll(/<label>What is it\?<\/label>/g)].length,
    1,
  );
  assert.doesNotMatch(html, /What\? Cruise, tour, insurance/);
  assert.doesNotMatch(html, /Where \/ what/);
  assert.doesNotMatch(html, /booking-mock-other-what/);
  assert.match(html, /placeholder="Cruise, tour, insurance/);

  const flight = renderPage({ product: 'Flight' });
  assert.doesNotMatch(flight, /What is it\?/);
  assert.match(flight, />Route</);

  const hotel = renderPage({ product: 'Hotel' });
  assert.doesNotMatch(hotel, /What is it\?/);
  assert.match(hotel, /Property or city/);
});

test('source keeps Copy of Type-row What? removed', () => {
  const src = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.doesNotMatch(src, /booking-mock-other-what/);
  assert.doesNotMatch(src, /What\? Cruise, tour, insurance/);
  assert.match(src, /otherWhatIsItText/);
  assert.match(src, /aria-label="What is it\?"/);
});
