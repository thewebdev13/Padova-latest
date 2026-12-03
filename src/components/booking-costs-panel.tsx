'use client';

/**
 * Shared Costs tab chrome: summary + quick-adds (+ Points / stock / cash / fee / other).
 * Detail / How-booked content is a slot — same shell for saved and draft.
 */

import type { ReactNode } from 'react';
import { BOOKING_COST_QUICK_ADDS } from '@/lib/booking-cost-quick-adds';
import type { BookingPanelMode } from '@/lib/booking-panel-mode';

export type BookingCostsPanelProps = {
  mode: BookingPanelMode;
  /** Display cost total — Incomplete / — when unknown (never invent $0). */
  costLabel: string;
  busy?: boolean;
  showQuickAdds?: boolean;
  onQuickAdd: (id: (typeof BOOKING_COST_QUICK_ADDS)[number]['id']) => void;
  /** How booked + Cap1 + detail lines (View) or form fields (Expand). */
  children?: ReactNode;
  emptyDetailHint?: string;
};

export default function BookingCostsPanel({
  mode,
  costLabel,
  busy = false,
  showQuickAdds = true,
  onQuickAdd,
  children,
  emptyDetailHint,
}: BookingCostsPanelProps) {
  return (
    <div className="section-body booking-costs-panel" data-booking-panel="costs" data-mode={mode}>
      <p className="muted booking-cost-simple-note">
        Cost on this booking: <strong>{costLabel}</strong>
        {emptyDetailHint ? <> · {emptyDetailHint}</> : null}
      </p>
      {showQuickAdds ? (
        <div
          className="booking-cost-quick-adds"
          role="group"
          aria-label="Add cost"
          style={{ marginTop: 10 }}
        >
          {BOOKING_COST_QUICK_ADDS.map((q) => (
            <button
              key={q.id}
              type="button"
              className="btn small"
              disabled={busy}
              onClick={() => onQuickAdd(q.id)}
            >
              {q.label}
            </button>
          ))}
        </div>
      ) : null}
      {children}
    </div>
  );
}
