import type { Row } from './db';
import { hasPermission, type Actor, type Permission } from './permissions';
import { operationalViews } from './operational-views';

/** Views rebuilt on the client from list facts — omit from the wire to cut payload. */
export const SNAPSHOT_DERIVED_VIEW_KEYS = [
  'Needs Attention',
  'Customer Owes',
  'Missing Cost',
  'Padova Owes Sellers',
  'Commission Receivable',
  'Commission Payable',
  'Pending Refunds',
  'Pending Credits',
] as const;

/**
 * Heavy / advanced keys — NOT on first boot.
 * Loaded via `?bundle=deferred` when a route that needs them opens (not for New booking).
 */
export const SNAPSHOT_DEFERRED_KEYS = [
  // Accounting
  'movements',
  'journal',
  'cashMovements',
  'financialActivity',
  // Activity / calendar depth
  'audit',
  'travelComponents',
  'travelerLinks',
  'fundingComponents',
  // Credits / Trade / inventories
  'assets',
  'sales',
  'programs',
  'instruments',
  'programAccounts',
  'expectedEvents',
  // Commissions / Partnerships / referrals
  'commissions',
  'referrals',
  'referralTerms',
  'referralPayments',
  'referralPaymentAdjustments',
  'referralOrganizations',
  'sellerObligations',
  // Daily extras that are not boot-critical
  'refunds',
  'tasks',
  'attention',
  'relationships',
  'bookingSourceProfiles',
  'sourceProfileAssets',
  'sourceReviews',
  'reviewResolutionEvents',
  'customerPaymentAllocations',
  'customerPaymentCardFees',
] as const;

export type SnapshotBundle = 'coverage' | 'critical' | 'full' | 'deferred';

/** Pages that stay interactive on critical boot alone (no deferred wait). */
export const SNAPSHOT_BOOT_PAGES = [
  'Dashboard',
  'Bookings',
  'People & Families',
  'Payments',
  'New booking',
] as const;

/**
 * True when navigating here should hydrate deferred module inventories.
 * Payments stays boot-interactive for receipts, but still needs deferred
 * `financialActivity` / allocation depth — never leave Cash activity stuck empty.
 * Dashboard keeps a short `audit` preview on critical (Feedback #8); full Activity
 * history still hydrates when the Activity route opens.
 */
export function pageNeedsDeferredSnapshot(page: string): boolean {
  if (page === 'Payments') return true;
  if ((SNAPSHOT_BOOT_PAGES as readonly string[]).includes(page)) return false;
  return true;
}

/** Minimal empties so a coverage shell can paint Dashboard All-time KPIs before bookings arrive. */
export function emptyCoverageListFields(): Row {
  return {
    bookings: [],
    parties: [],
    payments: [],
    refunds: [],
    assets: [],
    sales: [],
    commissions: [],
    referrals: [],
    referralTerms: [],
    referralPayments: [],
    referralPaymentAdjustments: [],
    referralOrganizations: [],
    sellerObligations: [],
    tasks: [],
    attention: [],
    bookingDrafts: [],
    bookingDraftsRemoved: [],
    expectedEvents: [],
    programs: [],
    instruments: [],
    programAccounts: [],
    paymentAccounts: [],
    staff: [],
    relationships: [],
    bookingSourceMethods: [],
    bookingSourceProfiles: [],
    sourceProfileAssets: [],
    sourceReviews: [],
    reviewResolutionEvents: [],
    customerPaymentAllocations: [],
    customerPaymentCardFees: [],
    operationalViews: {},
    ...emptyDeferredSnapshotFields(),
  };
}

/**
 * List/search itinerary facts only. Full history / components load via booking detail.
 * price_match_history stays off the boot wire (Credits/deferred).
 */
const LIST_ITINERARY_KEYS = [
  'sale_known',
  'recorded_cost_cents',
  'cost_status',
  'operational_entry',
  'ticketing_deadline',
  'intake_source',
  'ai_created',
  'created_by',
  'trip_type',
  'route',
  'hotel_name',
  'booking_source_confirmation',
  'primary_reference',
  'reservation_summary',
  'traveler_ids',
  'end_date_known',
  'confirmations',
  'airline_id',
  'acquisition_source_id',
  'summary_generated',
] as const;

