import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  bookingAttachDocumentDefaults,
  bookingHistoryEventText,
  bookingHistoryRows,
} from '../src/lib/booking-documents-tab';

test('history text prefers note body, then summary, then kind', () => {
  assert.equal(bookingHistoryEventText({ shared_note: 'Staff note' }), 'Staff note');
  assert.equal(bookingHistoryEventText({ summary: 'Payment added', kind: 'payment' }), 'Payment added');
  assert.equal(bookingHistoryEventText({ kind: 'fund' }), 'fund');
  assert.equal(bookingHistoryEventText({}), 'Event');
});

test('history rows merge activity+notes oldest-first; skip missing time', () => {
  const rows = bookingHistoryRows(
    [
      { id: 'a2', created_at: '2026-11-26T11:00:00Z', summary: 'Cost changed', kind: 'fund' },
      { id: 'a1', created_at: '2026-11-26T10:00:00Z', summary: 'Staff created the booking', kind: 'booking' },
      { id: 'skip', summary: 'No time' },
      { id: 'note-dup', created_at: '2026-11-26T10:30:00Z', kind: 'note', summary: 'ignored activity note' },
    ],
    [
      { id: 'n1', created_at: '2026-11-26T10:30:00Z', body: 'Shared note body' },
      { id: 'n2', body: 'Missing timestamp' },
    ],
  );
  assert.deepEqual(
    rows.map((r) => r.id),
    ['a1', 'note:n1', 'a2'],
  );
  assert.equal(rows[1].text, 'Shared note body');
});

test('attach defaults seed booking_document pdf', () => {
  assert.deepEqual(bookingAttachDocumentDefaults('b1'), { booking_id: 'b1', kind: 'pdf' });
});

test('booking Documents tab wires History + Attach + Create invoice', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const history = readFileSync(
    join(process.cwd(), 'src/components/booking-documents-history.tsx'),
    'utf8',
  );
  assert.match(workspace, /bookingHistoryRows/);
  assert.match(workspace, /BookingDocumentsPanel/);
  assert.match(workspace, /booking_prepare_itinerary/);
  assert.match(workspace, /\/api\/booking-files/);
  const docsPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-documents-panel.tsx'),
    'utf8',
  );
  assert.match(docsPanel, /BookingDocumentsHistory/);
  assert.match(docsPanel, /\+ Attach file/);
  assert.match(docsPanel, /Create invoice/);
  assert.match(history, /booking-history-table/);
  assert.match(docsPanel, /only sent after you approve/);
  assert.match(docsPanel, /Prepare itinerary/);
  assert.match(docsPanel, /Mark sent/);
  assert.match(docsPanel, /Sending is not connected\. Draft only\./);
});

test('Documents keeps Plan travel-component depth when fulfillment is on', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const docsStart = workspace.indexOf('className="booking-documents-tab"');
  assert.ok(docsStart > 0);
  const docsChunk = workspace.slice(docsStart, docsStart + 80000);
  assert.match(docsChunk, /Travel & payment details/);
  assert.match(docsChunk, /travel-detail-card/);
  assert.doesNotMatch(docsChunk, /Itinerary versions/);
  assert.doesNotMatch(docsChunk, /Notes & Activity/);
});
