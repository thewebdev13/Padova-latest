'use client';

/**
 * Shared Payments tab body for View + Expand (Wave 3).
 * Table · Amount/Method/Reference · + Add payment (same row) · Paid/Balance footer.
 * Full MCI stays a slot (opens on click only — never default body).
 */

import type { ReactNode } from 'react';
import type { BookingPanelMode } from '@/lib/booking-panel-mode';
import type { BookingPaymentTabRow } from '@/lib/booking-payments-tab';

export type BookingPaymentsPanelProps = {
  mode: BookingPanelMode;
  rows: BookingPaymentTabRow[];
  amount: string;
  method: string;
  reference: string;
  methodOptions: string[];
  paidLabel: string;
  balanceLabel: string;
  creditHint?: string;
  formatMoney: (cents: number) => string;
  formatDate?: (iso: string) => string;
  canPay?: boolean;
  busy?: boolean;
  amountError?: boolean;
  onAmountChange: (value: string) => void;
  onMethodChange: (value: string) => void;
  onReferenceChange: (value: string) => void;
  onMoneyCameIn: () => void;
  /** Enter in Amount adds a new line (draft booking entry). */
  addOnEnter?: boolean;
  amountInputId?: string;
  /** Shown under Amount only after a failed add (idle empty stays quiet — PDF #3 / Prompt 21). */
  amountHint?: string;
  /** × on a draft line. Saved receipts stay correctable, not deleted. */
  onRemoveRow?: (row: BookingPaymentTabRow) => void;
  /** When true, show embedded MCI instead of the inline row. */
  moneyCameInOpen?: boolean;
  moneyCameInSlot?: ReactNode;
  /** Correct action per row (saved only). */
  onCorrect?: (row: BookingPaymentTabRow) => void;
  /** Optional sheet evidence / advanced blocks above or below. */
  topSlot?: ReactNode;
  bottomSlot?: ReactNode;
  cardFeesSlot?: ReactNode;
  /** G4: Paid by on Expand / New booking payment capture. */
  paidBySlot?: ReactNode;
  /** SAMPLE #3 / Prompt 23: “+ Add payment” inline on the composer row. */
  addButtonLabel?: string;
  /** Clears failed-add hint when Amount is focused again (gentle). */
  onAmountFocus?: () => void;
};

