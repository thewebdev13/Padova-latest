/**
 * Directory guard for owner-approved name labels.
 * A shared card, phone, surname, or invoice-only name is not one customer.
 * This module never posts a receipt and never merges party ids.
 * The table is the named cases only — not a customer dump.
 */

export type WeakMergeEvidence =
  'shared_card' | 'shared_phone' | 'shared_surname' | 'invoice_only_name';

export type NameLookup = {
  query: string;
  originalLabel: string;
  /** Set only when this exact label is an owner-approved alias of one canonical. */
  canonical: string | null;
  status: 'approved' | 'keep_separate';
  headline: string;
  reason: string;
  /** Other account labels that must remain their own people. */
  staysSeparate: string[];
  /** Historical spellings of this canonical. Empty when nothing was approved. */
  historyLabels: string[];
  note: string | null;
  /** True only for an approved pair whose typed label is not already the canonical. */
  canCombine: boolean;
};

export type NameCombineResult = {
  ok: boolean;
  reason: string;
  canonical: string | null;
  originalLabel: string;
  paymentsLinked: false;
  partiesMerged: false;
};

type AliasRow = {
  original: string;
  canonical: string;
  note?: string;
  staysSeparate?: readonly string[];
};

const STEFANSKY_ACCOUNTS = [
  'Shmuel Stefansky',
  'Chaim Stefansky',
  'Menachem Stefansky',
  'Stefansky / Pinter',
] as const;

const STEFANSKY_NOTE =
  'Shmuel Stefansky, Chaim Stefansky, Menachem Stefansky, and Stefansky / Pinter stay separate. Pinter is not the payer on every Stefansky trip.';

const LONELY_NOTE =
  'Travelers and payers on Lonely Cat bookings stay separate people. This combines the account label only.';

