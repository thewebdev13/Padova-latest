import { flightRouteChain } from './booking-ux';
import { listDisplayText } from './list-text';
import { workspaceRecordUrl } from './workspace-routes';

type R = Record<string, any>;

/** Plan Calendar shareable booking path — blank id → null (never invents). */
export function calendarBookingSharePath(bookingId: string | null | undefined): string | null {
  const id = String(bookingId ?? '').trim();
  if (!id) return null;
  return workspaceRecordUrl('booking', id);
}

/**
 * Plan Later polish: one short name per booking (product · place).
 * Strips machine date suffixes only; never invents a route from blank fields.
 */
export function tripTitle(b: R): string {
  const i = { ...(b.details ?? {}), ...(b.itinerary ?? {}) };
  const product = calendarProductLabel(b);
  const multiRoute =
    product === 'Flight' && i.trip_type === 'Multi-City' && Array.isArray(i.segments)
      ? flightRouteChain(i.segments)
      : '';
  const location =
    product === 'Flight'
      ? multiRoute || i.route || b.route
      : product === 'Hotel'
        ? i.hotel_address || i.location || b.location || i.hotel_name
        : product === 'Car'
          ? i.pickup_location || b.pickup_location
          : '';
  if (location) return listDisplayText(`${product} · ${location}`);
  const fallback =
    b.summary ||
    (product && product !== 'Other' ? product : null) ||
    (b.product ? String(b.product) : null) ||
    'Booking';
  // Remove only machine-formatted date suffixes, never arbitrary employee prose.
  return listDisplayText(
    String(fallback).replace(
      /\s*[·|]\s*\d{4}-\d{2}-\d{2}(?:\s*[– - -]\s*\d{4}-\d{2}-\d{2})?\s*$/,
      '',
    ),
  );
}

/** Alias for Plan “one short name” — same as tripTitle. */
export function bookingShortName(b: R): string {
  return tripTitle(b);
}

export function addDays(day: string, amount: number) {
  return new Date(Date.parse(day + 'T12:00:00Z') + amount * 86400000).toISOString().slice(0, 10);
}

/** Normalize DB/Date/ISO values to YYYY-MM-DD for calendar compares. */
export function calendarDateOnly(raw: unknown): string | null {
  if (raw == null || raw === '') return null;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString().slice(0, 10);
  }
  const text = String(raw).trim();
  const iso = text.match(/^(\d{4}-\d{2}-\d{2})/);
  return iso ? iso[1] : null;
}

/**
 * Hotel/Car may span nights. Flight/Other must never paint every day between
 * outbound and return (round-trip booking dates) — that caused “same flights every day”.
 */
export function calendarProductSpansDays(product: string | null | undefined): boolean {
  return product === 'Hotel' || product === 'Car';
}

/** Prefer explicit product; infer Flight/Hotel from route/stay hints when sheet posts Other. */
export function calendarProductLabel(row: R, booking?: R): string {
  const raw = String(row.product || booking?.product || '').trim();
  if (raw && raw !== 'Other') return raw;
  const i = { ...(booking?.itinerary ?? {}), ...(row.details ?? {}), ...(row.itinerary ?? {}) };
  const route = String(i.route || row.route || '').trim();
  const hotel = String(i.hotel_name || i.hotel_address || i.location || row.location || '').trim();
  const summary = String(row.summary || booking?.summary || '').toLowerCase();
  if (hotel || /\bhotel\b|\bstay\b/.test(summary)) return 'Hotel';
  if (route || /[A-Z]{3}\s*[-–]\s*[A-Z]{3}/i.test(String(row.summary || booking?.summary || '')))
    return 'Flight';
  if (/\bcar\b|\brental\b|\blimo\b/.test(summary)) return 'Car';
  return raw || 'Other';
}

function entryMeta(b: R, c: R, product: string) {
  return {
    booking_id: b.id,
    code: b.code,
    customer: b.customer,
    travelers: b.travelers,
    summary: c.summary || b.summary,
    product,
    cancelled:
      ['Cancelled', 'Refund Pending'].includes(b.reservation_status) ||
      ['Cancelled', 'Refund Pending'].includes(c.status),
    // Missing customer sale alone must not flag supplier cost on the calendar.
    attention: !b.travelers || Boolean(b.supplier_cost_incomplete),
  };
}

/**
 * Keep only bookings / components that can paint inside [rangeStart, rangeEnd].
 * Calendar must not walk the full 1k+ booking list for every month flip.
 */
export function filterCalendarRowsForRange(
  bookings: R[],
  components: R[],
  rangeStart: string,
  rangeEnd: string,
): { bookings: R[]; components: R[] } {
  if (!rangeStart || !rangeEnd) return { bookings, components };
  const inRange = (start: string | null, end: string | null) => {
    if (!start) return false;
    const e = end || start;
    return start <= rangeEnd && e >= rangeStart;
  };
  const bookingIds = new Set<string>();
  const rangedComponents = components.filter((c) => {
    const start = calendarDateOnly(c.travel_start);
    const end = calendarDateOnly(c.travel_end) || start;
    if (!inRange(start, end)) return false;
    if (c.booking_id != null) bookingIds.add(String(c.booking_id));
    return true;
  });
  const rangedBookings = bookings.filter((b) => {
    if (bookingIds.has(String(b.id))) return true;
    const start = calendarDateOnly(b.travel_start);
    const end = calendarDateOnly(b.travel_end) || start;
    return inRange(start, end);
  });
  for (const b of rangedBookings) bookingIds.add(String(b.id));
  return {
    bookings: rangedBookings,
    components: rangedComponents.filter(
      (c) => c.booking_id == null || bookingIds.has(String(c.booking_id)),
    ),
  };
}

