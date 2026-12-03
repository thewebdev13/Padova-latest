/**
 * Mock booking page tabs plus Plan Money Back.
 * Referrer is the mock tab; How booked facts sit on Costs; card fee sits on Payments.
 * Overview / money summary stay above; tabs switch the detail panels.
 */

export const BOOKING_DETAIL_TABS = [
  { id: 'payments', label: 'Payments' },
  { id: 'costs', label: 'Costs' },
  { id: 'travelers', label: 'Travelers' },
  { id: 'vouchers', label: 'Vouchers and credits' },
  { id: 'extras', label: 'Extras' },
  { id: 'referrer', label: 'Referrer' },
  { id: 'money_back', label: 'Money Back' },
  { id: 'documents', label: 'Documents and history' },
] as const;

export type BookingDetailTabId = (typeof BOOKING_DETAIL_TABS)[number]['id'];

export function isBookingDetailTabId(value: string | null | undefined): value is BookingDetailTabId {
  return BOOKING_DETAIL_TABS.some((t) => t.id === value);
}

/** Badge count when known > 0; omit when 0 / Unknown (never invent). */
export function bookingDetailTabCount(
  tab: BookingDetailTabId,
  counts: Partial<Record<BookingDetailTabId, number | null | undefined>>,
): number | null {
  const n = counts[tab];
  if (n == null || !Number.isFinite(Number(n))) return null;
  const v = Math.trunc(Number(n));
  return v > 0 ? v : null;
}

export function bookingDetailTabVisible(
  active: BookingDetailTabId,
  tab: BookingDetailTabId,
): boolean {
  return active === tab;
}
