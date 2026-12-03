/**
 * PDF Feedback 1 #12b — Outstanding refund status must reflect what is still owed / still to come.
 * Never show “Paid” when a supplier (or customer) shortfall remains.
 */

import {
  customerRefundSettledCents,
  customerRefundStatus,
  customerRefundStatusLabel,
  type CustomerRefundStatus,
} from '@/lib/customer-refund-status';
import { supplierRefundStatus, type SupplierRefundStatus } from '@/lib/supplier-refund-status';

function asCents(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

/** Format cents as $60 or $60.50 — SAMPLE uses whole dollars without .00. */
export function formatStillToComeCents(cents: number): string {
  const n = Math.max(0, Math.trunc(cents));
  const whole = n % 100 === 0;
  const dollars = n / 100;
  const amount = whole
    ? `$${dollars.toLocaleString('en-US')}`
    : `$${dollars.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
  return `${amount} still to come`;
}

export function refundSupplierShortfallCents(refund: {
  supplier_expected?: unknown;
  received?: unknown;
}): number | null {
  const expected = asCents(refund.supplier_expected);
  const received = asCents(refund.received);
  if (expected == null || received == null) return null;
  return Math.max(0, expected - received);
}

export function refundCustomerShortfallCents(refund: {
  customer_due?: unknown;
  paid?: unknown;
  handed_over?: unknown;
}): number | null {
  const due = asCents(refund.customer_due);
  if (due == null) return null;
  const settled = customerRefundSettledCents(refund);
  if (settled == null) return null;
  return Math.max(0, due - settled);
}

export type RefundOutstandingStatus = {
  /** Display label for Refunds Outstanding / All status. */
  label: string;
  supplier_status: SupplierRefundStatus;
  customer_status: CustomerRefundStatus;
  supplier_shortfall_cents: number | null;
  customer_shortfall_cents: number | null;
};

/**
 * Status for a refund row: prefer supplier “$X still to come” when Outstanding for that reason;
 * otherwise customer Owed / Paid / Incomplete. Never Paid while supplier shortfall remains.
 */
export function refundOutstandingStatus(refund: {
  supplier_expected?: unknown;
  received?: unknown;
  received_forms?: string | null;
  customer_due?: unknown;
  paid?: unknown;
  handed_over?: unknown;
}): RefundOutstandingStatus {
  const supplier_status = supplierRefundStatus({
    supplier_expected: asCents(refund.supplier_expected),
    received: asCents(refund.received),
    received_forms: refund.received_forms,
  });
  const customer_status = customerRefundStatus(refund);
  const supplier_shortfall_cents = refundSupplierShortfallCents(refund);
  const customer_shortfall_cents = refundCustomerShortfallCents(refund);

  if (supplier_shortfall_cents != null && supplier_shortfall_cents > 0) {
    return {
      label: formatStillToComeCents(supplier_shortfall_cents),
      supplier_status,
      customer_status,
      supplier_shortfall_cents,
      customer_shortfall_cents,
    };
  }
  if (customer_shortfall_cents != null && customer_shortfall_cents > 0) {
    return {
      label: formatStillToComeCents(customer_shortfall_cents),
      supplier_status,
      customer_status,
      supplier_shortfall_cents,
      customer_shortfall_cents,
    };
  }
  return {
    label: customerRefundStatusLabel(customer_status),
    supplier_status,
    customer_status,
    supplier_shortfall_cents,
    customer_shortfall_cents,
  };
}

export function refundOutstandingStatusLabel(
  refund: Parameters<typeof refundOutstandingStatus>[0],
): string {
  return refundOutstandingStatus(refund).label;
}

/** True when supplier or customer money is still open (Outstanding tab). */
export function refundIsOutstanding(refund: {
  supplier_expected?: unknown;
  received?: unknown;
  customer_due?: unknown;
  paid?: unknown;
  handed_over?: unknown;
}): boolean {
  const status = refundOutstandingStatus(refund);
  if (status.supplier_shortfall_cents != null && status.supplier_shortfall_cents > 0) return true;
  if (status.customer_shortfall_cents != null && status.customer_shortfall_cents > 0) return true;
  return false;
}
