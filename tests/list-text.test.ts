import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listDisplayText } from '../src/lib/list-text';
import { bookingListVisibleFollowUps } from '../src/lib/booking-list';
import { bookingShortName, tripTitle } from '../src/lib/travel-presentation';

test('list text keeps markup characters and unicode (no entity encoding)', () => {
  const raw = 'P6 unicode 🌿 مرحبا <script>alert(1)</script> Marriott & Spa “mañana”';
  const shown = listDisplayText(raw);
  assert.match(shown, /🌿/);
  assert.match(shown, /مرحبا/);
  assert.match(shown, /<script>alert\(1\)<\/script>/);
  assert.match(shown, /Marriott & Spa/);
  assert.match(shown, /“mañana”/);
  assert.doesNotMatch(shown, /&lt;|&gt;|&amp;|&quot;|&#39;/);
});

test('list text one-pass decodes legacy stored entities (PDF #9)', () => {
  assert.equal(listDisplayText('Marriott &amp; Spa &lt;Miami&gt;'), 'Marriott & Spa <Miami>');
  assert.equal(listDisplayText('already & fine'), 'already & fine');
});

test('booking short name keeps & < > quotes and accents', () => {
  assert.equal(
    bookingShortName({
      product: 'Hotel',
      itinerary: { hotel_name: 'Marriott & Spa <Miami>' },
    }),
    'Hotel · Marriott & Spa <Miami>',
  );
  assert.equal(
    tripTitle({
      product: 'Flight',
      itinerary: { route: 'TLV ✈ ATH · “mañana” trip' },
    }),
    'Flight · TLV ✈ ATH · “mañana” trip',
  );
});

test('Bookings list renders typed text — never pre-escapes for React children', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.doesNotMatch(workspace, /escapeListText/);
  assert.match(workspace, /from ['"]@\/lib\/list-text['"]/);
  assert.doesNotMatch(workspace, /dangerouslySetInnerHTML/);
  // Home Booking cell: plain short name as text child (React escapes once).
  assert.match(
    workspace,
    /booking-home-trip[\s\S]*?\{bookingShortName\(tripView\(b\)\)\}/,
  );
  assert.match(workspace, /listDisplayText\(customer\)/);
});

test('status row is one reservation pill plus one follow-up', () => {
  const chips = bookingListVisibleFollowUps(
    {
      reservation_status: 'Refund Pending',
      customer_balance: 5000,
      supplier_balance: 1000,
      sale: null,
    },
    'Refund pending',
  );
  assert.equal(chips[0], 'Seller unpaid');
  assert.ok(!chips.some((c) => c.toLowerCase() === 'refund pending'));
  assert.equal(chips.length <= 4, true);
});
