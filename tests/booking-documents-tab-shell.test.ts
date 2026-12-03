import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

function documentsTabChunk(workspace: string): string {
  const start = workspace.indexOf('className="booking-documents-tab"');
  assert.ok(start > 0);
  const marked = workspace.indexOf('booking-documents-tab-end', start);
  const end = workspace.indexOf('</BookingDetailShell>', start);
  const stop = end > 0 ? end : marked > 0 ? marked : start + 20000;
  return workspace.slice(start, stop);
}

test('Documents tab matches mock shell: History + Attach/Invoice first; Plan extras secondary', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const history = readFileSync(
    join(process.cwd(), 'src/components/booking-documents-history.tsx'),
    'utf8',
  );
  const chunk = documentsTabChunk(workspace);
  const docsPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-documents-panel.tsx'),
    'utf8',
  );
  assert.match(chunk, /BookingDocumentsPanel/);
  assert.match(docsPanel, /BookingDocumentsHistory/);
  assert.match(history, /<b>History<\/b>/);
  assert.match(history, /booking-history-table/);
  assert.match(chunk, /Record change/);
  assert.match(chunk, /Add note/);
  assert.match(docsPanel, /<b>Documents<\/b>/);
  assert.match(docsPanel, /\+ Attach file/);
  assert.match(docsPanel, /Create invoice/);
  assert.match(docsPanel, /only sent after you approve/);
  assert.match(docsPanel, /Prepare itinerary/);
  assert.match(docsPanel, /Mark sent/);
  assert.match(docsPanel, /disabled aria-disabled="true"/);
  assert.match(chunk, /Related bookings/);
  assert.match(chunk, /Travel & payment details/);
  assert.match(chunk, /booking-documents-plan-more/);
  assert.doesNotMatch(chunk, /title="History"/);
  assert.doesNotMatch(chunk, /title="Documents"/);
  assert.doesNotMatch(chunk, /Itinerary versions/);
  assert.doesNotMatch(chunk, /Notes & Activity/);
  assert.doesNotMatch(chunk, /grid-2/);
  const panelAt = chunk.indexOf('BookingDocumentsPanel');
  const planAt = chunk.indexOf('booking-documents-plan-more');
  assert.ok(panelAt > 0 && planAt > panelAt);
});

test('Owner historical sources stay available on Documents without versions dump', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const chunk = documentsTabChunk(workspace);
  assert.match(chunk, /HistoricalSourceDetails/);
  assert.match(chunk, /s\.actor\.role === 'OWNER'/);
});
