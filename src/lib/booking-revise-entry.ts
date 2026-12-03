/**
 * Map a saved booking onto New booking Simple/Expand fields for Edit.
 * Sale / Cost stay editable for dated corrections (charge / fund).
 * Paid is display of recorded receipts — increase via Payments; never invent $0.
 * Unknown stays blank — never invent $0.
 */

import type { EntryPaymentLine } from './booking-entry-payment-lines';
import { seedCap1PmFormFromDetails } from './cap1-pm-entry';
import {
  draftProfitDriversForSave,
  seedDraftProfitDriversFromOperational,
} from './draft-profit-drivers';
import { onlinePriceDetailsPatch } from './booking-credits-online';
import { flightEndpoints, isTravelDateSpan } from './booking-ux';

function dollarsFromCents(cents: unknown): string {
  if (cents == null || cents === '') return '';
  const n = Number(cents);
  if (!Number.isFinite(n)) return '';
  return (Math.trunc(n) / 100).toFixed(2);
}

function text(value: unknown): string {
  if (value == null) return '';
  return String(value).trim();
}

function centsFromDollars(raw: unknown): number | null {
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100);
}

export type BookingReviseEntrySeed = {
  booking_id: string;
  product: string;
  customer_id: string;
  traveler_ids: string[];
  new_travelers: string[];
  route: string;
  origin: string;
  destination: string;
  trip_type: string;
  travel_start: string;
  travel_end: string;
  booked_on: string;
  source_method_id: string;
  how_booked: string;
  booking_source_confirmation: string;
  primary_reference: string;
  /** PRIMARY optional sheet facts (Prompt 2/8). */
  sabre_reference?: string;
  voucher_hotel_confirmation?: string;
  sheet_account?: string;
  /** PRIMARY credits / online / Paid Cash (Prompt 4/8) — evidence / reference only. */
  comparable_price?: string;
  online_price_text?: string;
  sheet_paid_text?: string;
  sheet_paid_cash?: string;
  sheet_tc_voucher?: string;
  /** PDF #2 profit drivers restored from operational_entry.draft_profit_drivers. */
  profit_credits_rewards_earned?: string;
  profit_price_match_credit?: string;
  profit_amex_points_credits_earned?: string;
  profit_points_used?: string;
  profit_cost_per_point?: string;
  profit_points_cost_total?: string;
  profit_taxes_cash?: string;
  profit_hotel_commission_amount?: string;
  profit_hotel_commission_percent?: string;
  profit_airline_gds_commission?: string;
  profit_gross_commission?: string;
  profit_our_commission_share?: string;
  profit_cap1_face_credit?: string;
  profit_voucher_cost_on_cap1?: string;
  profit_marriott_extra_10?: string;
  profit_program_credits?: string;
  profit_referrer_payout?: string;
  profit_referrer_share?: string;
  profit_extras?: string;
  pnr_created_by?: string;
  sruly_voucher_used?: string;
  gds_commissionable?: string;
  /** Cap1 / PM evidence fields (Prompt 3/8) — evidence only. */
  pm_account_under?: string;
  pm_website?: string;
  pm_original_rate?: string;
  pm_new_rate?: string;
  pm_payed_cc?: string;
  pm_payed_tc?: string;
  pm_travel_credit?: string;
  pm_denied_rate?: string;
  pm_denied_amount?: string;
  pm_worked?: string;
  pm_notes?: string;
  pm_good_agent?: string;
  pm_agents_to_avoid?: string;
  pm_not_cap1?: boolean;
  notes: string;
  sale: string;
  sale_touched: boolean;
  pricing_method: string;
  received: string;
  receipt_method: string;
  reservation_status: string;
  confirmation_status: string;
  document_status: string;
  description: string;
  location: string;
  reservation_summary: string;
  reason: string;
  /** Edit: sale/cost editable; Paid display stays receipt-backed (not a free rewrite). */
  revise_money_readonly: false;
  /** Prior sale cents for delta charge / confirm_sale on Save. */
  prior_sale_cents: number | null;
  /** Prior recorded paid cents (allocations); Paid field is display unless increased via payment. */
  prior_paid_cents: number | null;
  /** Saved customer receipts. When these already equal prior paid, Paid now stays the next payment. */
  entry_payment_lines: EntryPaymentLine[];
  payments_explained_by_lines: boolean;
  /** Prior funding cost cents (null = Unknown / Incomplete). */
  prior_cost_cents: number | null;
  /** sale_known === false → confirm_sale; else charge delta. */
  prior_sale_known: boolean;
  referring_organization_id: string;
  /** Full prior itinerary — revise must merge travel edits onto this (never wipe cost/ops). */
  previous_itinerary: Record<string, unknown>;
  components: Array<Record<string, unknown>>;
};

