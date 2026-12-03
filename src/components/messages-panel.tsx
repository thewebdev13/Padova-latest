'use client';

import { useState } from 'react';
import {
  MAILBOX_NOT_CONNECTED,
  SEND_SCREEN_OFF,
  SEND_STAYS_OFF,
  directionLabel,
  internalNoteDisplay,
  visibleIntakeMessages,
  type CommunicationMessage,
  type StoredMessageDraft,
} from '@/lib/communication-place';

export type MessageNoteRow = {
  id: string;
  body: string;
  created_at?: string | null;
};

export type MessageBookingChoice = {
  id: string;
  label: string;
};

export default function MessagesPanel({
  connected,
  messages,
  drafts,
  notes,
  fixedBookingId,
  bookingChoices = [],
  busy = false,
  onLogNote,
  onSaveDraft,
  onCreateTask,
  onOpenBooking,
}: {
  connected: boolean;
  messages: CommunicationMessage[];
  drafts: StoredMessageDraft[];
  notes: MessageNoteRow[];
  /** Set on a booking. Drafts and to-dos use this id. */
  fixedBookingId?: string | null;
  bookingChoices?: MessageBookingChoice[];
  busy?: boolean;
  onLogNote: (body: string) => Promise<void> | void;
  onSaveDraft: (bookingId: string, body: string) => Promise<void> | void;
  onCreateTask: (bookingId: string, title: string, messageId?: string) => Promise<void> | void;
  onOpenBooking?: (bookingId: string) => void;
}) {
  const [note, setNote] = useState('');
  const [draft, setDraft] = useState('');
  const [choice, setChoice] = useState(bookingChoices[0]?.id || '');
  const shown = visibleIntakeMessages(connected, messages);
  const draftBookingId = fixedBookingId || choice || bookingChoices[0]?.id || '';
  const sendLabel = connected ? SEND_SCREEN_OFF : SEND_STAYS_OFF;

  return (
    <div
      className="section-body messages-panel"
      data-messages-panel="1"
      data-mailbox-connected={connected ? '1' : '0'}
    >
      {!connected ? (
        <p className="note messages-status" data-messages-empty="1">
          {MAILBOX_NOT_CONNECTED}
        </p>
      ) : shown.length === 0 ? (
        <p className="note messages-status">No messages stored for this record.</p>
      ) : (
        <ul className="messages-list" aria-label="Stored messages">
          {shown.map((row) => (
            <li key={row.id} className="messages-row" data-message-direction="inbound" data-message-sent="false">
              <strong>{directionLabel('inbound')}</strong>
              <span>{row.at ? row.at.slice(0, 16).replace('T', ' ') : '—'}</span>
              <span>{row.subject || row.snippet || 'Message'}</span>
              {row.booking_id && onOpenBooking ? (
                <button type="button" className="btn small ghost" onClick={() => onOpenBooking(row.booking_id!)}>
                  {row.booking_code ? `Booking ${row.booking_code}` : 'Open booking'}
                </button>
              ) : null}
              {row.booking_id ? (
                <button
                  type="button"
                  className="btn small"
                  disabled={busy}
                  onClick={() => void onCreateTask(row.booking_id!, row.subject || 'Follow up on a message', row.id)}
                >
                  To-do
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {notes.length > 0 ? (
        <ul className="messages-list" aria-label="Internal notes">
          {notes.map((row) => (
            <li key={row.id} className="messages-row" data-note-direction="internal">
              <strong>{directionLabel('internal')}</strong>
              <span>{internalNoteDisplay(row.body)}</span>
              {fixedBookingId ? (
                <button
                  type="button"
                  className="btn small"
                  disabled={busy}
                  onClick={() => void onCreateTask(fixedBookingId, internalNoteDisplay(row.body) || 'Follow up', row.id)}
                >
                  To-do
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {drafts.length > 0 ? (
        <ul className="messages-list" aria-label="Draft replies">
          {drafts.map((row) => (
            <li
              key={row.id}
              className="messages-row"
              data-draft-status="draft"
              data-draft-sent="false"
            >
              <strong>{directionLabel('draft')}</strong>
              <span>{row.body}</span>
              {row.booking_code ? <span>{row.booking_code}</span> : null}
              <button
                type="button"
                className="btn small"
                disabled={busy}
                onClick={() => void onCreateTask(row.booking_id, row.body, row.id)}
              >
                To-do
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <label className="booking-pay-field">
        Log a note
        <textarea
          aria-label="Internal note"
          value={note}
          disabled={busy}
          placeholder="Internal note. This is not an email."
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <div className="messages-actions">
        <button
          type="button"
          className="btn small"
          disabled={busy || !note.trim()}
          onClick={() => {
            const body = note.trim();
            if (!body) return;
            void onLogNote(body);
          }}
        >
          Log a note
        </button>
      </div>

      <label className="booking-pay-field" style={{ marginTop: 12 }}>
        Draft reply
        {!fixedBookingId && bookingChoices.length > 1 ? (
          <select
            aria-label="Booking for this draft"
            value={draftBookingId}
            disabled={busy}
            onChange={(e) => setChoice(e.target.value)}
          >
            {bookingChoices.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>
        ) : null}
        <textarea
          aria-label="Draft reply"
          value={draft}
          disabled={busy || !draftBookingId}
          placeholder={draftBookingId ? 'Saved as a draft on the booking.' : 'Save the draft on a booking.'}
          onChange={(e) => setDraft(e.target.value)}
        />
      </label>
      <p className="muted" data-send-off="1">
        {sendLabel}
      </p>
      <div className="messages-actions">
        <button
          type="button"
          className="btn small"
          disabled={busy || !draft.trim() || !draftBookingId}
          onClick={() => {
            const body = draft.trim();
            if (!body || !draftBookingId) return;
            void onSaveDraft(draftBookingId, body);
          }}
        >
          Save draft
        </button>
      </div>
    </div>
  );
}
