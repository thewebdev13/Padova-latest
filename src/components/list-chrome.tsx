'use client';

/**
 * Shared list chrome for workspace screens (Prompt 2/10 foundation).
 *
 * Usage:
 *   <ListShell title="…" subtitle="…" actions={…} filters={<FilterPills … />}
 *     search={<ListSearch … />} loading={busy} error={err} onRetry={reload}
 *     empty={!rows.length} emptyMessage="…" pager={<ListPager … />}>
 *     <div className="list-enter">{rows}</div>
 *   </ListShell>
 *
 * Loading: prefer <ListSkeleton /> / <ListBootLoading /> — never bare “Loading…” on a white void.
 * Paging: import ListPager + pageSlice + DEFAULT_LIST_PAGE_SIZE from list-pager.tsx.
 */

import type { ReactNode } from 'react';

export function SoftSpinner({
  label = 'Loading',
  size = 'md',
  showLabel = true,
}: {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  /** When false, ring stays visible; label is screen-reader only. */
  showLabel?: boolean;
}) {
  return (
    <span className={`soft-spinner soft-spinner-${size}`} role="status" aria-label={label}>
      <span className="soft-spinner-ring" aria-hidden />
      {showLabel ? <span className="soft-spinner-label">{label}</span> : null}
    </span>
  );
}

