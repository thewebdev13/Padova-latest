/**
 * Supplier refund expected and supplier refund received are different events.
 * Cash posts a bank receipt. Credit / voucher does not.
 */

export function supplierReceiptPostsCash(form: string | null | undefined): boolean {
  return String(form || '').trim().toLowerCase() === 'cash';
}

/** Airline credit, hotel credit, voucher, certificate — never a bank account. */
export function supplierReceiptIsCreditOrVoucher(form: string | null | undefined): boolean {
  const s = String(form || '').trim().toLowerCase();
  if (!s || supplierReceiptPostsCash(s)) return false;
  return /credit|voucher|certificate/.test(s);
}

export const SUPPLIER_EXPECTED_FORMS = ['cash', 'credit', 'voucher'] as const;
export type SupplierExpectedForm = (typeof SUPPLIER_EXPECTED_FORMS)[number];
