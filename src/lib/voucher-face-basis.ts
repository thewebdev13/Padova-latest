/**
 * Voucher / hotel-credit / Cap1 face ≠ Padova cost helpers.
 * Face is usable value; cost uses proportional acquisition basis.
 * Unknown stays Incomplete — never invent $0.
 */

import { isVoucherAsset } from '@/lib/voucher-ledger';

function asCents(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return Math.trunc(n);
}

/** Same rounding as finance.proportional — kept local so UI never imports the engine. */
function proportional(basis: number, quantity: number, total: number): number {
  if (quantity === total) return basis;
  return Number((BigInt(basis) * BigInt(quantity) + BigInt(total) / 2n) / BigInt(total));
}

/** Acquisition % of face (80% when paid 800 of 1000). Null when either side Unknown. */
export function acquisitionPercentOfFace(
  faceCents: unknown,
  paidCents: unknown,
): number | null {
  const face = asCents(faceCents);
  const paid = asCents(paidCents);
  if (face == null || paid == null || face <= 0) return null;
  return Math.round((paid * 10000) / face) / 100;
}

export function acquisitionPercentLabel(
  faceCents: unknown,
  paidCents: unknown,
): string | null {
  const pct = acquisitionPercentOfFace(faceCents, paidCents);
  if (pct == null) return null;
  const rounded = Math.round(pct * 100) / 100;
  return `${rounded}% of face`;
}

/**
 * Basis consumed when spending face from a lot.
 * Example: face 100000 / basis 80000 / use 50000 → basis 40000.
 */
export function basisConsumedForFaceUse(opts: {
  opening_face_cents: unknown;
  opening_basis_cents: unknown;
  face_used_cents: unknown;
}): number | null {
  const opening = asCents(opts.opening_face_cents);
  const basis = asCents(opts.opening_basis_cents);
  const used = asCents(opts.face_used_cents);
  if (opening == null || basis == null || used == null) return null;
  if (opening <= 0 || used < 0) return null;
  if (used > opening) return null;
  return proportional(basis, used, opening);
}

export function remainingAfterFaceUse(opts: {
  opening_face_cents: unknown;
  opening_basis_cents: unknown;
  face_used_cents: unknown;
}): { remaining_face_cents: number; remaining_basis_cents: number } | null {
  const opening = asCents(opts.opening_face_cents);
  const basis = asCents(opts.opening_basis_cents);
  const used = asCents(opts.face_used_cents);
  const consumed = basisConsumedForFaceUse(opts);
  if (opening == null || basis == null || used == null || consumed == null) return null;
  return {
    remaining_face_cents: opening - used,
    remaining_basis_cents: basis - consumed,
  };
}

/** Money voucher / hotel credit / Cap1 credit line (not points). */
export function isMoneyCreditFundingKind(kind?: string | null, assetKind?: string | null): boolean {
  const blob = `${kind || ''} ${assetKind || ''}`;
  if (/^points$/i.test(String(kind || '')) || /^points$/i.test(String(assetKind || ''))) {
    return false;
  }
  return (
    isVoucherAsset(kind) ||
    isVoucherAsset(assetKind) ||
    /capital one/i.test(blob) ||
    /voucher|airline credit|hotel credit|gift card|travel credit/i.test(blob)
  );
}

/** Format cents for desk labels; null → Incomplete. */
export function moneyCentsLabel(cents: unknown): string {
  const n = asCents(cents);
  if (n == null) return 'Incomplete';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n / 100);
}
