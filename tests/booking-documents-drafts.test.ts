import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { createDatabase, migrate, Database } from '../src/lib/db';
import { bootstrapOwner, login, sessionActor } from '../src/lib/users';
import { Actor } from '../src/lib/permissions';
import { execute } from '../src/lib/finance';
import {
  appendItineraryDraft,
  bookingItineraryDrafts,
  bookingStoredFiles,
  buildItineraryDraft,
  markDocumentSentRefused,
} from '../src/lib/booking-documents';
import { writeBookingFileBytes } from '../src/lib/booking-file-store';

test('second itinerary draft keeps the first and mark sent writes no time', () => {
  const first = buildItineraryDraft({
    id: '11111111-1111-1111-1111-111111111111',
    prepared_at: '2026-12-01T12:00:00.000Z',
    prepared_by: 'staff',
    travelers: ['Ada'],
    travel_start: '2026-12-10',
    travel_end: '2026-12-12',
    supplier: 'Airline',
    confirmations: ['ABC123'],
    summary: 'Original',
  });
  const op = appendItineraryDraft({ version: 1, sale_known: true }, first);
  const second = buildItineraryDraft({
    ...first,
    id: '22222222-2222-2222-2222-222222222222',
    prepared_at: '2026-12-02T12:00:00.000Z',
    travel_end: '2026-12-20',
    summary: 'Moved',
  });
  const both = appendItineraryDraft(op, second);
  const drafts = bookingItineraryDrafts(both);
  assert.equal(drafts.length, 2);
  assert.equal(drafts[0].status, 'Draft');
  assert.equal(drafts[1].status, 'Draft');
  assert.equal(drafts[0].travel_end, '2026-12-12');
  assert.equal(drafts[1].travel_end, '2026-12-20');
  assert.equal('sent_at' in drafts[0], false);
  const refused = markDocumentSentRefused(drafts[0]);
  assert.equal(refused.status, 'Draft');
  assert.equal(refused.sent_at, null);
  assert.equal(drafts[0].status, 'Draft');
});

let db: Database;
let owner: Actor;
const ownerPassword = 'Synthetic owner password for booking document drafts';
const date = '2026-12-01';

before(async () => {
  db = await createDatabase(true);
  await migrate(db);
  const u = await bootstrapOwner(db, {
    name: 'Draft Docs Owner',
    email: 'booking-doc-drafts@example.invalid',
    password: ownerPassword,
  });
  owner = (await sessionActor(
    db,
    (await login(db, { email: u.email, password: ownerPassword })).token,
  ))!;
});

after(async () => {
  await db.close();
});

async function cmd(kind: string, data: Record<string, unknown>, id = randomUUID()) {
  const result = await execute(db, owner, { id, kind: kind as never, data });
  return { id, result };
}

async function journalCount(commandIds: string[]) {
  const row = (
    await db.query(
      'SELECT count(*)::int AS n FROM journal_lines WHERE command_id = ANY($1::uuid[])',
      [commandIds],
    )
  ).rows[0];
  return Number(row.n);
}

async function paymentCount() {
  return Number((await db.query('SELECT count(*)::int AS n FROM payments')).rows[0].n);
}

