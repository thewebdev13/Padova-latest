import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test('Bookings home list keeps Status readable (no vertical letter crush)', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /booking-table-home/);
  assert.match(workspace, /layout\?: 'home' \| 'detail'/);
  assert.match(workspace, /opts\?\.layout === 'home'/);

  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(css, /\.booking-table\.booking-table-home table[\s\S]*?min-width:\s*980px/);
  assert.match(
    css,
    /\.booking-table\.booking-table-home td[\s\S]*?overflow-wrap:\s*normal/,
  );
  assert.match(
    css,
    /\.booking-table\.booking-table-home td:last-child[\s\S]*?min-width:\s*160px/,
  );
  assert.match(
    css,
    /\.booking-table\.booking-table-home td:last-child \.badge[\s\S]*?white-space:\s*nowrap/,
  );
  assert.match(
    css,
    /\.booking-table\.booking-table-home td:last-child \.badge[\s\S]*?writing-mode:\s*horizontal-tb/,
  );
  // Narrow viewports must not turn home list into a 2-col grid that hides Status.
  assert.match(css, /\.booking-table:not\(\.booking-table-home\) thead/);
  assert.doesNotMatch(
    css,
    /@media \(max-width: 800px\)[\s\S]{0,200}\.booking-table thead \{\s*display:\s*none/,
  );
});

test('Mock Simple form controls share one 42px height', () => {
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(
    css,
    /\.booking-entry\.booking-entry-mock-simple \.form-field select[\s\S]*?height:\s*42px/,
  );
  assert.match(css, /\.booking-mock-traveler-control[\s\S]*?height:\s*42px/);
  assert.match(
    css,
    /\.booking-entry\.booking-entry-mock-simple \.search-select-control input[\s\S]*?height:\s*42px/,
  );
});

test('Bookings More filters use stacked rows (not mixed orphan buttons)', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /booking-list-more-body/);
  assert.match(workspace, /booking-list-more-fields/);
  assert.match(workspace, /aria-label="Lifecycle status"/);
  assert.match(workspace, /Refund pending/);
  assert.doesNotMatch(
    workspace,
    /booking-list-more-filters[\s\S]{0,400}transactions-filter-group/,
  );
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(css, /\.booking-list-more-fields[\s\S]*?grid-template-columns:\s*repeat\(4/);
  assert.match(css, /\.booking-list-more-field select[\s\S]*?height:\s*40px/);
});
