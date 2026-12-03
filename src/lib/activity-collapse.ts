/**
 * Activity feed helpers: collapse bulk identical import/attach events so history stays usable.
 * Raw audit is never deleted — this is display grouping only.
 */

export type AuditLike = {
  id?: string | null;
  kind?: string | null;
  summary?: string | null;
  created_at?: string | null;
  actor_name?: string | null;
  actor?: string | null;
  source_label?: string | null;
  source_channel?: string | null;
  record_id?: string | null;
};

export type CollapsedAuditRow<T extends AuditLike = AuditLike> =
  | { type: 'single'; event: T }
  | {
      type: 'group';
      kind: string;
      count: number;
      events: T[];
      latest: T;
      label: string;
    };

/** Sheet attach / import noise that floods Activity after PRIMARY/PM runs. */
export function isBulkImportAuditKind(kind: string | null | undefined): boolean {
  const k = String(kind || '')
    .trim()
    .toLowerCase();
  if (!k) return false;
  if (k === 'attach_historical_source') return true;
  if (k.includes('accounting_sheet')) return true;
  if (k.startsWith('import_')) return true;
  if (k.includes('historical_source')) return true;
  if (k === 'post_sheet_batch' || k === 'sheet_import') return true;
  return false;
}

export function bulkImportKindLabel(kind: string | null | undefined): string {
  const k = String(kind || '').trim();
  if (k === 'attach_historical_source') return 'sheet evidence attaches';
  return k.replaceAll('_', ' ') || 'import events';
}

/**
 * Collapse consecutive same-kind bulk import events into one expandable group.
 * Non-bulk events stay as singles. Order preserved (newest-first feeds work).
 */
export function collapseAuditEvents<T extends AuditLike>(
  events: T[],
  options?: { collapseBulk?: boolean },
): CollapsedAuditRow<T>[] {
  const collapseBulk = options?.collapseBulk !== false;
  if (!collapseBulk) return events.map((event) => ({ type: 'single' as const, event }));

  const out: CollapsedAuditRow<T>[] = [];
  let i = 0;
  while (i < events.length) {
    const event = events[i]!;
    const kind = String(event.kind || '');
    if (!isBulkImportAuditKind(kind)) {
      out.push({ type: 'single', event });
      i += 1;
      continue;
    }
    const group: T[] = [event];
    let j = i + 1;
    while (j < events.length && String(events[j]!.kind || '') === kind) {
      group.push(events[j]!);
      j += 1;
    }
    if (group.length === 1) {
      out.push({ type: 'single', event });
    } else {
      out.push({
        type: 'group',
        kind,
        count: group.length,
        events: group,
        latest: group[0]!,
        label: `${group.length}× ${bulkImportKindLabel(kind)}`,
      });
    }
    i = j;
  }
  return out;
}

/** Flatten collapsed rows for paging (each group counts as one row). */
export function collapsedAuditFlatCount(rows: CollapsedAuditRow[]): number {
  return rows.length;
}
