import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test('Edit page has no ×; New booking module has Close', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(entry, /moduleMode \|\| !pageMode/);
  assert.match(entry, /booking-entry-module-backdrop/);
  assert.match(css, /\.booking-entry-page-shell \.booking-entry-close/);
  assert.match(css, /display: none !important/);
  assert.match(css, /\.booking-entry-module-backdrop/);
});