const APPROVED_ALIASES: readonly AliasRow[] = [
  { original: 'shraga amit', canonical: 'Shraga Amit' },
  { original: 'shraga amit united', canonical: 'Shraga Amit' },
  { original: 'shraga amitt', canonical: 'Shraga Amit' },
  { original: 'shraga', canonical: 'Shraga Amit' },
  { original: 'shraga amit change', canonical: 'Shraga Amit' },
  { original: 'shraga change fee', canonical: 'Shraga Amit' },
  { original: 'shraga amit cancel feel', canonical: 'Shraga Amit' },
  { original: 'shraga amit change fee', canonical: 'Shraga Amit' },
  { original: 'shraga cancel', canonical: 'Shraga Amit' },
  { original: 'Shraga', canonical: 'Shraga Amit' },
  { original: 'lonely cat john chen', canonical: 'Lonely Cat', note: LONELY_NOTE },
  { original: 'lonely cat', canonical: 'Lonely Cat', note: LONELY_NOTE },
  { original: 'LONLEY CAT', canonical: 'Lonely Cat', note: LONELY_NOTE },
  { original: 'lonley CAT', canonical: 'Lonely Cat', note: LONELY_NOTE },
  { original: 'lonley cat', canonical: 'Lonely Cat', note: LONELY_NOTE },
  { original: 'lonely', canonical: 'Lonely Cat', note: LONELY_NOTE },
  { original: 'lonely canceled', canonical: 'Lonely Cat', note: LONELY_NOTE },
  { original: 'lonley', canonical: 'Lonely Cat', note: LONELY_NOTE },
  { original: 'lonley cat overpayment', canonical: 'Lonely Cat', note: LONELY_NOTE },
  { original: 'Lonley', canonical: 'Lonely Cat', note: LONELY_NOTE },
  {
    original: 'shmuel stefansky',
    canonical: 'Shmuel Stefansky',
    note: STEFANSKY_NOTE,
    staysSeparate: ['Chaim Stefansky', 'Menachem Stefansky', 'Stefansky / Pinter', 'Dovi Pinter'],
  },
  {
    original: 'shmuel stefansky seats',
    canonical: 'Shmuel Stefansky',
    note: STEFANSKY_NOTE,
    staysSeparate: ['Chaim Stefansky', 'Menachem Stefansky', 'Stefansky / Pinter', 'Dovi Pinter'],
  },
  {
    original: 'shmuel stefansky sara',
    canonical: 'Shmuel Stefansky',
    note: STEFANSKY_NOTE,
    staysSeparate: ['Chaim Stefansky', 'Menachem Stefansky', 'Stefansky / Pinter', 'Dovi Pinter'],
  },
  {
    original: 'Shmuel stefansky',
    canonical: 'Shmuel Stefansky',
    note: STEFANSKY_NOTE,
    staysSeparate: ['Chaim Stefansky', 'Menachem Stefansky', 'Stefansky / Pinter', 'Dovi Pinter'],
  },
  {
    original: 'stefansky chaim',
    canonical: 'Chaim Stefansky',
    note: STEFANSKY_NOTE,
    staysSeparate: ['Shmuel Stefansky', 'Menachem Stefansky', 'Stefansky / Pinter', 'Dovi Pinter'],
  },
  {
    original: 'Chaim stefansky',
    canonical: 'Chaim Stefansky',
    note: STEFANSKY_NOTE,
    staysSeparate: ['Shmuel Stefansky', 'Menachem Stefansky', 'Stefansky / Pinter', 'Dovi Pinter'],
  },
  {
    original: 'chaim stefansky',
    canonical: 'Chaim Stefansky',
    note: STEFANSKY_NOTE,
    staysSeparate: ['Shmuel Stefansky', 'Menachem Stefansky', 'Stefansky / Pinter', 'Dovi Pinter'],
  },
  {
    original: 'stefansky menachem',
    canonical: 'Menachem Stefansky',
    note: STEFANSKY_NOTE,
    staysSeparate: ['Shmuel Stefansky', 'Chaim Stefansky', 'Stefansky / Pinter', 'Dovi Pinter'],
  },
  {
    original: 'stefansky menachem seat',
    canonical: 'Menachem Stefansky',
    note: STEFANSKY_NOTE,
    staysSeparate: ['Shmuel Stefansky', 'Chaim Stefansky', 'Stefansky / Pinter', 'Dovi Pinter'],
  },
  {
    original: 'pinter stefansky',
    canonical: 'Stefansky / Pinter',
    note: STEFANSKY_NOTE,
    staysSeparate: ['Shmuel Stefansky', 'Chaim Stefansky', 'Menachem Stefansky', 'Dovi Pinter'],
  },
  {
    original: 'stefansky pinter',
    canonical: 'Stefansky / Pinter',
    note: STEFANSKY_NOTE,
    staysSeparate: ['Shmuel Stefansky', 'Chaim Stefansky', 'Menachem Stefansky', 'Dovi Pinter'],
  },
  {
    original: 'Dovi pinter',
    canonical: 'Dovi Pinter',
    note: 'Dovi Pinter stays his own person. Pinter is not the payer on every Stefansky trip.',
    staysSeparate: [...STEFANSKY_ACCOUNTS],
  },
  {
    original: 'Dovi pinter booking fee',
    canonical: 'Dovi Pinter',
    note: 'Dovi Pinter stays his own person. Pinter is not the payer on every Stefansky trip.',
    staysSeparate: [...STEFANSKY_ACCOUNTS],
  },
];

type Guarded =
  | { id: string; display: string; kind: 'person' }
  | { id: string; display: string; kind: 'ambiguous'; reason: string; staysSeparate: string[] };

const INVOICE_REASON =
  'Invoice-only KosherLine / Tessler names are not Stefansky travelers. An invoice-only name cannot confirm a merge.';

