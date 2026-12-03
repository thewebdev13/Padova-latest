/** Entry helpers only: these never infer prices, payments, ownership or cost basis. */

import { travelerCandidates } from './traveler-candidates';

/** Sum known money component costs (USD strings). Undefined if a filled cost cannot be parsed. */
export function entryBookedCostCents(
  components: Array<Record<string, any>>,
  parseUsd: (value: unknown) => number | undefined,
): number | undefined {
  if (!components.length) return undefined;
  let sum = 0;
  let any = false;
  for (const c of components) {
    if (c?.cost === '' || c?.cost == null) continue;
    let cents: number | undefined;
    try {
      cents = parseUsd(c.cost);
    } catch {
      return undefined;
    }
    if (cents === undefined) return undefined;
    sum += cents;
    any = true;
  }
  return any ? sum : undefined;
}

export function travelerNames(input: string): string[] {
  const candidates = travelerCandidates(input);
  // Safe multi-name paste (Alex; Jamie / Alex & Jamie) must not collapse to one person.
  if (candidates.split && candidates.names.length > 1) return candidates.names;
  const names = new Map<string, string>();
  for (const name of input.split(/[,\r\n]+/).map((s) => s.trim().replace(/\s+/g, ' '))) {
    if (name) names.set(name.normalize('NFKC').toLocaleLowerCase(), name);
  }
  return [...names.values()];
}

/** Ambiguous multi-person paste (e.g. "Alex and Jamie Winter") needs staff review. */
export function travelerPasteNeedsReview(input: string): boolean {
  const candidates = travelerCandidates(input);
  return candidates.review === true && !candidates.split;
}

/** Common IATA codes used by AirportInput — avoid treating "Tel Aviv" as TEL. */
const KNOWN_AIRPORT_CODES = new Set([
  'EWR',
  'JFK',
  'LGA',
  'TLV',
  'LHR',
  'CDG',
  'MAD',
  'FCO',
  'MXP',
  'HKG',
  'DXB',
  'MIA',
  'LAX',
  'ORD',
  'BOS',
  'AMS',
  'ZRH',
  'MNL',
  'BKK',
  'BCN',
  'ATL',
  'SFO',
  'SEA',
  'YYZ',
  'YUL',
  'ATH',
  'JNB',
]);

/** Prefer leading IATA when a label like "JFK New York" was pasted. */
function airportToken(raw: string): string {
  const trimmed = raw.trim();
  if (/^[A-Za-z]{3}$/.test(trimmed) && KNOWN_AIRPORT_CODES.has(trimmed.toUpperCase()))
    return trimmed.toUpperCase();
  const labeled = trimmed.match(/^([A-Za-z]{3})(?:\s+[·\-–.]?\s*|\s+)(.+)$/);
  if (labeled && KNOWN_AIRPORT_CODES.has(labeled[1].toUpperCase()))
    return labeled[1].toUpperCase();
  return trimmed;
}

/** A travel date or date range is not an airport route. */
export function isTravelDateSpan(value: unknown): boolean {
  const t = String(value ?? '').trim();
  if (!t) return false;
  return /^\d{4}-\d{2}-\d{2}(\s*[–—-]\s*\d{4}-\d{2}-\d{2})?$/.test(t);
}

