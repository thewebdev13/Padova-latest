import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  collectSheetEvidenceHints,
  sheetEvidenceHasOpenMoney,
  sheetEvidenceHasReview,
} from '../src/lib/sheet-evidence';
import {
  assertSheetColumnCoverageComplete,
  allSheetColumnCoverage,
} from '../src/lib/sheet-column-coverage';
import { classifyAccountingRow } from '../src/lib/history-accounting-sheet';
import { classifyPmRow } from '../src/lib/history-pm-sheet';

test('sheet column coverage maps 20 PRIMARY + 26 PM (100%)', () => {
  const gate = assertSheetColumnCoverageComplete(allSheetColumnCoverage());
  assert.equal(gate.ok, true);
  assert.equal(gate.primary, 20);
  assert.equal(gate.pm, 26);
  assert.deepEqual(gate.unmapped, []);
});

test('PRIMARY classify persists sabre / voucher conf / account / notes as evidence fields', () => {
  const cells = Array(19).fill('');
  cells[0] = 'Ada';
  cells[3] = '100.00';
  cells[5] = '40';
  cells[11] = 'Jan 5, 2026';
  cells[12] = 'Jan 21, 2026';
  cells[14] = 'SABRE1';
  cells[15] = 'HTL-998';
  cells[16] = 'Cap1 main';
  cells[18] = 'Call customer';
  const d = classifyAccountingRow(2, cells);
  assert.equal(d.action, 'post');
  if (d.action === 'post') {
    assert.equal(d.sabreText, 'SABRE1');
    assert.equal(d.voucherConfirmationText, 'HTL-998');
    assert.equal(d.accountText, 'Cap1 main');
    assert.equal(d.notesText, 'Call customer');
  }
});

test('PM classify keeps Denied / not cap1 / agent notes (never sale)', () => {
  const cells = Array(26).fill('');
  cells[1] = 'Client';
  cells[14] = 'ABC123';
  cells[16] = 'CAP199';
  cells[20] = 'denied';
  cells[21] = '50';
  cells[22] = 'yes';
  cells[24] = 'Avoid X';
  cells[25] = 'Agent Y';
  const d = classifyPmRow(2, cells);
  assert.equal(d.action, 'attach');
  if (d.action === 'attach') {
    assert.equal(d.deniedRateText, 'denied');
    assert.equal(d.deniedAmountText, '50');
    assert.equal(d.notCap1Text, 'yes');
    assert.equal(d.agentsToAvoidText, 'Avoid X');
    assert.equal(d.goodAgentText, 'Agent Y');
  }
});

test('collectSheetEvidenceHints surfaces Paid → post receipt CTA; denied → review', () => {
  const hints = collectSheetEvidenceHints([
    {
      source_system: '2026-accounting-csv',
      tab: 'accounting',
      row: 10,
      original_fields: {
        paid_text: 'zelle 200',
        paid_cash_text: '',
        tc_voucher_paid_text: 'TC-1',
        payed_cc_text: 'cc ok',
        travel_credit_text: '500',
        denied_amount_text: '25',
        notes: 'follow up',
        money_note: 'never post',
      },
    },
  ]);
  assert.ok(hints.some((h) => h.kind === 'paid' && h.postReceiptCta));
  assert.ok(hints.some((h) => h.kind === 'payed_cc' && h.postReceiptCta));
  assert.ok(hints.some((h) => h.kind === 'tc_voucher' && h.creditsCta));
  assert.ok(hints.some((h) => h.kind === 'travel_credit' && h.creditsCta));
  assert.ok(hints.some((h) => h.kind === 'denied' && h.reviewOnly));
  assert.ok(hints.some((h) => h.kind === 'notes' && h.reviewOnly));
  assert.equal(sheetEvidenceHasOpenMoney(hints), true);
  assert.equal(sheetEvidenceHasReview(hints), true);
  // money_note is not an actionable Paid field
  assert.equal(
    hints.some((h) => h.value === 'never post'),
    false,
  );
});

test('workspace wires collapsed SheetEvidencePanel; MCI opens only on confirm', () => {
  const src = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(src, /SheetEvidencePanel/);
  assert.match(src, /onPostReceipt/);
  assert.match(src, /bookingMciOpen/);
  assert.match(src, /setBookingMciOpen\(false\)/);
  const panel = readFileSync(join(process.cwd(), 'src/components/sheet-evidence-panel.tsx'), 'utf8');
  assert.match(panel, /Confirm receipt/);
  assert.match(panel, /<details className="sheet-evidence-panel"/);
});
