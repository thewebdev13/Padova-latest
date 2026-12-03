/**
 * Plan: booking More / detail holds documents (itineraries, screenshots, PDFs).
 * v1 stores link metadata on operational_entry (no binary upload; never invent files).
 * Hide = remove-from-view (append flag); never erase history.
 */

export const BOOKING_DOCUMENT_KINDS = ['itinerary', 'screenshot', 'pdf', 'other'] as const;
export type BookingDocumentKind = (typeof BOOKING_DOCUMENT_KINDS)[number];

export type BookingDocumentLink = {
  id: string;
  label: string;
  kind: BookingDocumentKind;
  url?: string;
  note?: string;
  added_on: string;
  hidden?: boolean;
  hidden_at?: string;
  hidden_reason?: string;
};

type OpLike = Record<string, unknown> | null | undefined;

function asList(raw: unknown): BookingDocumentLink[] {
  if (!Array.isArray(raw)) return [];
  const out: BookingDocumentLink[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const id = String(r.id || '').trim();
    const label = String(r.label || '').trim();
    const kind = String(r.kind || '').trim() as BookingDocumentKind;
    const added_on = String(r.added_on || '').trim();
    if (!id || !label) continue;
    if (!(BOOKING_DOCUMENT_KINDS as readonly string[]).includes(kind)) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(added_on)) continue;
    const url = String(r.url || '').trim();
    const note = String(r.note || '').trim();
    out.push({
      id,
      label: label.slice(0, 200),
      kind,
      ...(url ? { url: url.slice(0, 2000) } : {}),
      ...(note ? { note: note.slice(0, 2000) } : {}),
      added_on,
      ...(r.hidden ? { hidden: true } : {}),
      ...(r.hidden_at ? { hidden_at: String(r.hidden_at) } : {}),
      ...(r.hidden_reason ? { hidden_reason: String(r.hidden_reason).slice(0, 2000) } : {}),
    });
  }
  return out;
}

export function bookingDocumentLinks(op: OpLike): BookingDocumentLink[] {
  if (!op || typeof op !== 'object') return [];
  return asList((op as Record<string, unknown>).document_links);
}

export function visibleBookingDocuments(op: OpLike): BookingDocumentLink[] {
  return bookingDocumentLinks(op).filter((d) => !d.hidden);
}

export function hiddenBookingDocuments(op: OpLike): BookingDocumentLink[] {
  return bookingDocumentLinks(op).filter((d) => d.hidden);
}

export function bookingDocumentKindLabel(kind: string): string {
  if (kind === 'itinerary') return 'Itinerary';
  if (kind === 'screenshot') return 'Screenshot';
  if (kind === 'pdf') return 'PDF';
  if (kind === 'other') return 'Other';
  return kind;
}

/**
 * Plan More: optional document link on New Booking (link metadata only — no binary).
 * Returns null when blank (never invent a document).
 */
export function normalizeEntryDocumentDraft(input: {
  label?: string | null;
  kind?: string | null;
  url?: string | null;
  note?: string | null;
  added_on?: string | null;
}): {
  label: string;
  kind: BookingDocumentKind;
  url?: string;
  note?: string;
  added_on: string;
} | null {
  const label = String(input.label || '').trim();
  const url = String(input.url || '').trim();
  const note = String(input.note || '').trim();
  if (!label && !url && !note) return null;
  if (!label) throw new Error('Document label is required when adding a link');
  const kindRaw = String(input.kind || 'other').trim().toLowerCase();
  const kind = (BOOKING_DOCUMENT_KINDS as readonly string[]).includes(kindRaw)
    ? (kindRaw as BookingDocumentKind)
    : 'other';
  const added_on = String(input.added_on || '').trim();
  if (added_on && !/^\d{4}-\d{2}-\d{2}$/.test(added_on))
    throw new Error('Document date must be YYYY-MM-DD');
  return {
    label: label.slice(0, 200),
    kind,
    ...(url ? { url: url.slice(0, 2000) } : {}),
    ...(note ? { note: note.slice(0, 2000) } : {}),
    added_on: added_on || new Date().toISOString().slice(0, 10),
  };
}

/** True when More should open because a document draft field is started. */
export function entryDocumentDraftStarted(input: {
  document_label?: string | null;
  document_url?: string | null;
  document_note?: string | null;
}): boolean {
  return Boolean(
    String(input.document_label || '').trim() ||
      String(input.document_url || '').trim() ||
      String(input.document_note || '').trim(),
  );
}

