/**
 * Mock booking “Documents and history” tab helpers.
 * History rows from activity + notes; never invent timestamps or amounts.
 */

export type BookingHistorySource = {
  id?: string | null;
  created_at?: string | null;
  summary?: string | null;
  kind?: string | null;
  body?: string | null;
  shared_note?: string | null;
};

export type BookingHistoryRow = {
  id: string;
  created_at: string;
  text: string;
};

/** Visible history text — note body wins; else summary; else kind. */
export function bookingHistoryEventText(a: BookingHistorySource): string {
  const note = String(a.shared_note || a.body || '').trim();
  if (note) return note.slice(0, 240);
  const summary = String(a.summary || '').trim();
  if (summary) return summary.slice(0, 240);
  const kind = String(a.kind || '').trim();
  if (!kind) return 'Event';
  return kind.replaceAll('_', ' ');
}

/**
 * Merge activity + notes into chronological History rows (oldest first).
 * Events without created_at are skipped (Unknown ≠ invent now).
 */
export function bookingHistoryRows(
  activity: ReadonlyArray<BookingHistorySource | null | undefined> | null | undefined,
  notes: ReadonlyArray<BookingHistorySource | null | undefined> | null | undefined,
): BookingHistoryRow[] {
  const rows: BookingHistoryRow[] = [];

  for (const a of Array.isArray(activity) ? activity : []) {
    if (a == null) continue;
    if (String(a.kind || '') === 'note') continue;
    const created_at = String(a.created_at || '').trim();
    if (!created_at) continue;
    const id = String(a.id || '').trim();
    if (!id) continue;
    rows.push({
      id,
      created_at,
      text: bookingHistoryEventText(a),
    });
  }

  for (const n of Array.isArray(notes) ? notes : []) {
    if (n == null) continue;
    const created_at = String(n.created_at || '').trim();
    if (!created_at) continue;
    const id = String(n.id || '').trim();
    if (!id) continue;
    rows.push({
      id: `note:${id}`,
      created_at,
      text: bookingHistoryEventText({ ...n, shared_note: n.body || n.shared_note }),
    });
  }

  return rows.sort(
    (a, b) =>
      String(a.created_at).localeCompare(String(b.created_at)) || a.id.localeCompare(b.id),
  );
}

/** Seed booking_document as mock “+ Attach file” (link first; upload later). */
export function bookingAttachDocumentDefaults(bookingId: string): {
  booking_id: string;
  kind: string;
} {
  return { booking_id: String(bookingId), kind: 'pdf' };
}