function isoDate(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const match = text(value).match(/\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : '';
}

function airportPlace(value: unknown): string {
  const t = text(value);
  if (!t || isTravelDateSpan(t) || /^\d/.test(t)) return '';
  return t;
}

/** Customer allocation rows already on the ledger — display only, never a second receipt. */
export function recordedEntryPaymentLines(allocations: unknown): EntryPaymentLine[] {
  if (!Array.isArray(allocations)) return [];
  const lines: EntryPaymentLine[] = [];
  for (const row of allocations) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    if (text(r.direction) !== 'customer') continue;
    const amount = Number(r.amount ?? r.amount_cents ?? r.net_amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const paymentId = text(r.payment_id);
    if (!paymentId) continue;
    lines.push({
      id: text(r.id) || paymentId || `saved-${lines.length + 1}`,
      amount_cents: Math.trunc(amount),
      method: text(r.method) || 'Unknown',
      reference: text(r.reference),
      customer_card_fee_cents: 0,
      padova_card_cost_cents: 0,
      ...(paymentId ? { payment_id: paymentId } : {}),
      ...(isoDate(r.paid_on || r.date) ? { paid_on: isoDate(r.paid_on || r.date) } : {}),
    });
  }
  return lines;
}

export function buildBookingReviseEntryDefaults(input: {
  booking: Record<string, unknown>;
  travelerIds?: string[] | null;
  primaryTravel?: Record<string, unknown> | null;
  allocations?: unknown;
  reason?: string | null;
}): BookingReviseEntrySeed {
  const b = input.booking;
  const itinerary = (b.itinerary ?? {}) as Record<string, unknown>;
  const operational = (itinerary.operational_entry ?? {}) as Record<string, unknown>;
  const details = ((input.primaryTravel?.details ?? {}) as Record<string, unknown>) || {};
  const product = text(b.product) || 'Flight';
  const routeRaw = text(details.route) || text(itinerary.route);
  const route = isTravelDateSpan(routeRaw) ? '' : routeRaw;
  const parsedEnds =
    product === 'Flight' && route ? flightEndpoints({ route, origin: '', destination: '' }) : null;
  const confirmations = Array.isArray(details.confirmations)
    ? details.confirmations.map((c) => text(c)).filter(Boolean)
    : Array.isArray(b.confirmations)
      ? (b.confirmations as unknown[]).map((c) => text(c)).filter(Boolean)
      : [];
  const sourceConfRaw =
    details.booking_source_confirmation ??
    itinerary.booking_source_confirmation ??
    operational.booking_source_confirmation;
  const sourceConf = Array.isArray(sourceConfRaw)
    ? sourceConfRaw.map((c) => text(c)).filter(Boolean).join('\n')
    : text(sourceConfRaw);
  const primary =
    text(details.primary_reference) ||
    text(itinerary.primary_reference) ||
    confirmations[0] ||
    '';
  const recordedCost =
    itinerary.recorded_cost_cents != null && Number.isFinite(Number(itinerary.recorded_cost_cents))
      ? Number(itinerary.recorded_cost_cents)
      : null;
  const costIncomplete = Boolean(
    b.supplier_cost_incomplete ??
      b.cost_incomplete ??
      (itinerary.cost_status === 'Pending' && recordedCost == null),
  );
  const costCents = costIncomplete
    ? null
    : b.funding_cost != null
      ? b.funding_cost
      : recordedCost != null
        ? recordedCost
        : Array.isArray(operational.components)
          ? (operational.components as Array<Record<string, unknown>>)[0]?.cost
          : null;
  const saleKnown = itinerary.sale_known !== false;
  const priorSale =
    saleKnown && b.sale != null && Number.isFinite(Number(b.sale)) ? Number(b.sale) : null;
  const priorPaid =
    b.paid != null && Number.isFinite(Number(b.paid)) ? Number(b.paid) : null;
  const priorCost =
    costCents != null && Number.isFinite(Number(costCents)) ? Number(costCents) : null;
  const entryPaymentLines = recordedEntryPaymentLines(input.allocations);
  const entryPaymentSum = entryPaymentLines.reduce((sum, line) => sum + line.amount_cents, 0);
  const paymentsExplained =
    entryPaymentSum > 0 && (priorPaid == null || entryPaymentSum === priorPaid);
  const priorComponent = Array.isArray(operational.components)
    ? ((operational.components as Array<Record<string, unknown>>)[0] ?? {})
    : {};
  // Trip type / airports are Flight-only — never seed Round Trip onto Hotel/Car (revise asserts).
  const tripType =
    product === 'Flight'
      ? text(details.trip_type) ||
        text(itinerary.trip_type) ||
        text(operational.trip_type) ||
        'Round Trip'
      : '';

  return {
    booking_id: String(b.id || b.booking_id || ''),
    product,
    customer_id: text(b.customer_id),
    traveler_ids: (input.travelerIds ?? []).map(String).filter(Boolean),
    new_travelers: [],
    route,
    origin:
      product === 'Flight'
        ? airportPlace(details.origin) ||
          airportPlace(itinerary.origin) ||
          airportPlace(parsedEnds?.origin)
        : '',
    destination:
      product === 'Flight'
        ? airportPlace(details.destination) ||
          airportPlace(itinerary.destination) ||
          airportPlace(parsedEnds?.destination)
        : '',
    trip_type:
      product === 'Flight'
        ? tripType === 'Multi-City'
          ? 'Multi-City'
          : tripType || 'Round Trip'
        : '',
    travel_start: text(b.travel_start),
    travel_end: text(b.travel_end),
    booked_on: text(b.booked_on),
    source_method_id: text(operational.source_method_id) || text(b.source_method_id),
    how_booked: text(operational.how_booked),
    booking_source_confirmation: sourceConf,
    primary_reference: primary,
    sabre_reference: text(details.sabre) || text(details.sabre_reference),
    voucher_hotel_confirmation:
      text(details.voucher_hotel_confirmation) ||
      text(details.voucher_airline_hotel_confirmation),
    sheet_account: text(details.account) || text(details.sheet_account),
    // Online price is reference text (or cents on operational) — never a second sale.
    comparable_price:
      text(details.online_price_text) ||
      dollarsFromCents(operational.comparable_price) ||
      text(details.comparable_price),
    online_price_text: text(details.online_price_text),
    sheet_paid_text: text(details.paid_text) || text(details.sheet_paid_text),
    sheet_paid_cash: text(details.paid_cash_text) || text(details.sheet_paid_cash),
    sheet_tc_voucher: text(details.tc_voucher_paid_text) || text(details.sheet_tc_voucher),
    ...seedCap1PmFormFromDetails({
      ...details,
      pm_evidence: {
        ...((operational.pm_evidence as Record<string, unknown>) || {}),
        ...((details.pm_evidence as Record<string, unknown>) || {}),
      },
      booking_source_confirmation:
        details.booking_source_confirmation || sourceConf,
    }),
    notes: text(operational.notes) || text(itinerary.notes) || text(b.notes),
    // PDF #2 drivers — re-open what create saved under operational_entry.draft_profit_drivers.
    ...seedDraftProfitDriversFromOperational(operational),
    sale: dollarsFromCents(priorSale),
    sale_touched: priorSale != null,
    pricing_method: 'Manual Customer Price',
    received: paymentsExplained ? '' : dollarsFromCents(priorPaid),
    receipt_method: '',
    entry_payment_lines: entryPaymentLines,
    payments_explained_by_lines: paymentsExplained,
    reservation_status: text(b.reservation_status) || 'Booked',
    confirmation_status: text(b.confirmation_status) || 'Confirmed',
    document_status: text(b.document_status) || 'Not prepared',
    // Feedback #11 — Other: coalesce description + old Where/what; never invent.
    description:
      product === 'Other'
        ? text(operational.other_description) ||
          text(details.description) ||
          text(itinerary.description) ||
          text(details.reservation_summary) ||
          text(itinerary.reservation_summary) ||
          text(b.summary)
        : (isTravelDateSpan(details.description) ? '' : text(details.description)) ||
          (isTravelDateSpan(itinerary.description) ? '' : text(itinerary.description)),
    location:
      product === 'Flight'
        ? ''
        : text(details.location) || text(itinerary.location) || text(b.summary),
    reservation_summary:
      product === 'Other'
        ? text(operational.other_description) ||
          text(details.description) ||
          text(details.reservation_summary) ||
          text(itinerary.reservation_summary) ||
          text(b.summary)
        : text(details.reservation_summary) || text(b.summary),
    reason: text(input.reason) || 'Update booking details',
    revise_money_readonly: false,
    prior_sale_cents: priorSale,
    prior_paid_cents: paymentsExplained && priorPaid == null ? entryPaymentSum : priorPaid,
    prior_cost_cents: priorCost,
    prior_sale_known: saleKnown && priorSale != null,
    referring_organization_id:
      text(b.referring_organization_id) || text(operational.referring_organization_id),
    previous_itinerary:
      b.itinerary && typeof b.itinerary === 'object'
        ? { ...(b.itinerary as Record<string, unknown>) }
        : {},
    components: [
      {
        type: text(priorComponent.type) || 'Padova payment',
        unit: 'money',
        payment_status: text(priorComponent.payment_status) || 'Unpaid',
        cost: dollarsFromCents(priorCost),
        ...(text(priorComponent.method) ? { method: text(priorComponent.method) } : {}),
        ...(text(priorComponent.reference) ? { reference: text(priorComponent.reference) } : {}),
        ...(text(priorComponent.date) ? { date: text(priorComponent.date) } : {}),
        ...(text(priorComponent.supplied) ? { supplied: text(priorComponent.supplied) } : {}),
      },
    ],
  };
}

/**
 * Paid shown on Edit. Recorded lines already equal prior paid, so Paid now is only
 * the next amount. Without that split, Paid now stays the full recorded total.
 */
export function reviseDisplayedPaidCents(values: Record<string, unknown>): number | null {
  const composer = centsFromDollars(values.received);
  if (!values.payments_explained_by_lines) return composer;
  const lines = Array.isArray(values.entry_payment_lines) ? values.entry_payment_lines : [];
  const lineSum = lines.reduce((sum, line) => {
    if (!line || typeof line !== 'object') return sum;
    const cents = Number((line as { amount_cents?: unknown }).amount_cents);
    return sum + (Number.isFinite(cents) ? Math.trunc(cents) : 0);
  }, 0);
  return lineSum + (composer ?? 0);
}

/** Build the revise command body from Simple/Expand entry values. */
export function buildBookingReviseSubmit(input: {
  values: Record<string, unknown>;
  bookingId: string;
  channelName?: string | null;
  today: string;
  previousItinerary?: Record<string, unknown> | null;
}): Record<string, unknown> {
  const v = input.values;
  const product = text(v.product) || 'Flight';
  const route = text(v.route);
  const summary =
    product === 'Flight'
      ? route || text(v.reservation_summary) || text(v.description) || 'Booking'
      : product === 'Hotel'
        ? text(v.location) || text(v.reservation_summary) || route || 'Hotel'
        : product === 'Other'
          ? text(v.description) || text(v.reservation_summary) || route || product
          : text(v.reservation_summary) || text(v.description) || route || product;
  // Type confirmation only — seller confirmation stays a separate facts-strip slot.
  const primaryReference = text(v.primary_reference);
  const confirmations = primaryReference ? [primaryReference] : [];
  const sourceConfirmation = String(v.booking_source_confirmation || '')
    .split(/\n|,/)
    .map((s) => s.trim())
    .filter(Boolean);
  const prev =
    (input.previousItinerary && typeof input.previousItinerary === 'object'
      ? input.previousItinerary
      : null) ||
    (v.previous_itinerary && typeof v.previous_itinerary === 'object'
      ? (v.previous_itinerary as Record<string, unknown>)
      : {});
  const ticketing =
    text(v.ticketing_deadline) || text(prev.ticketing_deadline) || undefined;
  const notes = text(v.notes);
  const bookedOn = text(v.booked_on);
  const itinerary: Record<string, unknown> = {
    ...prev,
    route: product === 'Flight' ? route || text(prev.route) : prev.route,
    // Strip Flight-only keys on Hotel/Car/Other so revise product assert never invents them.
    origin: product === 'Flight' ? text(v.origin) || text(prev.origin) || undefined : undefined,
    destination:
      product === 'Flight' ? text(v.destination) || text(prev.destination) || undefined : undefined,
    trip_type:
      product === 'Flight' ? text(v.trip_type) || text(prev.trip_type) || undefined : undefined,
    location:
      product === 'Hotel'
        ? text(v.location) || route || text(prev.location) || undefined
        : prev.location,
    description:
      product === 'Other'
        ? text(v.description) || text(prev.description) || undefined
        : prev.description,
    primary_reference: primaryReference || text(prev.primary_reference) || undefined,
    booking_source_confirmation: sourceConfirmation.length
      ? sourceConfirmation
      : prev.booking_source_confirmation,
    notes: notes || text(prev.notes) || undefined,
    ...(ticketing ? { ticketing_deadline: ticketing } : {}),
  };
  // Never send operational_entry on revise — finance preserves the prior financial blob.
  delete itinerary.operational_entry;
  // First-time cost when prior was Unknown — record cents without inventing a seller/payee.
  const priorCost =
    v.prior_cost_cents == null || v.prior_cost_cents === ''
      ? null
      : Number(v.prior_cost_cents);
  const nextCost = centsFromDollars(
    Array.isArray(v.components) && v.components[0]
      ? (v.components as Array<Record<string, unknown>>)[0]?.cost
      : undefined,
  );
  // components may live outside values — caller can also set recorded via follow-up fields
  const recordedFromValues = centsFromDollars(v.recorded_cost_input);
  const costToRecord = nextCost ?? recordedFromValues;
  if (priorCost == null && costToRecord != null && costToRecord >= 0) {
    // Confirmed requires funding lines; Pending + recorded_cost_cents is the sheet/desk path.
    itinerary.recorded_cost_cents = costToRecord;
    itinerary.cost_status = costToRecord === 0 ? 'No supplier cost' : 'Pending';
  }
  const referringOrganizationId = text(v.referring_organization_id) || undefined;
  const driverBag = draftProfitDriversForSave(v);
  const onlinePatch = onlinePriceDetailsPatch(v);
  return {
    booking_id: input.bookingId,
    product,
    channel: text(input.channelName) || text(v.channel) || undefined,
    summary,
    travel_start: text(v.travel_start),
    travel_end: text(v.travel_end) || text(v.travel_start),
    traveler_ids: Array.isArray(v.traveler_ids) ? v.traveler_ids : [],
    confirmations,
    date: text(input.today),
    // Desk date booked — not a money mutation; history via itinerary_revisions.
    ...(bookedOn ? { booked_on: bookedOn } : {}),
    reason: text(v.reason) || 'Update booking details',
    reservation_status: text(v.reservation_status) || 'Booked',
    confirmation_status: text(v.confirmation_status) || 'Confirmed',
    document_status: text(v.document_status) || 'Not prepared',
    fare_difference: 0,
    supplier_change_fee: 0,
    padova_change_fee: 0,
    additional_customer_charge: 0,
    ...(referringOrganizationId ? { referring_organization_id: referringOrganizationId } : {}),
    // Soft desk patches — finance merges into prior operational_entry / travel.details (never wipe costs).
    ...(Object.keys(driverBag).length ? { draft_profit_drivers: driverBag } : {}),
    ...(onlinePatch ? { online_price_text: onlinePatch.online_price_text } : { online_price_text: '' }),
    // Merge travel edits onto prior itinerary — cost_status stays; notes/source conf top-level.
    itinerary,
  };
}

export type ReviseMoneyFollowup = {
  kind: string;
  data: Record<string, unknown>;
};

/**
 * Dated sale/cost corrections after travel revise.
 * Paid increases become a customer payment+allocate; decreases require Correct on Payments.
 * Blank sale/cost = leave Unknown (never invent $0).
 */
export function buildBookingReviseMoneyFollowups(input: {
  values: Record<string, unknown>;
  components?: Array<Record<string, unknown>>;
  bookingId: string;
  customerId: string;
  today: string;
}): ReviseMoneyFollowup[] {
  const v = input.values;
  const out: ReviseMoneyFollowup[] = [];
  const nextSale = centsFromDollars(v.sale);
  const priorSale =
    v.prior_sale_cents == null || v.prior_sale_cents === ''
      ? null
      : Number(v.prior_sale_cents);
  const priorSaleKnown = Boolean(v.prior_sale_known);
  const reason = text(v.reason) || 'Edit booking money correction';

  if (nextSale != null && (!priorSaleKnown || priorSale == null)) {
    out.push({
      kind: 'confirm_sale',
      data: {
        booking_id: input.bookingId,
        total: nextSale,
        date: input.today,
        reason,
      },
    });
  } else if (nextSale != null && priorSale != null && nextSale !== priorSale) {
    out.push({
      kind: 'charge',
      data: {
        booking_id: input.bookingId,
        amount: nextSale - priorSale,
        kind: 'Sale price correction',
        date: input.today,
      },
    });
  }

  const costRaw =
    Array.isArray(input.components) && input.components[0]
      ? input.components[0].cost
      : undefined;
  const nextCost = centsFromDollars(costRaw);
  const priorCost =
    v.prior_cost_cents == null || v.prior_cost_cents === ''
      ? null
      : Number(v.prior_cost_cents);

  // First-time cost (was Unknown): persist recorded_cost_cents on the revise itinerary
  // (buildBookingReviseSubmit). Existing funded cost: Costs → Cost actions only.

  const priorPaid =
    v.prior_paid_cents == null || v.prior_paid_cents === ''
      ? 0
      : Number(v.prior_paid_cents);
  const pushPayment = (amount: number, method: string, reference: string) => {
    if (amount <= 0) return;
    out.push({
      kind: 'payment',
      data: {
        direction: 'customer',
        party_id: input.customerId,
        amount,
        date: input.today,
        method: method || 'Zelle',
        reference,
        allocations: [{ booking_id: input.bookingId, amount }],
      },
    });
  };
  if (v.payments_explained_by_lines) {
    const lines = Array.isArray(v.entry_payment_lines) ? v.entry_payment_lines : [];
    for (const line of lines) {
      if (!line || typeof line !== 'object') continue;
      const row = line as Record<string, unknown>;
      if (text(row.payment_id)) continue;
      pushPayment(Number(row.amount_cents) || 0, text(row.method), text(row.reference));
    }
    const composer = centsFromDollars(v.received);
    if (composer != null && composer > 0)
      pushPayment(composer, text(v.receipt_method), text(v.receipt_reference));
  } else {
    const nextPaid = centsFromDollars(v.received);
    if (nextPaid != null && nextPaid > priorPaid) {
      pushPayment(nextPaid - priorPaid, text(v.receipt_method), text(v.receipt_reference));
    }
  }

  return out;
}
