'use client';
import { useEffect, useState } from 'react';
import ListPager, { DEFAULT_LIST_PAGE_SIZE, pageSlice } from '@/components/list-pager';
import {
  attentionMoneyCount,
  filterAttentionByScope,
  type AttentionScope,
} from '@/lib/attention-scope';
import { planTodoRecordUrl } from '@/lib/dashboard-todo';
import { followupRowMatchesSearch } from '@/lib/operational-views';

type Row = Record<string, any>;
const names = [
  'Customer Owes',
  'Padova Owes Sellers',
  'Commission Receivable',
  'Commission Payable',
  'Pending Refunds',
  'Pending Credits',
  'Missing Cost',
  'Needs Attention',
];
const PAGE_SIZE = DEFAULT_LIST_PAGE_SIZE;

export default function OperationalViews({
  views,
  open,
  copyLink,
  compact = false,
  initialSelected = 'Needs Attention',
  viewAll,
}: {
  compact?: boolean;
  initialSelected?: string;
  viewAll?: (selected: string) => void;
  views: Record<string, Row[]>;
  open: (item: Row) => void;
  /** Plan shareable record URL — blank/unknown target → no button. */
  copyLink?: (path: string) => void | Promise<void>;
}) {
  const [selected, setSelected] = useState(initialSelected);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  /** Plan QA #8: money-critical first; soft practice noise under All. */
  const [attentionScope, setAttentionScope] = useState<AttentionScope>('money');
  const needsAttentionRaw = views['Needs Attention'] ?? [];
  const tabCount = (n: string) =>
    n === 'Needs Attention'
      ? attentionMoneyCount(needsAttentionRaw)
      : (views[n] ?? []).length;
  const scopedSelected =
    selected === 'Needs Attention'
      ? filterAttentionByScope(needsAttentionRaw, attentionScope)
      : (views[selected] ?? []);
  const rows = scopedSelected.filter((r) => followupRowMatchesSearch(r, query));
  const pager = pageSlice<Row>(rows, page, PAGE_SIZE);
  const labels: Record<string, string> = {
    'Needs Attention': 'Needs attention',
    'Customer Owes': 'Customer owes',
    'Padova Owes Sellers': 'Owed to sellers',
    'Commission Receivable': 'Commission in',
    'Commission Payable': 'Commission out',
    'Pending Refunds': 'Refunds',
    'Pending Credits': 'Pending credits',
    'Missing Cost': 'Final cost pending',
  };

  useEffect(() => {
    setPage(1);
  }, [selected, query, attentionScope]);

  useEffect(() => {
    if (page > pager.totalPages) setPage(pager.totalPages);
  }, [page, pager.totalPages]);

  const searching = Boolean(query.trim());
  const visible = compact
    ? searching
      ? rows
      : rows.slice(0, 5)
    : pager.items;
  const softHidden =
    selected === 'Needs Attention' &&
    attentionScope === 'money' &&
    needsAttentionRaw.length > rows.length &&
    !query.trim();

  const moneyLabel = (r: Row) => {
    if (
      r.amount === null ||
      /^(asset-basis|cost|commission-details|sale-unknown):/.test(String(r.key ?? ''))
    )
      return 'Unknown';
    if (r.amount !== undefined)
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
      }).format(r.amount / 100);
    if (r.quantity !== undefined) return `${r.quantity} ${r.unit ?? 'units'}`;
    return '—';
  };

  const issueTitle = (r: Row) =>
    selected === 'Needs Attention'
      ? r.kind
        ? String(r.kind).replaceAll('_', ' ')
        : 'Follow up'
      : labels[selected];

  const issueDetail = (r: Row) =>
    r.detail || (r.title !== (r.code ?? r.title) ? r.title : '') || '';

  return (
    <div className={`list-block${compact ? ' list-block-compact' : ''}`}>
      <section className={`card operational-followup${compact ? ' followup-compact' : ''}`}>
        <div className="card-header">
          <h2>{compact ? 'Needs attention' : 'Operational follow-up'}</h2>
          {compact ? (
            <button className="btn ghost" onClick={() => viewAll?.(selected)}>
              View all
            </button>
          ) : null}
        </div>
        <div className="followup-tabs" role="tablist" aria-label="Follow-up filters">
          {[names[7], ...names.slice(0, 7)].map((n) => (
            <button
              key={n}
              type="button"
              className={`btn small ${n === selected ? 'primary' : 'ghost'} ${!tabCount(n) ? 'empty-filter' : ''}`}
              aria-pressed={n === selected}
              onClick={() => setSelected(n)}
            >
              {labels[n]} <span>{tabCount(n)}</span>
            </button>
          ))}
        </div>
        <div className="followup-toolbar">
          <label className="directory-search followup-search" htmlFor="followup-search">
            <input
              id="followup-search"
              type="search"
              aria-label="Search follow-up"
              placeholder="Search booking #, title or detail…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {selected === 'Needs Attention' ? (
            <div
              className="commissions-sample-segment followup-scope"
              role="tablist"
              aria-label="Attention scope"
            >
              {(
                [
                  ['money', 'Money'],
                  ['all', 'All'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={attentionScope === value ? 'is-active' : undefined}
                  aria-selected={attentionScope === value}
                  onClick={() => setAttentionScope(value)}
                >
                  {label}
                  <span className="commissions-sample-count">
                    {value === 'money'
                      ? attentionMoneyCount(needsAttentionRaw)
                      : needsAttentionRaw.length}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {!rows.length ? (
          <p className="empty">
            {query.trim()
              ? `No matches in ${labels[selected] ?? selected}.`
              : softHidden
                ? 'No money exceptions. Soft follow-ups (traveler, dates, method) are under All.'
                : `No visible exceptions in ${selected}.`}
          </p>
        ) : compact ? (
          <ul className="followup-compact-list">
            {visible.map((r) => {
              const sharePath = planTodoRecordUrl(r);
              const code = r.code ?? String(r.title ?? 'Record').split(' · ')[0];
              const detail = String(issueDetail(r) || '');
              return (
                <li key={r.id ?? r.key ?? `${r.booking_id}-${r.kind}`}>
                  <button
                    type="button"
                    className="followup-compact-row"
                    disabled={!r.booking_id && !r.record_id}
                    onClick={() => (r.booking_id || r.record_id) && open(r)}
                  >
                    <span className="followup-compact-code" title={String(code)}>
                      {code}
                    </span>
                    <span className="followup-compact-main">
                      <strong>{issueTitle(r)}</strong>
                      {detail ? <small title={detail}>{detail}</small> : null}
                    </span>
                    <span className="followup-compact-amount">{moneyLabel(r)}</span>
                  </button>
                  {copyLink && sharePath ? (
                    <button
                      type="button"
                      className="btn small ghost followup-compact-share"
                      aria-label="Copy shareable link"
                      onClick={() => void copyLink(sharePath)}
                    >
                      Copy
                    </button>
                  ) : (
                    <span className="followup-compact-share-spacer" aria-hidden />
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="table-wrap operational-followup-table">
            <table>
              <thead>
                <tr>
                  <th>Booking / record</th>
                  <th>Follow-up</th>
                  <th>Amount / quantity</th>
                  <th>Status</th>
                  {copyLink ? <th className="followup-share-col">Share</th> : null}
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => {
                  const sharePath = planTodoRecordUrl(r);
                  return (
                    <tr
                      key={r.id ?? r.key ?? `${r.booking_id}-${r.kind}`}
                      className="clickable"
                      onClick={() => (r.booking_id || r.record_id) && open(r)}
                    >
                      <td>
                        <button
                          className="text-link"
                          disabled={!r.booking_id && !r.record_id}
                          onClick={(e) => {
                            e.stopPropagation();
                            open(r);
                          }}
                        >
                          {r.code ?? String(r.title ?? 'Record').split(' · ')[0]}
                        </button>
                      </td>
                      <td>
                        <strong>{issueTitle(r)}</strong>
                        <small>{issueDetail(r)}</small>
                      </td>
                      <td className="money">{moneyLabel(r)}</td>
                      <td>
                        <span
                          className={`followup-status status-${String(r.kind ?? selected)
                            .toLowerCase()
                            .replaceAll(' ', '-')}`}
                          title={r.status ?? r.kind}
                        >
                          {r.status ?? r.kind ?? labels[selected]}
                        </span>
                      </td>
                      {copyLink ? (
                        <td className="followup-share-col">
                          {sharePath ? (
                            <button
                              type="button"
                              className="btn small ghost"
                              aria-label="Copy shareable link"
                              onClick={(e) => {
                                e.stopPropagation();
                                void copyLink(sharePath);
                              }}
                            >
                              Copy link
                            </button>
                          ) : null}
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {compact && !searching && rows.length > 5 ? (
        <button className="btn ghost list-block-link" onClick={() => viewAll?.(selected)}>
          View all {rows.length}
        </button>
      ) : null}
      {!compact && rows.length > 0 ? (
        <ListPager
          page={pager.page}
          totalPages={pager.totalPages}
          total={pager.total}
          from={pager.from}
          to={pager.to}
          onPage={setPage}
          label="follow-ups"
        />
      ) : null}
    </div>
  );
}
