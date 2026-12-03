/**
 * Fast booking-entry search helpers.
 * Debounce typing; cancel in-flight; never reload /api/state per keystroke.
 * Autofill must never invent or overwrite a typed Sale.
 */

/** Directory / traveler / Cap1 search debounce (Owner: ≥150–200ms). */
export const ENTRY_SEARCH_DEBOUNCE_MS = 180;

/** Kinds that BookingEntry merges locally — skip full workspace /api/state wait. */
export const INLINE_PARTY_COMMAND_KINDS = new Set(['party', 'edit_party']);

export function inlineCommandSkipsStateRefresh(kind: string): boolean {
  return INLINE_PARTY_COMMAND_KINDS.has(String(kind || ''));
}

/** Staff already typed a Sale — Cap1 / online / profile autofill must leave it alone. */
export function saleAlreadyTyped(values: {
  sale?: unknown;
  sale_touched?: unknown;
}): boolean {
  return Boolean(values.sale_touched) || String(values.sale ?? '').trim() !== '';
}

/** Compact contact line from a selected party (phone · email). Never invents blanks. */
export function partyContactAutofill(party: {
  phone?: unknown;
  email?: unknown;
} | null | undefined): { phone: string; email: string; line: string } {
  const phone = String(party?.phone ?? '').trim();
  const email = String(party?.email ?? '').trim();
  const line = [phone, email].filter(Boolean).join(' · ');
  return { phone, email, line };
}

/** Cap1 profile → Account Under + optional Cap1 ref. Never touches Sale. */
export function cap1ProfileAutofill(
  profile: {
    id?: unknown;
    name?: unknown;
    safe_identifier?: unknown;
    notes?: unknown;
    details?: Record<string, unknown> | null;
  } | null | undefined,
  current: {
    booking_source_confirmation?: unknown;
    pm_account_under?: unknown;
    sale?: unknown;
    sale_touched?: unknown;
  },
): {
  source_profile_id?: string;
  pm_account_under?: string;
  booking_source_confirmation?: string;
} {
  if (!profile?.id) return {};
  const name = String(profile.name ?? '').trim();
  const safe = String(profile.safe_identifier ?? '').trim();
  const accountUnder =
    name && safe ? `${name} · ${safe}` : name || String(current.pm_account_under ?? '').trim();
  const knownRef =
    String(profile.details?.cap1_reference ?? profile.details?.last_confirmation ?? '').trim() ||
    String(current.booking_source_confirmation ?? '').trim();
  const out: {
    source_profile_id?: string;
    pm_account_under?: string;
    booking_source_confirmation?: string;
  } = {
    source_profile_id: String(profile.id),
  };
  if (accountUnder) out.pm_account_under = accountUnder;
  // Only fill Cap1 ref when blank — never invent; never overwrite typed Sale.
  if (knownRef && !String(current.booking_source_confirmation ?? '').trim()) {
    out.booking_source_confirmation = knownRef;
  }
  void saleAlreadyTyped(current);
  return out;
}

const recentPlaceCache = new Map<string, string[]>();

/** Local recent place/route options (session). Selecting fills From/To or property. */
export function rememberRecentPlace(bucket: string, value: string, limit = 24): string[] {
  const v = String(value || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!v) return recentPlaceCache.get(bucket) ?? [];
  const prev = recentPlaceCache.get(bucket) ?? [];
  const key = v.toLocaleLowerCase();
  const next = [v, ...prev.filter((p) => p.toLocaleLowerCase() !== key)].slice(0, limit);
  recentPlaceCache.set(bucket, next);
  return next;
}

export function recentPlaces(bucket: string): string[] {
  return recentPlaceCache.get(bucket) ?? [];
}

/** Test helper — clear session place cache. */
export function clearRecentPlaceCache(): void {
  recentPlaceCache.clear();
}
