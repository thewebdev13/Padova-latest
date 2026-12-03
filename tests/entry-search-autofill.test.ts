/**
 * Prompt 2/7 — select → autofill; debounce; no /api/state per keystroke; Sale protected.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ENTRY_SEARCH_DEBOUNCE_MS,
  partyContactAutofill,
  cap1ProfileAutofill,
  saleAlreadyTyped,
  inlineCommandSkipsStateRefresh,
  rememberRecentPlace,
  recentPlaces,
  clearRecentPlaceCache,
} from '../src/lib/entry-search';

test('debounce is 150–200ms; party/edit_party skip state refresh', () => {
  assert.ok(ENTRY_SEARCH_DEBOUNCE_MS >= 150 && ENTRY_SEARCH_DEBOUNCE_MS <= 200);
  assert.equal(inlineCommandSkipsStateRefresh('party'), true);
  assert.equal(inlineCommandSkipsStateRefresh('edit_party'), true);
  assert.equal(inlineCommandSkipsStateRefresh('booking'), false);
});

test('customer select autofills known phone/email; blanks stay blank', () => {
  assert.deepEqual(partyContactAutofill({ phone: '555-0100', email: 'a@b.com' }), {
    phone: '555-0100',
    email: 'a@b.com',
    line: '555-0100 · a@b.com',
  });
  assert.deepEqual(partyContactAutofill({ phone: '', email: null }), {
    phone: '',
    email: '',
    line: '',
  });
});

test('Cap1 profile select fills account + blank Cap1 ref; never invents Sale', () => {
  const patch = cap1ProfileAutofill(
    {
      id: 'prof-1',
      name: 'Cap1 Main',
      safe_identifier: '4242',
      details: { cap1_reference: 'H-KNOWN1' },
    },
    { sale: '500', sale_touched: true, booking_source_confirmation: '' },
  );
  assert.equal(patch.source_profile_id, 'prof-1');
  assert.equal(patch.pm_account_under, 'Cap1 Main · 4242');
  assert.equal(patch.booking_source_confirmation, 'H-KNOWN1');
  assert.equal(saleAlreadyTyped({ sale: '500', sale_touched: true }), true);
  assert.equal(saleAlreadyTyped({ sale: '', sale_touched: false }), false);
  // Existing Cap1 ref stays (do not overwrite).
  const keep = cap1ProfileAutofill(
    { id: 'prof-1', name: 'Cap1 Main', details: { cap1_reference: 'H-NEW' } },
    { booking_source_confirmation: 'H-TYPED' },
  );
  assert.equal(keep.booking_source_confirmation, undefined);
});

test('recent place cache remembers select without inventing', () => {
  clearRecentPlaceCache();
  rememberRecentPlace('hotel-places', 'Marriott Downtown');
  rememberRecentPlace('hotel-places', 'Hilton');
  rememberRecentPlace('hotel-places', 'Marriott Downtown');
  assert.deepEqual(recentPlaces('hotel-places').slice(0, 2), [
    'Marriott Downtown',
    'Hilton',
  ]);
  clearRecentPlaceCache();
});

test('wiring: debounce + cancel in-flight + no refresh on edit_party; compact create', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  const party = readFileSync(join(process.cwd(), 'src/components/booking-party-select.tsx'), 'utf8');
  const airport = readFileSync(join(process.cwd(), 'src/components/airport-input.tsx'), 'utf8');
  const cap1 = readFileSync(join(process.cwd(), 'src/components/cap1-pm-field-group.tsx'), 'utf8');
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');

  assert.match(entry, /ENTRY_SEARCH_DEBOUNCE_MS/);
  assert.match(entry, /partyContactAutofill/);
  assert.match(entry, /rememberRecentPlace\('hotel-places'/);
  assert.match(entry, /rememberRecentPlace\('car-places'/);
  assert.match(entry, /booking-customer-contact/);
  assert.match(entry, /compactCreate=\{mockCard && key === 'customer_id'\}/);
  assert.match(party, /ENTRY_SEARCH_DEBOUNCE_MS/);
  assert.match(party, /onSelectParty/);
  assert.match(party, /controller\.abort\(\)/);
  assert.doesNotMatch(
    party,
    /onSearch=\{\(q\) => \{\s*setQuery\(q\);\s*setSearching\(!!q\.trim\(\)\)/,
  );
  assert.match(airport, /ENTRY_SEARCH_DEBOUNCE_MS/);
  assert.match(airport, /rememberRecentPlace\('airports'/);
  assert.match(cap1, /cap1ProfileAutofill/);
  assert.match(cap1, /Account Under/);
  assert.match(ws, /kind !== 'party' && kind !== 'edit_party'\) await refresh/);
  assert.match(css, /inline-add-panel\.is-compact/);
  assert.match(css, /booking-mock-customer .*inline-add-panel/);
});
