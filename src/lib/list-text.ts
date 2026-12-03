/** Bookings / list display text (PDF Feedback 1 item #9). */

/**
 * Show names exactly as typed (`& < > " ' é` …).
 * React text nodes escape once for the DOM — do **not** pre-encode entities here
 * (that double-escapes and shows `&lt;` / `&amp;` on screen).
 * One-pass decode fixes legacy stored `&amp;` / `&lt;` so the list matches Dashboard.
 * Never feed this into `dangerouslySetInnerHTML`.
 */
export function listDisplayText(value: unknown): string {
  return String(value ?? '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"');
}