const GUARDED_EXACT: Record<string, Guarded> = {
  'natan cohen': {
    id: 'natan-cohen',
    display: 'Natan Cohen',
    kind: 'person',
  },
  'natan vienna guide': {
    id: 'vienna-natan',
    display: 'natan Vienna guide',
    kind: 'person',
  },
  'vienna natan': {
    id: 'vienna-natan',
    display: 'natan Vienna guide',
    kind: 'person',
  },
  'vienna guide natan': {
    id: 'vienna-natan',
    display: 'natan Vienna guide',
    kind: 'person',
  },
  natan: {
    id: 'natan-ambiguous',
    display: 'Natan',
    kind: 'ambiguous',
    reason:
      'Natan alone is not Natan Cohen, and it does not identify the Vienna guide. They stay separate.',
    staysSeparate: ['Natan Cohen', 'natan Vienna guide'],
  },
  'marnie liebman': { id: 'marnie-liebman', display: 'Marnie Liebman', kind: 'person' },
  'yehuda chaim leibman': {
    id: 'yehuda-leibman',
    display: 'Yehuda Chaim Leibman',
    kind: 'person',
  },
  'yehuda cham leibman': {
    id: 'yehuda-leibman',
    display: 'Yehuda Chaim Leibman',
    kind: 'person',
  },
  'yehuda chaim liebman': {
    id: 'yehuda-leibman',
    display: 'Yehuda Chaim Leibman',
    kind: 'person',
  },
  'leibman yc bro': { id: 'leibman-yc-bro', display: 'leibman yc bro', kind: 'person' },
  kosherline: { id: 'kosherline', display: 'KosherLine', kind: 'person' },
  'kosherline inc': { id: 'kosherline', display: 'KosherLine INC', kind: 'person' },
  'kosher line': { id: 'kosherline', display: 'KosherLine', kind: 'person' },
  tessler: { id: 'tessler', display: 'Tessler', kind: 'person' },
  'menachem tessler': { id: 'menachem-tessler', display: 'Menachem Tessler', kind: 'person' },
  'mayer katz': { id: 'mayer-katz', display: 'Mayer Katz', kind: 'person' },
  stefansky: {
    id: 'surname-stefansky',
    display: 'Stefansky',
    kind: 'ambiguous',
    reason: `A shared surname cannot confirm a merge. ${STEFANSKY_NOTE}`,
    staysSeparate: [...STEFANSKY_ACCOUNTS, 'Dovi Pinter'],
  },
  pinter: {
    id: 'surname-pinter',
    display: 'Pinter',
    kind: 'ambiguous',
    reason:
      'A shared surname cannot confirm a merge. Pinter is not the payer on every Stefansky trip. Dovi Pinter and Stefansky / Pinter stay separate.',
    staysSeparate: ['Dovi Pinter', 'Stefansky / Pinter', ...STEFANSKY_ACCOUNTS.slice(0, 3)],
  },
  liebman: {
    id: 'surname-liebman',
    display: 'Liebman',
    kind: 'ambiguous',
    reason:
      'A shared surname cannot confirm a merge. Marnie Liebman and Yehuda Chaim Leibman are related and stay separate.',
    staysSeparate: ['Marnie Liebman', 'Yehuda Chaim Leibman'],
  },
  leibman: {
    id: 'surname-leibman',
    display: 'Leibman',
    kind: 'ambiguous',
    reason:
      'A shared surname cannot confirm a merge. Marnie Liebman and Yehuda Chaim Leibman are related and stay separate.',
    staysSeparate: ['Marnie Liebman', 'Yehuda Chaim Leibman'],
  },
};

const CANONICAL_IDS: Record<string, string> = {
  'Shraga Amit': 'shraga-amit',
  'Lonely Cat': 'lonely-cat',
  'Shmuel Stefansky': 'shmuel-stefansky',
  'Chaim Stefansky': 'chaim-stefansky',
  'Menachem Stefansky': 'menachem-stefansky',
  'Stefansky / Pinter': 'stefansky-pinter',
  'Dovi Pinter': 'dovi-pinter',
};

