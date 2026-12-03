import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Design layout must not break Plan money paths (F01–F08).
 * Behavioral coverage lives in booking-entry-submit / revise / money-came-in / how-booked / card-fees.
 * This file guards wiring after the mock-simple rebuild.
 */
test('F01–F08 wiring intact after mock Simple / list / MCI layout', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const mci = readFileSync(join(process.cwd(), 'src/components/money-came-in.tsx'), 'utf8');

  // F01 — Paid now → receipt + allocate on create
  assert.match(entry, /received/);
  assert.match(entry, /receipt_method/);
  assert.match(entry, /allocate_to_booking|customer_payment|received/);

  // F02 / F03 — revise money readonly; blank ≠ invent
  assert.match(entry, /reviseMoneyReadonly/);
  assert.match(entry, /pendingNewTravelers/);

  // F04 — mock paste travelers commit on save
  assert.match(entry, /booking-mock-traveler-paste/);
  assert.match(entry, /travelerNames\(traveler\)/);
  assert.match(entry, /Same as customer/);

  // F05 — How paid when Paid now > 0; card fee separate
  assert.match(entry, /Choose How paid for Paid now/);
  assert.match(entry, /isCardPaymentMethod/);

  // F06 — How booked presets on Expand
  assert.match(entry, /HOW_BOOKED_PRESETS|howBookedVisibility|how_booked/);

  // F07 / F08 — Money came in fill + booking CTA seed
  assert.match(mci, /moneyCameInFillAllocations/);
  assert.match(mci, /leftover_cents|Left over/);
  assert.match(workspace, /openMoneyCameIn/);
  assert.match(workspace, /mci_booking|readMoneyCameInSeed|MoneyCameIn/);
});