export default function BookingPaymentsPanel({
  mode,
  rows,
  amount,
  method,
  reference,
  methodOptions,
  paidLabel,
  balanceLabel,
  creditHint = 'If a payment is more than this booking needs, the extra can go to another booking or stay as the customer’s credit.',
  formatMoney,
  formatDate,
  canPay = true,
  busy = false,
  amountError = false,
  onAmountChange,
  onMethodChange,
  onReferenceChange,
  onMoneyCameIn,
  addOnEnter = false,
  amountInputId,
  amountHint = '',
  onRemoveRow,
  moneyCameInOpen = false,
  moneyCameInSlot,
  onCorrect,
  topSlot,
  bottomSlot,
  cardFeesSlot,
  paidBySlot,
  addButtonLabel = '+ Add payment',
  onAmountFocus,
}: BookingPaymentsPanelProps) {
  const addLineOnEnter = (e: { key: string; preventDefault: () => void }) => {
    if (!addOnEnter || e.key !== 'Enter') return;
    e.preventDefault();
    onMoneyCameIn();
  };
  const showCorrect = mode === 'saved' && Boolean(onCorrect);
  const showRemove = Boolean(onRemoveRow);
  const trailingCols = (showCorrect ? 1 : 0) + (showRemove ? 1 : 0);
  const showAmountFail = Boolean(amountHint);
  return (
    <div className="section-body booking-payments-panel" data-booking-panel="payments" data-mode={mode}>
      {topSlot}
      <div className="table-wrap booking-payments-table-wrap">
        <table className="booking-payments-table">
          <thead>
            <tr>
              <th>Date</th>
              <th className="num">Amount</th>
              <th>Method</th>
              <th>Reference</th>
              {showCorrect ? <th className="booking-pay-correct-col" /> : null}
              {showRemove ? <th className="booking-pay-correct-col" /> : null}
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    {row.date
                      ? formatDate
                        ? formatDate(row.date)
                        : row.date
                      : 'Not added'}
                  </td>
                  <td className="num">
                    {row.amount_cents == null ? 'Incomplete' : formatMoney(row.amount_cents)}
                  </td>
                  <td>{row.method}</td>
                  <td>{row.reference || '—'}</td>
                  {showCorrect ? (
                    <td className="booking-pay-correct-col">
                      {row.payment_id ? (
                        <button
                          type="button"
                          className="btn small ghost"
                          disabled={busy}
                          onClick={() => onCorrect?.(row)}
                        >
                          Correct
                        </button>
                      ) : null}
                    </td>
                  ) : null}
                  {showRemove ? (
                    <td className="booking-pay-correct-col">
                      {row.payment_id ? null : (
                        <button
                          type="button"
                          className="booking-pay-remove"
                          disabled={busy}
                          aria-label={`Remove payment ${
                            row.amount_cents == null ? '' : formatMoney(row.amount_cents)
                          } ${row.method}`.trim()}
                          onClick={() => onRemoveRow?.(row)}
                        >
                          ×
                        </button>
                      )}
                    </td>
                  ) : null}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4 + trailingCols} className="muted">
                  No payments yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {canPay ? (
        <div className="booking-payments-mci-primary">
          {moneyCameInOpen && moneyCameInSlot ? (
            <div className="booking-payments-inline-mci" aria-label="Money came in">
              {moneyCameInSlot}
            </div>
          ) : (
            <div className="booking-payments-inline" aria-label="Add payment on this booking">
              <label
                className={
                  showAmountFail ? 'booking-pay-field has-error' : 'booking-pay-field'
                }
              >
                <span>Amount $</span>
                <input
                  id={amountInputId}
                  type="number"
                  step="0.01"
                  min="0"
                  aria-label="Payment amount"
                  placeholder={rows.length ? 'Next payment…' : undefined}
                  value={amount}
                  disabled={busy}
                  onChange={(e) => onAmountChange(e.target.value)}
                  onFocus={() => onAmountFocus?.()}
                  onKeyDown={addLineOnEnter}
                />
                {showAmountFail ? (
                  <small className="field-hint-error" role="alert">
                    {amountHint}
                  </small>
                ) : null}
                {!showAmountFail && amountError ? (
                  <small className="field-hint">
                    Extra stays as customer credit (not a second sale).
                  </small>
                ) : null}
              </label>
              <label className="booking-pay-field">
                <span>Method</span>
                <select
                  aria-label="Payment method"
                  value={method || 'Zelle'}
                  disabled={busy}
                  onChange={(e) => onMethodChange(e.target.value)}
                  onKeyDown={addLineOnEnter}
                >
                  {methodOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
              <label className="booking-pay-field">
                <span>Reference</span>
                <input
                  type="text"
                  aria-label="Payment reference"
                  placeholder="optional"
                  value={reference}
                  disabled={busy}
                  onChange={(e) => onReferenceChange(e.target.value)}
                  onKeyDown={addLineOnEnter}
                />
              </label>
              <button
                type="button"
                className="btn primary booking-pay-add"
                disabled={busy}
                title={
                  mode === 'draft'
                    ? 'Enter adds a line when you Save this booking · × removes'
                    : 'Enter adds a line · confirm receipt + allocate on this booking'
                }
                onClick={onMoneyCameIn}
              >
                {addButtonLabel}
                {addOnEnter ? <kbd className="booking-pay-enter-kbd">Enter</kbd> : null}
              </button>
            </div>
          )}
          {paidBySlot && !moneyCameInOpen ? (
            <div className="booking-mock-payer booking-payments-paid-by" style={{ marginTop: 10 }}>
              {paidBySlot}
            </div>
          ) : null}
        </div>
      ) : null}

      {cardFeesSlot}

      <p className="muted booking-payments-footer">
        Paid <strong>{paidLabel}</strong>
        {' · '}
        Balance <strong>{balanceLabel}</strong>. {creditHint}
      </p>

      {bottomSlot}
    </div>
  );
}
