'use client';

/**
 * Shared Referrer tab: Referrer · Share · Amount.
 */

import type { ReactNode } from 'react';
import type { BookingPanelMode } from '@/lib/booking-panel-mode';

export type BookingReferrerPanelProps = {
  mode: BookingPanelMode;
  referrer: string;
  share: string;
  amount: string;
  busy?: boolean;
  onReferrerChange: (value: string) => void;
  onShareChange: (value: string) => void;
  onAmountChange: (value: string) => void;
  /** When saved View shows read-only derived rows instead of free inputs. */
  readOnlyRows?: ReactNode;
  hint?: string;
};

export default function BookingReferrerPanel({
  mode,
  referrer,
  share,
  amount,
  busy = false,
  onReferrerChange,
  onShareChange,
  onAmountChange,
  readOnlyRows,
  hint = "Shown in the referrer's statement. Off by default.",
}: BookingReferrerPanelProps) {
  return (
    <div className="section-body booking-referrer-panel" data-booking-panel="referrer" data-mode={mode}>
      {readOnlyRows ? (
        readOnlyRows
      ) : (
        <div className="booking-referrer-fields" aria-label="Referrer">
          <label className="booking-referrer-field">
            Referrer
            <input
              aria-label="Referrer"
              value={referrer}
              disabled={busy}
              placeholder="Off by default"
              onChange={(e) => onReferrerChange(e.target.value)}
            />
          </label>
          <label className="booking-referrer-field">
            Share of profit
            <input
              aria-label="Share of profit"
              value={share}
              disabled={busy}
              placeholder="e.g. 20%"
              onChange={(e) => onShareChange(e.target.value)}
            />
          </label>
          <label className="booking-referrer-field">
            Amount
            <input
              aria-label="Referrer amount"
              className="booking-referrer-amount"
              value={amount}
              disabled={busy}
              placeholder="—"
              onChange={(e) => onAmountChange(e.target.value)}
            />
          </label>
        </div>
      )}
      <p className="muted booking-referrer-hint">{hint}</p>
    </div>
  );
}