export function appendBookingDocument(
  op: OpLike,
  doc: {
    id: string;
    label: string;
    kind: BookingDocumentKind;
    url?: string;
    note?: string;
    added_on: string;
  },
): Record<string, unknown> {
  const base =
    op && typeof op === 'object' && (op as Record<string, unknown>).version === 1
      ? { ...(op as Record<string, unknown>) }
      : { version: 1 as const, sale_known: true };
  const existing = bookingDocumentLinks(base);
  if (existing.some((d) => d.id === doc.id))
    throw new Error('Document link id already exists on this booking');
  const next: BookingDocumentLink = {
    id: doc.id,
    label: doc.label.trim().slice(0, 200),
    kind: doc.kind,
    added_on: doc.added_on,
    ...(doc.url?.trim() ? { url: doc.url.trim().slice(0, 2000) } : {}),
    ...(doc.note?.trim() ? { note: doc.note.trim().slice(0, 2000) } : {}),
  };
  if (!next.label) throw new Error('Document label is required');
  return { ...base, document_links: [...existing, next] };
}

export function hideBookingDocument(
  op: OpLike,
  documentId: string,
  input: { hidden_at: string; reason: string },
): Record<string, unknown> {
  const base =
    op && typeof op === 'object' && (op as Record<string, unknown>).version === 1
      ? { ...(op as Record<string, unknown>) }
      : { version: 1 as const, sale_known: true };
  const existing = bookingDocumentLinks(base);
  const idx = existing.findIndex((d) => d.id === documentId);
  if (idx < 0) throw new Error('Document link not found on this booking');
  if (existing[idx].hidden) throw new Error('Document link is already hidden');
  const reason = input.reason.trim();
  if (!reason) throw new Error('Hide reason is required');
  const next = existing.map((d, i) =>
    i === idx
      ? {
          ...d,
          hidden: true,
          hidden_at: input.hidden_at,
          hidden_reason: reason.slice(0, 2000),
        }
      : d,
  );
  return { ...base, document_links: next };
}

/** Shown on Mark sent. Drafts stay drafts — this screen does not send. */
export const DOCUMENT_SEND_BLOCKED = 'Sending is not connected. Draft only.';

export const ITINERARY_DRAFT_STATUS = 'Draft' as const;

export type BookingStoredFile = {
  id: string;
  filename: string;
  mime_type: string;
  byte_length: number;
  sha256: string;
  storage_key: string;
  added_on: string;
  added_at: string;
  added_by: string;
  added_by_name?: string;
};

export type ItineraryDraft = {
  id: string;
  status: typeof ITINERARY_DRAFT_STATUS;
  prepared_at: string;
  prepared_by: string;
  prepared_by_name?: string;
  travelers: string[];
  travel_start: string | null;
  travel_end: string | null;
  supplier: string | null;
  confirmations: string[];
  summary: string;
};

function operationalBase(op: OpLike): Record<string, unknown> {
  return op && typeof op === 'object' && (op as Record<string, unknown>).version === 1
    ? { ...(op as Record<string, unknown>) }
    : { version: 1 as const, sale_known: true };
}

function textList(raw: unknown, max: number): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    const text = String(item || '').trim();
    if (!text) continue;
    out.push(text.slice(0, 200));
    if (out.length >= max) break;
  }
  return out;
}

/** Files already stored for this booking. Bytes stay in restricted storage, not in this list. */
export function bookingStoredFiles(op: OpLike): BookingStoredFile[] {
  if (!op || typeof op !== 'object') return [];
  const raw = (op as Record<string, unknown>).document_files;
  if (!Array.isArray(raw)) return [];
  const out: BookingStoredFile[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const id = String(r.id || '').trim();
    const filename = String(r.filename || '').trim();
    const added_at = String(r.added_at || '').trim();
    const added_on = String(r.added_on || '').trim();
    const storage_key = String(r.storage_key || '').trim();
    if (!id || !filename || !added_at || !/^\d{4}-\d{2}-\d{2}$/.test(added_on)) continue;
    if (!storage_key.startsWith('booking-files/')) continue;
    out.push({
      id,
      filename: filename.slice(0, 180),
      mime_type: String(r.mime_type || 'application/octet-stream').slice(0, 120),
      byte_length: Number(r.byte_length) || 0,
      sha256: String(r.sha256 || '').slice(0, 64),
      storage_key: storage_key.slice(0, 240),
      added_on,
      added_at,
      added_by: String(r.added_by || '').slice(0, 80),
      ...(String(r.added_by_name || '').trim()
        ? { added_by_name: String(r.added_by_name).trim().slice(0, 200) }
        : {}),
    });
  }
  return out;
}

