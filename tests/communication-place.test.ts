import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { createDatabase, migrate, Database } from '../src/lib/db';
import { bootstrapOwner, login, sessionActor } from '../src/lib/users';
import { Actor } from '../src/lib/permissions';
import { execute } from '../src/lib/finance';
import {
  MAILBOX_NOT_CONNECTED,
  SEND_STAYS_OFF,
  buildInternalNote,
  directionOfSavedNote,
  intakeDraftFromMessage,
  intakeEntryPostsMoney,
  readMessageDrafts,
  refuseMessageSend,
  taskFromMessage,
  visibleIntakeMessages,
} from '../src/lib/communication-place';
import {
  communicationConnection,
  loadCommunicationPlace,
} from '../src/lib/communication-place-load';

test('disconnected place shows no fabricated messages and send stays off', () => {
  const fabricated = [
    {
      id: 'fake-thread',
      source: 'email',
      direction: 'inbound' as const,
      subject: 'Hello from United',
      snippet: 'Your trip is confirmed',
      at: '2026-12-01T12:00:00.000Z',
      sent: false as const,
      booking_id: null,
      booking_code: null,
    },
    {
      id: 'bot',
      source: 'chatbot',
      direction: 'sent',
      subject: 'Hi, I am a chatbot',
      sent: true,
    },
  ];
  assert.deepEqual(visibleIntakeMessages(false, fabricated), []);
  assert.equal(MAILBOX_NOT_CONNECTED, 'Mailbox not connected. Nothing has been sent.');
  assert.throws(() => refuseMessageSend(false), new RegExp(SEND_STAYS_OFF.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.throws(() => refuseMessageSend(true), /Nothing is sent from this screen/);
  const live = communicationConnection();
  assert.equal(live.send_enabled, false);
  assert.equal(live.posts_money, false);
});

let db: Database;
let owner: Actor;
const ownerPassword = 'Synthetic owner password for communication place';
const date = '2026-12-01';

before(async () => {
  db = await createDatabase(true);
  await migrate(db);
  const u = await bootstrapOwner(db, {
    name: 'Messages Owner',
    email: 'communication-place@example.invalid',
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

async function moneyCounts() {
  const count = async (table: string) =>
    Number((await db.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n);
  return {
    payments: await count('payments'),
    charges: await count('charges'),
    funding: await count('funding_components'),
    journal: await count('journal_lines'),
  };
}

test('note, draft, intake, and to-do do not send or post money', async () => {
  const customer = await cmd('party', {
    kind: 'person',
    name: 'Messages Traveler',
    roles: ['customer', 'traveler'],
  });
  const supplier = await cmd('party', {
    kind: 'company',
    name: 'Messages Air',
    roles: ['seller'],
  });
  const booking = await cmd('booking', {
    customer_id: customer.result.id,
    supplier_id: supplier.result.id,
    product: 'Hotel',
    channel: 'Direct',
    summary: 'Messages synthetic stay',
    booked_on: date,
    travel_start: '2026-12-10',
    travel_end: '2026-12-12',
    traveler_ids: [customer.result.id],
    confirmations: ['MSG123'],
    sale: 96050,
  });
  const before = await moneyCounts();

  const note = buildInternalNote({
    record_type: 'booking',
    record_id: booking.result.id,
    body: 'Called about the hotel',
  });
  assert.equal(note.direction, 'internal');
  assert.equal(note.sent, false);
  assert.notEqual(note.direction, 'sent');
  const savedNote = await cmd('note', {
    record_type: note.record_type,
    record_id: note.record_id,
    body: note.body,
  });
  const noteRow = (
    await db.query('SELECT body FROM notes WHERE id=$1', [savedNote.result.id])
  ).rows[0];
  assert.equal(directionOfSavedNote(String(noteRow.body)), 'internal');
  assert.equal(String(noteRow.body).startsWith('Sent'), false);

  const reply = await cmd('booking_message_draft', {
    booking_id: booking.result.id,
    body: 'Thanks, we have the dates.',
  });
  assert.equal(reply.result.status, 'draft');
  assert.equal(reply.result.direction, 'draft');
  assert.equal(reply.result.sent, false);
  assert.equal(reply.result.sent_at, null);
  assert.notEqual(reply.result.direction, 'sent');
  const stored = (
    await db.query('SELECT itinerary FROM bookings WHERE id=$1', [booking.result.id])
  ).rows[0];
  const drafts = readMessageDrafts(stored.itinerary?.operational_entry, {
    id: booking.result.id,
    code: stored.itinerary?.code,
  });
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].status, 'draft');
  assert.equal(drafts[0].sent, false);
  assert.equal(drafts[0].sent_at, null);
  assert.equal(drafts[0].booking_id, booking.result.id);

  await assert.rejects(
    () => cmd('booking_message_send', { booking_id: booking.result.id, body: 'Hello' }),
    /Send stays off until the mailbox is connected|Nothing is sent from this screen/,
  );

  const intake = intakeDraftFromMessage({
    title: 'Booking confirmation',
    subject: 'Booking confirmation',
    source: 'email',
    text: 'Booking confirmation. Hotel Marriott. Confirmation ABC123. Total $960.50. Do not post this.',
    customer_id: customer.result.id,
    booking_id: booking.result.id,
    from_address: 'guest@example.invalid',
    received_at: '2026-12-01T15:00:00.000Z',
  });
  assert.equal(intakeEntryPostsMoney(intake.entry), false);
  const draft = await cmd('booking_draft', intake);
  assert.ok(draft.result.id);

  const hidden = await loadCommunicationPlace(db, {
    partyId: customer.result.id,
    partyEmail: 'guest@example.invalid',
    bookingId: booking.result.id,
    connected: false,
  });
  assert.equal(hidden.connected, false);
  assert.deepEqual(hidden.messages, []);
  assert.equal(hidden.empty_line, MAILBOX_NOT_CONNECTED);
  assert.equal(hidden.send_enabled, false);
  assert.equal(hidden.drafts.length, 1);
  assert.equal(hidden.drafts[0].status, 'draft');

  const shown = await loadCommunicationPlace(db, {
    partyId: customer.result.id,
    bookingId: booking.result.id,
    connected: true,
  });
  assert.equal(shown.messages.length, 1);
  assert.equal(shown.messages[0].source, 'email');
  assert.equal(shown.messages[0].direction, 'inbound');
  assert.equal(shown.messages[0].sent, false);
  assert.equal(shown.messages[0].subject, 'Booking confirmation');
  assert.equal(shown.messages[0].booking_id, booking.result.id);
  assert.equal(shown.posts_money, false);

  const onBooking = await loadCommunicationPlace(db, {
    bookingId: booking.result.id,
    connected: true,
  });
  assert.equal(onBooking.messages.length, 1);
  assert.equal(onBooking.messages[0].booking_id, booking.result.id);

  const taskPayload = taskFromMessage({
    booking_id: booking.result.id,
    title: shown.messages[0].subject,
    message_id: shown.messages[0].id,
  });
  assert.equal(taskPayload.kind, 'task');
  assert.equal(taskPayload.record_type, 'booking');
  assert.equal(taskPayload.record_id, booking.result.id);
  assert.notEqual(taskPayload.kind, 'payment');
  const task = await cmd('task', {
    title: taskPayload.title,
    record_type: taskPayload.record_type,
    record_id: taskPayload.record_id,
    notes: taskPayload.notes,
    priority: taskPayload.priority,
  });
  const taskRow = (
    await db.query('SELECT record_type, record_id, title FROM tasks WHERE id=$1', [task.result.id])
  ).rows[0];
  assert.equal(taskRow.record_type, 'booking');
  assert.equal(taskRow.record_id, booking.result.id);
  assert.equal(
    Number(
      (await db.query('SELECT count(*)::int AS n FROM payments WHERE id=$1', [task.result.id])).rows[0]
        .n,
    ),
    0,
  );

  const after = await moneyCounts();
  assert.deepEqual(after, before);
});
