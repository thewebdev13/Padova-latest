/**
 * Mock Costs “The numbers”: points / rate / cost on booking / leftover in stock.
 * Never invent amounts — Unknown stays Incomplete (null).
 */

import { assetUnit, formatQuantity } from '@/lib/asset-units';

export type FundingCostNumberRow = {
  label: string;
  value: string;
};

function asFinite(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function isPointsUnit(unit: string, kind?: string | null, assetKind?: string | null): boolean {
  if (unit === 'points') return true;
  return /point|mile/i.test(String(kind || '')) || /point|mile/i.test(String(assetKind || ''));
}

/**
 * Cents-per-point rate when both cost (cents) and whole points used are known.
 * Returns null when either side is Unknown (never invent).
 */
export function fundingCostRateCentsPerPoint(
  costCents: unknown,
  pointsUsed: unknown,
): number | null {
  const cost = asFinite(costCents);
  const pts = asFinite(pointsUsed);
  if (cost == null || pts == null || pts <= 0) return null;
  const rate = cost / pts;
  if (!Number.isFinite(rate)) return null;
  return rate;
}

export function formatFundingCostRate(rateCentsPerPoint: number): string {
  // Mock shows e.g. 1.5 — trim trailing zeros without inventing precision.
  const rounded = Math.round(rateCentsPerPoint * 10000) / 10000;
  return String(rounded);
}

/**
 * Build mock “The numbers” rows for a funding cost line.
 * Leftover uses linked asset remaining balance when known (stock after this use).
 */
export function fundingCostNumberRows(input: {
  kind?: string | null;
  asset_kind?: string | null;
  face_amount?: unknown;
  cost_cents?: unknown;
  unit?: string | null;
  asset_balance?: unknown;
  /** Remaining cost basis on linked stock (cents); Unknown ≠ invent. */
  asset_remaining_basis_cents?: unknown;
  asset_unit?: string | null;
  /** When true, omit (reversed lines keep original evidence elsewhere). */
  reversed?: boolean | null;
}): FundingCostNumberRow[] {
  if (input.reversed) return [];

  const unit = String(
    input.unit ||
      assetUnit({
        unit: input.asset_unit,
        kind: input.asset_kind ?? input.kind,
      }),
  );
  const points = isPointsUnit(unit, input.kind, input.asset_kind);
  const face = asFinite(input.face_amount);
  const cost = asFinite(input.cost_cents);
  const rows: FundingCostNumberRow[] = [];

  if (points) {
    rows.push({
      label: 'Points used',
      value: face == null ? 'Unknown' : formatQuantity(face, 'points'),
    });
    const rate = fundingCostRateCentsPerPoint(cost, face);
    rows.push({
      label: 'Rate (cents per point)',
      value: rate == null ? 'Unknown' : formatFundingCostRate(rate),
    });
  } else if (face != null && unit !== 'money') {
    rows.push({
      label: 'Quantity used',
      value: formatQuantity(face, unit),
    });
  }

  rows.push({
    label: 'Cost on this booking',
    value:
      cost == null
        ? 'Incomplete'
        : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(
            Math.trunc(cost) / 100,
          ),
  });

  // Leftover row only when a linked stock asset is present (balance may still be Unknown).
  if (input.asset_balance !== undefined || input.asset_remaining_basis_cents !== undefined) {
    const left = asFinite(input.asset_balance);
    const leftBasis = asFinite(input.asset_remaining_basis_cents);
    const leftUnit = String(input.asset_unit || unit);
    let leftValue: string;
    if (left == null && leftBasis == null) {
      leftValue = 'Unknown';
    } else if (points || leftUnit === 'points') {
      leftValue = left == null ? 'Unknown points' : `${formatQuantity(left, 'points')} left in stock`;
      // Basis only when ledger provides remaining_basis — never invent from rate × leftover.
      if (leftBasis != null) {
        leftValue += ` = ${new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD',
        }).format(Math.trunc(leftBasis) / 100)}`;
      }
    } else if (leftBasis != null) {
      leftValue = formatQuantity(Math.trunc(leftBasis), 'money');
    } else if (left == null) {
      leftValue = 'Unknown';
    } else if (leftUnit === 'money') {
      leftValue = formatQuantity(left, 'money');
    } else {
      leftValue = formatQuantity(left, leftUnit);
    }
    rows.push({
      label: 'Left over, goes to stock',
      value: leftValue,
    });
  }

  return rows;
}
