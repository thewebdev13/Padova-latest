'use client';

import { dateLabel } from '@/lib/display-date';
import {
  MATCH_PAGE_COPY,
  centsToAmountText,
  matchMethodLabel,
  type MatchRow,
} from '@/lib/match-queue';

type Props = {
  rows: MatchRow[];
  money: (cents: number | null | undefined) => string;
  onReview: (row: MatchRow) => void;
  onDismiss: (sourceId: string) => void;
  onNeedsReview: (sourceId: string) => void;
};

function amountLabel(row: MatchRow, money: Props['money']): string {
  const text = centsToAmountText(row.source.amount_cents);
  if (!text || row.source.amount_cents == null) return 'Incomplete';
  return money(row.source.amount_cents);
}

export default function MatchQueue(props: Props) {
  return (
    <div className="match-queue" data-match-queue>
      <p className="match-queue-note">{MATCH_PAGE_COPY}</p>
      <p className="muted match-queue-note">
        Bank lines, ScanPay invoices, and sheet Paid notes are proposals. A ScanPay fee stays a fee,
        separate from the customer sale. A card-fee batch that was already posted is not replayed.
      </p>
      <div className="table-wrap">
        <table className="match-queue-table">
          <thead>
            <tr>
              <th>Date</th>
              <th className="money">Amount</th>
              <th>Method</th>
              <th>Raw text</th>
              <th>Suggested customer</th>
              <th>Suggested booking</th>
              <th>Why it matched</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {props.rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="muted">
                  No proposals on this list.
                </td>
              </tr>
            ) : (
              props.rows.map((row) => {
                const canReview =
                  row.status === 'suggested' && !row.blocked && Boolean(row.suggested_booking_id);
                const waiting = row.status === 'needs_review';
                return (
                  <tr
                    key={row.source.id}
                    data-match-row={row.source.id}
                    data-match-status={row.status}
                  >
                    <td>
                      {row.source.date && /^\d{4}-\d{2}-\d{2}$/.test(row.source.date)
                        ? dateLabel(row.source.date)
                        : 'Incomplete'}
                    </td>
                    <td className="money">
                      {amountLabel(row, props.money)}
                      {row.source.fee_cents != null && row.source.fee_cents > 0 ? (
                        <small>Fee {props.money(row.source.fee_cents)} separate</small>
                      ) : null}
                    </td>
                    <td>{matchMethodLabel(row.source.method)}</td>
                    <td className="match-queue-raw">{row.source.raw_text}</td>
                    <td>{row.suggested_customer || '—'}</td>
                    <td>{row.suggested_booking_code || (waiting ? 'Needs review' : '—')}</td>
                    <td>{row.why}</td>
                    <td>
                      <div className="match-queue-actions">
                        {canReview ? (
                          <button
                            type="button"
                            className="btn small primary"
                            data-match-review={row.source.id}
                            onClick={() => props.onReview(row)}
                          >
                            Review
                          </button>
                        ) : null}
                        {waiting ? (
                          <span className="badge" data-match-needs-review={row.source.id}>
                            Needs review
                          </span>
                        ) : null}
                        {row.status === 'suggested' ? (
                          <button
                            type="button"
                            className="btn small"
                            onClick={() => props.onNeedsReview(row.source.id)}
                          >
                            Needs review
                          </button>
                        ) : null}
                        {row.status === 'suggested' || row.status === 'needs_review' ? (
                          <button
                            type="button"
                            className="btn small ghost"
                            data-match-dismiss={row.source.id}
                            onClick={() => props.onDismiss(row.source.id)}
                          >
                            Not this
                          </button>
                        ) : null}
                        {row.status === 'dismissed' ? (
                          <span className="muted">Dismissed</span>
                        ) : null}
                        {row.status === 'posted' ? (
                          <span className="muted">Receipt saved</span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
