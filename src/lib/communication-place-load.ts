/**
 * Server lookup for Messages. Not imported by the browser bundle.
 * Reads stored intake only. Does not poll the mailbox and does not send.
 */

import { BOOKING_DRAFT_SOFT_DELETED_SQL } from './booking-draft-soft-delete';
import type { Database } from './db';
import { emailIntakeStatus } from './email-intake';
import { whatsappIntakeStatus } from './whatsapp-intake';
import {
  MAILBOX_NOT_CONNECTED,
  SEND_SCREEN_OFF,
  SEND_STAYS_OFF,
  readMessageDrafts,
  visibleIntakeMessages,
  type CommunicationLink,
  type CommunicationPlace,
  type StoredMessageDraft,
} from './communication-place';

export function communicationConnection(override?: boolean): CommunicationLink {
  const email = emailIntakeStatus();
  const whatsapp = whatsappIntakeStatus();
  const email_connected = Boolean(email.polling_configured);
  const whatsapp_connected = whatsapp.mode === 'pc_bridge_token_present';
  const connected = override ?? (email_connected || whatsapp_connected);
  return {
    email_connected,
    whatsapp_connected,
    connected,
    empty_line: MAILBOX_NOT_CONNECTED,
    send_label: connected ? SEND_SCREEN_OFF : SEND_STAYS_OFF,
    send_enabled: false,
    posts_money: false,
  };
}

type IntakeRow = {
  id: string;
  title?: string | null;
  created_at?: string | null;
  source?: string | null;
  subject?: string | null;
  at?: string | null;
  snippet?: string | null;
  provenance_booking_id?: string | null;
  posted_booking_id?: string | null;
};

export async function loadCommunicationPlace(
  db: Database,
  input: {
    bookingId?: string | null;
    partyId?: string | null;
    partyEmail?: string | null;
    /** Tests only. Omit so the live mailbox and WhatsApp env decide. */
    connected?: boolean;
  },
): Promise<CommunicationPlace> {
  const link = communicationConnection(input.connected);
  const bookingId = String(input.bookingId || '').trim() || null;
  const partyId = String(input.partyId || '').trim() || null;
  const partyEmail = String(input.partyEmail || '').trim();

  const drafts = await loadMessageDrafts(db, bookingId, partyId);
  if (!link.connected) {
    return { ...link, messages: [], drafts };
  }

  const draftsTable = db.storage === 'padova' ? 'padova.booking_drafts' : 'public.booking_drafts';
  const present = Boolean(
    (await db.query('SELECT to_regclass($1) AS name', [draftsTable])).rows[0]?.name,
  );
  if (!present || (!bookingId && !partyId)) {
    return { ...link, messages: [], drafts };
  }

  const rows = (
    await db.query(
      `SELECT d.id,
              d.title,
              d.created_at,
              d.entry->'intake_provenance'->>'source' AS source,
              COALESCE(NULLIF(d.entry->'intake_provenance'->>'subject', ''), d.title) AS subject,
              COALESCE(NULLIF(d.entry->'intake_provenance'->>'received_at', ''), d.created_at::text) AS at,
              LEFT(
                COALESCE(
                  NULLIF(d.entry->>'intake_raw_text', ''),
                  NULLIF(d.entry->>'reservation_summary', ''),
                  d.title
                ),
                180
              ) AS snippet,
              NULLIF(d.entry->'intake_provenance'->>'booking_id', '') AS provenance_booking_id,
              (
                SELECT c.result->>'id'
                FROM commands c
                WHERE c.kind = 'booking'
                  AND c.result IS NOT NULL
                  AND c.payload->'operational'->>'draft_id' = d.id::text
                ORDER BY c.created_at DESC
                LIMIT 1
              ) AS posted_booking_id
         FROM booking_drafts d
        WHERE d.entry->'intake_provenance'->>'source' IN ('email', 'whatsapp')
          AND NOT (${BOOKING_DRAFT_SOFT_DELETED_SQL})
          AND (
            ($1::uuid IS NOT NULL AND (
              d.entry->'intake_provenance'->>'booking_id' = $1::text
              OR EXISTS (
                SELECT 1 FROM commands c
                WHERE c.kind = 'booking'
                  AND c.result IS NOT NULL
                  AND c.payload->'operational'->>'draft_id' = d.id::text
                  AND c.result->>'id' = $1::text
              )
            ))
            OR ($2::uuid IS NOT NULL AND (
              d.entry->>'customer_id' = $2::text
              OR (
                $3::text <> ''
                AND lower(COALESCE(d.entry->'intake_provenance'->>'from_address', '')) = lower($3::text)
              )
              OR EXISTS (
                SELECT 1 FROM commands c
                JOIN bookings b ON b.id::text = c.result->>'id'
                WHERE c.kind = 'booking'
                  AND c.result IS NOT NULL
                  AND c.payload->'operational'->>'draft_id' = d.id::text
                  AND b.customer_id = $2::uuid
              )
            ))
          )
        ORDER BY d.created_at DESC
        LIMIT 50`,
      [bookingId, partyId, partyEmail],
    )
  ).rows as IntakeRow[];

  const messages = visibleIntakeMessages(
    true,
    rows.map((row) => {
      const booking_id = String(row.provenance_booking_id || row.posted_booking_id || '').trim() || null;
      return {
        id: String(row.id),
        at: String(row.at || row.created_at || ''),
        source: row.source === 'whatsapp' ? 'whatsapp' : row.source === 'email' ? 'email' : '',
        subject: String(row.subject || row.title || ''),
        snippet: String(row.snippet || ''),
        booking_id,
        booking_code: null,
        direction: 'inbound' as const,
        sent: false as const,
      };
    }),
  );

  const bookingIds = [
    ...new Set(messages.map((m) => m.booking_id).filter((id): id is string => Boolean(id))),
  ];
  if (bookingIds.length) {
    const codes = (
      await db.query('SELECT id, code FROM bookings WHERE id = ANY($1::uuid[])', [bookingIds])
    ).rows as Array<{ id: string; code?: string | null }>;
    const byId = new Map(codes.map((row) => [String(row.id), row.code ? String(row.code) : null]));
    for (const message of messages) {
      if (message.booking_id) message.booking_code = byId.get(message.booking_id) ?? null;
    }
  }

  return { ...link, messages, drafts };
}

async function loadMessageDrafts(
  db: Database,
  bookingId: string | null,
  partyId: string | null,
): Promise<StoredMessageDraft[]> {
  if (!bookingId && !partyId) return [];
  const rows = (
    await db.query(
      `SELECT id, code, itinerary
         FROM bookings
        WHERE ($1::uuid IS NOT NULL AND id = $1::uuid)
           OR ($2::uuid IS NOT NULL AND customer_id = $2::uuid)
        ORDER BY created_at DESC
        LIMIT 40`,
      [bookingId, partyId],
    )
  ).rows as Array<{ id: string; code?: string | null; itinerary?: { operational_entry?: unknown } | null }>;
  const drafts: StoredMessageDraft[] = [];
  for (const row of rows) {
    drafts.push(
      ...readMessageDrafts(row.itinerary?.operational_entry, {
        id: String(row.id),
        code: row.code ? String(row.code) : null,
      }),
    );
    if (drafts.length >= 50) break;
  }
  return drafts.slice(0, 50);
}
