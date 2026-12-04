'use client';

/**
 * Shared Documents and history tab chrome.
 * History always uses BookingDocumentsHistory — never split again.
 */

import { useRef, type ReactNode } from 'react';
import type { BookingPanelMode } from '@/lib/booking-panel-mode';
import type { BookingHistoryRow } from '@/lib/booking-documents-tab';
import BookingDocumentsHistory from '@/components/booking-documents-history';
import {
  BOOKING_DOCUMENT_KINDS,
  bookingDocumentKindLabel,
  type BookingStoredFile,
  type ItineraryDraft,
} from '@/lib/booking-documents';
import { invoiceStatusLabel } from '@/lib/invoice-preview';

export type BookingDocumentsPanelProps = {
  mode: BookingPanelMode;
  historyRows: BookingHistoryRow[];
  formatWhen: (iso: string) => string;
  historyEmptyLabel?: string;
  busy?: boolean;
  canAttach?: boolean;
  canPrepare?: boolean;
  canCreateInvoice?: boolean;
  onAttach?: () => void;
  onFileSelected?: (file: File) => void;
  onPrepare?: () => void;
  onCreateInvoice?: () => void;
  files?: BookingStoredFile[];
  itineraryDrafts?: ItineraryDraft[];
  invoiceDrafts?: { id: string; status: string; created_at?: string | null }[];
  /** Draft prepare fields (label/kind/url). */
  draftDoc?: {
    label: string;
    kind: string;
    url: string;
    onLabel: (v: string) => void;
    onKind: (v: string) => void;
    onUrl: (v: string) => void;
  } | null;
  documentsListSlot?: ReactNode;
  planMoreSlot?: ReactNode;
};

export default function BookingDocumentsPanel({
  mode,
  historyRows,
  formatWhen,
  historyEmptyLabel,
  busy = false,
  canAttach = false,
  canPrepare = false,
  canCreateInvoice = false,
  onAttach,
  onFileSelected,
  onPrepare,
  onCreateInvoice,
  files = [],
  itineraryDrafts = [],
  invoiceDrafts = [],
  draftDoc = null,
  documentsListSlot,
  planMoreSlot,
}: BookingDocumentsPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const attachDisabled = busy || !canAttach;
  return (
    <div
      className="booking-documents-tab booking-documents-panel"
      data-booking-panel="documents"
      data-mode={mode}
    >
      <div className="detail-section">
        <div className="section-body">
          <BookingDocumentsHistory
            rows={historyRows}
            formatWhen={formatWhen}
            emptyLabel={
              historyEmptyLabel ||
              (mode === 'draft'
                ? 'No history yet — activity appears after Save.'
                : 'No history on this booking yet.')
            }
          />
        </div>
      </div>

      <div className="detail-section">
        <div className="section-body">
          <p className="booking-docs-section-title">
            <b>Documents</b>
          </p>
          {mode === 'draft' && draftDoc ? (
            <div className="booking-payments-inline" style={{ marginTop: 12 }}>
              <label className="booking-pay-field">
                Label
                <input
                  aria-label="Document label"
                  value={draftDoc.label}
                  disabled={busy}
                  placeholder="e.g. eTicket screenshot"
                  onChange={(e) => draftDoc.onLabel(e.target.value)}
                />
              </label>
              <label className="booking-pay-field">
                Kind
                <select
                  aria-label="Document kind"
                  value={draftDoc.kind || 'other'}
                  disabled={busy}
                  onChange={(e) => draftDoc.onKind(e.target.value)}
                >
                  {BOOKING_DOCUMENT_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {bookingDocumentKindLabel(kind)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="booking-pay-field" style={{ gridColumn: '1 / -1' }}>
                Link URL (optional)
                <input
                  aria-label="Document URL"
                  value={draftDoc.url}
                  disabled={busy}
                  placeholder="https://…"
                  onChange={(e) => draftDoc.onUrl(e.target.value)}
                />
              </label>
            </div>
          ) : null}
          <div className="heading-actions booking-documents-actions" style={{ marginTop: 12 }}>
            <input
              ref={fileRef}
              className="booking-file-input"
              type="file"
              aria-label="Attach file"
              accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.docx,.xlsx,application/pdf,image/png,image/jpeg,text/plain,text/csv"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) onFileSelected?.(file);
              }}
            />
            <button
              type="button"
              className="btn small"
              disabled={attachDisabled}
              title={mode === 'draft' ? 'Available after Save' : undefined}
              onClick={() => {
                if (onFileSelected) fileRef.current?.click();
                else onAttach?.();
              }}
            >
              + Attach file
            </button>
            <button
              type="button"
              className="btn small"
              disabled={busy || mode === 'draft' || !canPrepare}
              title={mode === 'draft' ? 'Available after Save' : undefined}
              onClick={() => onPrepare?.()}
            >
              Prepare itinerary
            </button>
            <button
              type="button"
              className="btn small"
              disabled={busy || !canCreateInvoice}
              title={mode === 'draft' ? 'Available after Save' : undefined}
              onClick={() => onCreateInvoice?.()}
            >
              Create invoice
            </button>
            <button type="button" className="btn small" disabled aria-disabled="true">
              Mark sent
            </button>
          </div>
          <p className="muted booking-documents-send-hint">Sending is not connected. Draft only.</p>
          {files.length ? (
            <ul className="plain-list" data-booking-files="1">
              {files.map((file) => (
                <li key={file.id} data-booking-file={file.id} data-booking-file-name={file.filename}>
                  <strong>{file.filename}</strong>
                  <small>
                    {' '}
                    · {file.added_by_name || 'Unknown'} · {formatWhen(file.added_at)}
                  </small>
                </li>
              ))}
            </ul>
          ) : null}
          {itineraryDrafts.length ? (
            <ul className="plain-list" data-itinerary-drafts="1">
              {itineraryDrafts.map((draft) => (
                <li
                  key={draft.id}
                  data-itinerary-draft={draft.id}
                  data-itinerary-status={draft.status}
                >
                  <strong>Itinerary draft</strong>
                  <small>
                    {' '}
                    · {draft.status}
                    {draft.prepared_by_name ? ` · ${draft.prepared_by_name}` : ''} ·{' '}
                    {formatWhen(draft.prepared_at)}
                  </small>
                  <div>
                    <small>
                      {draft.travelers.length ? draft.travelers.join(', ') : 'No travelers recorded'}
                      {' · '}
                      {draft.travel_start || 'Unknown'} – {draft.travel_end || 'Unknown'}
                      {' · '}
                      {draft.supplier || 'Supplier unknown'}
                      {draft.confirmations.length ? ` · ${draft.confirmations.join(', ')}` : ''}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
          {invoiceDrafts.length ? (
            <ul className="plain-list" data-booking-invoice-drafts="1">
              {invoiceDrafts.map((invoice) => (
                <li key={invoice.id} data-invoice-draft={invoice.id} data-invoice-status={invoice.status}>
                  <strong>Invoice</strong>
                  <small>
                    {' '}
                    · {invoiceStatusLabel(invoice.status)}
                    {invoice.created_at ? ` · ${formatWhen(invoice.created_at)}` : ''}
                  </small>
                </li>
              ))}
            </ul>
          ) : null}
          {documentsListSlot}
          <p className="muted booking-documents-invoice-hint">
            Invoices are made by the system and only sent after you approve.
          </p>
        </div>
      </div>
      {planMoreSlot}
    </div>
  );
}
