import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test('root layout sets mobile-safe viewport', () => {
  const layout = readFileSync(join(process.cwd(), 'src/app/layout.tsx'), 'utf8');
  assert.match(layout, /export const viewport/);
  assert.match(layout, /width:\s*['"]device-width['"]/);
  assert.match(layout, /initialScale:\s*1/);
});

test('New/Edit booking Simple has narrow-viewport footer and grid rules', () => {
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(css, /\.booking-entry\.booking-entry-mock-simple/);
  assert.match(css, /\.booking-mock-calc/);
  assert.match(css, /\.modal-footer\.booking-mock-footer/);
  // Phone / narrow (≤720): footer stacks, form grid one column, title row wraps.
  assert.match(
    css,
    /@media \(max-width: 720px\)[\s\S]*booking-entry-mock-simple[\s\S]*booking-mock-footer[\s\S]*flex-direction:\s*column/,
  );
  assert.match(
    css,
    /@media \(max-width: 720px\)[\s\S]*booking-entry-mock-simple[\s\S]*form-grid[\s\S]*grid-template-columns:\s*1fr/,
  );
  assert.match(
    css,
    /@media \(max-width: 720px\)[\s\S]*booking-entry-title-row[\s\S]*flex-direction:\s*column/,
  );
});

test('booking entry page shell and depth toggle stay available on page mode', () => {
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(css, /\.booking-entry-page-shell/);
  assert.match(css, /\.booking-entry-depth/);
  assert.match(css, /\.booking-entry-title-row/);
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /presentation === 'page'/);
  assert.match(entry, /booking-entry-page-shell/);
  assert.match(entry, /aria-label="Booking entry depth"/);
  assert.match(entry, /Simple/);
  assert.match(entry, /Expand/);
});

test('booking entry avoids mock blue theme tokens', () => {
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  const mockBlock = css.slice(
    css.indexOf('.booking-entry.booking-entry-mock-simple'),
    css.indexOf('.booking-entry.booking-entry-mock-simple') + 2500,
  );
  assert.doesNotMatch(mockBlock, /#1[Dd]4[Ee][Dd]8/);
  assert.doesNotMatch(mockBlock, /Inter,/);
});