const INVOICE_IDS = new Set(['kosherline', 'tessler', 'menachem-tessler', 'mayer-katz']);
const STEFANSKY_IDS = new Set([
  'shmuel-stefansky',
  'chaim-stefansky',
  'menachem-stefansky',
  'stefansky-pinter',
  'dovi-pinter',
]);

export function normalizeNameLabel(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/[’‘]/g, "'")
    .replace(/\s*\/\s*/g, ' / ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function approvedRow(label: string): AliasRow | undefined {
  const key = normalizeNameLabel(label);
  return (
    APPROVED_ALIASES.find((row) => normalizeNameLabel(row.original) === key) ||
    APPROVED_ALIASES.find((row) => normalizeNameLabel(row.canonical) === key)
  );
}

function historyFor(canonical: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const row of APPROVED_ALIASES) {
    if (row.canonical !== canonical) continue;
    const label = row.original.trim();
    const key = normalizeNameLabel(label);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out;
}

function pairReason(leftId: string, rightId: string): string {
  if (
    (leftId === 'natan-cohen' && rightId === 'vienna-natan') ||
    (leftId === 'vienna-natan' && rightId === 'natan-cohen') ||
    leftId === 'natan-ambiguous' ||
    rightId === 'natan-ambiguous'
  ) {
    return 'Natan Cohen and the Vienna guide Natan stay separate. Natan alone does not combine them.';
  }
  if (
    [
      'marnie-liebman',
      'yehuda-leibman',
      'leibman-yc-bro',
      'surname-liebman',
      'surname-leibman',
    ].includes(leftId) &&
    [
      'marnie-liebman',
      'yehuda-leibman',
      'leibman-yc-bro',
      'surname-liebman',
      'surname-leibman',
    ].includes(rightId)
  ) {
    return 'Marnie Liebman and Yehuda Chaim Leibman are related and stay separate. Do not merge them.';
  }
  if (INVOICE_IDS.has(leftId) || INVOICE_IDS.has(rightId)) return INVOICE_REASON;
  if (leftId.startsWith('surname-') || rightId.startsWith('surname-')) {
    return 'A shared surname cannot confirm a merge. These labels stay separate.';
  }
  if (STEFANSKY_IDS.has(leftId) && STEFANSKY_IDS.has(rightId)) return STEFANSKY_NOTE;
  return 'No owner-approved alias. These stay two records.';
}

function keepSeparateLookup(query: string, guarded: Guarded): NameLookup {
  const originalLabel = query.trim();
  if (guarded.kind === 'ambiguous') {
    return {
      query,
      originalLabel,
      canonical: null,
      status: 'keep_separate',
      headline: 'no combine — keep separate',
      reason: guarded.reason,
      staysSeparate: guarded.staysSeparate,
      historyLabels: [],
      note: null,
      canCombine: false,
    };
  }
  let reason = 'No owner-approved alias for this label. It stays its own record.';
  let staysSeparate: string[] = [];
  if (guarded.id === 'natan-cohen') {
    reason = 'Natan Cohen and the Vienna guide Natan stay separate.';
    staysSeparate = ['natan Vienna guide'];
  } else if (guarded.id === 'vienna-natan') {
    reason = 'The Vienna guide Natan is not Natan Cohen. They stay separate.';
    staysSeparate = ['Natan Cohen'];
  } else if (guarded.id === 'marnie-liebman') {
    reason = 'Marnie Liebman and Yehuda Chaim Leibman are related and stay separate.';
    staysSeparate = ['Yehuda Chaim Leibman'];
  } else if (guarded.id === 'yehuda-leibman' || guarded.id === 'leibman-yc-bro') {
    reason = 'Yehuda Chaim Leibman and Marnie Liebman are related and stay separate.';
    staysSeparate = ['Marnie Liebman'];
  } else if (INVOICE_IDS.has(guarded.id)) {
    reason = INVOICE_REASON;
    staysSeparate = [...STEFANSKY_ACCOUNTS];
  }
  return {
    query,
    originalLabel,
    canonical: null,
    status: 'keep_separate',
    headline: 'no combine — keep separate',
    reason,
    staysSeparate,
    historyLabels: [],
    note: null,
    canCombine: false,
  };
}

