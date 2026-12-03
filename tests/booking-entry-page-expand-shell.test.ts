import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test('Page Expand shows mock Expanded shell (tabs) without saving on toggle', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /BOOKING_ENTRY_DEPTH\.simple/);
  assert.match(entry, /BOOKING_ENTRY_DEPTH\.expand/);
  assert.match(entry, /const pageExpand = pageMode && !simpleMode/);
  assert.match(entry, /const mockCard = pageMode/);
  assert.match(entry, /booking-entry-mock-expand/);
  assert.match(entry, /BookingEntryExpandPreview/);
  assert.match(entry, /Display-only switch — never save/);
  assert.match(entry, /setEntryDepth\(BOOKING_ENTRY_DEPTH\.expand\)/);
  assert.match(entry, /bookingEntryValuesForDepth\(old, BOOKING_ENTRY_DEPTH\.expand\)/);
  // Primary Save opens shareable URL; secondary returns to Bookings; Expand toggle never saves.
  assert.match(entry, /Primary Save → shareable booking URL/);
  assert.match(entry, /openAfterSaveRef\.current = true/);
  assert.match(entry, /Save and go to Bookings/);
  assert.doesNotMatch(
    entry,
    /setEntryDepth\(BOOKING_ENTRY_DEPTH\.expand\)[\s\S]{0,200}void save/,
  );
  // Edit Expand footer = Cancel + Save; New Expand keeps dual Save buttons.
  assert.match(entry, /\{isRevise \? \(/);
  assert.match(entry, /Save and go to Bookings/);
  assert.match(entry, /Simple only — Expand matches mock Expanded/);
  assert.match(entry, /mockCard && !pageExpand/);
  // Edit revise still routes BookingEntry page Simple card.
  const form = readFileSync(join(process.cwd(), 'src/components/command-form.tsx'), 'utf8');
  assert.match(form, /config\.kind === 'revise' && props\.presentation === 'page'/);
  assert.match(form, /<BookingEntry/);
});

