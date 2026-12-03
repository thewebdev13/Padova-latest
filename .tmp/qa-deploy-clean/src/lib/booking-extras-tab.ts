/**
 * Mock booking Extras tab: What · Sale · Cost from Extra charges / funding
 * and trip-shared lines. Unknown stays Incomplete ≠ invent $0.
 */

import { isBookingExtraChargeKind } from '@/lib/booking-extras';
import type { TripSharedCharge } from '@/lib/trip-shared-charges';

export type BookingExtraTabRow = {
  id: string;
  what: string;
  sale_cents: number | null;
  cost_cents: number | null;
};

function asCents(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

export function bookingExtraWhatLabel(kindOrLabel: unknown): string {
  const raw = String(kindOrLabel || '').trim();
  if (!raw) return 'Extra';
  const m = raw.match(/^Extra:\s*(.+)$/i);
  return (m ? m[1] : raw).trim() || 'Extra';
}

export function bookingExtraAddDefaults(
  bookingId: string,
  supplierId?: string | null,
): { booking_id: string; category: string; payee_id?: string } {
  const payee = String(supplierId || '').trim();
  return payee
    ? { booking_id: String(bookingId), category: 'Seat', payee_id: payee }
    : { booking_id: String(bookingId), category: 'Seat' };
}

type ChargeLike = {
  id?: string | null;
  kind?: string | null;
  amount?: number | null;
  effective_on?: string | null;
  command_id?: string | null;
};

type FundingLike = {
  id?: string | null;
  kind?: string | null;
  cost?: number | null;
  effective_on?: string | null;
  command_id?: string | null;
  reference?: string | null;
  reversed?: boolean | null;
};

/**
 * Build mock Extras table rows. Trip-shared lines first; then Extra charges
 * paired with Extra funding when command_id (or kind+date) matches.
 */
export function bookingExtraTabRows(opts: {
  charges?: ReadonlyArray<ChargeLike | null | undefined> | null;
  funding?: ReadonlyArray<FundingLike | null | undefined> | null;
  tripShared?: ReadonlyArray<TripSharedCharge | null | undefined> | null;
  canViewSale: boolean;
  canViewCost: boolean;
}): BookingExtraTabRow[] {
  const charges = Array.isArray(opts.charges) ? opts.charges : [];
  const funding = Array.isArray(opts.funding) ? opts.funding : [];
  const shared = Array.isArray(opts.tripShared) ? opts.tripShared : [];
  const rows: BookingExtraTabRow[] = [];
  const usedCharge = new Set<string>();
  const usedFunding = new Set<string>();

  for (const c of shared) {
    if (c == null || !c.id) continue;
    if (c.charge_id) usedCharge.add(String(c.charge_id));
    if (c.funding_id) usedFunding.add(String(c.funding_id));
    rows.push({
      id: `shared:${c.id}`,
      what: String(c.label || 'Extra').trim() || 'Extra',
      sale_cents: opts.canViewSale ? c.customer_amount_cents : null,
      cost_cents: opts.canViewCost ? c.cost_amount_cents : null,
    });
  }

  const extraFunding = funding.filter(
    (f) =>
      f != null &&
      f.id &&
      !f.reversed &&
      isBookingExtraChargeKind(f.kind) &&
      !usedFunding.has(String(f.id)),
  );

  for (const ch of charges) {
    if (ch == null || !ch.id || !isBookingExtraChargeKind(ch.kind)) continue;
    if (usedCharge.has(String(ch.id))) continue;
    usedCharge.add(String(ch.id));

    let cost: number | null = null;
    const cmd = String(ch.command_id || '');
    let match = cmd
      ? extraFunding.find((f) => f && String(f.command_id || '') === cmd)
      : undefined;
    if (!match) {
      const day = String(ch.effective_on || '');
      const kind = String(ch.kind || '');
      match = extraFunding.find(
        (f) =>
          f &&
          !usedFunding.has(String(f.id)) &&
          String(f.kind || '') === kind &&
          String(f.effective_on || '') === day,
      );
    }
    if (match?.id) {
      usedFunding.add(String(match.id));
      cost = opts.canViewCost ? asCents(match.cost) : null;
    } else if (opts.canViewCost) {
      cost = null; // cost Unknown on this extra
    }

    const refWhat = match?.reference ? String(match.reference).trim() : '';
    rows.push({
      id: `charge:${ch.id}`,
      what: refWhat || bookingExtraWhatLabel(ch.kind),
      sale_cents: opts.canViewSale ? asCents(ch.amount) : null,
      cost_cents: cost,
    });
  }

  // Cost-only extras (no customer price posted).
  for (const f of extraFunding) {
    if (!f?.id || usedFunding.has(String(f.id))) continue;
    usedFunding.add(String(f.id));
    rows.push({
      id: `fund:${f.id}`,
      what: String(f.reference || '').trim() || bookingExtraWhatLabel(f.kind),
      sale_cents: null,
      cost_cents: opts.canViewCost ? asCents(f.cost) : null,
    });
  }

  return rows;
}

export function bookingExtraTabCount(opts: {
  charges?: ReadonlyArray<ChargeLike | null | undefined> | null;
  funding?: ReadonlyArray<FundingLike | null | undefined> | null;
  tripShared?: ReadonlyArray<TripSharedCharge | null | undefined> | null;
}): number {
  return bookingExtraTabRows({
    ...opts,
    canViewSale: true,
    canViewCost: true,
  }).length;
}