/** Search a typed label. Approved aliases return one canonical; everything else stays separate. */
export function lookupNameLabel(query: string): NameLookup {
  const originalLabel = query.trim();
  const key = normalizeNameLabel(originalLabel);
  if (!key) {
    return {
      query,
      originalLabel,
      canonical: null,
      status: 'keep_separate',
      headline: 'no combine — keep separate',
      reason: 'Type a label to look up. Nothing was combined.',
      staysSeparate: [],
      historyLabels: [],
      note: null,
      canCombine: false,
    };
  }
  const row = approvedRow(originalLabel);
  if (row) {
    const same = key === normalizeNameLabel(row.canonical);
    return {
      query,
      originalLabel,
      canonical: row.canonical,
      status: 'approved',
      headline: row.canonical,
      reason: row.note ?? 'Owner-approved label. Original spelling stays visible.',
      staysSeparate: [...(row.staysSeparate ?? [])],
      historyLabels: historyFor(row.canonical),
      note: row.note ?? null,
      canCombine: !same,
    };
  }
  const guarded = GUARDED_EXACT[key];
  if (guarded) return keepSeparateLookup(query, guarded);
  return {
    query,
    originalLabel,
    canonical: null,
    status: 'keep_separate',
    headline: 'no combine — keep separate',
    reason: 'No owner-approved alias for this label. It stays its own record.',
    staysSeparate: [],
    historyLabels: [],
    note: null,
    canCombine: false,
  };
}

export function weakEvidenceRefusal(evidence: WeakMergeEvidence): string {
  switch (evidence) {
    case 'shared_card':
      return 'A shared card cannot confirm a merge. Two people can pay on one card.';
    case 'shared_phone':
      return 'A shared phone cannot confirm a merge. A phone number is not one customer.';
    case 'shared_surname':
      return 'A shared surname cannot confirm a merge. The same family name stays separate people.';
    case 'invoice_only_name':
      return INVOICE_REASON;
  }
}

export function weakEvidenceInReason(reason: string | null | undefined): WeakMergeEvidence | null {
  const text = String(reason || '');
  if (/\b(shared card|same card|one card|card on file)\b/i.test(text)) return 'shared_card';
  if (/\b(shared phone|same phone|same number|one phone)\b/i.test(text)) return 'shared_phone';
  if (/\b(shared surname|same surname|same last name|family name only|surname only)\b/i.test(text))
    return 'shared_surname';
  if (/\b(invoice-only|invoice only)\b/i.test(text)) return 'invoice_only_name';
  return null;
}

function resolvedId(label: string): { id: string; kind: 'person' | 'ambiguous' } | null {
  const row = approvedRow(label);
  if (row)
    return {
      id: CANONICAL_IDS[row.canonical] || normalizeNameLabel(row.canonical),
      kind: 'person',
    };
  const guarded = GUARDED_EXACT[normalizeNameLabel(label)];
  if (!guarded) return null;
  return { id: guarded.id, kind: guarded.kind === 'ambiguous' ? 'ambiguous' : 'person' };
}

/**
 * Refuse a party merge that the named rules forbid.
 * Returns null only when this guard has no objection (same approved identity, or two unlisted names
 * whose stated reason is not a card, phone, surname, or invoice-only name).
 */
