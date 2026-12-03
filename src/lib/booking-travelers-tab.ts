/**
 * Mock booking Travelers tab: tag chips + paste list → revise Additional travelers.
 * Exact name match only. Ambiguous paste / multi-match → review (never invent identity).
 */

import { travelerNames, travelerPasteNeedsReview } from '@/lib/booking-ux';

export type BookingTravelerTag = {
  id: string;
  name: string;
  cancelled: boolean;
};

/** Directory options for searchable traveler add (exclude already linked). */
export function bookingTravelerSearchOptions(opts: {
  parties: ReadonlyArray<{ id?: string | null; name?: string | null }>;
  linkedIds: Iterable<string>;
}): Array<{ value: string; label: string }> {
  const linked = new Set([...opts.linkedIds].map(String));
  const out: Array<{ value: string; label: string }> = [];
  const seen = new Set<string>();
  for (const p of opts.parties) {
    const id = String(p.id || '').trim();
    const name = String(p.name || '').trim();
    if (!id || !name || linked.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push({ value: id, label: name });
  }
  return out.sort((a, b) => a.label.localeCompare(b.label));
}

export function bookingTravelerTags(
  travelers:
    | ReadonlyArray<{ id?: string | null; name?: string | null; status?: string | null } | null>
    | null
    | undefined,
): BookingTravelerTag[] {
  if (!Array.isArray(travelers)) return [];
  const out: BookingTravelerTag[] = [];
  for (const t of travelers) {
    if (t == null || t.id == null || t.id === '') continue;
    out.push({
      id: String(t.id),
      name: String(t.name || '').trim() || 'Unnamed',
      cancelled: String(t.status || '') === 'Cancelled',
    });
  }
  return out;
}

/** Seeds Edit booking Additional travelers (same #booking= revise page). */
export function bookingTravelerAddReviseDefaults(
  bookingId: string,
  travelerIds: ReadonlyArray<string> = [],
): { booking_id: string; traveler_ids?: string[] } {
  const ids = [...new Set(travelerIds.map(String).filter(Boolean))];
  return ids.length
    ? { booking_id: String(bookingId), traveler_ids: ids }
    : { booking_id: String(bookingId) };
}

export type BookingTravelerPasteMatch = {
  status: 'empty' | 'review' | 'ready' | 'need_create';
  traveler_ids: string[];
  unmatched: string[];
  message: string;
};

/**
 * Map a paste list to saved party ids for Additional travelers.
 * Exact normalized name only; never merges similar names.
 */
export function bookingTravelerPasteMatch(opts: {
  paste: string;
  parties: ReadonlyArray<{ id?: string | null; name?: string | null }>;
  linkedIds: Iterable<string>;
}): BookingTravelerPasteMatch {
  const raw = String(opts.paste || '').trim();
  if (!raw) {
    return { status: 'empty', traveler_ids: [], unmatched: [], message: '' };
  }
  if (travelerPasteNeedsReview(raw)) {
    return {
      status: 'review',
      traveler_ids: [],
      unmatched: [],
      message:
        'Several travelers may be in that text — split with commas or new lines, then add one clear name at a time.',
    };
  }
  const names = travelerNames(raw);
  if (!names.length) {
    return { status: 'empty', traveler_ids: [], unmatched: [], message: '' };
  }

  const linked = new Set([...opts.linkedIds].map(String));
  const traveler_ids: string[] = [];
  const unmatched: string[] = [];

  for (const name of names) {
    const key = name.normalize('NFKC').toLocaleLowerCase();
    const hits = opts.parties.filter(
      (p) =>
        p.id != null &&
        p.id !== '' &&
        String(p.name || '').normalize('NFKC').toLocaleLowerCase() === key,
    );
    if (hits.length > 1) {
      return {
        status: 'review',
        traveler_ids: [],
        unmatched: [],
        message: `More than one saved person matches “${name}”. Open Edit booking and pick the right traveler.`,
      };
    }
    if (hits.length === 1) {
      const id = String(hits[0].id);
      if (!linked.has(id) && !traveler_ids.includes(id)) traveler_ids.push(id);
      continue;
    }
    unmatched.push(name);
  }

  if (unmatched.length && !traveler_ids.length) {
    return {
      status: 'need_create',
      traveler_ids: [],
      unmatched,
      message:
        'No exact saved traveler match. Use Edit booking to add people, or create them in Customers first.',
    };
  }
  if (unmatched.length) {
    return {
      status: 'review',
      traveler_ids,
      unmatched,
      message: `Matched ${traveler_ids.length}; still need create/pick for: ${unmatched.join(', ')}.`,
    };
  }
  if (!traveler_ids.length) {
    return {
      status: 'empty',
      traveler_ids: [],
      unmatched: [],
      message: 'Those travelers are already on this booking.',
    };
  }
  return { status: 'ready', traveler_ids, unmatched: [], message: '' };
}