/** List/search only — full operational_entry (incl. components) loads via booking detail. */
const LIST_OPERATIONAL_ENTRY_KEYS = [
  'how_booked',
  'source_method_id',
  'award_program_id',
  'ticketing_deadline',
  'commission',
  'intake_source',
  'hotel_paid_by',
  'gds_commissionable',
  'program_rate_name',
  'program_perks',
  'trip_type',
  'source_profile_id',
] as const;

function slimOperationalEntry(entry: unknown): Row | null {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  const src = entry as Row;
  const out: Row = {};
  for (const key of LIST_OPERATIONAL_ENTRY_KEYS) {
    if (src[key] === undefined) continue;
    out[key] = src[key];
  }
  return Object.keys(out).length ? out : null;
}

/**
 * Keep list/search/attention facts; drop bulky historical evidence blobs from the
 * workspace snapshot. Full itinerary still loads via /api/state?type=booking&id=.
 */
export function slimListItinerary(itinerary: unknown): Row | null {
  if (!itinerary || typeof itinerary !== 'object' || Array.isArray(itinerary)) return null;
  const src = itinerary as Row;
  const out: Row = {};
  for (const key of LIST_ITINERARY_KEYS) {
    if (src[key] === undefined) continue;
    if (key === 'operational_entry') {
      const slim = slimOperationalEntry(src.operational_entry);
      if (slim) out.operational_entry = slim;
    } else {
      out[key] = src[key];
    }
  }
  return out;
}

/** Directory pickers need identity — not archived blobs or unused detail JSON. */
export function slimPartyForSnapshot(party: Row): Row {
  return {
    id: party.id,
    kind: party.kind,
    name: party.name,
    email: party.email ?? null,
    phone: party.phone ?? null,
    roles: party.roles ?? null,
  };
}

/**
 * Bookings / Dashboard / search list row — keep money + identity facts; drop status
 * chrome and referral detail that only the booking page needs.
 * Never invents sale/cost/paid; Unknown stays Incomplete via cost_incomplete flags.
 */
export function slimBookingForSnapshot(booking: Row): Row {
  const itin = slimListItinerary(booking.itinerary);
  const row: Row = {
    id: booking.id,
    code: booking.code,
    customer_id: booking.customer_id,
    supplier_id: booking.supplier_id ?? null,
    product: booking.product,
    channel: booking.channel ?? null,
    summary: booking.summary ?? null,
    booked_on: booking.booked_on ?? null,
    travel_start: booking.travel_start ?? null,
    travel_end: booking.travel_end ?? null,
    reservation_status: booking.reservation_status,
    created_at: booking.created_at ?? null,
    sale: booking.sale ?? null,
    paid: booking.paid ?? null,
    funding_cost: booking.funding_cost ?? null,
    expected_commission: booking.expected_commission ?? null,
    profit: booking.profit ?? null,
    received_commission: booking.received_commission ?? null,
    customer: booking.customer ?? null,
    supplier: booking.supplier ?? null,
    confirmations: booking.confirmations || '',
    travelers: booking.travelers || '',
    search_notes: booking.search_notes ? String(booking.search_notes).slice(0, 400) : '',
    cost_incomplete: booking.cost_incomplete ?? null,
    supplier_cost_incomplete: booking.supplier_cost_incomplete ?? null,
    commission_incomplete: booking.commission_incomplete ?? null,
    current_profit: booking.current_profit ?? null,
    customer_balance: booking.customer_balance ?? null,
    recorded_supplier_balance: booking.recorded_supplier_balance ?? null,
    supplier_balance: booking.supplier_balance ?? null,
  };
  if (itin) row.itinerary = itin;
  if (booking.intake_source != null) row.intake_source = booking.intake_source;
  if (booking.ai_created != null) row.ai_created = booking.ai_created;
  return row;
}

/** Payments list / MCI — receipt summary only (allocations load with deferred). */
export function slimPaymentForSnapshot(payment: Row): Row {
  return {
    id: payment.id,
    party_id: payment.party_id,
    party: payment.party ?? null,
    direction: payment.direction,
    method: payment.method ?? null,
    reference: payment.reference ?? null,
    paid_on: payment.paid_on ?? null,
    created_at: payment.created_at ?? null,
    currency: payment.currency ?? null,
    current_amount: payment.current_amount ?? payment.amount ?? null,
    allocated: payment.allocated ?? null,
    commission_allocated: payment.commission_allocated ?? null,
    amount: payment.amount ?? payment.current_amount ?? null,
  };
}