export function refusalForPartyMerge(
  nameA: string,
  nameB: string,
  reason?: string | null,
): string | null {
  const weak = weakEvidenceInReason(reason);
  if (weak) return weakEvidenceRefusal(weak);
  const left = resolvedId(nameA);
  const right = resolvedId(nameB);
  if (!left && !right) return null;
  if (!left || !right) {
    const known = left || right;
    if (
      known &&
      (STEFANSKY_IDS.has(known.id) || known.id === 'lonely-cat' || known.id === 'shraga-amit')
    ) {
      if (known.id === 'lonely-cat')
        return 'No owner-approved alias. Travelers and payers on Lonely Cat bookings stay separate people.';
      return 'No owner-approved alias. These stay two records.';
    }
    if (known && (INVOICE_IDS.has(known.id) || known.kind === 'ambiguous'))
      return pairReason(known.id, known.id);
    if (
      known &&
      ['natan-cohen', 'vienna-natan', 'marnie-liebman', 'yehuda-leibman'].includes(known.id)
    )
      return pairReason(known.id, 'blocked');
    return 'No owner-approved alias. These stay two records.';
  }
  if (left.id === right.id && left.kind === 'person' && right.kind === 'person') return null;
  return pairReason(left.id, right.id);
}

/** Confirm a combine. Weak evidence always loses. Hosted databases are not written. */
export function proposeNameCombine(input: {
  originalLabel: string;
  typedCanonical: string;
  evidence?: WeakMergeEvidence | 'owner_approved_name' | 'none';
  localSynthetic: boolean;
}): NameCombineResult {
  const originalLabel = input.originalLabel.trim();
  const base = {
    originalLabel,
    paymentsLinked: false as const,
    partiesMerged: false as const,
  };
  if (input.evidence && input.evidence !== 'owner_approved_name' && input.evidence !== 'none') {
    return { ...base, ok: false, canonical: null, reason: weakEvidenceRefusal(input.evidence) };
  }
  const found = lookupNameLabel(originalLabel);
  if (found.status !== 'approved' || !found.canonical || !found.canCombine) {
    return {
      ...base,
      ok: false,
      canonical: found.canonical,
      reason: found.reason || 'no combine — keep separate',
    };
  }
  if (normalizeNameLabel(input.typedCanonical) !== normalizeNameLabel(found.canonical)) {
    return {
      ...base,
      ok: false,
      canonical: found.canonical,
      reason: `Type the canonical name ${found.canonical} to combine. Nothing was combined.`,
    };
  }
  if (!input.localSynthetic) {
    return {
      ...base,
      ok: false,
      canonical: found.canonical,
      reason: 'Production and QA are not written. Combine runs only on local synthetic data.',
    };
  }
  return {
    ...base,
    ok: true,
    canonical: found.canonical,
    reason: `Original label kept beside ${found.canonical}. Payments were not linked.`,
  };
}

/** Local synthetic databases only. Hosted production and QA are refused. */
export function isLocalSyntheticDatabase(
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (env.PADOVA_QA === '1') return false;
  if (env.PADOVA_DATABASE_MODE === 'supabase') return false;
  if (env.DATABASE_URL) return false;
  if (env.PADOVA_QA_PROJECT_REF) return false;
  return true;
}

/** Append a visible historical label. Does not set merged-into and does not touch payments. */
export function annotateNameHistory(
  details: Record<string, unknown> | null | undefined,
  originalLabel: string,
  canonical: string,
): Record<string, unknown> {
  const base =
    details && typeof details === 'object' ? { ...details } : ({} as Record<string, unknown>);
  const aliases = Array.isArray(base.search_aliases) ? base.search_aliases.map(String) : [];
  const key = normalizeNameLabel(originalLabel);
  if (!aliases.some((alias) => normalizeNameLabel(alias) === key))
    aliases.push(originalLabel.trim());
  const history = Array.isArray(base.name_history) ? [...base.name_history] : [];
  history.push({
    label: originalLabel.trim(),
    canonical,
    payments_linked: false,
    parties_merged: false,
  });
  return { ...base, search_aliases: aliases, name_history: history };
}
