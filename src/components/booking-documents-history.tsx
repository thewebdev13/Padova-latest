'use client';

/**
 * Shared Documents → History list for View and Expand.
 * Never invents timestamps or amounts — rows come from bookingHistoryRows.
 */

import type { BookingHistoryRow } from '@/lib/booking-documents-tab';

export type BookingDocumentsHistoryProps = {
  rows: BookingHistoryRow[];
  formatWhen: (iso: string) => string;
  emptyLabel?: string;
};

export default function BookingDocumentsHistory({
  rows,
  formatWhen,
  emptyLabel = 'No history on this booking yet.',
}: BookingDocumentsHistoryProps) {
  return (
    <div className="booking-documents-history" data-booking-documents-history="1">
      <p className="booking-docs-section-title">
        <b>History</b>
      </p>
      {!rows.length ? (
        <p className="muted booking-expand-empty">{emptyLabel}</p>
      ) : (
        <div className="table-wrap">
          <table className="booking-history-table">
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="booking-history-when">{formatWhen(row.created_at)}</td>
                  <td>{row.text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
