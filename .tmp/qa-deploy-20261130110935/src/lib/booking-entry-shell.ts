/**
 * Constant New/Edit booking shell contract (mock + Plan).
 * One component (`BookingEntry` page mode) for both New and Edit.
 * Brand colors stay in globals.css — never mock blue.
 */

/** Shared page routes that host the same BookingEntry shell. */
export const BOOKING_ENTRY_PAGE = {
  new: '/w/new-booking',
  /** Edit stays on the booking URL; Simple opens revise in the same shell. */
  editHash: (bookingId: string) =>
    `/w/transactions#booking=${encodeURIComponent(bookingId)}`,
} as const;

/**
 * Depth toggles — display only. Never persist on click.
 * Save / Save and open = only write paths.
 */
export const BOOKING_ENTRY_DEPTH = {
  simple: 'simple',
  expand: 'expand',
} as const;

export type BookingEntryShellDepth =
  (typeof BOOKING_ENTRY_DEPTH)[keyof typeof BOOKING_ENTRY_DEPTH];

/** Mock Expanded tab ids shown on unsaved Expand preview (Money Back is Plan-only after Save). */
export const BOOKING_ENTRY_EXPAND_PREVIEW_TABS = [
  'payments',
  'costs',
  'travelers',
  'vouchers',
  'extras',
  'referrer',
  'documents',
] as const;

/**
 * Shell rules (Owner / mock):
 * 1. New + Edit use the same BookingEntry page chrome (no modal ×).
 * 2. Simple = one mock card (Type · people · money · dates · confirm · notes · dual Save).
 * 3. Expand = Expanded layout (Sale·Paid·Cost·Profit·Balance · facts · mock tabs);
 *    values stay in form state until Save. Blank money = Incomplete (never invent $0).
 * 4. Edit Simple prefills; Sale/Cost/Paid editable via dated corrections (Unknown ≠ $0).
 * 5. Edit Expand Back returns to the saved Expanded booking page without saving.
 * 6. Past travel dates allowed (historical bookings).
 */
export const BOOKING_ENTRY_SHELL_RULES = [
  'same_component_new_and_edit',
  'no_page_close_x',
  'expand_does_not_save',
  'save_persists_simple_and_expand',
  'edit_money_corrections_on_simple',
  'unknown_money_not_zero',
  'historical_past_dates_allowed',
] as const;

export function bookingEntryShellIsPageDepth(
  depth: string | null | undefined,
): depth is BookingEntryShellDepth {
  return depth === BOOKING_ENTRY_DEPTH.simple || depth === BOOKING_ENTRY_DEPTH.expand;
}
