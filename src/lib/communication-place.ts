/**
 * Messages on a customer or a booking.
 * Lists stored email / WhatsApp intake when that channel is actually connected.
 * Otherwise the screen says the mailbox is not connected. Never invents a thread.
 * Notes and reply drafts are internal. Nothing here posts a receipt, sale, or cost.
 */

export const MAILBOX_NOT_CONNECTED = 'Mailbox not connected. Nothing has been sent.';
export const SEND_STAYS_OFF = 'Send stays off until the mailbox is connected.';
export const SEND_SCREEN_OFF = 'Nothing is sent from this screen.';
export const INTERNAL_NOTE_PREFIX = 'Internal note\n';

export type IntakeSource = 'email' | 'whatsapp';
export type CommunicationDirection = 'inbound' | 'internal' | 'draft';

export type CommunicationMessage = {
  id: string;
  at: string;
  direction: 'inbound';
  subject: string;
  snippet: string;
  source: IntakeSource;
  booking_id: string | null;
  booking_code: string | null;
  sent: false;
};

export type StoredMessageDraft = {
  id: string;
  booking_id: string;
  booking_code: string | null;
  body: string;
  status: 'draft';
  direction: 'draft';
  sent: false;
  sent_at: null;
  created_at: string;
};

export type CommunicationLink = {
  connected: boolean;
  email_connected: boolean;
  whatsapp_connected: boolean;
  empty_line: string;
  send_label: string;
  send_enabled: false;
  posts_money: false;
};

export type CommunicationPlace = CommunicationLink & {
  messages: CommunicationMessage[];
  drafts: StoredMessageDraft[];
};

/** Send is not available from this screen, connected or not. */
export function refuseMessageSend(connected: boolean): never {
  throw new Error(connected ? SEND_SCREEN_OFF : SEND_STAYS_OFF);
}

export function directionLabel(direction: CommunicationDirection): string {
  if (direction === 'inbound') return 'In';
  if (direction === 'draft') return 'Draft';
  return 'Internal note';
}

export function isInternalCommunicationNote(body: string) {
  return String(body || '').startsWith(INTERNAL_NOTE_PREFIX);
}

export function internalNoteDisplay(body: string) {
  const text = String(body || '');
  return text.startsWith(INTERNAL_NOTE_PREFIX) ? text.slice(INTERNAL_NOTE_PREFIX.length) : text;
}

/** Logged notes are internal. They are never a sent email. */
export function directionOfSavedNote(body: string): 'internal' {
  const text = String(body || '');
  if (!text.startsWith(INTERNAL_NOTE_PREFIX)) throw new Error('Log a note stays an internal note');
  return 'internal';
}

export function buildInternalNote(input: {
  record_type: 'booking' | 'party';
  record_id: string;
  body: string;
}) {
  const body = String(input.body || '').trim();
  if (!body) throw new Error('Write the note first');
  const record_id = String(input.record_id || '').trim();
  if (!record_id) throw new Error('A note needs the customer or the booking');
  return {
    record_type: input.record_type,
    record_id,
    body: `${INTERNAL_NOTE_PREFIX}${body}`.slice(0, 2000),
    direction: 'internal' as const,
    sent: false as const,
  };
}

export function buildMessageDraft(input: {
  id: string;
  body: string;
  created_at: string;
  created_by: string;
}) {
  const body = String(input.body || '').trim();
  if (!body) throw new Error('Write the draft first');
  return {
    id: input.id,
    body: body.slice(0, 2000),
    status: 'draft' as const,
    direction: 'draft' as const,
    sent: false as const,
    sent_at: null,
    created_at: input.created_at,
    created_by: input.created_by,
  };
}

export function readMessageDrafts(
  op: unknown,
  booking: { id: string; code?: string | null },
): StoredMessageDraft[] {
  const base = op && typeof op === 'object' ? (op as Record<string, unknown>) : {};
  const raw = Array.isArray(base.message_drafts) ? base.message_drafts : [];
  const out: StoredMessageDraft[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const id = String(row.id || '').trim();
    const body = String(row.body || '').trim();
    if (!id || !body) continue;
    if (row.direction === 'sent' || row.sent === true || row.status === 'sent') continue;
    out.push({
      id,
      booking_id: booking.id,
      booking_code: booking.code ? String(booking.code) : null,
      body: body.slice(0, 2000),
      status: 'draft',
      direction: 'draft',
      sent: false,
      sent_at: null,
      created_at: String(row.created_at || ''),
    });
  }
  return out;
}

