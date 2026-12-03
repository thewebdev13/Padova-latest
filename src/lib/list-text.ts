/** Bookings / list display text (PDF Feedback 1 item #9 + unsafe markup strip). */

const UNSAFE_BLOCK =
  'script|style|iframe|object|embed|svg|math|link|meta|base|form|textarea|noscript';
const UNSAFE_VOID =
  'script|style|iframe|object|embed|svg|math|link|meta|base|form|img|video|audio|source|track|input|button';

/**
 * Remove executable / HTML markup payloads from user-facing strings.
 * Keeps unicode, Arabic, emoji, `&`, quotes, accents, and benign angle text
 * like `<Miami>`. Strips `<script>…</script>` (and entity-encoded forms) whole.
 */
export function stripUnsafeMarkup(value: string): string {
  const stripOnce = (s: string) =>
    s
      .replace(new RegExp(`<(${UNSAFE_BLOCK})\\b[^>]*>[\\s\\S]*?<\\/\\1>`, 'gi'), '')
      .replace(new RegExp(`<(${UNSAFE_VOID})\\b[^>]*\\/?>`, 'gi'), '')
      .replace(new RegExp(`&lt;(${UNSAFE_BLOCK})\\b[\\s\\S]*?&gt;[\\s\\S]*?&lt;\\/\\1&gt;`, 'gi'), '')
      .replace(new RegExp(`&lt;(${UNSAFE_VOID})\\b[\\s\\S]*?\\/?&gt;`, 'gi'), '');

  // Second pass covers shallow nesting / leftover open tags after the first cut.
  return stripOnce(stripOnce(value))
    .replace(/[^\S\n]{2,}/g, ' ')
    .replace(/[^\S\n]+$/gm, '')
    .replace(/^[^\S\n]+/gm, '');
}

/**
 * Show names exactly as typed (`& < > " ' é` …).
 * React text nodes escape once for the DOM — do **not** pre-encode entities here
 * (that double-escapes and shows `&lt;` / `&amp;` on screen).
 * One-pass decode fixes legacy stored `&amp;` / `&lt;` so the list matches Dashboard.
 * Unsafe tags (`<script>…</script>`) are stripped; unicode / Arabic stay.
 * Never feed this into `dangerouslySetInnerHTML`.
 */
export function listDisplayText(value: unknown): string {
  return stripUnsafeMarkup(
    String(value ?? '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&quot;/gi, '"'),
  );
}