/** Skeleton rows for table/list placeholders (Padova tokens — not purple). */
export function ListSkeleton({
  rows = 6,
  columns = 4,
  label = 'Loading list',
  showSpinner = true,
}: {
  rows?: number;
  columns?: number;
  label?: string;
  /** Set false when a parent already shows SoftSpinner (e.g. ListBootLoading). */
  showSpinner?: boolean;
}) {
  const cols = Math.max(1, Math.min(8, columns));
  const n = Math.max(1, Math.min(20, rows));
  return (
    <div className="list-skeleton" role="status" aria-busy="true" aria-label={label}>
      {showSpinner ? (
        <div className="list-skeleton-head">
          <SoftSpinner label={label} size="sm" />
        </div>
      ) : null}
      <div className="list-skeleton-table" style={{ ['--skeleton-cols' as string]: String(cols) }}>
        {Array.from({ length: n }, (_, i) => (
          <div className="list-skeleton-row" key={i}>
            {Array.from({ length: cols }, (_, c) => (
              <span
                key={c}
                className={`list-skeleton-cell${c === 0 ? ' list-skeleton-cell-wide' : ''}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Dashboard-shaped skeleton (sidebar + KPI strip + mid panels) — Padova greens only. */
export function DashboardBootSkeleton({ label = 'Loading Dashboard' }: { label?: string }) {
  return (
    <div className="workspace-boot-skeleton" aria-hidden>
      <aside className="workspace-boot-sidebar">
        <div className="workspace-boot-brand-row">
          <span className="workspace-boot-mark">P</span>
          <span className="workspace-boot-brand-text">
            <strong>PADOVA</strong>
            <small>TRAVEL OPERATIONS</small>
          </span>
        </div>
        <div className="workspace-boot-nav-label">DAILY</div>
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} className="workspace-boot-nav-pill" />
        ))}
      </aside>
      <div className="workspace-boot-main">
        <div className="workspace-boot-topbar">
          <span className="workspace-boot-crumb" />
          <span className="workspace-boot-search" />
        </div>
        <div className="workspace-boot-heading">
          <span className="workspace-boot-heading-bar" />
          <span className="workspace-boot-heading-sub" />
        </div>
        <div className="workspace-boot-kpis" aria-label={label}>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="workspace-boot-kpi">
              <span className="workspace-boot-kpi-label" />
              <span className="workspace-boot-kpi-value" />
            </div>
          ))}
        </div>
        <div className="workspace-boot-kpis workspace-boot-kpis-second">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="workspace-boot-kpi">
              <span className="workspace-boot-kpi-label" />
              <span className="workspace-boot-kpi-value" />
            </div>
          ))}
        </div>
        <div className="workspace-boot-mid">
          <div className="workspace-boot-panel workspace-boot-panel-chart">
            <span className="workspace-boot-panel-title" />
            <span className="workspace-boot-chart" />
          </div>
          <div className="workspace-boot-panel workspace-boot-panel-donut">
            <span className="workspace-boot-panel-title" />
            <span className="workspace-boot-donut" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Full-page / first-paint boot — brand mark, honest stage status, Dashboard shell skeleton.
 * Never a blank void; never stuck on “Please wait…”.
 */
export function ListBootLoading({
  title,
  detail,
  error,
  onRetry,
  secondaryAction,
  phase = 'coverage',
}: {
  title?: string;
  detail?: string;
  error?: string | null;
  onRetry?: () => void;
  secondaryAction?: ReactNode;
  phase?: 'signing_in' | 'coverage' | 'bookings' | 'ready' | 'error';
  stageIndex?: number;
}) {
  const status =
    title ||
    (error
      ? 'Could not open workspace'
      : phase === 'signing_in'
        ? 'Signing in…'
        : phase === 'bookings'
          ? 'Loading bookings…'
          : 'Loading All-time totals…');

  return (
    <div
      className={`list-boot-loading workspace-boot${error ? ' is-error' : ''}`}
      role={error ? 'alert' : 'status'}
      aria-busy={!error}
      aria-live="polite"
    >
      <DashboardBootSkeleton label={status} />
      <div className="workspace-boot-overlay">
        <div className="list-boot-card workspace-boot-card">
          <div className="workspace-boot-card-brand">
            <span className="workspace-boot-mark workspace-boot-mark-lg" aria-hidden>
              P
            </span>
            <div>
              <strong>Padova Travel</strong>
              <small>Private operating workspace</small>
            </div>
          </div>
          {error ? (
            <>
              <p className="list-boot-title">{error}</p>
              {detail ? <p className="list-boot-detail">{detail}</p> : null}
              <div className="list-boot-actions">
                {onRetry ? (
                  <button type="button" className="btn primary" onClick={onRetry}>
                    Retry
                  </button>
                ) : null}
                {secondaryAction}
              </div>
            </>
          ) : (
            <>
              <span className="sr-only">{status}</span>
              <div className="workspace-boot-motion" aria-hidden="true">
                <span className="workspace-boot-track">
                  <span className="workspace-boot-track-fill" />
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function ListEmpty({ children = 'No records to show.' }: { children?: ReactNode }) {
  return (
    <div className="list-empty" role="status">
      {children}
    </div>
  );
}

export function ListErrorRetry({
  message,
  onRetry,
  retryLabel = 'Retry',
}: {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div className="list-error" role="alert">
      <p>{message}</p>
      {onRetry ? (
        <button type="button" className="btn primary" onClick={onRetry}>
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}

export type FilterPill = {
  id: string;
  label: string;
  count?: number;
  active?: boolean;
};

export function FilterPills({
  pills,
  onSelect,
  ariaLabel = 'Filters',
}: {
  pills: FilterPill[];
  onSelect: (id: string) => void;
  ariaLabel?: string;
}) {
  return (
    <div className="toolbar list-filter-pills" role="group" aria-label={ariaLabel}>
      {pills.map((p) => (
        <button
          type="button"
          key={p.id}
          className={`btn${p.active ? ' primary' : ''}`}
          aria-pressed={Boolean(p.active)}
          onClick={() => onSelect(p.id)}
        >
          {p.label}
          {p.count != null && p.count > 0 ? ` (${p.count})` : ''}
        </button>
      ))}
    </div>
  );
}

export function ListSearch({
  id,
  value,
  onChange,
  placeholder = 'Search…',
  label = 'Search',
  embedded = false,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  /** When true, render only the field (for use inside an existing toolbar). */
  embedded?: boolean;
}) {
  const field = (
    <label className="directory-search" htmlFor={id}>
      <input
        id={id}
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
  if (embedded) return field;
  return <div className="toolbar directory-toolbar list-search-row">{field}</div>;
}

/** Soft enter wrapper — apply to list/table bodies after load or page change. */
export function ListEnter({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={className ? `list-enter ${className}` : 'list-enter'}>{children}</div>;
}

/**
 * Consistent list page chrome: header → filters → search → body → pager.
 * Pass loading / error / empty before children so screens stay consistent.
 */
export default function ListShell({
  title,
  subtitle,
  actions,
  filters,
  search,
  loading,
  skeletonRows = 6,
  skeletonColumns = 4,
  error,
  onRetry,
  empty,
  emptyMessage = 'No records to show.',
  pager,
  children,
  className,
}: {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  filters?: ReactNode;
  search?: ReactNode;
  loading?: boolean;
  skeletonRows?: number;
  skeletonColumns?: number;
  error?: string | null;
  onRetry?: () => void;
  empty?: boolean;
  emptyMessage?: ReactNode;
  pager?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={className ? `list-shell ${className}` : 'list-shell'}>
      {(title || subtitle || actions) && (
        <header className="list-shell-header page-heading">
          <div className="list-shell-heading">
            {title ? <h1>{title}</h1> : null}
            {subtitle ? <p className="subtitle">{subtitle}</p> : null}
          </div>
          {actions ? <div className="heading-actions">{actions}</div> : null}
        </header>
      )}
      {filters}
      {search}
      <div className="list-shell-body list-block">
        {error ? (
          <ListErrorRetry message={error} onRetry={onRetry} />
        ) : loading ? (
          <ListSkeleton rows={skeletonRows} columns={skeletonColumns} label={title || 'Loading'} />
        ) : empty ? (
          <ListEmpty>{emptyMessage}</ListEmpty>
        ) : (
          <ListEnter>{children}</ListEnter>
        )}
        {!loading && !error ? pager : null}
      </div>
    </div>
  );
}
