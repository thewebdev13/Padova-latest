/**
 * Mock booking “Vouchers and credits” tab rows from existing funding lines.
 * Face / cost stay Incomplete when Unknown — never invent $0.
 * Face used ≠ cost to Padova; remaining face + remaining basis stay on the asset.
 */

import { fundingCostKindLabel } from '@/lib/funding-cost-label';
import { isVoucherAsset } from '@/lib/voucher-ledger';
import { acquisitionPercentLabel } from '@/lib/voucher-face-basis';

export type BookingVoucherCreditFunding = {
  id?: string | null;
  kind?: string | null;
  notes?: string | null;
  reversed?: boolean | null;
  asset_id?: string | null;
  asset?: string | null;
  asset_kind?: string | null;
  asset_ownership?: string | null;
  face_amount?: number | null;
  unit?: string | null;
  cost?: number | null;
  seller_name?: string | null;
  seller_id?: string | null;
  /** Remaining face on linked asset (from booking detail join; Unknown ≠ invent). */
  asset_balance?: number | null;
  /** Remaining basis on linked asset (cents). */
  asset_remaining_basis?: number | null;
  asset_opening_quantity?: number | null;
};

export type BookingVoucherCreditAsset = {
  id?: string | null;
  name?: string | null;
  kind?: string | null;
  ownership?: string | null;
  balance?: number | null;
  remaining_basis?: number | null;
  opening_quantity?: number | null;
  cost?: number | null;
  seller_id?: string | null;
  seller_name?: string | null;
};

export type BookingVoucherCreditRow = {
  id: string;
  asset_id: string | null;
  item: string;
  /** Face value used on this booking (cents when money unit); null = Incomplete / non-money. */
  face_cents: number | null;
  /** Cost to Padova on this booking (basis cents); null = Incomplete / hidden. */
  cost_cents: number | null;
  /** Remaining face on linked asset after this use; null = Incomplete / no asset. */
  remaining_face_cents: number | null;
  /** Remaining basis on linked asset; null = Incomplete / no asset / hidden. */
  remaining_basis_cents: number | null;
  /** Acquisition % cue when opening face + paid known. */
  acquisition_percent_label: string | null;
  from_label: string;
  reversed: boolean;
};

/** Voucher / credit (incl. Cap1) funding — not cash/card/Sruly fee lines. */
export function isBookingVoucherCreditFunding(input: {
  kind?: string | null;
  asset_kind?: string | null;
  notes?: string | null;
}): boolean {
  const label = fundingCostKindLabel(input);
  if (label === 'Voucher used' || label === 'Cap1 credit used') return true;
  const kind = String(input.kind || '');
  return (
    isVoucherAsset(kind) ||
    /capital one/i.test(kind) ||
    /voucher|airline credit|hotel credit|gift card/i.test(kind)
  );
}

function asCents(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return Math.trunc(n);
}

export function bookingVoucherCreditRows(opts: {
  funding: ReadonlyArray<BookingVoucherCreditFunding | null | undefined> | null | undefined;
  assets?: ReadonlyArray<BookingVoucherCreditAsset | null | undefined> | null;
  canViewCost: boolean;
}): BookingVoucherCreditRow[] {
  if (!Array.isArray(opts.funding)) return [];
  const assets = Array.isArray(opts.assets) ? opts.assets : [];
  const rows: BookingVoucherCreditRow[] = [];

  for (const f of opts.funding) {
    if (f == null || f.id == null || f.id === '') continue;
    const asset = f.asset_id
      ? assets.find((a) => a && String(a.id) === String(f.asset_id))
      : null;
    const assetKind = asset?.kind ?? f.asset_kind;
    if (
      !isBookingVoucherCreditFunding({
        kind: f.kind,
        asset_kind: assetKind,
        notes: f.notes,
      })
    ) {
      continue;
    }

    const ownership = asset?.ownership ?? f.asset_ownership;
    const inventoryUse = Boolean(f.asset_id && ownership === 'Padova');
    const customerOwned = ownership === 'Customer';
    const item =
      String(f.asset || asset?.name || '').trim() ||
      fundingCostKindLabel({ kind: f.kind, asset_kind: assetKind, notes: f.notes });

    const unit = String(f.unit || '').toLowerCase();
    const faceRaw = asCents(f.face_amount);
    const face_cents =
      faceRaw == null ? null : unit === 'points' || unit === 'count' ? null : faceRaw;

    const costRaw = opts.canViewCost ? asCents(f.cost) : null;
    const cost_cents = opts.canViewCost ? costRaw : null;

    const remaining_face_cents =
      f.asset_id && unit !== 'points' && unit !== 'count'
        ? asCents(f.asset_balance ?? asset?.balance)
        : null;
    const remaining_basis_cents =
      opts.canViewCost && f.asset_id
        ? asCents(f.asset_remaining_basis ?? asset?.remaining_basis)
        : null;

    const openingFace = asCents(f.asset_opening_quantity ?? asset?.opening_quantity);
    const openingPaid =
      asCents(asset?.cost) ??
      (openingFace != null && remaining_basis_cents != null && face_cents != null
        ? remaining_basis_cents + (cost_cents ?? 0)
        : null);
    const acquisition_percent_label =
      opts.canViewCost && inventoryUse
        ? acquisitionPercentLabel(openingFace, openingPaid)
        : null;

    const sellerFromAsset = String(asset?.seller_name || '').trim();
    const from_label = customerOwned
      ? 'Customer-owned (not Padova stock)'
      : inventoryUse
        ? 'My stock'
        : sellerFromAsset ||
          String(f.seller_name || '').trim() ||
          (f.seller_id || asset?.seller_id ? 'Seller on file' : 'Unknown');

    rows.push({
      id: String(f.id),
      asset_id: f.asset_id ? String(f.asset_id) : null,
      item,
      face_cents,
      cost_cents,
      remaining_face_cents,
      remaining_basis_cents,
      acquisition_percent_label,
      from_label,
      reversed: Boolean(f.reversed),
    });
  }

  return rows;
}

/** Count for tab badge — active (non-reversed) voucher/credit lines only. */
export function bookingVoucherCreditCount(
  funding: ReadonlyArray<BookingVoucherCreditFunding | null | undefined> | null | undefined,
  assets?: ReadonlyArray<BookingVoucherCreditAsset | null | undefined> | null,
): number {
  return bookingVoucherCreditRows({ funding, assets, canViewCost: false }).filter(
    (r) => !r.reversed,
  ).length;
}

/** Opens existing fund command seeded for voucher/credit from stock. */
export function bookingVoucherCreditAddDefaults(bookingId: string): {
  booking_id: string;
  kind: string;
} {
  return { booking_id: String(bookingId), kind: 'Voucher' };
}
