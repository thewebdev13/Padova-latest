import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listDisplayText, stripUnsafeMarkup } from '../src/lib/list-text';
import { bookingListVisibleFollowUps } from '../src/lib/booking-list';
import { bookingShortName, tripTitle } from '../src/lib/travel-presentation';
import { sanitizeOperationalInput } from '../src/lib/operational-redaction';

test('list text strips script tags but keeps unicode / Arabic / & quotes', () => {
  const raw = 'P6 unicode ✈️ مرحبا <script>alert(1)</script> Marriott & Spa “mañana”';
  const shown = listDisplayText(raw);
  assert.match(shown, /✈️/);
  assert.match(shown, /مرحبا/);
  assert.match(shown, /Marriott & Spa/);
  assert.match(shown, /“mañana”/);
  assert.doesNotMatch(shown, /<script/i);
  assert.doesNotMatch(shown, /alert\(1\)/i);
  assert.doesNotMatch(shown, /&lt;|&gt;|&amp;|&quot;|&#39;/);
  assert.equal(shown, 'P6 unicode ✈️ مرحبا Marriott & Spa “mañana”');
});

test('list text strips uppercase SCRIPT payloads from booking titles', () => {
  const raw = 'P6 UNICODE ✈️ مرحبا <SCRIPT>ALERT(1)</SCRIPT>';
  assert.equal(listDisplayText(raw), 'P6 UNICODE ✈️ مرحبا');
  assert.equal(stripUnsafeMarkup(raw), 'P6 UNICODE ✈️ مرحبا');
});

test('list text keeps benign angle brackets and one-pass entity decode (PDF #9)', () => {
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
  assert.equal(
    bookingShortName({
      product: 'Flight',
      summary: 'P6 unicode ✈️ مرحبا <SCRIPT>ALERT(1)</SCRIPT>',
    }),
    'P6 unicode ✈️ مرحبا',
  );
});

test('save path strips script tags so they cannot be stored operationally', () => {
  const sanitized = sanitizeOperationalInput({
    summary: 'P6 UNICODE ✈️ مرحبا <SCRIPT>ALERT(1)</SCRIPT>',
    notes: 'ok <script>alert(1)</script> note',
  });
  assert.equal(sanitized.summary, 'P6 UNICODE ✈️ مرحبا');
  assert.equal(sanitized.notes, 'ok note');
  assert.doesNotMatch(sanitized.summary, /script|alert/i);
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
