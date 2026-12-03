/** Bookings / list display text (PDF Feedback 1 item #9). */

/**
 * Show names exactly as typed (`& < > " ' é` …).
 * React text nodes escape once for the DOM — do **not** pre-encode entities here
 * (that double-escapes and shows `&lt;` / `&amp;` on screen).
 * Never feed this into `dangerouslySetInnerHTML`.
 */
export function listDisplayText(value: unknown): string {
  return String(value ?? '');
}
