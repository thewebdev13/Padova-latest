/**
 * freeText SearchableSelect commit rules — typed text sticks without requiring a list pick.
 * Parent value updates only on blur / Enter / pick (not every keystroke).
 */

export function freeTextCommitValue(
  typed: string,
  options: Array<{ value: string; label: string }> = [],
): string {
  const clean = String(typed || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!clean) return '';
  const found = options.find(
    (option) => option.label.toLocaleLowerCase() === clean.toLocaleLowerCase(),
  );
  return found?.value ?? clean;
}

/** Whether local typing is ahead of the committed parent value (do not wipe the input). */
export function freeTextTypingAhead(localText: string, committedValue: string): boolean {
  return localText.trim() !== String(committedValue || '').trim();
}
