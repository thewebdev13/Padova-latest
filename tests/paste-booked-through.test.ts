import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  isPasteSourceConfirmationLabel,
  parseQuickPaste,
  resolveBookingSourceMethodFromPaste,
  saleLabelRank,
} from '../src/lib/quick-paste';

test('Customer Price beats Cost when both map to sale (Plan QA $700 vs $790.60)', () => {
  const costFirst = parseQuickPaste(`Cost: 790.60
Customer Price: 700.00
Booked Through: Capital One Travel`);
  assert.equal(costFirst.fields.sale, '700.00');
  assert.equal(costFirst.fields.paste_cost, '790.60');
  assert.equal(saleLabelRank('Customer Price'), 100);
  assert.ok(saleLabelRank('Customer Price') > saleLabelRank('Cost'));

  const priceFirst = parseQuickPaste(`Customer Price: 700
Cost: 790.60`);
  assert.equal(priceFirst.fields.sale, '700');
  assert.equal(priceFirst.fields.paste_cost, '790.60');
});

test('Confirmation at {channel} promotes to booking_source_confirmation', () => {
  assert.equal(isPasteSourceConfirmationLabel('Confirmation at Capital One Travel'), true);
  const paste = parseQuickPaste(
    `Booked Through: Capital One Travel
Confirmation at Capital One Travel: CAP1-99821
Airline PNR: AB12CD`,
  );
  assert.equal(paste.fields.method, 'Capital One Travel');
  assert.equal(paste.fields.booking_source_confirmation, 'CAP1-99821');
  assert.equal(paste.fields.primary_reference, 'AB12CD');
});

test('Booked Through resolves when product filter would miss the channel', () => {
  const methods = [
    { id: 'gds', name: 'GDS', products: ['Flight'] },
    { id: 'cap1', name: 'Capital One', products: ['Flight', 'Hotel'] },
  ];
  assert.equal(
    resolveBookingSourceMethodFromPaste(methods, 'Capital One Travel', 'Hotel')?.id,
    'cap1',
  );
  // Product blank / Other → still unique Cap1 soft match across all methods.
  assert.equal(
    resolveBookingSourceMethodFromPaste(methods, 'Capital One Travel', '')?.id,
    'cap1',
  );
  assert.equal(
    resolveBookingSourceMethodFromPaste(methods, 'Capital One Travel', 'Other')?.id,
    'cap1',
  );
});

test('booking entry uses resolveBookingSourceMethodFromPaste + paste_cost', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /resolveBookingSourceMethodFromPaste/);
  assert.match(entry, /paste_cost/);
});