test('attach, itinerary drafts, and invoice draft stay on one booking and post no money', async () => {
  const customer = await cmd('party', {
    kind: 'person',
    name: 'Docs Traveler',
    roles: ['customer', 'traveler'],
  });
  const supplier = await cmd('party', {
    kind: 'company',
    name: 'Docs Air',
    roles: ['seller'],
  });
  const makeBooking = (summary: string) =>
    cmd('booking', {
      customer_id: customer.result.id,
      supplier_id: supplier.result.id,
      product: 'Flight',
      channel: 'Direct',
      summary,
      booked_on: date,
      travel_start: '2026-12-10',
      travel_end: '2026-12-12',
      traveler_ids: [customer.result.id],
      confirmations: ['P7CONF'],
      sale: 10000,
    });
  const booking = await makeBooking('Docs draft booking');
  const other = await makeBooking('Other booking');
  const paymentsBefore = await paymentCount();
  const fileId = randomUUID();
  const stored = await writeBookingFileBytes(
    booking.result.id,
    fileId,
    Buffer.from('confirmation for this booking only\n'),
  );
  const attached = await cmd(
    'booking_attach_file',
    {
      booking_id: booking.result.id,
      file_id: fileId,
      filename: 'confirm.txt',
      mime_type: 'text/plain',
      byte_length: stored.byte_length,
      sha256: stored.sha256,
      date,
    },
    fileId,
  );
  const readOp = async (id: string) =>
    (
      await db.query('SELECT itinerary, document_status FROM bookings WHERE id=$1', [id])
    ).rows[0];
  const onBooking = bookingStoredFiles((await readOp(booking.result.id)).itinerary?.operational_entry);
  const onOther = bookingStoredFiles((await readOp(other.result.id)).itinerary?.operational_entry);
  assert.equal(onBooking.length, 1);
  assert.equal(onBooking[0].filename, 'confirm.txt');
  assert.equal(onBooking[0].added_by_name, 'Draft Docs Owner');
  assert.equal(onOther.length, 0);
  const attachmentRows = (
    await db.query('SELECT record_id FROM public.attachments WHERE id=$1', [fileId])
  ).rows;
  assert.equal(attachmentRows.length, 1);
  assert.equal(attachmentRows[0].record_id, booking.result.id);
  assert.equal(
    Number(
      (
        await db.query('SELECT count(*)::int AS n FROM public.attachments WHERE record_id=$1', [
          other.result.id,
        ])
      ).rows[0].n,
    ),
    0,
  );

  const first = await cmd('booking_prepare_itinerary', { booking_id: booking.result.id, date });
  assert.equal(first.result.status, 'Draft');
  const changed = await cmd('booking_change', {
    booking_id: booking.result.id,
    date,
    reason: 'Move the return date',
    travel_start: '2026-12-10',
    travel_end: '2026-12-20',
    summary: 'Docs draft booking moved',
  });
  const second = await cmd('booking_prepare_itinerary', { booking_id: booking.result.id, date });
  const afterChange = await readOp(booking.result.id);
  const drafts = bookingItineraryDrafts(afterChange.itinerary?.operational_entry);
  assert.equal(drafts.length, 2);
  assert.equal(drafts[0].id, first.result.id);
  assert.equal(drafts[0].status, 'Draft');
  assert.equal(drafts[0].travel_end, '2026-12-12');
  assert.equal(drafts[0].travelers.join(', '), 'Docs Traveler');
  assert.equal(drafts[0].supplier, 'Docs Air');
  assert.deepEqual(drafts[0].confirmations, ['P7CONF']);
  assert.equal('sent_at' in drafts[0], false);
  assert.equal(drafts[1].id, second.result.id);
  assert.equal(drafts[1].status, 'Draft');
  assert.equal(drafts[1].travel_end, '2026-12-20');
  assert.equal(afterChange.document_status, 'Draft');
  assert.equal(
    bookingItineraryDrafts((await readOp(other.result.id)).itinerary?.operational_entry).length,
    0,
  );

  await assert.rejects(
    () => cmd('booking_document_mark_sent', { booking_id: booking.result.id }),
    /Sending is not connected\. Draft only\./,
  );
  const afterRefuse = bookingItineraryDrafts(
    (await readOp(booking.result.id)).itinerary?.operational_entry,
  );
  assert.equal(afterRefuse.length, 2);
  assert.equal(afterRefuse[0].status, 'Draft');
  assert.equal(afterRefuse[1].status, 'Draft');
  assert.equal('sent_at' in afterRefuse[0], false);
  assert.equal('sent_at' in afterRefuse[1], false);

  const invoice = await cmd('invoice_draft', {
    customer_id: customer.result.id,
    customer_name: 'Docs Traveler',
    lines: [
      {
        kind: 'item',
        label: 'Docs draft booking',
        booking_id: booking.result.id,
        amount_cents: 10000,
      },
    ],
    total_cents: 10000,
    incomplete: false,
    note: '',
  });
  const invoiceRow = (
    await db.query('SELECT status, sent_at, booking_ids FROM invoice_drafts WHERE id=$1', [
      invoice.result.id,
    ])
  ).rows[0];
  assert.equal(invoiceRow.status, 'draft');
  assert.equal(invoiceRow.sent_at, null);
  assert.ok(invoiceRow.booking_ids.includes(booking.result.id));

  const documentCommands = [attached.id, first.id, second.id, invoice.id];
  assert.equal(await journalCount(documentCommands), 0);
  assert.equal(await paymentCount(), paymentsBefore);
  assert.equal(changed.result.id, booking.result.id);
});
