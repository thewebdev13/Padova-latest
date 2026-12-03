import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test('Travelers tab matches mock shell: tags + paste add only', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const start = workspace.indexOf("bookingDetailTab === 'travelers' ? travelersPanel");
  assert.ok(start > 0);
  const nextTab = workspace.indexOf('bookingDetailTab ===', start + 1);
  const chunk = workspace.slice(start, nextTab > 0 ? nextTab : start + 500);
  assert.match(chunk, /travelersPanel/);
  assert.doesNotMatch(chunk, /Travel & payment details/);
  assert.doesNotMatch(chunk, /Add flight \/ stay/);
  assert.doesNotMatch(chunk, /travel-detail-card/);
});

test('Travel & payment details (fulfillment) lives on Documents, not Travelers', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const docsStart = workspace.indexOf('className="booking-documents-tab"');
  assert.ok(docsStart > 0);
  const docsEnd = workspace.indexOf('</div>\n          ) : null}', docsStart);
  const docsChunk = workspace.slice(docsStart, docsEnd > 0 ? docsEnd : docsStart + 60000);
  assert.match(docsChunk, /Travel & payment details/);
  assert.match(docsChunk, /Add flight \/ stay/);
  assert.match(docsChunk, /travel_component/);
  assert.match(docsChunk, /s\.fulfillmentEnabled/);

  const travelersPanel = workspace.slice(
    workspace.indexOf('const travelersPanel ='),
    workspace.indexOf('const customerName ='),
  );
  assert.match(travelersPanel, /booking-traveler-tags/);
  assert.match(travelersPanel, /Paste a list/);
  assert.match(travelersPanel, /onBlur/);
  assert.match(travelersPanel, /Search travelers/);
  assert.match(travelersPanel, /travelerSearchOptions/);
  assert.doesNotMatch(travelersPanel, /btn small primary/);
  assert.doesNotMatch(travelersPanel, /Travel & payment details/);
  assert.doesNotMatch(travelersPanel, /title="Travelers"/);
});
