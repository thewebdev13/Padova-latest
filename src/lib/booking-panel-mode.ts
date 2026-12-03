/**
 * Thin mode for shared booking tab panels (Wave 3).
 * saved = booking id exists; draft = form state until Save.
 * Same chrome either way — never a separate “after Save” stub panel.
 */

export type BookingPanelMode = 'saved' | 'draft';

export function bookingPanelMode(opts: {
  bookingId?: string | null;
  isDraft?: boolean;
}): BookingPanelMode {
  if (opts.isDraft) return 'draft';
  const id = String(opts.bookingId || '').trim();
  return id ? 'saved' : 'draft';
}
