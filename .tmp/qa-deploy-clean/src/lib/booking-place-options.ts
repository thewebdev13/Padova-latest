/**
 * Past route / property / car place suggestions from saved bookings.
 * Typing a new value on Save becomes history for the next picker — never invents places.
 */

type BookingRow = {
  product?: string | null;
  itinerary?: Record<string, any> | null;
  summary?: string | null;
};

/** Dates are travel fields — never treat them as place / pick-up suggestions. */
export function looksLikeDateOnlyPlace(raw: string): boolean {
  const s = String(raw || '').trim();
  if (!s) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return true;
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(s)) return true;
  if (/^\d{1,2}-\d{1,2}-\d{2,4}$/.test(s)) return true;
  return false;
}

function pushUnique(out: string[], seen: Set<string>, raw: unknown) {
  const s = String(raw || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!s || s.length > 120) return;
  if (looksLikeDateOnlyPlace(s)) return;
  const key = s.toLocaleLowerCase();
  if (seen.has(key)) return;
  seen.add(key);
  out.push(s);
}

/** Distinct past Flight routes (for quick-pick → From/To). */
export function bookingPastRoutes(bookings: BookingRow[] = []): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const b of bookings) {
    if (b.product && b.product !== 'Flight') continue;
    const it = b.itinerary || {};
    const details = it.operational_entry || it;
    pushUnique(out, seen, details.route || it.route);
    const origin = details.origin || it.origin;
    const dest = details.destination || it.destination;
    if (origin && dest) pushUnique(out, seen, `${origin}-${dest}`);
  }
  return out.slice(0, 40);
}

/** Distinct past Hotel property / city strings. */
export function bookingPastHotelPlaces(bookings: BookingRow[] = []): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const b of bookings) {
    if (b.product && b.product !== 'Hotel') continue;
    const it = b.itinerary || {};
    const details = it.operational_entry || it;
    pushUnique(out, seen, details.location || it.location);
    pushUnique(out, seen, details.hotel_name || it.hotel_name || details.hotel);
    pushUnique(out, seen, details.reservation_summary);
    pushUnique(out, seen, b.summary);
  }
  return out.slice(0, 40);
}

/** Distinct past Car pick-up / drop-off lines. */
export function bookingPastCarPlaces(bookings: BookingRow[] = []): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const b of bookings) {
    if (b.product && b.product !== 'Car') continue;
    const it = b.itinerary || {};
    const details = it.operational_entry || it;
    const pick = details.pickup_location || it.pickup_location;
    const drop = details.dropoff_location || it.dropoff_location;
    if (pick && drop) pushUnique(out, seen, `${pick} → ${drop}`);
    pushUnique(out, seen, pick);
    pushUnique(out, seen, drop);
    pushUnique(out, seen, details.reservation_summary);
    pushUnique(out, seen, b.summary);
  }
  return out.slice(0, 40);
}

/** Distinct place tokens for Car pick-up or drop-off fields. */
export function bookingPastCarLocations(bookings: BookingRow[] = []): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const b of bookings) {
    if (b.product && b.product !== 'Car') continue;
    const it = b.itinerary || {};
    const details = it.operational_entry || it;
    pushUnique(out, seen, details.pickup_location || it.pickup_location);
    pushUnique(out, seen, details.dropoff_location || it.dropoff_location);
    const summary = String(details.reservation_summary || b.summary || '').trim();
    if (summary) {
      for (const part of summary.split(/\s*(?:→|->|–)\s*/)) pushUnique(out, seen, part);
    }
  }
  return out.slice(0, 40);
}

/** Resolve Car pick-up / drop-off for Simple (legacy one-line summary OK). */
export function carPlacePair(v: {
  pickup_location?: string | null;
  dropoff_location?: string | null;
  reservation_summary?: string | null;
  route?: string | null;
}): { pickup: string; dropoff: string } {
  const clean = (raw: string) => (looksLikeDateOnlyPlace(raw) ? '' : raw);
  const pickup = clean(String(v.pickup_location || '').trim());
  const dropoff = clean(String(v.dropoff_location || '').trim());
  if (pickup || dropoff) return { pickup, dropoff };
  const raw = String(v.reservation_summary || v.route || '').trim();
  if (!raw) return { pickup: '', dropoff: '' };
  // Ignore date-only summaries (e.g. "2027-10-01 → 2027-10-04").
  const parts = raw
    .split(/\s*(?:→|->|–)\s*/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(clean)
    .filter(Boolean);
  if (parts.length >= 2) return { pickup: parts[0], dropoff: parts[parts.length - 1] };
  if (parts.length === 1) return { pickup: parts[0], dropoff: '' };
  return { pickup: '', dropoff: '' };
}

/** Apply a past Flight route string into origin/destination (+ route text). */
export function applyPastRouteValue(route: string): {
  origin: string;
  destination: string;
  route: string;
} {
  const raw = String(route || '').trim();
  const parts = raw
    .split(/\s*(?:→|–|->|-|\bto\b)\s*/i)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    const o = /^[A-Za-z]{3}$/.test(parts[0]) ? parts[0].toUpperCase() : parts[0];
    const d = /^[A-Za-z]{3}$/.test(parts[parts.length - 1])
      ? parts[parts.length - 1].toUpperCase()
      : parts[parts.length - 1];
    return { origin: o, destination: d, route: `${o}-${d}` };
  }
  return { origin: '', destination: '', route: raw };
}
