import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase, migrate, type Database } from '../src/lib/db';
import { economics } from '../src/lib/finance';
import { rehearseAccountingRows } from '../src/lib/history-accounting-rehearsal';
import { repairAllSheetBookingEconomics } from '../src/lib/history-sheet-economics-repair';
import { OWNER_PERMISSIONS, type Actor } from '../src/lib/permissions';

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

const actor: Actor = {
  id: 'repair-test',
  name: 'Repair test',
  role: 'OWNER',
  permissions: [...OWNER_PERMISSIONS],
};

let db: Database;
before(async () => {
  db = await createDatabase(true);
  await migrate(db);
});
after(async () => {
  await db.close();
});

test('repair backfills cost when recorded_cost was wiped after sheet post', async () => {
  const matrix = [
    header,
    row([
      'Backfill Cost',
      '',
      '',
      '300.00',
      '',
      '250.00',
      '',
      '',
      '',
      'Backfill Cost',
      'Stay',
      'Nov 1, 2026',
      'November 3, 2026',
      'BFCOST1',
    ]),
  ];
  const report = await rehearseAccountingRows(db, matrix);
  assert.equal(report.posted, 1);
  const booking = (
    await db.query(
      `SELECT b.id
       FROM bookings b
       JOIN parties c ON c.id = b.customer_id
       WHERE lower(c.name) = 'backfill cost'
       ORDER BY b.created_at DESC LIMIT 1`,
    )
  ).rows[0];
  assert.ok(booking?.id);
  // Simulate older import: strip recorded_cost_cents but keep historical_sources.
  await db.query(
    `UPDATE bookings
     SET itinerary = (itinerary - 'recorded_cost_cents') || jsonb_build_object('cost_status', 'Pending')
     WHERE id = $1`,
    [booking.id],
  );
  const before = await economics(db, booking.id);
  assert.equal(before.funding_cost, null);
  assert.equal(before.supplier_cost_incomplete, true);

  const repaired = await repairAllSheetBookingEconomics(db, actor);
  assert.ok(repaired.costBackfilled >= 1);
  const after = await economics(db, booking.id);
  assert.equal(Number(after.sale), 30000);
  assert.equal(Number(after.funding_cost), 25000);
  assert.equal(after.supplier_cost_incomplete, false);
});