function splitRouteParts(raw: string): string[] {
  return raw
    .split(/\s*(?:→|–| - |->|-|\bto\b)\s*/i)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** ORIGIN-DEST-ORIGIN (e.g. TLV-BCN-TLV) means round trip From ORIGIN To DEST — not same airport both sides. */
function roundTripEndpoints(parts: string[]): { origin: string; destination: string } | null {
  if (parts.length < 3) return null;
  const first = airportToken(parts[0]);
  const last = airportToken(parts[parts.length - 1]);
  if (!first || !last || first.toUpperCase() !== last.toUpperCase()) return null;
  const mid = airportToken(parts[1]);
  if (!mid || mid.toUpperCase() === first.toUpperCase()) return null;
  return { origin: first, destination: mid };
}

export function flightEndpoints(values: Record<string, any>) {
  const originRaw = String(values.origin ?? '').trim();
  const destRaw = String(values.destination ?? '').trim();
  const originSet = originRaw !== '';
  const destSet = destRaw !== '';

  // Bad intake sometimes stuffed the whole "JFK New York to TLV" into From only.
  if (originSet && !destSet) {
    const fromOrigin = splitRouteParts(originRaw);
    if (fromOrigin.length >= 2) {
      const round = roundTripEndpoints(fromOrigin);
      if (round) return { ...round, roundTripHint: true as const };
      return {
        origin: airportToken(fromOrigin[0]),
        destination: airportToken(fromOrigin[fromOrigin.length - 1]),
      };
    }
  }

  const raw = String(values.route ?? '').trim();
  const routeParts = splitRouteParts(raw);
  // Same airport in From+To is often a bad ORIGIN-DEST-ORIGIN paste — prefer route when present.
  if (originSet && destSet) {
    const same =
      airportToken(originRaw).toUpperCase() === airportToken(destRaw).toUpperCase() &&
      airportToken(originRaw) !== '';
    const round = same ? roundTripEndpoints(routeParts) : null;
    if (round) return { ...round, roundTripHint: true as const };
    return {
      origin: airportToken(originRaw),
      destination: airportToken(destRaw),
    };
  }
  // Accept CODE-CODE, arrows, and prose "JFK New York to TLV" / "JFK to Tel Aviv".
  const parts = routeParts;
  if (parts.length >= 2) {
    const round = roundTripEndpoints(parts);
    if (round) return { ...round, roundTripHint: true as const };
    return {
      origin: airportToken(parts[0]),
      destination: airportToken(parts[parts.length - 1]),
    };
  }
  return {
    origin: originSet ? airportToken(originRaw) : airportToken(parts[0] ?? ''),
    destination: destSet ? airportToken(destRaw) : '',
  };
}

export const FLIGHT_TRIP_OPTIONS = [
  { value: 'Round Trip', label: 'Round trip' },
  { value: 'One Way', label: 'One way' },
  { value: 'Multi-City', label: 'Multi-city' },
] as const;

export type FlightTripType = (typeof FLIGHT_TRIP_OPTIONS)[number]['value'];

function segmentCode(raw: unknown): string {
  const trimmed = String(raw ?? '').trim();
  if (/^[A-Za-z]{3}$/.test(trimmed)) return trimmed.toUpperCase();
  return airportToken(trimmed);
}

/** Booking summary path: EWR → TLV → ATH → EWR. Repeats a code only when the next leg starts elsewhere. */
export function flightRouteChain(
  segments: Array<{ origin?: string | null; destination?: string | null }> | null | undefined,
): string {
  const codes: string[] = [];
  const push = (code: string) => {
    if (!code) return;
    const prev = codes[codes.length - 1];
    if (prev && prev.toUpperCase() === code.toUpperCase()) return;
    codes.push(code);
  };
  for (const segment of segments ?? []) {
    push(segmentCode(segment?.origin));
    push(segmentCode(segment?.destination));
  }
  return codes.join(' → ');
}

/** Live route line. Multi-city uses the segment chain; other flights keep the typed route. */
export function flightDisplayRoute(values: Record<string, any> | null | undefined): string {
  const v = values ?? {};
  if (v.trip_type === 'Multi-City') {
    const chain = flightRouteChain(v.segments);
    if (chain) return chain;
  }
  const route = String(v.route || '').trim();
  const dateSpan = isTravelDateSpan(route);
  if (route && !dateSpan && v.trip_type !== 'Multi-City') return route;
  const ends = flightEndpoints(dateSpan ? { ...v, route: '' } : v);
  const place = (value: string) => {
    const t = String(value || '').trim();
    if (!t || isTravelDateSpan(t) || /^\d/.test(t)) return '';
    return t;
  };
  const origin = place(ends.origin);
  const destination = place(ends.destination);
  if (origin && destination) return `${origin} → ${destination}`;
  return dateSpan ? '' : route;
}

/**
 * Switch Flight trip type. Keeps customer, money, travelers, and notes.
 * Clears only the return date on One way, and seeds segment lines from the current route.
 */
export function applyFlightTripType(values: Record<string, any>, tripType: FlightTripType) {
  if (values.trip_type === tripType) return values;
  const next: Record<string, any> = { ...values, trip_type: tripType };
  const segments = Array.isArray(values.segments) ? values.segments : [];
  if (values.trip_type === 'Multi-City' && segments.length) {
    const first = segments[0] || {};
    const last = segments[segments.length - 1] || {};
    if (String(first.origin || '').trim()) next.origin = String(first.origin).trim();
    if (String(first.destination || '').trim()) next.destination = String(first.destination).trim();
    if (String(first.date || '').trim()) next.travel_start = String(first.date).trim();
    if (next.origin || next.destination) {
      next.route = [next.origin, next.destination].filter(Boolean).join('-');
    }
    if (tripType === 'Round Trip') {
      const lastDate = String(last.date || '').trim();
      const start = String(next.travel_start || '').trim();
      if (lastDate && lastDate !== start) next.travel_end = lastDate;
    }
  }
  if (tripType === 'One Way') {
    next.travel_end = '';
    return next;
  }
  if (tripType === 'Round Trip') return next;
  const filled = segments.some((s) =>
    String(s?.origin || s?.destination || s?.date || '').trim(),
  );
  if (filled) {
    next.segments = segments;
    return next;
  }
  const ends = flightEndpoints(values);
  const depart = String(values.travel_start || '').trim();
  const ret = String(values.travel_end || '').trim();
  const outbound = {
    origin: ends.origin || '',
    destination: ends.destination || '',
    date: depart,
  };
  if (
    values.trip_type === 'Round Trip' &&
    ends.origin &&
    ends.destination &&
    ret &&
    ret !== depart
  ) {
    next.segments = [
      outbound,
      { origin: ends.destination, destination: ends.origin, date: ret },
    ];
  } else {
    next.segments = [outbound];
  }
  return next;
}

export function flightEndpointChange(values: Record<string, any>, key: string, value: string) {
  const endpoints = { ...flightEndpoints(values), [key]: value };
  return {
    ...values,
    ...endpoints,
    route:
      endpoints.origin || endpoints.destination
        ? [endpoints.origin, endpoints.destination].join('-')
        : '',
  };
}

export function eligibleProfileContact(p: Record<string, any>) {
  return (
    p.kind === 'person' &&
    !p.archived_at &&
    !p.details?.traveler_review_only &&
    !['airline', 'property', 'rental'].some((role) => p.roles?.includes(role))
  );
}

export function inventoryOption(asset: Record<string, any>, unit: string) {
  const quantity = asset.balance ?? asset.quantity;
  const available =
    quantity == null
      ? 'Unknown available'
      : unit === 'money'
        ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(
            Number(quantity) / 100,
          )
        : `${Number(quantity).toLocaleString('en-US')} ${unit}`;
  const issuer =
    asset.issuer && !asset.name.toLocaleLowerCase().includes(asset.issuer.toLocaleLowerCase())
      ? asset.issuer
      : '';
  return {
    value: asset.id,
    label: asset.name,
    detail: [asset.kind, issuer, asset.expires_on ? `Expires ${asset.expires_on}` : '']
      .filter(Boolean)
      .join(' · '),
    badge: available,
  };
}
