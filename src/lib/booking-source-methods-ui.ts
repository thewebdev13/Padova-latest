/**
 * PDF Feedback 1 #2 — Booked through list cleanup.
 * Main ways on top, websites grouped underneath; merge spelling duplicates;
 * hide QA test junk. Does not delete DB rows (safe for referenced history).
 */

export type BookingSourceMethodRow = {
  id: string;
  name: string;
  products?: string[] | null;
  award?: boolean | null;
};

export type BookedThroughOption = {
  value: string;
  label: string;
  group: 'MAIN WAYS' | 'WEBSITES';
  /** Prefer this id when merging aliases. */
  canonical?: boolean;
  keywords?: string[];
  detail?: string;
};

/** Virtual how-booked-only values (no booking_source_methods row required). */
export const HOW_BOOKED_VIRTUAL_PREFIX = '__how__:';

export function howBookedVirtualValue(how: string): string {
  return `${HOW_BOOKED_VIRTUAL_PREFIX}${how}`;
}

export function parseHowBookedVirtual(value: string): string | null {
  if (!value.startsWith(HOW_BOOKED_VIRTUAL_PREFIX)) return null;
  return value.slice(HOW_BOOKED_VIRTUAL_PREFIX.length);
}

/** Main ways shown first (PDF SAMPLE). */
export const BOOKED_THROUGH_MAIN_WAY_NAMES = [
  'Capital One Travel',
  'Amex Travel / Business Platinum',
  'Award Booking',
  'Points (Padova-owned)',
  'Direct Airline',
  'Sruly / GDS',
  'Hotel with commission',
  'Outside seller',
  'Hotel at program rate (FHR)',
  'Voucher / credit',
] as const;

/** Aliases → preferred display spelling (merge duplicates). */
export const BOOKED_THROUGH_ALIAS_CANONICAL: Record<string, string> = {
  'cheapflightsfares.com': 'cheapflightfares.com',
  'cheapflightfares.com': 'cheapflightfares.com',
  'expertosenvuelo.com': 'expertosemvuelo.com',
  'expertosenvuelos.com': 'expertosemvuelo.com',
  'expertosemvuelo.com': 'expertosemvuelo.com',
  'skippedlagged.com': 'skiplagged.com',
  'skiplagged.com': 'skiplagged.com',
};

/** Hide from New booking picker (test / junk). */
export const BOOKED_THROUGH_HIDDEN_NAMES = [/^qa\s*ux\s*booking\s*method/i];

function norm(name: string): string {
  return String(name || '')
    .trim()
    .toLowerCase();
}

export function isHiddenBookingSourceMethod(name: string): boolean {
  const n = norm(name);
  if (!n) return true;
  return BOOKED_THROUGH_HIDDEN_NAMES.some((re) => re.test(n));
}

export function canonicalBookingSourceName(name: string): string {
  const n = norm(name);
  return BOOKED_THROUGH_ALIAS_CANONICAL[n] ?? String(name || '').trim();
}

