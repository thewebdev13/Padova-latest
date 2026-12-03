'use client';

/**
 * Shared Extras tab: What · Sale · Cost + Extra.
 */

import type { ReactNode } from 'react';
import type { BookingPanelMode } from '@/lib/booking-panel-mode';

export type BookingExtraRow = {
  id: string;
  what: string;
  saleLabel: string;
  costLabel: string;
};

export type BookingExtrasPanelProps = {
  mode: BookingPanelMode;
  rows: BookingExtraRow[];
  busy?: boolean;
  canAdd?: boolean;
  onAdd?: () => void;
  /** When draft edits a single line inline. */
  editableDraft?: {
    what: string;
    sale: string;
    onWhat: (v: string) => void;
    onSale: (v: string) => void;
  } | null;
  emptyLabel?: string;
  footerSlot?: ReactNode;
};

export default function BookingExtrasPanel({
  mode,
  rows,
  busy = false,
  canAdd = false,
  onAdd,
  editableDraft = null,
  emptyLabel = 'No extras yet.',
  footerSlot,
}: BookingExtrasPanelProps) {
  const showDraftRow =
    mode === 'draft' &&
    editableDraft &&
    (String(editableDraft.what || '').trim() || String(editableDraft.sale || '').trim());

  return (
    <div className="section-body booking-extras-panel" data-booking-panel="extras" data-mode={mode}>
      <div className="table-wrap">
        <table className="booking-payments-table booking-extras-table">
          <thead>
            <tr>
              <th>What</th>
              <th className="num">Sale</th>
              <th className="num">Cost</th>
            </tr>
          </thead>
          <tbody>
            {showDraftRow && editableDraft ? (
              <tr>
                <td>
                  <input
                    className="booking-expand-cell-input"
                    aria-label="Extra what"
                    value={editableDraft.what}
                    disabled={busy}
                    placeholder="e.g. Extra bag"
                    onChange={(e) => editableDraft.onWhat(e.target.value)}
                  />
                </td>
                <td className="num">
                  <input
                    className="booking-expand-cell-input"
                    aria-label="Extra sale"
                    value={editableDraft.sale}
                    disabled={busy}
                    inputMode="decimal"
                    onChange={(e) => editableDraft.onSale(e.target.value)}
                  />
                </td>
                <td className="num muted">—</td>
              </tr>
            ) : rows.length ? (
              rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.what}</td>
                  <td className="num money">{row.saleLabel}</td>
                  <td className="num money">{row.costLabel}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={3} className="muted">
                  {emptyLabel}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {canAdd && onAdd ? (
        <button
          type="button"
          className="btn small booking-expand-action"
          disabled={busy}
          onClick={onAdd}
        >
          + Extra
        </button>
      ) : null}
      {footerSlot}
    </div>
  );
}
