'use client';

import {
  ArrowDownRight,
  ArrowUpRight,
  Circle,
  CircleDot,
  Coins,
  CreditCard,
  Landmark,
  Minus,
  Plane,
  Receipt,
  Users,
  Wallet,
} from 'lucide-react';
import type { ReactNode } from 'react';
import {
  type DashboardAnalytics,
  type DashboardRangePreset,
  type MoneyRollup,
  compareMetric,
  formatChangePct,
} from '@/lib/dashboard-analytics';
import {
  MIX_NEEDS_DATES,
  MIX_UNCLASSIFIED,
  bookingsChartTitle,
  inferSeriesBucketMode,
  monthTickLabel,
  pickAxisLabelIndices,
  pickBarCountIndices,
} from '@/lib/dashboard-chart-layout';

function moneyLabel(
  cents: number | null | undefined,
  formatMoney: (cents: number) => string,
  incomplete?: boolean,
): string {
  // Unknown ≠ $0. Empty (no known receipts/amount) reads “None”, not a broken em dash.
  if (cents == null || !Number.isFinite(cents)) return incomplete ? 'Incomplete' : 'None';
  return formatMoney(cents);
}

function TrendChip({
  trend,
  changePct,
}: {
  trend: 'up' | 'down' | 'flat';
  changePct: number | null;
}) {
  if (trend === 'flat') {
    return (
      <span className="dash-trend dash-trend-neutral">
        <Minus size={12} aria-hidden />
        {formatChangePct(changePct)}
      </span>
    );
  }
  if (trend === 'up') {
    return (
      <span className="dash-trend dash-trend-up">
        <ArrowUpRight size={12} aria-hidden />
        {formatChangePct(changePct)}
      </span>
    );
  }
  return (
    <span className="dash-trend dash-trend-down">
      <ArrowDownRight size={12} aria-hidden />
      {formatChangePct(changePct)}
    </span>
  );
}

/** Hide 0↔0 and “−100% from zero activity” noise on KPI cards. */
function shouldShowPriorCompare(
  trend: 'up' | 'down' | 'flat' | 'unknown',
  previousLabel: string | null,
  currentValue: number | null | undefined,
  previousValue: number | null | undefined,
): boolean {
  if (!previousLabel || trend === 'unknown') return false;
  const cur = currentValue == null || !Number.isFinite(currentValue) ? null : currentValue;
  const prev = previousValue == null || !Number.isFinite(previousValue) ? null : previousValue;
  if (cur === 0 && (prev === 0 || prev == null)) return false;
  // Zero this period vs any prior looks like a broken widget (−100%), not useful signal.
  if (cur === 0) return false;
  return true;
}

function KpiCard({
  label,
  value,
  previousLabel,
  trend,
  changePct,
  icon: Icon,
  emphasize,
  incomplete,
  empty,
  currentNumeric,
  previousNumeric,
}: {
  label: string;
  value: string;
  previousLabel: string | null;
  trend: 'up' | 'down' | 'flat' | 'unknown';
  changePct: number | null;
  icon: any;
  emphasize?: boolean;
  incomplete?: boolean;
  empty?: boolean;
  /** Numeric current for trend gating (count or cents). */
  currentNumeric?: number | null;
  previousNumeric?: number | null;
}) {
  // Long Incomplete reasons live once under the strip (coverage note) — keep cards equal height.
  const showPrior = shouldShowPriorCompare(
    trend,
    previousLabel,
    currentNumeric,
    previousNumeric,
  );
  return (
    <article
      className={`dash-kpi${emphasize ? ' dash-kpi-emphasize' : ''}${
        incomplete ? ' dash-kpi-incomplete' : ''
      }${empty ? ' dash-kpi-empty' : ''}`}
    >
      <div className="dash-kpi-top">
        <span className="dash-kpi-label">{label}</span>
        <span className="dash-kpi-icon" aria-hidden>
          <Icon size={14} />
        </span>
      </div>
      <div className="dash-kpi-value-row">
        <div
          className={`dash-kpi-value${incomplete && empty ? ' is-incomplete' : ''}${
            empty && !incomplete ? ' is-empty' : ''
          }`}
        >
          {value}
        </div>
        {incomplete ? <span className="dash-pill dash-pill-amber">Incomplete</span> : null}
      </div>
      <div className="dash-kpi-foot">
        {showPrior && trend !== 'unknown' ? (
          <div className="dash-kpi-compare">
            <TrendChip trend={trend} changePct={changePct} />
            <span className="dash-kpi-prev">{previousLabel}</span>
          </div>
        ) : empty && !incomplete ? (
          <span className="dash-kpi-empty-hint">No activity in range</span>
        ) : null}
      </div>
    </article>
  );
}

