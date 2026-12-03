import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BOOKING_DETAIL_SHELL_COMPONENT,
  BOOKING_ENTRY_SHELL_RULES,
} from '../src/lib/booking-entry-shell';
import { bookingHistoryRows } from '../src/lib/booking-documents-tab';

test('View and Expand both import the same BookingDetailShell', () => {
  assert.equal(BOOKING_DETAIL_SHELL_COMPONENT, 'BookingDetailShell');
  assert.ok(BOOKING_ENTRY_SHELL_RULES.includes('shared_booking_detail_shell'));

  const shell = readFileSync(
    join(process.cwd(), 'src/components/booking-detail-shell.tsx'),
    'utf8',
  );
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const expand = readFileSync(
    join(process.cwd(), 'src/components/booking-entry-expand-preview.tsx'),
    'utf8',
  );

  assert.match(shell, /export default function BookingDetailShell/);
  assert.match(shell, /BOOKING_DETAIL_TABS/);
  assert.match(shell, /data-booking-detail-shell/);

  assert.match(workspace, /import BookingDetailShell from/);
  assert.match(expand, /import BookingDetailShell from/);
  assert.ok(workspace.includes("from '@/components/booking-detail-shell'"));
  assert.ok(expand.includes("from '@/components/booking-detail-shell'"));
  assert.match(workspace, /<BookingDetailShell/);
  assert.match(expand, /<BookingDetailShell/);

  // Shared Documents history via BookingDocumentsPanel (never split again).
  assert.match(workspace, /import BookingDocumentsPanel from/);
  assert.match(expand, /import BookingDocumentsPanel from/);
  assert.ok(workspace.includes("from '@/components/booking-documents-panel'"));
  assert.ok(expand.includes("from '@/components/booking-documents-panel'"));
  const docsPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-documents-panel.tsx'),
    'utf8',
  );
  assert.match(docsPanel, /import BookingDocumentsHistory from/);
  assert.match(docsPanel, /<BookingDocumentsHistory/);
  assert.match(workspace, /<BookingDocumentsPanel/);
  assert.match(expand, /<BookingDocumentsPanel/);

  // Wave 1 non-regressions on View.
  assert.doesNotMatch(workspace, /booking-sheet-glance/);
  assert.doesNotMatch(workspace, /Confirmed and Expected profit/);
  assert.match(workspace, /Sale Paid Cost Profit Balance/);
  assert.match(workspace, /moneyCameInOpen=\{bookingMciOpen\}/);
});

test('payment history text is visible via bookingHistoryRows summary path', () => {
  const rows = bookingHistoryRows(
    [
      {
        id: 'pay1',
        created_at: '2026-12-01T12:00:00Z',
        kind: 'payment',
        summary: 'Owner recorded $25.00 Zelle receipt against PDV-1611.',
      },
    ],
    [],
  );
  assert.equal(rows.length, 1);
  assert.match(rows[0].text, /Zelle receipt/);
});
