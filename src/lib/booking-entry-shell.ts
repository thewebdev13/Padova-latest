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
 * 5. Edit Expand Back / Cancel returns to Bookings list (Prompt 25 — not the orphan View).
 * 6. Past travel dates allowed (historical bookings).
 * 7. View + Expand share BookingDetailShell (same tab chrome; no divergent preview stubs).
 * 8. List / hash open uses BookingEntry Simple/Expand (same chrome as New booking).
 */
export const BOOKING_ENTRY_SHELL_RULES = [
  'same_component_new_and_edit',
  'no_page_close_x',
  'expand_does_not_save',
  'save_persists_simple_and_expand',
  'edit_money_corrections_on_simple',
  'unknown_money_not_zero',
  'historical_past_dates_allowed',
  'shared_booking_detail_shell',
  'list_open_uses_entry_shell',
] as const;

/** Component name View + Expand must both import for constant tab chrome. */
export const BOOKING_DETAIL_SHELL_COMPONENT = 'BookingDetailShell' as const;

export function bookingEntryShellIsPageDepth(
  depth: string | null | undefined,
): depth is BookingEntryShellDepth {
  return depth === BOOKING_ENTRY_DEPTH.simple || depth === BOOKING_ENTRY_DEPTH.expand;
}
