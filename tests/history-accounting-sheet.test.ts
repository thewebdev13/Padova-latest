import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase, migrate, type Database } from '../src/lib/db';
import { economics } from '../src/lib/finance';
import {
  assertPrimarySaleCoverage,
  classifyAccountingRow,
  excelSerialToISO,
  FINAL_ACCOUNTING_CSV_RELATIVE,
  parseAccountingCsv,
  PRIMARY_SALE_PRICED_ROWS,
  PRIMARY_SALE_SPREADSHEET_TOTAL_CENTS,
  readSalePriceCell,
  sheetDateToISO,
} from '../src/lib/history-accounting-sheet';
import { rehearseAccountingRows } from '../src/lib/history-accounting-rehearsal';
import { readFileSync } from 'node:fs';

const header = [
  'Customer',
  '',
  '',
  'Sale Price',
  'Paid',
  'cost',
  'Paid Cash',
  'TC voucher paid',
  'online price',
  'Pax',
  'Route/stay',
  'date booked',
  'Date of travel',
  'airline Confirmation ',
];

function row(cells: string[]) {
  const line = Array(19).fill('');
  cells.forEach((value, index) => {
    line[index] = value;
  });
  return line;
}

let db: Database;
before(async () => {
  db = await createDatabase(true);
  await migrate(db);
});
after(async () => {
  await db.close();
});

test('excel serial 46027 is 5 January 2026', () => {
  assert.equal(excelSerialToISO(46027), '2026-01-05');
});

test('client CSV English dates parse without inventing', () => {
  assert.equal(sheetDateToISO('Jan 5, 2026'), '2026-01-05');
  assert.equal(sheetDateToISO('January 07, 2026'), '2026-01-07');
  assert.equal(sheetDateToISO('February 20, 2026'), '2026-02-20');
  assert.equal(sheetDateToISO('EWR - VIE'), null);
  assert.equal(sheetDateToISO(''), null);
});

test('final accounting CSV header and a dated sale row classify for post', () => {
  const matrix = parseAccountingCsv(
    [
      'Customer,$$,%,Sale Price,Paid,cost,Paid Cash,TC voucher paid,online price,Pax,Route/stay,date booked,Date of travel,airline Confirmation ,sabre,voucher/airline hotel confirmation ,account ,cap1 confirmation ,notes,',
      'Ada Example,,,100.50,zelle,,40.00,,,Ada Example,JFK to TLV,"Jan 5, 2026","January 21, 2026",ABC123,,,,,,',
    ].join('\n'),
  );
  assert.equal(matrix[0][3], 'Sale Price');
  const decision = classifyAccountingRow(2, matrix[1]);
  assert.equal(decision.action, 'post');
  if (decision.action === 'post') {
    assert.equal(decision.saleCents, 10050);
    assert.equal(decision.bookedOn, '2026-01-05');
    assert.equal(decision.travelDate, '2026-01-21');
    assert.equal(decision.confirmation, 'ABC123');
  }
});

test('quoted multiline Pax stays one logical row', () => {
  const matrix = parseAccountingCsv(
    [
      'Customer,$$,%,Sale Price,Paid,cost,Paid Cash,TC voucher paid,online price,Pax,Route/stay,date booked,Date of travel,airline Confirmation ,',
      'Voyage,,,100.00,na,90.00,,,,"Ada Example,',
      'Bea Example",TLV-JFK,"Jan 5, 2026","January 21, 2026",ABC123,',
    ].join('\n'),
  );
  assert.equal(matrix.length, 2);
  assert.equal(matrix[1][9], 'Ada Example,\nBea Example');
  assert.equal(matrix[1][11], 'Jan 5, 2026');
  const decision = classifyAccountingRow(2, matrix[1]);
  assert.equal(decision.action, 'post');
});

test('blank cost and free-text Paid do not become money', async () => {
  const matrix = [
    header,
    row([
      'Ada Example',
      '',
      '',
      '100.50',
      'zelle note',
      '',
      '40.00',
      '',
      '',
      'Ada Example',
      'JFK to TLV',
      '46027',
      '46040',
      'ABC123',
    ]),
  ];
  const decision = classifyAccountingRow(2, matrix[1]);
  assert.equal(decision.action, 'post');
  const report = await rehearseAccountingRows(db, matrix);
  assert.equal(report.posted, 1);
  assert.equal(report.payments, 0);
  assert.equal(report.blankCostIncomplete, 1);
  const booking = (await db.query('SELECT id FROM bookings')).rows[0];
  const view = await economics(db, booking.id);
  assert.equal(Number(view.sale), 10050);
  assert.equal(view.cost_incomplete, true);
  assert.equal(view.net_economic_cost, null);
  assert.equal(Number(view.paid), 0);
});

test('explicit zero cost is known zero; >2-decimal sale half-up rounds and posts', async () => {
  const matrix = [
    header,
    row(['Bea Example', '', '', '0.00', 'na', '0', '', '', '', '', 'Hotel', '46027', '46028', '']),
    row(['Cy Example', '', '', '10.125', 'paid', '9.00', '9.00', '', '', '', 'Route', '46027', '46028', '']),
  ];
  const rounded = readSalePriceCell('10.125');
  assert.equal(rounded.kind, 'cents');
  if (rounded.kind === 'cents') {
    assert.equal(rounded.cents, 1013);
    assert.equal(rounded.roundedFromExtraDecimals, true);
  }
  const report = await rehearseAccountingRows(db, matrix);
  assert.equal(report.posted, 2);
  assert.equal(report.explicitZeroCost, 1);
  assert.equal(report.saleRoundedRows, 1);
  assert.equal(report.payments, 0);
  const cy = (
    await db.query(
      `SELECT b.id FROM bookings b JOIN parties c ON c.id=b.customer_id WHERE lower(c.name)='cy example' ORDER BY b.created_at DESC LIMIT 1`,
    )
  ).rows[0];
  assert.ok(cy?.id);
  const view = await economics(db, cy.id);
  assert.equal(Number(view.sale), 1013);
});

