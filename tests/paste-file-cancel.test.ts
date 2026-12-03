import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test('booking-entry paste file read can be stopped with Esc / Cancel', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /readingPasteFile/);
  assert.match(entry, /stopPasteFileRead/);
  assert.match(entry, /pasteReadAbortRef/);
  assert.match(entry, /signal: controller\.signal/);
  assert.match(entry, /Esc or Cancel to stop/);
  assert.match(entry, /Stop reading/);
  // Esc must not be blocked solely by busy while a file is reading.
  assert.match(entry, /if \(readingPasteFile\) \{[\s\S]*stopPasteFileRead/);
});

test('page revise keeps change fees collapsed under More', () => {
  const form = readFileSync(join(process.cwd(), 'src/components/command-form.tsx'), 'utf8');
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(form, /config\.kind === 'revise' && presentation === 'page'/);
  assert.match(form, /More · change fees, product, confirmation \/ documents/);
  assert.match(form, /'fare_difference'/);
  assert.match(ws, /reason: String\(defaults\.reason \|\| ''\)\.trim\(\) \|\| 'Update booking details'/);
});
