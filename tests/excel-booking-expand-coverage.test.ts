/**
 * Prompt 5/8: matrix MISSING → 0; Expand tabs reach leftovers.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  EXCEL_BOOKING_EXPAND_COVERAGE,
  assertExpandCoverageClosed,
  expandCoverageMissingCount,
  expandCoverageOwnerDeferred,
} from '../src/lib/excel-booking-expand-coverage';

test('Expand coverage: MISSING count is 0; owner_deferred has review queue', () => {
  assert.equal(expandCoverageMissingCount(), 0);
  const gate = assertExpandCoverageClosed();
  assert.equal(gate.ok, true);
  assert.equal(gate.missing, 0);
  assert.ok(gate.ownerDeferred >= 1);
  for (const row of expandCoverageOwnerDeferred()) {
    assert.ok(row.reviewQueuePath, row.column);
    assert.match(row.reviewQueuePath!, /todo/);
  }
  assert.deepEqual(
    [...gate.expandTabs],
    ['payments', 'costs', 'travelers', 'vouchers', 'extras', 'referrer', 'documents'],
  );
  assert.ok(EXCEL_BOOKING_EXPAND_COVERAGE.some((r) => r.column === 'sabre' && r.status === 'covered'));
  assert.ok(EXCEL_BOOKING_EXPAND_COVERAGE.some((r) => r.column === 'Website' && r.status === 'covered'));
  assert.ok(
    EXCEL_BOOKING_EXPAND_COVERAGE.some((r) => r.column === 'Agents to avoid' && r.status === 'owner_deferred'),
  );
});

test('Expand preview wires every leftover surface from Prompt 5', () => {
  const preview = readFileSync(
    join(process.cwd(), 'src/components/booking-entry-expand-preview.tsx'),
    'utf8',
  );
  assert.match(preview, /HOW_BOOKED_PRESETS/);
  assert.match(preview, /Cap1PmFieldGroup/);
  assert.match(preview, /Pricing helpers/);
  assert.match(preview, /Sheet extras/);
  assert.match(preview, /sabre_reference/);
  assert.match(preview, /sheet_account/);
  assert.match(preview, /sheet_paid_text/);
  assert.match(preview, /creditsPointsPath/);
  assert.match(preview, /No voucher or credit evidence yet|TC voucher paid/);
  assert.match(preview, /BookingExtrasPanel/);
  assert.match(preview, /BookingReferrerPanel/);
  assert.match(preview, /document_label/);
  assert.match(preview, /BookingDocumentsPanel/);
  assert.match(preview, /BOOKING_COST_QUICK_ADDS/);
  const extrasPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-extras-panel.tsx'),
    'utf8',
  );
  const docsPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-documents-panel.tsx'),
    'utf8',
  );
  assert.match(extrasPanel, /No extras yet/);
  assert.match(docsPanel, /\+ Attach file/);
  assert.match(docsPanel, /Create invoice/);
});