export function appendBookingFile(
  op: OpLike,
  file: BookingStoredFile,
): Record<string, unknown> {
  const base = operationalBase(op);
  const existing = bookingStoredFiles(base);
  if (existing.some((row) => row.id === file.id))
    throw new Error('File already attached on this booking');
  if (!file.filename.trim()) throw new Error('File name is required');
  if (!file.storage_key.startsWith('booking-files/'))
    throw new Error('File is not in booking storage');
  const next: BookingStoredFile = {
    id: file.id,
    filename: file.filename.trim().slice(0, 180),
    mime_type: file.mime_type.slice(0, 120),
    byte_length: file.byte_length,
    sha256: file.sha256,
    storage_key: file.storage_key,
    added_on: file.added_on,
    added_at: file.added_at,
    added_by: file.added_by,
    ...(file.added_by_name?.trim()
      ? { added_by_name: file.added_by_name.trim().slice(0, 200) }
      : {}),
  };
  return { ...base, document_files: [...existing, next] };
}

export function bookingItineraryDrafts(op: OpLike): ItineraryDraft[] {
  if (!op || typeof op !== 'object') return [];
  const raw = (op as Record<string, unknown>).itinerary_drafts;
  if (!Array.isArray(raw)) return [];
  const out: ItineraryDraft[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const id = String(r.id || '').trim();
    const prepared_at = String(r.prepared_at || '').trim();
    if (!id || !prepared_at) continue;
    const start = String(r.travel_start || '').trim();
    const end = String(r.travel_end || '').trim();
    const supplier = String(r.supplier || '').trim();
    out.push({
      id,
      status: ITINERARY_DRAFT_STATUS,
      prepared_at,
      prepared_by: String(r.prepared_by || '').slice(0, 80),
      ...(String(r.prepared_by_name || '').trim()
        ? { prepared_by_name: String(r.prepared_by_name).trim().slice(0, 200) }
        : {}),
      travelers: textList(r.travelers, 50),
      travel_start: /^\d{4}-\d{2}-\d{2}$/.test(start) ? start : null,
      travel_end: /^\d{4}-\d{2}-\d{2}$/.test(end) ? end : null,
      supplier: supplier ? supplier.slice(0, 200) : null,
      confirmations: textList(r.confirmations, 50),
      summary: String(r.summary || '').trim().slice(0, 500),
    });
  }
  return out;
}

/** Snapshot travelers, dates, supplier, and confirmations. Status is always Draft. */
export function buildItineraryDraft(input: {
  id: string;
  prepared_at: string;
  prepared_by: string;
  prepared_by_name?: string;
  travelers: string[];
  travel_start: string | null;
  travel_end: string | null;
  supplier: string | null;
  confirmations: string[];
  summary?: string;
}): ItineraryDraft {
  const start = String(input.travel_start || '').trim();
  const end = String(input.travel_end || '').trim();
  const supplier = String(input.supplier || '').trim();
  return {
    id: input.id,
    status: ITINERARY_DRAFT_STATUS,
    prepared_at: input.prepared_at,
    prepared_by: input.prepared_by,
    ...(input.prepared_by_name?.trim()
      ? { prepared_by_name: input.prepared_by_name.trim().slice(0, 200) }
      : {}),
    travelers: textList(input.travelers, 50),
    travel_start: /^\d{4}-\d{2}-\d{2}$/.test(start) ? start : null,
    travel_end: /^\d{4}-\d{2}-\d{2}$/.test(end) ? end : null,
    supplier: supplier ? supplier.slice(0, 200) : null,
    confirmations: textList(input.confirmations, 50),
    summary: String(input.summary || '').trim().slice(0, 500),
  };
}

/** Append a draft. Earlier drafts stay. Never stamps a sent time. */
export function appendItineraryDraft(op: OpLike, draft: ItineraryDraft): Record<string, unknown> {
  const base = operationalBase(op);
  const existing = bookingItineraryDrafts(base);
  if (existing.some((row) => row.id === draft.id))
    throw new Error('Itinerary draft already exists on this booking');
  const next = buildItineraryDraft(draft);
  return { ...base, itinerary_drafts: [...existing, next] };
}

/**
 * Mark sent does not record a send. The returned row has no sent time.
 * Callers must not persist a sent timestamp from this result.
 */
export function markDocumentSentRefused<T extends { status?: string; sent_at?: string | null }>(
  record: T,
): T & { sent_at: null } {
  return { ...record, sent_at: null };
}