export function slimTravelerLinkForSnapshot(link: Row): Row {
  return {
    booking_id: link.booking_id,
    person_id: link.person_id,
    status: link.status,
  };
}

function canOf(actor: Actor | null | undefined) {
  return (p: Permission) => (actor ? hasPermission(actor, p) : false);
}

/**
 * Rebuild wire-omitted operational views so UI keeps identical filters/counts.
 * Uses the same `operationalViews()` helper as the server snapshot.
 */
export function hydrateOperationalViews(
  data: Row,
  actor?: Actor | null,
): Record<string, Row[]> {
  const can = canOf(actor ?? (data.actor as Actor | undefined));
  const rebuilt = operationalViews({
    bookings: Array.isArray(data.bookings) ? (data.bookings as Row[]) : [],
    sales: Array.isArray(data.sales) ? (data.sales as Row[]) : [],
    assets: Array.isArray(data.assets) ? (data.assets as Row[]) : [],
    parties: Array.isArray(data.parties) ? (data.parties as Row[]) : [],
    commissions: Array.isArray(data.commissions) ? (data.commissions as Row[]) : [],
    referrals: Array.isArray(data.referrals) ? (data.referrals as Row[]) : [],
    refunds: Array.isArray(data.refunds) ? (data.refunds as Row[]) : [],
    expectedEvents: Array.isArray(data.expectedEvents) ? (data.expectedEvents as Row[]) : [],
    attention: Array.isArray(data.attention) ? (data.attention as Row[]) : [],
    can,
    today: typeof data.today === 'string' ? data.today : undefined,
  });
  const kept = { ...((data.operationalViews as Record<string, Row[]>) || {}) };
  for (const key of SNAPSHOT_DERIVED_VIEW_KEYS) delete kept[key];
  return { ...kept, ...rebuilt };
}

/** Apply after JSON parse / before setState so omitted wire views are restored. */
export function hydrateWorkspaceSnapshot(data: Row): Row {
  if (!data || typeof data !== 'object') return data;
  // Critical omits empty deferred inventories — restore [] so UI never reads undefined.
  const merged: Row = {
    ...emptyDeferredSnapshotFields(),
    ...data,
  };
  return {
    ...merged,
    operationalViews: hydrateOperationalViews(merged, merged.actor as Actor | undefined),
  };
}

/** Empty deferred keys so critical paint never reads `undefined` as loaded. */
export function emptyDeferredSnapshotFields(): Row {
  return Object.fromEntries(SNAPSHOT_DEFERRED_KEYS.map((k) => [k, []]));
}

/** Strip rebuildable views + slim heavy list fields before JSON response. */
export function prepareSnapshotForWire(snapshot: Row): Row {
  const bookings = Array.isArray(snapshot.bookings)
    ? (snapshot.bookings as Row[]).map(slimBookingForSnapshot)
    : snapshot.bookings;
  const parties = Array.isArray(snapshot.parties)
    ? (snapshot.parties as Row[]).map(slimPartyForSnapshot)
    : snapshot.parties;
  const payments = Array.isArray(snapshot.payments)
    ? (snapshot.payments as Row[]).map(slimPaymentForSnapshot)
    : snapshot.payments;
  const travelerLinks = Array.isArray(snapshot.travelerLinks)
    ? (snapshot.travelerLinks as Row[]).map(slimTravelerLinkForSnapshot)
    : snapshot.travelerLinks;
  const operationalViewsWire = {
    ...((snapshot.operationalViews as Record<string, Row[]>) || {}),
  };
  for (const key of SNAPSHOT_DERIVED_VIEW_KEYS) delete operationalViewsWire[key];
  // Do not ship empty deferred inventories on the critical wire (client hydrates []).
  const out: Row = {
    ...snapshot,
    bookings,
    parties,
    payments,
    travelerLinks,
    operationalViews: operationalViewsWire,
    snapshot_wire: 'slim-v4',
  };
  for (const key of SNAPSHOT_DEFERRED_KEYS) {
    const v = out[key];
    if (Array.isArray(v) && v.length === 0) delete out[key];
  }
  return out;
}
