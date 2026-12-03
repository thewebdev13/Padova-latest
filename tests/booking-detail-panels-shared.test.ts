import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const panels = [
  'booking-payments-panel',
  'booking-costs-panel',
  'booking-travelers-panel',
  'booking-vouchers-panel',
  'booking-extras-panel',
  'booking-referrer-panel',
  'booking-documents-panel',
] as const;

test('Expand imports the seven shared booking panels; View keeps Documents panel', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const expand = readFileSync(
    join(process.cwd(), 'src/components/booking-entry-expand-preview.tsx'),
    'utf8',
  );

  for (const name of panels) {
    const importRe = new RegExp(`from '@/components/${name}'`);
    assert.match(expand, importRe, `expand must import ${name}`);
    const tag = name
      .split('-')
      .map((p) => p[0].toUpperCase() + p.slice(1))
      .join('');
    assert.match(expand, new RegExp(`<${tag}`), `expand must render <${tag}`);
  }
  // View: Documents panel is shared; Payments/Costs/… remain inline until full Wave 3 merge.
  assert.match(workspace, /from '@\/components\/booking-documents-panel'/);
  assert.match(workspace, /<BookingDocumentsPanel/);
  assert.match(workspace, /bookingPaymentTabRows/);
  assert.match(workspace, /travel_supplier/);

  // Expand must not keep “after Save” stub bodies for these tabs.
  assert.doesNotMatch(expand, /Not set — change on Costs after Save/);
  assert.doesNotMatch(expand, /Cost detail lines \(points \/ stock \/ card\) after Save/);
  assert.doesNotMatch(expand, /How booked → Voucher \/ credit picks Owned value after Save/);
  assert.doesNotMatch(expand, /Attach files after\s+Save/);
});

test('shared panels expose data-booking-panel markers', () => {
  for (const name of panels) {
    const src = readFileSync(join(process.cwd(), `src/components/${name}.tsx`), 'utf8');
    assert.match(src, /data-booking-panel=/);
  }
  const docs = readFileSync(
    join(process.cwd(), 'src/components/booking-documents-panel.tsx'),
    'utf8',
  );
  assert.match(docs, /BookingDocumentsHistory/);
  assert.match(docs, /data-booking-panel="documents"/);
});

test('View Payments Money came in stays on the booking hash (embedded MCI)', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /embeddedOnBooking/);
  assert.match(workspace, /openMoneyCameIn/);
  assert.match(workspace, /booking_id: String\(b\.id\)/);
});
