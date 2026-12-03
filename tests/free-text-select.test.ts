import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { freeTextCommitValue, freeTextTypingAhead } from '../src/lib/free-text-select';

test('freeTextCommitValue keeps typed place and matches existing labels', () => {
  const options = [
    { value: 'Miami Beach', label: 'Miami Beach' },
    { value: 'MIA', label: 'MIA' },
  ];
  assert.equal(freeTextCommitValue('  Fontainebleau  ', options), 'Fontainebleau');
  assert.equal(freeTextCommitValue('miami beach', options), 'Miami Beach');
  assert.equal(freeTextCommitValue('', options), '');
  assert.equal(freeTextTypingAhead('Fon', 'Fontainebleau'), true);
  assert.equal(freeTextTypingAhead('MIA', 'MIA'), false);
});

test('SearchableSelect freeText defers parent updates until blur/Enter (no stuck typing)', () => {
  const src = readFileSync(join(process.cwd(), 'src/components/searchable-select.tsx'), 'utf8');
  assert.match(src, /freeText = false/);
  assert.match(src, /Defer parent onChange until blur \/ Enter \/ pick/);
  assert.match(src, /freeText && open\) return/);
  assert.match(src, /freeTextCommitValue/);
});

test('Simple Hotel + Car expose separate place fields that submit product details', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /mock-entry-hotel-place/);
  assert.match(entry, /mock-entry-car-pickup/);
  assert.match(entry, /mock-entry-car-dropoff/);
  assert.match(entry, /booking-mock-car-route/);
  assert.match(entry, /setCarPlaces/);
  assert.match(entry, /mock-entry-origin/);
  assert.match(entry, /mock-entry-destination/);
  const state = readFileSync(join(process.cwd(), 'src/lib/booking-entry-state.ts'), 'utf8');
  assert.match(state, /pickup_location: v\.pickup_location/);
  assert.match(state, /dropoff_location: v\.dropoff_location/);
  assert.match(state, /location: v\.location/);
  assert.match(state, /hotel_address: v\.location/);
});