test('blank customer with priced sale becomes Needs Review draft (no invented name)', async () => {
  const matrix = [
    header,
    row(['', '', '', '50.00', '', '40.00', '', '', '', '', 'Route', '46027', '46028', '']),
  ];
  const decision = classifyAccountingRow(2, matrix[1]);
  assert.equal(decision.action, 'post');
  if (decision.action === 'post') {
    assert.equal(decision.blankCustomer, true);
    assert.equal(decision.saleCents, 5000);
  }
  const report = await rehearseAccountingRows(db, matrix);
  assert.equal(report.posted, 1);
  assert.equal(report.needsReviewDrafts, 1);
  assert.equal(report.payments, 0);
  const draft = (
    await db.query(
      `SELECT title, entry FROM booking_drafts WHERE entry->>'sheet_row' = '2' ORDER BY created_at DESC LIMIT 1`,
    )
  ).rows[0];
  assert.ok(draft);
  assert.match(String(draft.title), /Needs Review · blank customer/);
  assert.equal(Number(draft.entry?.sale_cents), 5000);
  assert.equal(draft.entry?.customer_name, null);
});

test('a row with sale but no dates posts as Missing dates (Owner fills later)', () => {
  const decision = classifyAccountingRow(
    2,
    row(['No Dates', '', '', '50.00', 'na', '', '', '', '', '', '', '', '', '']),
  );
  assert.equal(decision.action, 'post');
  if (decision.action === 'post') {
    assert.equal(decision.missingDates, true);
    assert.equal(decision.bookedOn, null);
    assert.equal(decision.travelDate, null);
  }
});

test('re-import backfills recorded cost onto already-posted sheet booking', async () => {
  const matrix = [
    header,
    row([
      'Repair Example',
      '',
      '',
      '200.00',
      '',
      '150.00',
      '',
      '',
      '',
      'Repair Example',
      'Hotel Stay',
      'Nov 10, 2026',
      'November 12, 2026',
      'REP001',
    ]),
  ];
  const first = await rehearseAccountingRows(db, matrix);
  assert.equal(first.posted, 1);
  assert.equal(first.knownCostUnposted, 1);
  const second = await rehearseAccountingRows(db, matrix);
  assert.equal(second.alreadyPosted, 1);
  assert.equal(second.posted, 1);
  // Second pass is deduped; cost already recorded so repair may be a no-op.
  const booking = (
    await db.query(
      `SELECT b.id
       FROM bookings b
       JOIN parties c ON c.id = b.customer_id
       WHERE lower(c.name) = 'repair example'
       ORDER BY b.created_at DESC LIMIT 1`,
    )
  ).rows[0];
  assert.ok(booking?.id);
  const view = await economics(db, booking.id);
  assert.equal(Number(view.sale), 20000);
  assert.equal(Number(view.funding_cost), 15000);
  const count = Number(
    (await db.query(`SELECT count(*)::int AS count FROM bookings b JOIN parties c ON c.id=b.customer_id WHERE lower(c.name)='repair example'`))
      .rows[0]?.count ?? 0,
  );
  assert.equal(count, 1);
});

test('PRIMARY CSV Sale Price coverage is 783 / 772 / 11 and spreadsheet total 105311099', () => {
  const matrix = parseAccountingCsv(readFileSync(FINAL_ACCOUNTING_CSV_RELATIVE, 'utf8'));
  const coverage = assertPrimarySaleCoverage(matrix);
  assert.equal(coverage.pricedRows, PRIMARY_SALE_PRICED_ROWS);
  assert.equal(coverage.spreadsheetTotalCents, PRIMARY_SALE_SPREADSHEET_TOTAL_CENTS);
  assert.equal(coverage.postableRows, PRIMARY_SALE_PRICED_ROWS);
  // Per-row half-up can be 1¢ above spreadsheet float-total (documented).
  assert.ok(
    Math.abs(coverage.perRowSumCents - PRIMARY_SALE_SPREADSHEET_TOTAL_CENTS) <= 1,
  );
});

test('Abraham Stefansky sheet sale/cost map and known cost posts (not $0)', async () => {
  const matrix = [
    header,
    row([
      'Abraham Stefansky',
      '',
      '',
      '1,721.00',
      '',
      '$1,921.00',
      '',
      '',
      '',
      'Abraham Stefansky',
      'Acqualina Resort',
      'Nov 16, 2026',
      'November 16, 2026',
      '9106373613659',
    ]),
  ];
  const decision = classifyAccountingRow(2, matrix[1]);
  assert.equal(decision.action, 'post');
  if (decision.action === 'post') {
    assert.equal(decision.saleCents, 172100);
    assert.equal(decision.cost.kind, 'cents');
    if (decision.cost.kind === 'cents') assert.equal(decision.cost.cents, 192100);
  }
  const report = await rehearseAccountingRows(db, matrix);
  assert.equal(report.posted, 1);
  assert.equal(report.knownCostUnposted, 1);
  assert.equal(report.payments, 0);
  const booking = (
    await db.query(
      `SELECT id FROM bookings WHERE summary ILIKE '%Abraham Stefansky%' OR summary ILIKE '%Acqualina%' ORDER BY created_at DESC LIMIT 1`,
    )
  ).rows[0];
  assert.ok(booking?.id);
  const view = await economics(db, booking.id);
  assert.equal(Number(view.sale), 172100);
  assert.equal(Number(view.funding_cost), 192100);
  assert.equal(view.supplier_cost_incomplete, false);
});
