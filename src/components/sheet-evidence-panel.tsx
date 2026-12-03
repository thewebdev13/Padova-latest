'use client';

import {
  collectSheetEvidenceHints,
  type SheetEvidenceHint,
} from '@/lib/sheet-evidence';

type R = Record<string, any>;

/**
 * Booking Sheet evidence: Paid / Payed / TC / denied as source text + CTAs.
 * Never posts money — Money came in / Credits require a person.
 */
export default function SheetEvidencePanel({
  sources,
  canPay,
  onPostReceipt,
  onOpenCredits,
  onOpenRefunds,
}: {
  sources: R[] | null | undefined;
  canPay?: boolean;
  onPostReceipt?: (hint: SheetEvidenceHint) => void;
  onOpenCredits?: () => void;
  onOpenRefunds?: () => void;
}) {
  const hints = collectSheetEvidenceHints(sources);
  if (!hints.length) return null;

  const money = hints.filter((h) => !h.reviewOnly);
  const review = hints.filter((h) => h.reviewOnly);

  const count = money.length + review.length;
  return (
    <details className="sheet-evidence-panel" aria-label="Sheet evidence">
      <summary className="sheet-evidence-head">
        <strong>
          Sheet evidence · Needs review{count > 0 ? ` (${count})` : ''}
        </strong>
        <span className="muted">
          Source text only — never invents a receipt. Expand to confirm Money came in / Credits.
        </span>
      </summary>
      {money.length ? (
        <ul className="sheet-evidence-list">
          {money.map((h) => (
            <li key={h.id} className="sheet-evidence-row">
              <div>
                <strong>{h.label}</strong>
                <p className="sheet-evidence-value">{h.value}</p>
                <small className="muted">{h.source}</small>
              </div>
              <div className="sheet-evidence-actions">
                {h.postReceiptCta && canPay && onPostReceipt ? (
                  <button
                    type="button"
                    className="btn small primary"
                    onClick={() => onPostReceipt(h)}
                  >
                    Confirm receipt…
                  </button>
                ) : null}
                {h.creditsCta && onOpenCredits ? (
                  <button type="button" className="btn small" onClick={onOpenCredits}>
                    Review in Credits…
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {review.length ? (
        <details className="sheet-evidence-review">
          <summary>
            Review notes ({review.length}) — denied / not Cap1 / agents / notes
          </summary>
          <ul className="sheet-evidence-list">
            {review.map((h) => (
              <li key={h.id} className="sheet-evidence-row">
                <div>
                  <strong>{h.label}</strong>
                  <p className="sheet-evidence-value">{h.value}</p>
                  <small className="muted">{h.source}</small>
                </div>
                {h.kind === 'denied' && onOpenRefunds ? (
                  <button type="button" className="btn small ghost" onClick={onOpenRefunds}>
                    Open Refunds
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="muted sheet-evidence-foot">
            Review text only — never invents a second sale, Cap1 asset, or refund amount.
          </p>
        </details>
      ) : null}
    </details>
  );
}
