import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test('Bookings home mock filter bar: All · Owed · Seller unpaid · Needs review · Total owed', () => {
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(ws, /booking-list-primary/);
  assert.match(ws, /booking-list-seg/);
  assert.match(ws, /Total owed to me/);
  assert.match(ws, /Owed to me/);
  assert.match(ws, /Seller unpaid/);
  assert.match(ws, /Needs review/);
  // Needs dates is under More (Excel-exit), not the mock primary row.
  assert.match(ws, /Filter Needs dates/);
  assert.match(ws, /booking-list-more-filters/);
  assert.match(ws, /layout: 'home'/);
  assert.match(css, /\.booking-list-seg\.on/);
  assert.match(css, /\.booking-table tr\.is-cancelled/);
  // View header stays clean — no yellow Incomplete scrap glance strip.
  assert.doesNotMatch(ws, /booking-sheet-glance/);
  // Person Related bookings uses the same mock home columns (not legacy detail layout).
  assert.match(ws, /bookingTable\(related,\s*\{\s*layout:\s*'home'\s*\}\)/);
  assert.match(ws, /bookingListBookingSubline/);
});

test('Booking Expanded Payments tab is mock table-first', () => {
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const shell = readFileSync(
    join(process.cwd(), 'src/components/booking-detail-shell.tsx'),
    'utf8',
  );
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(ws, /BookingDetailShell/);
  assert.match(shell, /booking-expanded-card/);
  assert.match(ws, /booking-expanded-seg/);
  assert.match(css, /\.booking-expanded-card/);
  assert.match(css, /\.booking-expanded-seg\.on/);
  const payStart = ws.indexOf("bookingDetailTab === 'payments'");
  assert.ok(payStart > 0);
  const chunk = ws.slice(payStart, payStart + 25000);
  const paymentsPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-payments-panel.tsx'),
    'utf8',
  );
  // Mock: no Card title — shared payments panel + Add payment; Plan depth under details.
  assert.doesNotMatch(chunk.slice(0, 800), /title="Payments"/);
  assert.match(chunk, /BookingPaymentsPanel/);
  assert.match(paymentsPanel, /booking-payments-table/);
  assert.match(paymentsPanel, /\+ Add payment/);
  assert.match(chunk, /booking-payments-plan-more/);
  const panelAt = chunk.indexOf('BookingPaymentsPanel');
  const moreAt = chunk.indexOf('booking-payments-plan-more');
  assert.ok(panelAt > 0 && moreAt > panelAt);
});
