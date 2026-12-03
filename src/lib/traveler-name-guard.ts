/**
 * PDF Feedback 1 #6 — guard traveler names before they become pending chips.
 * Odd strings (prices, phone-like, digit soup) need confirmation; never invent people.
 */

/** Client-named junk from Feedback #1 #6 (not SAMPLE mock labels). */
const KNOWN_QA_JUNK_NAMES = new Set(['test newperson', 'test p']);

/** Normalize for equality / junk lists. */
export function travelerNameKey(value: string): string {
  return String(value || '')
    .normalize('NFKC')
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * True when the string looks like a human name (letters, spaces, hyphens, apostrophes).
 * False for money amounts, lone digits, price lists, phone-like digit runs.
 */
export function looksLikePersonName(raw: string): boolean {
  const name = String(raw || '')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim();
  if (!name) return false;

  // Pure money / number tokens: "$189.49", "1", "2", "366", "335.27"
  if (/^\$?\d+([.,]\d{1,2})?$/.test(name)) return false;

  // Digit / price soup with almost no letters: "335.27 337.50 …", "481.91 1"
  if (/^[\d\s$.,]+$/.test(name) && /\d/.test(name)) return false;

  // Phone-like (7+ digits, separators only): "347-234-5839"
  const digitCount = (name.match(/\d/g) || []).length;
  if (digitCount >= 7 && /^[\d\s\-().+/]+$/.test(name)) return false;

  const letterCount = (name.match(/[\p{L}]/gu) || []).length;
  // Mostly digits with almost no letters (prices glued to a short token)
  if (digitCount >= 6 && letterCount <= 2) return false;
  if (digitCount >= 3 && digitCount > letterCount) return false;

  // At least one letter somewhere
  if (letterCount === 0) return false;

  // Absurd length of digits/prices even with a word glued on
  if (digitCount >= 12 && letterCount < 6) return false;

  return true;
}

/** Named QA junk from Feedback #1 testing (exact labels). */
export function isKnownQaJunkTravelerName(raw: string): boolean {
  const key = travelerNameKey(raw);
  if (!key) return false;
  if (KNOWN_QA_JUNK_NAMES.has(key)) return true;
  // Short "test …" throwaways from this cycle (not real customers named Test …)
  if (/^test(\s+[a-z0-9.'-]{1,12})?$/.test(key)) return true;
  // Synthetic QA ops labels from this feedback cycle
  if (/^qa\s+(excelops|p8|tester)/i.test(key)) return true;
  return false;
}

/**
 * Auto-cleanup only for clearly junk labels (money/digits/QA test names).
 * Names that merely fail looksLikePersonName (e.g. “Jin Loong +1 …”) stay for human review
 * even when booking_links = 0.
 */
export function isJunkTravelerCleanupCandidate(raw: string): boolean {
  if (isKnownQaJunkTravelerName(raw)) return true;
  const name = String(raw || '')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim();
  if (!name) return false;
  if (/^\$?\d+([.,]\d{1,2})?$/.test(name)) return true;
  if (/^[\d\s$.,]+$/.test(name) && /\d/.test(name)) return true;
  if (/^[\d\s\-().+]{7,}$/.test(name) && (name.match(/\d/g) || []).length >= 7) return true;
  // Digit/price soup with almost no letters (screenshot long price string)
  const digits = (name.match(/\d/g) || []).length;
  const letters = (name.match(/[\p{L}]/gu) || []).length;
  if (digits >= 8 && letters <= 2) return true;
  return false;
}

/** Weird name with bookings (or ambiguous) → list for human review, do not auto-delete. */
export function isJunkTravelerReviewCandidate(raw: string): boolean {
  if (isJunkTravelerCleanupCandidate(raw)) return true;
  return !looksLikePersonName(raw);
}

export function oddTravelerNameMessage(raw: string): string {
  const label = String(raw || '').trim() || 'This';
  return `"${label}" doesn't look like a name. Add it anyway?`;
}
