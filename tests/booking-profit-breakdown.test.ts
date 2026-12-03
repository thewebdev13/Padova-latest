/**
 * PDF Feedback #2 — profit breakdown UI is wired (Simple footer + Expand).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const root = join(process.cwd());

test('BookingProfitBreakdown component exists and formats SAMPLE-style amounts', () => {
  const src = readFileSync(join(root, 'src/components/booking-profit-breakdown.tsx'), 'utf8');
  assert.match(src, /booking-mock-profit-breakdown/);
  assert.match(src, /profit-incomplete-hint/);
  assert.match(src, /Sale stays neutral/);
  assert.match(src, /amount_cents == null\) return '—'/);
});

test('Simple footer and Expand wire BookingProfitBreakdown + badges', () => {
  const entry = readFileSync(join(root, 'src/components/booking-entry.tsx'), 'utf8');
  const expand = readFileSync(
    join(root, 'src/components/booking-entry-expand-preview.tsx'),
    'utf8',
  );
  assert.match(entry, /import BookingProfitBreakdown/);
  assert.match(entry, /<BookingProfitBreakdown draftProfit=\{draftProfit\}/);
  assert.match(entry, /profit-badge is-estimated/);
  assert.match(entry, /profit-badge is-needs-info/);
  assert.doesNotMatch(entry, /howBooked \|\| draftProfit\.breakdown\.length/);
  assert.match(expand, /import BookingProfitBreakdown/);
  assert.match(expand, /\{draftProfit \? \([\s\S]*<BookingProfitBreakdown/);
  assert.match(expand, /profit-badge is-estimated/);
  assert.match(expand, /profit-badge is-needs-info/);
  assert.match(entry, /isRevise\s*\?\s*'Select a customer before saving\.'/);
});

test('negative profit uses is-loss (red) not green-only ok', () => {
  const entry = readFileSync(join(root, 'src/components/booking-entry.tsx'), 'utf8');
  const css = readFileSync(join(root, 'src/app/globals.css'), 'utf8');
  assert.match(entry, /booking-mock-calc-value is-loss/);
  assert.match(css, /\.booking-mock-calc-value\.is-loss\s*\{[^}]*#b42318/s);
  assert.match(css, /\.customer-money-summary dd\.is-loss\s*\{[^}]*#b42318/s);
});
