import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test('Costs tab matches mock shell: summary + quick adds first; How booked under details', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const costsStart = workspace.indexOf("bookingDetailTab === 'costs'");
  assert.ok(costsStart > 0);
  const nextTab = workspace.indexOf('bookingDetailTab ===', costsStart + 1);
  const costsChunk = workspace.slice(costsStart, nextTab > 0 ? nextTab : costsStart + 40000);
  assert.doesNotMatch(costsChunk, /title="Costs"/);
  assert.match(costsChunk, /booking-cost-lines/);
  assert.match(costsChunk, /BookingCostsPanel/);
  const costsPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-costs-panel.tsx'),
    'utf8',
  );
  assert.match(costsPanel, /Cost on this booking/);
  assert.match(costsPanel, /BOOKING_COST_QUICK_ADDS/);
  assert.match(costsChunk, /BOOKING_COST_QUICK_ADDS/);
  assert.match(costsChunk, /BOOKING_COST_CANCEL_DISPOSITIONS/);
  assert.match(costsChunk, /booking-tab-plan-more/);
  assert.match(costsChunk, /aria-label="How booked"/);
  assert.match(costsChunk, /bookingHowBookedCostFacts/);
  assert.doesNotMatch(costsChunk, /detail-label">Acquisition cost/);
  assert.doesNotMatch(costsChunk, /Actual Net Cost/);
  assert.doesNotMatch(costsChunk, /seller-commission-row/);
  assert.doesNotMatch(costsChunk, /Generated credit \/ recovered value/);
  assert.doesNotMatch(costsChunk, /Current profit · received commission only/);
  assert.doesNotMatch(costsChunk, /Source payments & balances/);
});

test('Commission overview lives on Money Back, not Costs', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /bookingDetailTab === 'money_back'/);
  assert.doesNotMatch(
    workspace,
    /bookingDetailTab === 'costs'[\s\S]{0,8000}Primary IATA \/ partner/,
  );
});