function ChartEmpty({ message }: { message: string }) {
  return (
    <div className="dash-empty">
      <div className="dash-empty-visual" aria-hidden>
        <span />
        <span />
        <span />
        <span />
      </div>
      <p>{message}</p>
    </div>
  );
}

function BookingTrendChart({
  points,
  formatMoney,
  currentLabel,
}: {
  points: DashboardAnalytics['series'];
  formatMoney: (cents: number) => string;
  currentLabel: string;
}) {
  const width = 720;
  const mode = inferSeriesBucketMode(points.map((p) => p.key));
  // Prefer short horizontal ticks — avoid rotation (it collides on All-time months).
  const pad = { t: 22, r: 12, b: 34, l: 28 };
  const height = 210;
  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;
  const display = points;
  const hasAny = display.some((p) => p.current_bookings > 0);
  const maxCount = Math.max(1, ...display.map((p) => p.current_bookings));
  const axisMax = Math.max(1, Math.ceil(maxCount));
  const n = Math.max(1, display.length);
  const gap = n <= 7 ? 8 : n <= 14 ? 4 : 2;
  const rawBarW = (innerW - gap * Math.max(0, n - 1)) / n;
  const barW = Math.max(3, Math.min(n <= 7 ? 36 : n <= 14 ? 22 : 14, rawBarW));
  const track = barW + gap;
  const totalBarsW = n * barW + Math.max(0, n - 1) * gap;
  const startX = pad.l + Math.max(0, (innerW - totalBarsW) / 2);
  const yAt = (count: number) => pad.t + innerH - (count / axisMax) * innerH;
  const ticks =
    axisMax <= 3 ? [...Array(axisMax + 1).keys()] : [0, Math.round(axisMax / 2), axisMax];
  const maxAxisLabels = mode === 'month' ? (n > 18 ? 5 : 6) : n > 20 ? 6 : 7;
  const axisIdxList = pickAxisLabelIndices(n, maxAxisLabels);
  const axisIdx = new Set(axisIdxList);
  // Hide "1" spam when every active bar is a single booking on a long day strip.
  const activeCounts = display.map((p) => p.current_bookings).filter((c) => c > 0);
  const allOnes = activeCounts.length > 0 && activeCounts.every((c) => c === 1);
  const countIdx = new Set(
    allOnes && n > 10
      ? []
      : pickBarCountIndices(
          display.map((p) => p.current_bookings),
          { maxLabels: 3, sparseMaxPoints: 10, sparseMaxActive: 5 },
        ),
  );
  const title = bookingsChartTitle(mode);

  return (
    <div className="dash-chart-card dash-chart-hero">
      <div className="dash-chart-head">
        <div>
          <strong>{title}</strong>
          <div className="dash-chart-sub">{currentLabel}</div>
        </div>
        <div className="dash-legend">
          <span>
            <i className="dash-swatch dash-swatch-current" />
            Bookings
          </span>
        </div>
      </div>
      {!points.length || !hasAny ? (
        <ChartEmpty message="No bookings in this period yet." />
      ) : (
        <svg
          className="dash-chart-svg dash-chart-svg-bars"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={title}
        >
          {ticks.map((t) => {
            const y = yAt(t);
            return (
              <g key={t}>
                <line x1={pad.l} x2={width - pad.r} y1={y} y2={y} className="dash-grid" />
                <text x={pad.l - 6} y={y + 3.5} textAnchor="end" className="dash-axis">
                  {t}
                </text>
              </g>
            );
          })}
          {display.map((p, i) => {
            const x = startX + i * track;
            const h =
              p.current_bookings > 0
                ? Math.max(5, (p.current_bookings / axisMax) * innerH)
                : 2;
            const y = pad.t + innerH - h;
            const showLbl = axisIdx.has(i);
            const showCount = countIdx.has(i);
            const tip = `${p.label}: ${p.current_bookings} booking${
              p.current_bookings === 1 ? '' : 's'
            }${
              p.current_cents != null
                ? ` · ${moneyLabel(p.current_cents, formatMoney, p.incomplete)}`
                : p.incomplete
                  ? ' · Incomplete sale'
                  : ''
            }`;
            let axisText = p.label.replace(/^Week of /, '');
            if (mode === 'month' && showLbl) {
              const prevLabeled = [...axisIdxList].reverse().find((j) => j < i) ?? null;
              axisText = monthTickLabel(
                p.label,
                p.key,
                prevLabeled != null ? display[prevLabeled]?.key ?? null : null,
              );
            }
            return (
              <g key={p.key}>
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  rx={n <= 10 ? 4 : 2}
                  className={p.current_bookings > 0 ? 'dash-bar-svg' : 'dash-bar-svg-empty'}
                  tabIndex={p.current_bookings > 0 ? 0 : undefined}
                >
                  <title>{tip}</title>
                </rect>
                {showCount ? (
                  <text
                    x={x + barW / 2}
                    y={y - 5}
                    textAnchor="middle"
                    className="dash-bar-count"
                  >
                    {p.current_bookings}
                  </text>
                ) : null}
                {showLbl ? (
                  <text
                    x={x + barW / 2}
                    y={height - 10}
                    textAnchor="middle"
                    className="dash-axis"
                  >
                    {axisText}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

/** Distinct greens within Padova theme (+ amber for Needs dates). */
const PRODUCT_COLORS: Record<string, string> = {
  Flight: '#184d43',
  Hotel: '#2f7a68',
  Car: '#4d8f7a',
  [MIX_UNCLASSIFIED]: '#9bb5a8',
  [MIX_NEEDS_DATES]: '#b8892d',
  Other: '#7a8f86',
};
const PRODUCT_RING = ['#184d43', '#2f7a68', '#4d8f7a', '#6a9e88', '#9bb5a8', '#5b6b66'] as const;
const CORE_PRODUCTS = ['Flight', 'Hotel', 'Car'] as const;

function mixSliceColor(name: string, index: number): string {
  return PRODUCT_COLORS[name] ?? PRODUCT_RING[index % PRODUCT_RING.length];
}

function ProductMixDonut({
  products,
  formatMoney,
  showSale = true,
  bookingsTotal,
}: {
  products: DashboardAnalytics['products'];
  formatMoney: (cents: number) => string;
  showSale?: boolean;
  /** Must match Bookings KPI for the same filter (includes Unclassified / non-core). */
  bookingsTotal: number;
}) {
  const byName = new Map(products.map((p) => [p.product, p]));
  const extras = products
    .map((p) => p.product)
    .filter(
      (name) =>
        !CORE_PRODUCTS.includes(name as (typeof CORE_PRODUCTS)[number]) &&
        name !== MIX_NEEDS_DATES &&
        name !== MIX_UNCLASSIFIED,
    )
    .sort((a, b) => a.localeCompare(b));
  const orderedNames = [
    ...CORE_PRODUCTS,
    ...extras,
    ...(byName.has(MIX_UNCLASSIFIED) ? [MIX_UNCLASSIFIED] : []),
    ...(byName.has(MIX_NEEDS_DATES) ? [MIX_NEEDS_DATES] : []),
  ];
  const slices = orderedNames.map((name, i) => {
    const row = byName.get(name);
    return {
      product: name,
      booking_count: row?.booking_count ?? 0,
      sale_cents: row?.sale_cents ?? null,
      incomplete: row?.incomplete ?? false,
      color: mixSliceColor(name, i),
    };
  });
  const totalBookings = slices.reduce((n, s) => n + s.booking_count, 0);
  const centerTotal = bookingsTotal;
  const size = 168;
  const stroke = 28;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const legendRows = slices.filter((s) => s.booking_count > 0);

  return (
    <div className="dash-chart-card dash-chart-products">
      <div className="dash-chart-head">
        <div>
          <strong>Booking mix</strong>
        </div>
      </div>
      {centerTotal <= 0 ? (
        <ChartEmpty message="No bookings in this period." />
      ) : (
        <div className="dash-donut-wrap">
          <div className="dash-donut-visual">
            <svg
              className="dash-donut-svg"
              viewBox={`0 0 ${size} ${size}`}
              role="img"
              aria-label="Booking mix by product"
            >
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke="#e8f0ec"
                strokeWidth={stroke}
              />
              {slices.map((s) => {
                if (s.booking_count <= 0 || centerTotal <= 0) return null;
                const len = (s.booking_count / centerTotal) * c;
                const dash = `${len} ${c - len}`;
                const el = (
                  <circle
                    key={s.product}
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={stroke}
                    strokeDasharray={dash}
                    strokeDashoffset={-offset}
                    strokeLinecap="butt"
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                  >
                    <title>
                      {s.product}: {s.booking_count} booking
                      {s.booking_count === 1 ? '' : 's'}
                    </title>
                  </circle>
                );
                offset += len;
                return el;
              })}
              <text
                x={size / 2}
                y={size / 2 - 6}
                textAnchor="middle"
                className="dash-donut-total"
              >
                {centerTotal}
              </text>
              <text
                x={size / 2}
                y={size / 2 + 14}
                textAnchor="middle"
                className="dash-donut-total-label"
              >
                bookings
              </text>
            </svg>
          </div>
          <ul className="dash-donut-legend">
            {legendRows.map((s) => {
              const pct =
                centerTotal > 0 ? Math.round((s.booking_count / centerTotal) * 100) : 0;
              return (
                <li key={s.product}>
                  <span className="dash-donut-swatch" style={{ background: s.color }} />
                  <div className="dash-donut-meta">
                    <strong>{s.product}</strong>
                    <span>
                      {s.booking_count} · {pct}%
                    </span>
                  </div>
                  {showSale ? (
                    <div className="dash-donut-val">
                      {moneyLabel(
                        s.sale_cents,
                        formatMoney,
                        s.incomplete && s.sale_cents == null,
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {totalBookings !== centerTotal ? (
            <p className="dash-donut-note muted">
              Mix slices {totalBookings} · Bookings card {centerTotal}
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}

function rollupKpi(
  label: string,
  current: MoneyRollup,
  previous: MoneyRollup,
  formatMoney: (cents: number) => string,
  icon: any,
  emphasize?: boolean,
) {
  const cmp = compareMetric(current, previous);
  const empty = cmp.current_cents == null;
  const value = empty
    ? cmp.incomplete
      ? 'Incomplete'
      : 'None'
    : formatMoney(cmp.current_cents!);
  const hasPrior = cmp.previous_cents != null && Number.isFinite(cmp.previous_cents);
  return (
    <KpiCard
      key={label}
      label={label}
      value={value}
      previousLabel={hasPrior ? `vs ${moneyLabel(cmp.previous_cents, formatMoney)}` : null}
      trend={cmp.trend}
      changePct={cmp.change_pct}
      icon={icon}
      emphasize={emphasize}
      incomplete={cmp.incomplete}
      empty={empty}
      currentNumeric={cmp.current_cents}
      previousNumeric={cmp.previous_cents}
    />
  );
}

export function DashboardDateFilter({
  preset,
  customStart,
  customEnd,
  onPreset,
  onCustomStart,
  onCustomEnd,
  periodLabel,
}: {
  preset: DashboardRangePreset;
  customStart: string;
  customEnd: string;
  onPreset: (p: DashboardRangePreset) => void;
  onCustomStart: (v: string) => void;
  onCustomEnd: (v: string) => void;
  periodLabel: string;
  /** @deprecated previous-compare UI removed — kept optional for callers. */
  previousLabel?: string;
}) {
  const presets: Array<{ id: DashboardRangePreset; label: string }> = [
    { id: 'all', label: 'All time' },
    { id: 'today', label: 'Today' },
    { id: 'week', label: 'This week' },
    { id: 'month', label: 'This month' },
    { id: 'year', label: 'This year' },
    { id: 'custom', label: 'Custom' },
  ];
  return (
    <div className="dash-filter-bar">
      <div className="dash-filter-presets" role="tablist" aria-label="Dashboard date range">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={preset === p.id}
            className={preset === p.id ? 'active' : ''}
            onClick={() => onPreset(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>
      {preset === 'custom' ? (
        <div className="dash-filter-custom">
          <label>
            From
            <input
              type="date"
              value={customStart}
              onChange={(e) => onCustomStart(e.target.value)}
            />
          </label>
          <label>
            To
            <input type="date" value={customEnd} onChange={(e) => onCustomEnd(e.target.value)} />
          </label>
        </div>
      ) : null}
      <div className="dash-filter-meta">
        <span>
          Showing <strong>{periodLabel}</strong>
        </span>
      </div>
    </div>
  );
}

export function DashboardAnalyticsPanel({
  analytics,
  formatMoney,
  showProfit,
  showSale,
  showCost,
}: {
  analytics: DashboardAnalytics;
  formatMoney: (cents: number) => string;
  showProfit: boolean;
  showSale: boolean;
  showCost: boolean;
}) {
  const a = analytics;
  const bookingCmp = compareMetric(a.bookings.current, a.bookings.previous);
  const customerCmp = compareMetric(a.new_customers.current, a.new_customers.previous);
  const sheetCountsActive =
    a.sheet_sale_nonzero != null &&
    a.sheet_sale_zero != null &&
    Number.isFinite(a.sheet_sale_nonzero) &&
    Number.isFinite(a.sheet_sale_zero);

  // Primary = client sheet truth (Sales + entry counts). Secondary = money ops / customers.
  // Never one flat 9–12 equal-tile wall with a lonely last-row hole.
  const primary: ReactNode[] = [];
  if (showSale) {
    primary.push(
      rollupKpi('Sales', a.sales.current, a.sales.previous, formatMoney, Receipt, true),
    );
  }
  // Count cards never show Incomplete — honesty stays on Sales / profit / cost.
  primary.push(
    <KpiCard
      key="bookings"
      label={sheetCountsActive ? 'Priced entries' : 'Bookings'}
      value={String(a.bookings.current)}
      previousLabel={
        sheetCountsActive
          ? null
          : bookingCmp.trend !== 'unknown'
            ? `vs ${a.bookings.previous}`
            : null
      }
      trend={sheetCountsActive ? 'unknown' : bookingCmp.trend}
      changePct={sheetCountsActive ? null : bookingCmp.change_pct}
      icon={Plane}
      emphasize={sheetCountsActive}
      currentNumeric={a.bookings.current}
      previousNumeric={sheetCountsActive ? null : a.bookings.previous}
    />,
  );
  if (sheetCountsActive) {
    primary.push(
      <KpiCard
        key="sheet-nonzero"
        label="Non-zero entries"
        value={String(a.sheet_sale_nonzero)}
        previousLabel={null}
        trend="unknown"
        changePct={null}
        icon={CircleDot}
        emphasize
        currentNumeric={a.sheet_sale_nonzero}
      />,
    );
    primary.push(
      <KpiCard
        key="sheet-zero"
        label="Zero-value entries"
        value={String(a.sheet_sale_zero)}
        previousLabel={null}
        trend="unknown"
        changePct={null}
        icon={Circle}
        emphasize
        currentNumeric={a.sheet_sale_zero}
      />,
    );
  }

  const secondary: ReactNode[] = [];
  if (showProfit) {
    secondary.push(
      rollupKpi(
        'Confirmed profit',
        a.confirmed_profit.current,
        a.confirmed_profit.previous,
        formatMoney,
        Coins,
      ),
    );
    secondary.push(
      rollupKpi(
        'Expected profit',
        a.expected_profit.current,
        a.expected_profit.previous,
        formatMoney,
        Landmark,
      ),
    );
  }
  if (showCost) {
    secondary.push(
      rollupKpi('Recorded cost', a.cost.current, a.cost.previous, formatMoney, CreditCard),
    );
  }
  if (showSale) {
    secondary.push(
      rollupKpi(
        'Customer receipts',
        a.customer_receipts.current,
        a.customer_receipts.previous,
        formatMoney,
        Wallet,
      ),
    );
  }
  secondary.push(
    <KpiCard
      key="customers"
      label="New customers"
      value={String(a.new_customers.current)}
      previousLabel={
        customerCmp.trend !== 'unknown' ? `vs ${a.new_customers.previous}` : null
      }
      trend={customerCmp.trend}
      changePct={customerCmp.change_pct}
      icon={Users}
      currentNumeric={a.new_customers.current}
      previousNumeric={a.new_customers.previous}
    />,
  );

  const primaryCols = Math.min(4, Math.max(2, primary.length));
  const secondaryCols =
    secondary.length <= 3 ? secondary.length : secondary.length === 4 ? 4 : Math.min(5, secondary.length);
  const draftClause = String(a.sales.current.incomplete_reason || '')
    .split('—')[0]
    .trim();
  const quietLine =
    a.sales.current.incomplete && draftClause
      ? `Incomplete — ${draftClause.replace(/^Incomplete —\s*/i, '')}`
      : null;

  return (
    <div className="dash-analytics">
      <section className="dash-section" aria-label="Business KPI overview">
        <div className="dash-section-head">
          <h2>Overview</h2>
          {sheetCountsActive ? <p>Sheet sale · entry counts</p> : null}
        </div>
        <div
          className="dash-kpi-grid dash-kpi-grid-primary"
          style={{ ['--dash-kpi-cols' as string]: String(primaryCols) }}
          data-sheet-priced={sheetCountsActive ? '1' : undefined}
        >
          {primary}
        </div>
        {secondary.length ? (
          <div
            className="dash-kpi-grid dash-kpi-grid-secondary"
            style={{ ['--dash-kpi-cols' as string]: String(secondaryCols) }}
            aria-label="Money and customers"
          >
            {secondary}
          </div>
        ) : null}
        <div className="dash-balance-strip">
          <div className="dash-balance">
            <span className="dash-insight-label">Customer AR</span>
            <strong>
              {moneyLabel(
                a.outstanding_ar_cents,
                formatMoney,
                a.outstanding_ar_incomplete && a.outstanding_ar_cents == null,
              )}
            </strong>
            {a.outstanding_ar_incomplete ? (
              <span className="dash-pill dash-pill-amber">Incomplete</span>
            ) : null}
          </div>
          <div className="dash-balance">
            <span className="dash-insight-label">Unallocated credit</span>
            <strong>
              {moneyLabel(
                a.unallocated_credit_cents,
                formatMoney,
                a.unallocated_incomplete && a.unallocated_credit_cents == null,
              )}
            </strong>
          </div>
          {showSale ? (
            <div className="dash-balance">
              <span className="dash-insight-label">Avg sale</span>
              <strong className={a.sales.current.known_count <= 0 ? 'is-empty' : undefined}>
                {a.sales.current.known_count > 0 && a.sales.current.known_cents != null
                  ? formatMoney(
                      Math.round(a.sales.current.known_cents / a.sales.current.known_count),
                    )
                  : 'None'}
              </strong>
              {a.sales.current.incomplete ? (
                <span className="dash-pill dash-pill-amber">Incomplete</span>
              ) : null}
            </div>
          ) : null}
        </div>
        {quietLine ? <p className="dash-coverage-note muted">{quietLine}</p> : null}
      </section>

      <section className="dash-section dash-section-performance" aria-label="Analytics">
        <div className="dash-section-head">
          <h2>Performance</h2>
          <p>Volume &amp; mix</p>
        </div>
        <div className="dash-main-grid">
          <BookingTrendChart
            points={a.series}
            formatMoney={formatMoney}
            currentLabel={a.period.current.label}
          />
          <ProductMixDonut
            products={a.products}
            formatMoney={formatMoney}
            showSale={showSale}
            bookingsTotal={a.bookings.current}
          />
        </div>
      </section>
    </div>
  );
}
