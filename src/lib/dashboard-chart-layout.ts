/**
 * Pure layout helpers for dashboard Performance charts.
 * No money math — tick/count selection and mix display labels only.
 */

export type SeriesBucketMode = 'day' | 'week' | 'month';

export const MIX_UNCLASSIFIED = 'Unclassified';
export const MIX_NEEDS_DATES = 'Needs dates';

/** Infer bucket mode from series keys (YYYY-MM → month, else day). */
export function inferSeriesBucketMode(keys: string[]): SeriesBucketMode {
  if (keys.some((k) => /^\d{4}-\d{2}$/.test(k))) return 'month';
  return 'day';
}

export function bookingsChartTitle(mode: SeriesBucketMode): string {
  if (mode === 'month') return 'Bookings by month';
  if (mode === 'week') return 'Bookings by week';
  return 'Bookings by day';
}

/** Adaptive x-axis indices — always includes first/last when n > 0. */
export function pickAxisLabelIndices(n: number, maxLabels = 7): number[] {
  if (n <= 0) return [];
  if (n <= maxLabels) return Array.from({ length: n }, (_, i) => i);
  const out = new Set<number>([0, n - 1]);
  const inner = Math.max(1, maxLabels - 2);
  for (let i = 1; i <= inner; i++) {
    out.add(Math.round((i * (n - 1)) / (inner + 1)));
  }
  return [...out].sort((a, b) => a - b);
}

/**
 * Bar value labels: short sparse ranges may show a few counts;
 * dense ranges show at most `maxLabels` peaks (never every equal-height 1).
 */
export function pickBarCountIndices(
  counts: number[],
  opts?: { maxLabels?: number; sparseMaxPoints?: number; sparseMaxActive?: number },
): number[] {
  const maxLabels = opts?.maxLabels ?? 3;
  const sparseMaxPoints = opts?.sparseMaxPoints ?? 10;
  const sparseMaxActive = opts?.sparseMaxActive ?? 5;
  const active = counts
    .map((c, i) => ({ c, i }))
    .filter((x) => x.c > 0);
  if (!active.length) return [];
  if (counts.length <= sparseMaxPoints && active.length <= sparseMaxActive) {
    return active.map((x) => x.i);
  }
  const sorted = [...active].sort((a, b) => b.c - a.c || a.i - b.i);
  const out: number[] = [];
  for (const x of sorted) {
    if (out.length >= maxLabels) break;
    out.push(x.i);
  }
  return out.sort((a, b) => a - b);
}

/** Short axis label for dense charts (drop year on month labels when crowded). */
export function shortenAxisLabel(label: string, mode: SeriesBucketMode, dense: boolean): string {
  const base = label.replace(/^Week of /, '');
  if (!dense) return base;
  if (mode === 'month') {
    // "Jan 2026" → "Jan" when many months; keep year on first/last via caller if needed.
    const m = base.match(/^([A-Za-z]{3})\s+(\d{4})$/);
    if (m) return m[1];
  }
  return base;
}

/**
 * Month-axis label: show `Jan '26` when the year changes (or first tick), else `Jan`.
 * Keeps dense All-time / Year charts readable without rotation.
 */
export function monthTickLabel(label: string, key: string, prevKey: string | null): string {
  const base = label.replace(/^Week of /, '');
  const m = base.match(/^([A-Za-z]{3})\s+(\d{4})$/);
  if (!m) return base;
  const year = key.slice(0, 4) || m[2];
  const prevYear = prevKey ? prevKey.slice(0, 4) : null;
  if (!prevYear || prevYear !== year) return `${m[1]} '${year.slice(2)}`;
  return m[1];
}

/**
 * Mix slice label for live bookings.
 * Real product (Flight/Hotel/Car/…) wins; blank/Other → infer from route/summary or Unclassified.
 * Does not invent sale amounts — display taxonomy only.
 */
export function normalizeMixProductLabel(
  product: string | null | undefined,
  hintText?: string | null,
): string {
  const raw = String(product || '').trim();
  if (raw && raw !== 'Other') return raw;
  const inferred = inferProductFromHint(hintText);
  if (inferred) return inferred;
  return MIX_UNCLASSIFIED;
}

export function inferProductFromHint(text?: string | null): string | null {
  const t = String(text || '');
  if (!t.trim()) return null;
  if (/\b[A-Za-z]{3}\s*[-–\/]\s*[A-Za-z]{3}\b/.test(t)) return 'Flight';
  if (/\bflights?\b/i.test(t)) return 'Flight';
  if (/\b(hotels?|nights?|resort|stay)\b/i.test(t)) return 'Hotel';
  if (/\b(car\s*rentals?|rental\s*cars?)\b/i.test(t)) return 'Car';
  return null;
}
