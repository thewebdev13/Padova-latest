/**
 * Prompt 4/8 — online price reference + voucher/credit face≠basis helpers.
 * Online price never invents or overrides a typed Sale.
 * Credits deep links never auto-acquire assets.
 */

import { workspacePath } from '@/lib/workspace-routes';

/** Credits & points workspace path (acquire / use balances). */
export function creditsPointsPath(): string {
  return workspacePath('Credits & points');
}

/** Money came in mode on Payments (post Paid Cash / Zelle / Card with a person). */
export function moneyCameInPath(): string {
  return `${workspacePath('Payments')}?mode=money-came-in`;
}

/**
 * Apply optional online price as reference only.
 * Keeps Manual Customer Price when staff already typed a sale (never overrides).
 */
export function applyOnlinePriceReference(
  values: Record<string, unknown>,
  onlineRaw: string,
): Record<string, unknown> {
  const online = String(onlineRaw ?? '').trim();
  const next: Record<string, unknown> = {
    ...values,
    comparable_price: online,
    online_price_text: online || undefined,
  };
  if (!online) {
    next.record_comparable = false;
    return next;
  }
  next.record_comparable = true;
  const method = String(values.pricing_method || 'Manual Customer Price');
  const saleTouched = Boolean(values.sale_touched) || String(values.sale ?? '').trim() !== '';
  // Typed / Manual sale wins — online is reference only.
  if (saleTouched || method === 'Manual Customer Price' || !method) {
    next.pricing_method = 'Manual Customer Price';
    next.price_override = true;
  }
  return next;
}

export type AssetFaceBasisCue = {
  faceRemainingLabel: string;
  basisRemainingLabel: string | null;
  note: string;
};

/**
 * Desk cue when picking Padova inventory: face used as booking cost; basis is inventory.
 * Blank remaining → Incomplete labels (Unknown ≠ $0).
 */
export function ownedValueFaceBasisCue(asset: {
  kind?: string | null;
  balance?: number | string | null;
  unit?: string | null;
  remaining_basis?: number | string | null;
  cost?: number | string | null;
} | null | undefined): AssetFaceBasisCue | null {
  if (!asset) return null;
  const bal = asset.balance != null && asset.balance !== '' ? Number(asset.balance) : null;
  const basisRaw =
    asset.remaining_basis != null && asset.remaining_basis !== ''
      ? Number(asset.remaining_basis)
      : asset.cost != null && asset.cost !== ''
        ? Number(asset.cost)
        : null;
  const unit = String(asset.unit || 'money');
  const face =
    bal == null || !Number.isFinite(bal)
      ? 'Incomplete'
      : unit === 'money'
        ? `$${(bal / 100).toFixed(2)} face left`
        : `${bal} ${unit} left`;
  const basis =
    basisRaw == null || !Number.isFinite(basisRaw)
      ? null
      : `$${(basisRaw / 100).toFixed(2)} cost basis left`;
  return {
    faceRemainingLabel: face,
    basisRemainingLabel: basis,
    note: 'Face is usable value — not Padova cost. Booking cost uses proportional cost basis from this Credits batch. Never double-count profit.',
  };
}

/** Persist online reference onto travel.details without inventing sale. */
export function onlinePriceDetailsPatch(
  values: Record<string, unknown>,
): Record<string, string> | undefined {
  const text =
    String(values.online_price_text || values.comparable_price || '').trim() || '';
  if (!text) return undefined;
  return { online_price_text: text };
}

/** PRIMARY Paid free-text (customer status) — evidence only; never auto-receipt. */
export function paidSheetEvidencePatch(
  values: Record<string, unknown>,
): Record<string, string> | undefined {
  const text = String(values.sheet_paid_text || '').trim();
  if (!text) return undefined;
  return { paid_text: text };
}

/** PRIMARY Paid Cash evidence text (funding/receipt evidence — staff posts via MCI). */
export function paidCashEvidencePatch(
  values: Record<string, unknown>,
): Record<string, string> | undefined {
  const text = String(values.sheet_paid_cash || '').trim();
  if (!text) return undefined;
  return { paid_cash_text: text };
}

/** TC voucher paid evidence (face) — Credits path, never auto-asset. */
export function tcVoucherEvidencePatch(
  values: Record<string, unknown>,
): Record<string, string> | undefined {
  const text = String(values.sheet_tc_voucher || '').trim();
  if (!text) return undefined;
  return { tc_voucher_paid_text: text };
}