/**
 * One calendar bar source per travel component, or booking when components missing.
 * Flights with start≠end become two single-day bars (outbound + return), never a multi-week band.
 */
export function calendarEntries(bookings: R[], components: R[], filter: string) {
  const out: R[] = [];
  const seen = new Set<string>();
  const push = (row: R) => {
    const key = `${row.id}|${row.travel_start}|${row.travel_end}|${row.product}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(row);
  };
  // Index components once — avoid O(bookings × components) filter per booking.
  const byBooking = new Map<string, R[]>();
  for (const c of components) {
    const id = String(c.booking_id ?? '');
    if (!id) continue;
    const list = byBooking.get(id);
    if (list) list.push(c);
    else byBooking.set(id, [c]);
  }
  for (const b of bookings) {
    const own = byBooking.get(String(b.id)) ?? [];
    const sources = own.length ? own : [b];
    for (const c of sources) {
      const start = calendarDateOnly(c.travel_start);
      const end = calendarDateOnly(c.travel_end) || start;
      if (!start || !end) continue;
      const product = calendarProductLabel(c, b);
      if (filter !== 'All' && product !== filter) continue;
      const meta = entryMeta(b, c, product);
      const baseId = String(c.id || b.id);
      if (calendarProductSpansDays(product) && end > start) {
        push({
          ...c,
          ...meta,
          id: baseId,
          travel_start: start,
          travel_end: end,
        });
        continue;
      }
      // Flight / Other / single-day: paint endpoints only (once each).
      push({
        ...c,
        ...meta,
        id: end > start ? `${baseId}:out` : baseId,
        travel_start: start,
        travel_end: start,
      });
      if (end > start) {
        push({
          ...c,
          ...meta,
          id: `${baseId}:ret`,
          travel_start: end,
          travel_end: end,
        });
      }
    }
  }
  return out;
}

/**
 * Plan Calendar search: booking # · customer · travelers · trip title · summary.
 * Blank query → match all; empty fields never invent a hit.
 */
export function calendarEntryMatchesSearch(
  entry: {
    code?: string | null;
    customer?: string | null;
    travelers?: string | null;
    summary?: string | null;
    product?: string | null;
    booking_id?: string | null;
  },
  query: string | null | undefined,
): boolean {
  const q = String(query || '')
    .trim()
    .toLowerCase();
  if (!q) return true;
  const hay = [
    entry.code,
    entry.customer,
    entry.travelers,
    entry.summary,
    entry.product,
    entry.booking_id,
    tripTitle(entry as R),
  ]
    .map((x) => String(x || '').toLowerCase())
    .join(' ');
  return hay.includes(q);
}

/**
 * Plan Calendar: cancelled / refund-pending stay visible by default (clearly marked).
 * When hideCancelled is on, those bars are omitted — never invents status.
 */
export function calendarEntryVisibleWithCancelled(
  entry: { cancelled?: boolean | null },
  hideCancelled: boolean,
): boolean {
  if (!hideCancelled) return true;
  return !entry.cancelled;
}

export function calendarLanes(
  entries: R[],
  days: string[],
): (R & { start: number; end: number; lane: number })[] {
  const occupied: number[] = [];
  const weekStart = days[0];
  const weekEnd = days[6];
  return entries
    .map((e): R => {
      const travel_start = calendarDateOnly(e.travel_start);
      const travel_end = calendarDateOnly(e.travel_end) || travel_start;
      return { ...e, travel_start, travel_end };
    })
    .filter(
      (e) =>
        Boolean(e.travel_start && e.travel_end) &&
        e.travel_start! <= weekEnd &&
        e.travel_end! >= weekStart,
    )
    .sort(
      (a, b) =>
        String(a.travel_start).localeCompare(String(b.travel_start)) ||
        String(b.travel_end).localeCompare(String(a.travel_end)) ||
        String(a.id ?? '').localeCompare(String(b.id ?? '')),
    )
    .map((e) => {
      let start = days.findIndex((d) => d >= e.travel_start!);
      if (start < 0) start = 0;
      let end = start;
      for (let i = start; i < days.length; i += 1) {
        if (days[i]! <= e.travel_end!) end = i;
        else break;
      }
      let lane = occupied.findIndex((last) => last < start);
      if (lane < 0) lane = occupied.length;
      occupied[lane] = end;
      return { ...e, start, end, lane };
    });
}

/** Bars hidden under Month lane cap (lanes 0–5 shown). */
export function calendarOverflowCount(
  bars: Array<{ lane: number }>,
  visibleLaneCap = 6,
): number {
  return bars.filter((b) => b.lane >= visibleLaneCap).length;
}