test('Expand preview component has mock tabs and money strip', () => {
  const preview = readFileSync(
    join(process.cwd(), 'src/components/booking-entry-expand-preview.tsx'),
    'utf8',
  );
  assert.match(preview, /BookingDetailShell/);
  assert.match(preview, /tab === 'payments'/);
  assert.match(preview, /tab === 'costs'/);
  assert.match(preview, /tab === 'travelers'/);
  assert.match(preview, /tab === 'vouchers'/);
  assert.match(preview, /tab === 'extras'/);
  assert.match(preview, /tab === 'referrer'/);
  assert.match(preview, /tab === 'documents'/);
  assert.match(preview, /showMoneyBack=\{false\}/);
  assert.doesNotMatch(preview, /tab === 'money_back'/);
  assert.match(preview, /booking-money-sum/);
  assert.match(preview, /booking-facts-strip/);
  // Mock Expand strip: Sale · Paid · Cost · Profit · Balance.
  assert.match(preview, /booking-money-sum-label">Profit/);
  assert.doesNotMatch(preview, /booking-money-sum-label">Confirmed/);
  assert.doesNotMatch(preview, /booking-money-sum-label">Expected/);
  assert.match(preview, /receipt_reference/);
  assert.doesNotMatch(preview, /payment_reference/);
  // New Expand blank money = "—" (not Incomplete wall); revise keeps Incomplete.
  assert.match(preview, /Entry Expand blank = "—"/);
  assert.match(preview, /blankAsIncomplete = isRevise/);
  assert.match(preview, /BookingPaymentsPanel/);
  assert.match(preview, /booking-payments-sheet-note/);
  const paymentsPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-payments-panel.tsx'),
    'utf8',
  );
  assert.match(paymentsPanel, /booking-payments-footer/);
  assert.doesNotMatch(preview, /booking-entry-expand-hint/);
  // Facts strip: pass trip_type so Return is labeled (not a bare "—").
  assert.match(preview, /travelDateLabels\([\s\S]*trip_type/);
  assert.match(preview, /dateLabels\.end \? \(/);
  // Stacked label/value cells (no inline wrap crush).
  assert.match(preview, /booking-facts-strip-label/);
  assert.match(preview, /booking-facts-strip has-return/);
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(css, /\.booking-money-sum \{[\s\S]*?grid-template-columns:\s*repeat\(5/);
  assert.match(css, /\.booking-facts-strip\.has-return \{[\s\S]*?grid-template-columns:\s*repeat\(5/);
  assert.match(
    css,
    /\.booking-payments-inline \{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)\s+minmax\(0,\s*1fr\)\s+minmax\(0,\s*1\.4fr\)/,
  );
});

test('Expand Costs exposes How booked chips before Save (Plan)', () => {
  const preview = readFileSync(
    join(process.cwd(), 'src/components/booking-entry-expand-preview.tsx'),
    'utf8',
  );
  assert.match(preview, /HOW_BOOKED_PRESETS/);
  assert.match(preview, /how-booked-chip/);
  assert.match(preview, /onSelectHowBooked/);
  assert.match(preview, /Blank Paid now = Incomplete/);
  assert.match(preview, /showCap1Hints/);
  assert.match(preview, /showVoucherFunding/);
  assert.match(preview, /showOutsideSeller/);
  assert.match(preview, /BOOKING_COST_QUICK_ADDS/);
  assert.match(preview, /BookingCostsPanel/);
  const paymentsPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-payments-panel.tsx'),
    'utf8',
  );
  assert.match(paymentsPanel, /Extra stays as customer credit/);
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /applyHowBookedPreset/);
  assert.match(entry, /onSelectHowBooked=\{applyHowBookedPreset\}/);
  assert.match(entry, /paidCents=\{[\s\S]*?\? null[\s\S]*?: received/);
  assert.match(entry, /!pageExpand/);
});

test('Page Simple still uses mock one-card; Expand uses preview (not old how/cost/more tabs)', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /mockCard \? \([\s\S]*booking-mock-people-row/);
  assert.match(entry, /booking-mock-traveler-paste/);
  assert.match(entry, /BookingEntryExpandPreview/);
  assert.doesNotMatch(entry, /booking-mock-expand-tabs/);
  assert.doesNotMatch(entry, /\['how', 'How booked'\]/);
});

test('Expand Referrer + Documents match View shell fields', () => {
  const preview = readFileSync(
    join(process.cwd(), 'src/components/booking-entry-expand-preview.tsx'),
    'utf8',
  );
  assert.doesNotMatch(preview, /referrer_name_draft/);
  assert.doesNotMatch(preview, /\+ Referrer/);
  assert.match(preview, /BookingReferrerPanel/);
  assert.match(preview, /referrer_note/);
  assert.match(preview, /referrer_share/);
  assert.match(preview, /document_label/);
  assert.match(preview, /BookingDocumentsPanel/);
  const referrerPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-referrer-panel.tsx'),
    'utf8',
  );
  const docsPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-documents-panel.tsx'),
    'utf8',
  );
  assert.match(referrerPanel, /booking-referrer-fields/);
  assert.match(docsPanel, /No history yet/);
  assert.match(docsPanel, /\+ Attach file/);
  assert.match(docsPanel, /Create invoice/);
  assert.match(docsPanel, /only sent after you approve/);
  assert.doesNotMatch(
    preview,
    /tab === 'documents'[\s\S]{0,800}change\('notes'/,
  );
});

test('Expand Costs reaches $$/%/online + sheet extras; Vouchers → Credits', () => {
  const preview = readFileSync(
    join(process.cwd(), 'src/components/booking-entry-expand-preview.tsx'),
    'utf8',
  );
  assert.match(preview, /Pricing helpers \(\$\$ \/ % \/ online\)/);
  assert.match(preview, /fixed_margin/);
  assert.match(preview, /discount_percent/);
  assert.match(preview, /sabre_reference/);
  assert.match(preview, /sheet_paid_cash/);
  assert.match(preview, /sheet_tc_voucher/);
  assert.match(preview, /Paid \(sheet note\)/);
  assert.match(preview, /creditsPointsPath/);
  assert.match(preview, /sheetReviewQueuePath/);
  // Same Cost quick-adds as View booking (Points / stock / cash / fee / other).
  assert.match(preview, /BOOKING_COST_QUICK_ADDS/);
  const costsPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-costs-panel.tsx'),
    'utf8',
  );
  assert.match(costsPanel, /Cost on this booking/);
});

test('Expand Extras is What · Sale · Cost; Payments shows Card fees like Simple', () => {
  const preview = readFileSync(
    join(process.cwd(), 'src/components/booking-entry-expand-preview.tsx'),
    'utf8',
  );
  assert.match(preview, /tab === 'extras'/);
  assert.match(preview, /BookingExtrasPanel/);
  const extrasPanel = readFileSync(
    join(process.cwd(), 'src/components/booking-extras-panel.tsx'),
    'utf8',
  );
  assert.match(extrasPanel, />What</);
  assert.match(extrasPanel, />Sale</);
  assert.match(extrasPanel, />Cost</);
  assert.match(extrasPanel, /\+ Extra/);
  assert.match(preview, /isCardPaymentMethod/);
  assert.match(preview, /receipt_customer_card_fee/);
  assert.match(preview, /receipt_padova_card_cost/);
});
