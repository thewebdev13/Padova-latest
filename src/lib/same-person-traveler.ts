/**
 * Plan Do-now: one person record with all roles — customer and traveler must not
 * become two directory rows. Prefer reuse + add traveler role; Merge stays for
 * historical duplicates.
 */

export type SamePersonParty = {
  id?: string | null;
  name?: string | null;
  kind?: string | null;
  roles?: string[] | null;
  archived_at?: unknown;
  details?: { traveler_review_only?: boolean | null } | null;
};

export function personNameKey(name: string): string {
  return String(name || '')
    .normalize('NFKC')
    .trim()
    .toLowerCase();
}

/** Person who can be linked as traveler without inventing a second record. */
export function partyReusableAsTraveler(p: SamePersonParty | null | undefined): boolean {
  if (!p || p.archived_at || p.details?.traveler_review_only) return false;
  if (p.kind != null && p.kind !== 'person') return false;
  return true;
}

export function partyAlreadyTraveler(p: SamePersonParty | null | undefined): boolean {
  return Array.isArray(p?.roles) && p!.roles!.includes('traveler');
}

/** Union roles with traveler (idempotent). */
export function rolesWithTraveler(roles: string[] | null | undefined): string[] {
  const next = Array.isArray(roles) ? [...roles] : [];
  if (!next.includes('traveler')) next.push('traveler');
  return next;
}

/**
 * Typed traveler name uniquely matches the selected customer → reuse that person.
 * Blank / mismatched names → false (never invent).
 */
export function samePersonCustomerTravelerMatch(
  typedName: string,
  customer: SamePersonParty | null | undefined,
): boolean {
  if (!customer?.id || !String(customer.name || '').trim()) return false;
  if (!partyReusableAsTraveler(customer)) return false;
  const typed = personNameKey(typedName);
  if (!typed) return false;
  return typed === personNameKey(String(customer.name));
}

/**
 * Among candidates, exact name matches that can be travelers.
 * Zero or many → empty (staff must pick / create); never invent a merge.
 */
export function exactSamePersonTravelerMatches(
  typedName: string,
  parties: SamePersonParty[],
): SamePersonParty[] {
  const typed = personNameKey(typedName);
  if (!typed) return [];
  const seen = new Set<string>();
  const hits: SamePersonParty[] = [];
  for (const p of parties) {
    const id = String(p.id || '').trim();
    if (!id || seen.has(id)) continue;
    if (!partyReusableAsTraveler(p)) continue;
    if (personNameKey(String(p.name || '')) !== typed) continue;
    seen.add(id);
    hits.push(p);
  }
  return hits;
}