/** Append a reply draft. Earlier drafts stay. Never stamps a sent time. */
export function appendMessageDraft(
  op: unknown,
  draft: ReturnType<typeof buildMessageDraft>,
): Record<string, unknown> {
  if (draft.sent || draft.sent_at || draft.status !== 'draft' || draft.direction !== 'draft') {
    throw new Error(SEND_STAYS_OFF);
  }
  const base = op && typeof op === 'object' ? { ...(op as Record<string, unknown>) } : {};
  const existing = Array.isArray(base.message_drafts) ? base.message_drafts : [];
  if (existing.some((row) => row && typeof row === 'object' && (row as { id?: string }).id === draft.id)) {
    throw new Error('Draft reply already exists on this booking');
  }
  return {
    ...base,
    message_drafts: [
      ...existing,
      {
        id: draft.id,
        body: draft.body,
        status: 'draft',
        direction: 'draft',
        sent: false,
        sent_at: null,
        created_at: draft.created_at,
        created_by: draft.created_by,
      },
    ],
  };
}

/**
 * Real intake rows only, and only when a mailbox or WhatsApp is connected.
 * A disconnected screen gets an empty list — sample threads are dropped.
 */
export function visibleIntakeMessages(
  connected: boolean,
  rows: ReadonlyArray<{
    id?: string;
    at?: string;
    direction?: string;
    subject?: string;
    snippet?: string;
    source?: string;
    booking_id?: string | null;
    booking_code?: string | null;
    sent?: boolean;
  }>,
): CommunicationMessage[] {
  if (!connected) return [];
  const out: CommunicationMessage[] = [];
  for (const row of rows) {
    if (row.source !== 'email' && row.source !== 'whatsapp') continue;
    const id = String(row.id || '').trim();
    if (!id) continue;
    if (row.direction === 'sent' || row.sent === true) continue;
    const subject = String(row.subject || row.snippet || 'Message').trim().slice(0, 180);
    const snippet = String(row.snippet || row.subject || '').trim().slice(0, 180);
    out.push({
      id,
      at: String(row.at || ''),
      direction: 'inbound',
      subject: subject || 'Message',
      snippet,
      source: row.source,
      booking_id: row.booking_id ? String(row.booking_id) : null,
      booking_code: row.booking_code ? String(row.booking_code) : null,
      sent: false,
    });
  }
  return out;
}

/** A parsed message stored as intake. Not a receipt, sale, or cost. */
export function intakeDraftFromMessage(input: {
  title: string;
  text: string;
  subject?: string;
  source: IntakeSource;
  customer_id?: string;
  booking_id?: string;
  received_at?: string;
  from_address?: string;
}) {
  const text = String(input.text || '').trim();
  if (!text) throw new Error('Message text is required');
  const title = String(input.title || input.subject || 'Message').trim().slice(0, 180);
  if (!title) throw new Error('Message title is required');
  const entry: Record<string, unknown> = {
    intake_raw_text: text.slice(0, 20000),
    reservation_summary: String(input.subject || text).slice(0, 180),
    summary_override: true,
    customer_id: input.customer_id || '',
    traveler_ids: [],
    components: [],
    intake_provenance: {
      source: input.source,
      subject: input.subject || '',
      received_at: input.received_at || new Date().toISOString(),
      from_address: input.from_address || '',
      ...(input.booking_id ? { booking_id: input.booking_id } : {}),
    },
  };
  return { title, entry };
}

export function intakeEntryPostsMoney(entry: Record<string, unknown>) {
  return Boolean(entry.payment_id || entry.receipt_id || entry.charge_id || entry.journal_id);
}

/** A to-do from a message. Linked to the booking. Not a payment. */
export function taskFromMessage(input: { booking_id: string; title: string; message_id?: string }) {
  const booking_id = String(input.booking_id || '').trim();
  if (!booking_id) throw new Error('A to-do from a message needs the booking');
  const title = String(input.title || '').trim().slice(0, 180) || 'Follow up on a message';
  const message_id = String(input.message_id || '').trim();
  return {
    kind: 'task' as const,
    title,
    record_type: 'booking' as const,
    record_id: booking_id,
    notes: message_id
      ? `From message ${message_id}. Task only.`
      : 'Task only. Not a payment.',
    priority: 'Normal' as const,
  };
}

