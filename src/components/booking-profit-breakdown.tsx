'use client';

/**
 * PDF Feedback #2 — short profit lines under Profit (Estimated / Needs info).
 * Uses draftProfit.breakdown from profit-by-how-booked (Sale · costs · credits).
 */

import type { DraftProfitResult, ProfitBreakdownLine } from '@/lib/profit-by-how-booked';

type Props = {
  draftProfit: DraftProfitResult;
  dollars: (cents: number) => string;
  /** Optional Booked through / rule label above the lines (SAMPLE cards). */
  showRuleLabel?: boolean;
};

function amountClass(line: ProfitBreakdownLine): string {
  // SAMPLE: Sale stays neutral black; only credits/commission get green +.
  if (line.id === 'sale') return '';
  if (line.tone === 'plus') return 'amt-plus';
  if (line.tone === 'minus') return 'amt-minus';
  if (line.tone === 'missing') return 'amt-missing';
  return '';
}

function formatLineAmount(
  line: ProfitBreakdownLine,
  dollars: (cents: number) => string,
): string {
  if (line.amount_cents == null) return '—';
  // SAMPLE: Sale to customer = $1,000.00 (no leading +).
  if (line.id === 'sale') return dollars(line.amount_cents);
  const abs = dollars(Math.abs(line.amount_cents));
  if (line.tone === 'plus' || line.amount_cents > 0) return `+${abs}`;
  if (line.tone === 'minus' || line.amount_cents < 0) return `-${abs}`;
  return abs;
}

export default function BookingProfitBreakdown({
  draftProfit,
  dollars,
  showRuleLabel = false,
}: Props) {
  const lines = draftProfit.breakdown ?? [];
  if (!lines.length && !draftProfit.missing_hint) return null;

  return (
    <div className="booking-mock-profit-breakdown" aria-label="Profit breakdown">
      {showRuleLabel && draftProfit.rule_label ? (
        <div className="booking-mock-profit-breakdown-head">
          <span className="booking-mock-profit-breakdown-kicker">Booked through</span>
          <strong>{draftProfit.rule_label}</strong>
        </div>
      ) : null}
      {lines.length ? (
        <ul>
          {lines.map((row) => (
            <li key={row.id}>
              <span>
                {row.label}
                {row.detail && row.tone !== 'missing' ? (
                  <span className="booking-mock-profit-breakdown-detail"> ({row.detail})</span>
                ) : null}
              </span>
              <span className={amountClass(row)}>{formatLineAmount(row, dollars)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {draftProfit.status === 'incomplete' && draftProfit.missing_hint ? (
        <p className="profit-incomplete-hint">{draftProfit.missing_hint}</p>
      ) : null}
    </div>
  );
}