function isMainWayName(name: string): boolean {
  const n = norm(name);
  return BOOKED_THROUGH_MAIN_WAY_NAMES.some((m) => norm(m) === n) ||
    /capital\s*one/.test(n) ||
    /amex|business\s*platinum/.test(n) ||
    /^gds$/.test(n) ||
    /sruly\s*\/\s*gds/.test(n) ||
    /direct\s*airline/.test(n) ||
    /award\s*booking/.test(n) ||
    /points\s*\(padova/.test(n) ||
    /hotel\s*with\s*commission/.test(n) ||
    /outside\s*seller/.test(n) ||
    /\bfhr\b|program\s*rate/.test(n) ||
    /^voucher/.test(n);
}

function looksLikeWebsite(name: string): boolean {
  const n = norm(name);
  if (isMainWayName(n)) return false;
  return (
    /\.(com|net|org|io|co)\b/.test(n) ||
    /expedia|kiwi|priceline|kayak|skiplagged|booking\.com|hotels\.com|orbitz|travelocity/.test(
      n,
    )
  );
}

/**
 * Build grouped Booked through options for SearchableSelect.
 * - Main ways first (DB + virtual how-booked rows when missing)
 * - Websites under WEBSITES
 * - Duplicate spellings collapsed to one option (keeps preferred id)
 * - QA UX test entry omitted unless currently selected
 */
export function buildBookedThroughOptions(input: {
  methods: BookingSourceMethodRow[];
  product?: string | null;
  selectedId?: string | null;
  selectedHowBooked?: string | null;
}): {
  options: BookedThroughOption[];
  websiteCount: number;
} {
  const product = String(input.product || '').trim();
  const selectedId = String(input.selectedId || '').trim();
  const selectedHow = String(input.selectedHowBooked || '').trim();

  const byCanon = new Map<string, BookingSourceMethodRow>();
  for (const m of input.methods) {
    const name = String(m.name || '').trim();
    if (!name) continue;
    if (isHiddenBookingSourceMethod(name) && m.id !== selectedId) continue;
    if (
      product &&
      Array.isArray(m.products) &&
      m.products.length &&
      !m.products.includes(product) &&
      m.id !== selectedId
    ) {
      continue;
    }
    if (/^(Other|Custom|Other \/ Custom)$/i.test(name) && m.id !== selectedId) continue;

    const canon = canonicalBookingSourceName(name);
    const key = norm(canon);
    const existing = byCanon.get(key);
    if (!existing) {
      byCanon.set(key, { ...m, name: canon === name ? name : preferSpelling(name, canon) });
      continue;
    }
    // Prefer exact preferred spelling id; otherwise keep first / selected.
    if (m.id === selectedId) {
      byCanon.set(key, { ...m, name: existing.name });
      continue;
    }
    if (norm(m.name) === norm(canon) && norm(existing.name) !== norm(canon)) {
      byCanon.set(key, { ...m, name: canon });
    }
  }

  const main: BookedThroughOption[] = [];
  const websites: BookedThroughOption[] = [];
  const seenMainLabels = new Set<string>();

  const pushMain = (opt: BookedThroughOption) => {
    const k = norm(opt.label);
    if (seenMainLabels.has(k) && opt.value !== selectedId && opt.value !== howBookedVirtualValue(selectedHow))
      return;
    seenMainLabels.add(k);
    main.push(opt);
  };

  // Preferred main-way order from SAMPLE + virtual fillers.
  for (const label of BOOKED_THROUGH_MAIN_WAY_NAMES) {
    const hit = [...byCanon.values()].find((m) => norm(m.name) === norm(label) || (
      label === 'Capital One Travel' && /capital\s*one/.test(norm(m.name))
    ) || (
      label === 'Amex Travel / Business Platinum' && /amex|business\s*platinum/.test(norm(m.name))
    ) || (
      label === 'Award Booking' && /award/.test(norm(m.name))
    ) || (
      // G7: DB rows named "GDS" display as Sruly / GDS (fees/commission path).
      label === 'Sruly / GDS' && /^gds$/.test(norm(m.name))
    ));
    if (hit) {
      const displayLabel = label === 'Sruly / GDS' ? 'Sruly / GDS' : hit.name;
      pushMain({
        value: hit.id,
        label: displayLabel,
        group: 'MAIN WAYS',
        keywords: [hit.name, displayLabel, 'GDS', 'Sruly'],
        canonical: true,
      });
      byCanon.delete(norm(canonicalBookingSourceName(hit.name)));
      continue;
    }
    // Virtual how-booked rows when no DB method (Hotel with commission, etc.).
    if (
      [
        'Points (Padova-owned)',
        'Hotel with commission',
        'Outside seller',
        'Hotel at program rate (FHR)',
        'Voucher / credit',
        'Sruly / GDS',
      ].includes(label)
    ) {
      pushMain({
        value: howBookedVirtualValue(
          label === 'Sruly / GDS' ? 'Cash / GDS' : label === 'Points (Padova-owned)' ? 'Points (Padova-owned)' : label,
        ),
        label,
        group: 'MAIN WAYS',
        keywords: label === 'Sruly / GDS' ? [label, 'GDS', 'Sruly'] : [label],
      });
    }
  }

  // Remaining DB rows.
  for (const m of [...byCanon.values()].sort((a, b) => a.name.localeCompare(b.name))) {
    const opt: BookedThroughOption = {
      value: m.id,
      label: m.name,
      group: isMainWayName(m.name) || !looksLikeWebsite(m.name) ? 'MAIN WAYS' : 'WEBSITES',
      keywords: [m.name, canonicalBookingSourceName(m.name)],
    };
    if (opt.group === 'MAIN WAYS') pushMain(opt);
    else websites.push(opt);
  }

  // If how-booked is a virtual main way and not represented, keep it selected.
  if (selectedHow && !selectedId) {
    const virtual = howBookedVirtualValue(selectedHow);
    if (!main.some((o) => o.value === virtual) && isMainWayName(selectedHow)) {
      pushMain({ value: virtual, label: selectedHow, group: 'MAIN WAYS' });
    }
  }

  return {
    options: [...main, ...websites],
    websiteCount: websites.length,
  };
}

function preferSpelling(raw: string, canon: string): string {
  // Keep human casing of preferred canon when alias table has lowercase keys.
  if (norm(raw) === norm(canon)) return raw;
  return canon;
}

/** Resolve select value → { sourceMethodId, howBooked }. */
export function resolveBookedThroughSelection(
  value: string,
  methods: BookingSourceMethodRow[],
): { source_method_id: string; how_booked: string } {
  const how = parseHowBookedVirtual(value);
  if (how) return { source_method_id: '', how_booked: how };
  const method = methods.find((m) => m.id === value);
  return {
    source_method_id: value || '',
    how_booked: method ? inferHowBookedLabel(method.name) : '',
  };
}

function inferHowBookedLabel(name: string): string {
  const n = norm(name);
  if (/capital\s*one/.test(n)) return 'Capital One';
  if (/award|points\s*\(padova/.test(n)) return 'Points (Padova-owned)';
  if (/outside\s*seller/.test(n)) return 'Outside seller';
  if (/hotel\s*with\s*commission/.test(n)) return 'Hotel with commission';
  if (/\bfhr\b|program\s*rate/.test(n)) return 'Hotel at program rate (FHR)';
  if (/voucher/.test(n)) return 'Voucher / credit';
  if (/sruly|^\s*gds$|direct\s*airline|direct\s*hotel|cash/.test(n)) return 'Cash / GDS';
  if (/amex|business\s*platinum/.test(n)) return 'Cash / GDS';
  if (looksLikeWebsite(name)) return 'Cash / GDS';
  return 'Other';
}

/** Current control value for Booked through (method id or virtual how). */
export function bookedThroughControlValue(input: {
  source_method_id?: string | null;
  how_booked?: string | null;
}): string {
  const id = String(input.source_method_id || '').trim();
  if (id) return id;
  const how = String(input.how_booked || '').trim();
  if (
    how &&
    [
      'Points (Padova-owned)',
      'Hotel with commission',
      'Outside seller',
      'Hotel at program rate (FHR)',
      'Voucher / credit',
    ].includes(how)
  ) {
    return howBookedVirtualValue(how);
  }
  return '';
}
