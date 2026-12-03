/**
 * Prompt 6/8: booking-flow responsive CSS gates (390–1440).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const css = () => readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');

test('Prompt 6 booking-flow CSS: sticky save + viewport breakpoints', () => {
  const src = css();
  assert.match(src, /Prompt 6\/8 — booking-flow responsive/);
  assert.match(src, /position:\s*sticky/);
  assert.match(src, /\.booking-entry\.booking-entry-page \.modal-footer\.booking-mock-footer/);
  assert.match(src, /min-height:\s*44px/);
  assert.match(src, /@media \(max-width: 1023px\)/);
  assert.match(src, /@media \(max-width: 767px\)/);
  assert.match(src, /@media \(max-width: 419px\)/);
  assert.match(src, /@media \(min-width: 1280px\)/);
  assert.match(src, /@media \(min-width: 1440px\)/);
  assert.match(src, /safe-area-inset-bottom/);
  // Sheet extras / Cap1 collapse — no horizontal page blowout.
  assert.match(src, /booking-mock-sheet-extras[\s\S]{0,200}1fr !important/);
  assert.match(src, /cap1-pm-grid[\s\S]{0,120}1fr !important/);
  // Padova green primary save preserved.
  assert.match(src, /background:\s*#2a6a54/);
  // No dashboard KPI rewrite in this block.
  assert.doesNotMatch(src, /Prompt 6\/8[\s\S]{0,2500}sheet_sale_nonzero/);
});

test('Prompt 17 sticky footer clearance keeps last fields above Save', () => {
  const src = css();
  assert.match(src, /--booking-sticky-footer-clearance:\s*168px/);
  assert.match(src, /padding-bottom:\s*var\(--booking-sticky-footer-clearance\)/);
  assert.match(src, /scroll-margin-bottom:\s*calc\(var\(--booking-sticky-footer-clearance\)/);
  // Narrow phone must keep clearance (never reset padding-bottom to 8px).
  assert.match(
    src,
    /@media \(max-width: 419px\)[\s\S]*?padding:\s*12px 12px var\(--booking-sticky-footer-clearance\)/,
  );
  assert.match(
    src,
    /@media \(max-width: 767px\)[\s\S]*?--booking-sticky-footer-clearance:\s*320px/,
  );
});

test('Responsive fixture exists for viewport screenshots', () => {
  assert.equal(
    existsSync(join(process.cwd(), '.tmp/booking-flow-responsive-fixture.html')),
    true,
  );
});
