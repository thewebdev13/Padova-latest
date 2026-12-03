'use client';

import {
  ArrowDownRight,
  ArrowUpRight,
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

function moneyLabel(
  cents: number | null | undefined,
  formatMoney: (cents: number) => string,
  incomplete?: boolean,
): string {
  if (cents == null || !Number.isFinite(cents)) return incomplete ? 'Incomplete' : '—';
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
}) {
  // Prefer current-period clarity: only show prior compare when real prior exists.
  const showPrior = Boolean(previousLabel) && trend !== 'unknown';
  return (
    <article
      className={`dash-kpi${emphasize ? ' dash-kpi-emphasize' : ''}${
        incomplete ? ' dash-kpi-incomplete' : ''
      }${empty ? ' dash-kpi-empty' : ''}`}
    >
      <div className="dash-kpi-top">
        <span className="dash-kpi-label">{label}</span>
        <span className="dash-kpi-icon" aria-hidden>
          <Icon size={15} />
        </span>
      </div>
      <div className={`dash-kpi-value${incomplete && empty ? ' is-incomplete' : ''}`}>{value}</div>
      {(showPrior || incomplete) && (
        <div className="dash-kpi-compare">
          {showPrior ? (
            <>
              <TrendChip trend={trend} changePct={changePct} />
              <span className="dash-kpi-prev">{previousLabel}</span>
            </>
          ) : null}
          {incomplete ? <span className="dash-pill dash-pill-amber">Incomplete</span> : null}
        </div>
      )}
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
  const height = 200;
  const pad = { t: 18, r: 10, b: 28, l: 26 };
  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;
  // Full period always (week ≈ 7 days, month ≈ 30) — empty days stay as stubs.
  const display = points;
  const hasAny = display.some((p) => p.current_bookings > 0);
  const maxCount = Math.max(1, ...display.map((p) => p.current_bookings));
  const axisMax = Math.max(1, Math.ceil(maxCount));
  const n = Math.max(1, display.length);
  const gap = n <= 7 ? 6 : n <= 14 ? 3 : 2;
  const barW = Math.max(4, Math.min(n <= 7 ? 36 : 18, (innerW - gap * Math.max(0, n - 1)) / n));
  const track = barW + gap;
  const totalBarsW = n * barW + Math.max(0, n - 1) * gap;
  const startX = pad.l + Math.max(0, (innerW - totalBarsW) / 2);
  const yAt = (count: number) => pad.t + innerH - (count / axisMax) * innerH;
  const ticks =
    axisMax <= 3 ? [...Array(axisMax + 1).keys()] : [0, Math.round(axisMax / 2), axisMax];
  const labelStep = n <= 7 ? 1 : n <= 16 ? 2 : Math.max(3, Math.ceil(n / 7));

  return (
    <div className="dash-chart-card dash-chart-hero">
      <div className="dash-chart-head">
        <div>
          <strong>Bookings by day</strong>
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
          aria-label="Bookings by day"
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
            const showLbl = i === 0 || i === n - 1 || i % labelStep === 0;
            const showCount = p.current_bookings > 0 && (n <= 14 || p.current_bookings >= maxCount);
            return (
              <g key={p.key}>
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  rx={n <= 10 ? 4 : 2}
                  className={p.current_bookings > 0 ? 'dash-bar-svg' : 'dash-bar-svg-empty'}
                >
                  <title>
                    {p.label}: {p.current_bookings} booking
                    {p.current_bookings === 1 ? '' : 's'}
                    {p.current_cents != null
                      ? ` · ${moneyLabel(p.current_cents, formatMoney, p.incomplete)}`
                      : p.incomplete
                        ? ' · Incomplete sale'
                        : ''}
                  </title>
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
                    y={height - 9}
                    textAnchor="middle"
                    className="dash-axis"
                  >
                    {p.label.replace(/^Week of /, '')}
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

const PRODUCT_RING = ['#184d43', '#2f7a68', '#7aa896'] as const;
const CORE_PRODUCTS = ['Flight', 'Hotel', 'Car'] as const;

function ProductMixDonut({
  products,
  formatMoney,
  showSale = true,
}: {
  products: DashboardAnalytics['products'];
  formatMoney: (cents: number) => string;
  showSale?: boolean;
}) {
  const byName = new Map(products.map((p) => [p.product, p]));
  const slices = CORE_PRODUCTS.map((name, i) => {
    const row = byName.get(name);
    return {
      product: name,
      booking_count: row?.booking_count ?? 0,
      sale_cents: row?.sale_cents ?? null,
      incomplete: row?.incomplete ?? false,
      color: PRODUCT_RING[i],
    };
  });
  const totalBookings = slices.reduce((n, s) => n + s.booking_count, 0);
  const size = 168;
  const stroke = 28;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="dash-chart-card dash-chart-products">
      <div className="dash-chart-head">
        <div>
          <strong>Booking mix</strong>
        </div>
      </div>
      {totalBookings <= 0 ? (
        <ChartEmpty message="No Flight / Hotel / Car bookings in this period." />
      ) : (
        <div className="dash-donut-wrap">
          <div className="dash-donut-visual">
            <svg
              className="dash-donut-svg"
              viewBox={`0 0 ${size} ${size}`}
              role="img"
              aria-label="Flight Hotel Car booking mix"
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
                if (s.booking_count <= 0) return null;
                const len = (s.booking_count / totalBookings) * c;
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
                {totalBookings}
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
            {slices.map((s) => {
              const pct =
                totalBookings > 0 ? Math.round((s.booking_count / totalBookings) * 100) : 0;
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
                      {moneyLabel(s.sale_cents, formatMoney, s.incomplete && s.sale_cents == null)}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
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
      : '—'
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

  const kpis: ReactNode[] = [];
  if (showSale) {
    kpis.push(rollupKpi('Sales', a.sales.current, a.sales.previous, formatMoney, Receipt, true));
  }
  if (showProfit) {
    kpis.push(
      rollupKpi(
        'Confirmed profit',
        a.confirmed_profit.current,
        a.confirmed_profit.previous,
        formatMoney,
        Coins,
        true,
      ),
    );
    kpis.push(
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
    kpis.push(rollupKpi('Recorded cost', a.cost.current, a.cost.previous, formatMoney, CreditCard));
  }
  if (showSale) {
    kpis.push(
      rollupKpi(
        'Customer receipts',
        a.customer_receipts.current,
        a.customer_receipts.previous,
        formatMoney,
        Wallet,
      ),
    );
  }
  kpis.push(
    <KpiCard
      key="bookings"
      label="Bookings"
      value={String(a.bookings.current)}
      previousLabel={bookingCmp.trend !== 'unknown' ? `vs ${a.bookings.previous}` : null}
      trend={bookingCmp.trend}
      changePct={bookingCmp.change_pct}
      icon={Plane}
    />,
  );
  kpis.push(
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
    />,
  );

  const kpiCols = Math.min(7, Math.max(3, kpis.length));

  return (
    <div className="dash-analytics">
      <section className="dash-section" aria-label="Business KPI overview">
        <div className="dash-section-head">
          <h2>Overview</h2>
        </div>
        <div
          className="dash-kpi-grid"
          style={{ ['--dash-kpi-cols' as string]: String(kpiCols) }}
        >
          {kpis}
        </div>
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
              <strong>
                {a.sales.current.known_count > 0 && a.sales.current.known_cents != null
                  ? formatMoney(
                      Math.round(a.sales.current.known_cents / a.sales.current.known_count),
                    )
                  : '—'}
              </strong>
            </div>
          ) : null}
        </div>
      </section>

      <section className="dash-section" aria-label="Analytics">
        <div className="dash-section-head">
          <h2>Performance</h2>
        </div>
        <div className="dash-main-grid">
          <BookingTrendChart
            points={a.series}
            formatMoney={formatMoney}
            currentLabel={a.period.current.label}
          />
          <ProductMixDonut products={a.products} formatMoney={formatMoney} showSale={showSale} />
        </div>
      </section>
    </div>
  );
}
