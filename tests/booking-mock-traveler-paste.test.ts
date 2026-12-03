import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { travelerNames, travelerPasteNeedsReview } from '../src/lib/booking-ux';
import { singleTravelerLabel } from '../src/lib/test-reference';

test('first and last name is one traveler; commas split a list', () => {
  assert.equal(singleTravelerLabel('John Smith'), true);
  assert.deepEqual(travelerNames('John Smith'), ['John Smith']);
  assert.deepEqual(travelerNames('John Smith, Ada Lovelace'), ['John Smith', 'Ada Lovelace']);
  assert.equal(travelerPasteNeedsReview('sfsd'), true);
  assert.deepEqual(travelerNames('sfsd'), ['sfsd']);
});

test('mock travelers use searchable picker (input + matches + create)', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /commitMockTravelerPaste/);
  assert.match(entry, /ambiguousPhrase/);
  assert.match(entry, /booking-mock-traveler-input/);
  assert.match(entry, /mock-traveler-matches/);
  assert.match(entry, /Type first and last name/);
  assert.match(entry, /Add “\{row\.label\}” as a new \{peopleFieldHint\}/);
  assert.match(entry, /peopleFieldHint = guestPeopleField \? 'guest' : 'traveler'/);
  assert.match(entry, /pushNewTravelerChip/);
  assert.match(entry, /forceNew/);
  // Save also commits pending paste (blur may not have fired).
  assert.match(entry, /Mock Simple: commit pending paste on Save/);
  assert.match(entry, /Single token with empty travelerNames edge/);
  // Live input must not also render pending chips (duplicate “dsfsd” chip + text).
  assert.match(entry, /Do not mirror live input as pending chips/);
  assert.doesNotMatch(entry, /booking-mock-tag is-pending/);
});

test('Feedback #1 travelers chips: wrap, Already added, Backspace arm, Enter selects highlight', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(entry, /travelerChipArmed/);
  assert.match(entry, /removeLastTravelerChip/);
  assert.match(entry, /Already added/);
  assert.match(entry, /is-already-added/);
  assert.match(entry, /selectTravelerMenuRow/);
  assert.match(entry, /travelerMenuHighlight/);
  assert.match(entry, /traveler-chip-new-badge/);
  assert.match(css, /Feedback #1: chips wrap/);
  assert.match(css, /\.booking-mock-traveler-control \{[\s\S]*?flex-wrap:\s*wrap/);
  assert.match(css, /display:\s*contents/);
  assert.doesNotMatch(
    css,
    /\.booking-entry\.booking-entry-mock-simple \.booking-mock-traveler-tags \.traveler-chip[^{]*\{[^}]*text-overflow:\s*ellipsis/,
  );
});

test('mock traveler multi-paste does not live-open yellow batch; single name searches directory', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /page mock never live-opens it/);
  assert.match(entry, /Single name \(first \+ last with spaces OK\): live directory search/);
  assert.match(entry, /Add \{batchReview\.length\} traveler/);
  assert.match(entry, /batchReview\.length === 1 \? '' : 's'/);
});

test('Hotel / Car / Flight place pickers use past values + Add new', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /mock-entry-hotel-place/);
  assert.match(entry, /mock-entry-car-pickup/);
  assert.match(entry, /mock-entry-car-dropoff/);
  assert.match(entry, /mock-entry-origin/);
  assert.match(entry, /pastHotelPlaceOptions/);
  assert.match(entry, /pastCarLocationOptions/);
  assert.match(entry, /setCarPlaces/);
  assert.match(entry, /freeText/);
  const select = readFileSync(join(process.cwd(), 'src/components/searchable-select.tsx'), 'utf8');
  assert.match(select, /freeText = false/);
});

test('Feedback #5 Hotel people field is Guests; Flight stays Travelers (Pax)', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /guestPeopleField = v\.product === 'Hotel'/);
  assert.match(entry, /peopleFieldLabel = guestPeopleField \? 'Guests' : 'Travelers \(Pax\)'/);
  assert.match(entry, /guestPeopleField\s*\?\s*'Add guest…'/);
  assert.match(entry, /'Add another…'/);
  assert.match(entry, /'Type first and last name'/);
});

test('Mock Simple How paid is native select; airline confirmation is plain input', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /Mock HTML: native How paid select/);
  assert.match(entry, /aria-label="How paid"/);
  assert.match(entry, /booking-mock-confirm-row[\s\S]*primary_reference/);
  assert.doesNotMatch(entry, /booking-mock-confirm-row[\s\S]{0,400}<PnrInput/);
});
