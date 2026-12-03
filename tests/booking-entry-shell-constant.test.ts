import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BOOKING_ENTRY_DEPTH,
  BOOKING_ENTRY_EXPAND_PREVIEW_TABS,
  BOOKING_ENTRY_SHELL_RULES,
  bookingEntryShellIsPageDepth,
} from '../src/lib/booking-entry-shell';

test('booking entry shell constants cover Simple/Expand and preview tabs', () => {
  assert.equal(BOOKING_ENTRY_DEPTH.simple, 'simple');
  assert.equal(BOOKING_ENTRY_DEPTH.expand, 'expand');
  assert.ok(bookingEntryShellIsPageDepth('simple'));
  assert.ok(bookingEntryShellIsPageDepth('expand'));
  assert.equal(bookingEntryShellIsPageDepth('modal'), false);
  assert.deepEqual([...BOOKING_ENTRY_EXPAND_PREVIEW_TABS], [
    'payments',
    'costs',
    'travelers',
    'vouchers',
    'extras',
    'referrer',
    'documents',
  ]);
  assert.ok(BOOKING_ENTRY_SHELL_RULES.includes('expand_does_not_save'));
  assert.ok(BOOKING_ENTRY_SHELL_RULES.includes('no_page_close_x'));
});

test('Edit Simple money row is inline (same shell; no jump-away money note)', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /booking-mock-money-row/);
  assert.match(entry, /Paid now \$|Paid \$/);
  assert.match(entry, /BookingEntryExpandPreview/);
  assert.doesNotMatch(entry, /Change money on Payments after Save/);
  assert.doesNotMatch(
    entry,
    /booking-mock-money-row[\s\S]{0,1200}booking-mock-hint-inline/,
  );
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(
    css,
    /\.booking-entry\.booking-entry-mock-simple \.booking-mock-money-row > \.form-field[\s\S]*?min-width:\s*160px/,
  );
  assert.doesNotMatch(
    css,
    /\.booking-mock-money-row[\s\S]{0,400}flex-wrap:\s*nowrap/,
  );
  assert.match(css, /\.booking-mock-traveler-control[\s\S]*?height:\s*42px/);
  assert.match(
    css,
    /\.booking-entry\.booking-entry-mock-simple \.booking-mock-dates-row[\s\S]*?160px 160px/,
  );
  assert.match(css, /\.booking-expanded-title-block/);
});

test('Edit revise uses same entry route shell without extra Back chrome', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const start = workspace.indexOf('if (bookingRevise)');
  assert.ok(start > 0);
  const chunk = workspace.slice(start, start + 1200);
  assert.match(chunk, /booking-entry-route/);
  assert.doesNotMatch(chunk, /Back to booking/);
});
