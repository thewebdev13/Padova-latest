/**
 * PDF Feedback 1 #12e — company duplicate merge + Also known as display.
 * Canonical keep record; aliases from merged names; no orphaned FKs (remap in merge_party).
 */

export const EL_AL_CANONICAL_NAME = 'EL AL Israel Airlines (LY)';

/** Alias display names from client SAMPLE (page 16) — not including the canonical. */
export const EL_AL_ALIAS_NAMES = ['El Al', 'EL AL Israel Airlines'] as const;

/** Exact names that fold into the El Al canonical company. */
export const EL_AL_MERGE_NAMES = [
  EL_AL_CANONICAL_NAME,
  ...EL_AL_ALIAS_NAMES,
] as const;

export type CompanyMergeCandidate = {
  id: string;
  name?: string | null;
  kind?: string | null;
  archived_at?: string | null;
  details?: Record<string, unknown> | null;
};

export type CompanyMergeDryRun = {
  canonical_name: string;
  keep: CompanyMergeCandidate | null;
  merges: CompanyMergeCandidate[];
  missing_names: string[];
  alias_names: string[];
  badge: string | null;
  also_known_as: string | null;
  ready: boolean;
  message: string;
};

function normalizeCompanyName(name: string | null | undefined): string {
  return String(name || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/** Aliases stored on party.details for directory search + Also known as. */
export function companySearchAliases(
  details: Record<string, unknown> | null | undefined,
): string[] {
  const raw = details?.search_aliases ?? details?.aliases;
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const label = String(item || '').trim();
    if (!label) continue;
    const key = normalizeCompanyName(label);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out;
}

export function companyAlsoKnownAsLabel(aliases: Iterable<string>): string | null {
  const labels = [...aliases].map((s) => String(s || '').trim()).filter(Boolean);
  if (!labels.length) return null;
  return `Also known as: ${labels.join(' · ')}`;
}

/** Badge intent from SAMPLE: "3 records merged into 1". */
export function companyMergedBadgeLabel(mergeHistoryLength: number): string | null {
  const prior = Math.max(0, Math.trunc(Number(mergeHistoryLength) || 0));
  if (prior < 1) return null;
  const total = prior + 1;
  return `${total} records merged into 1`;
}

export function companyMergeHistoryLength(
  details: Record<string, unknown> | null | undefined,
): number {
  const history = details?.merge_history;
  return Array.isArray(history) ? history.length : 0;
}

/** Prefer keep = canonical name when present; else first match by listed order. */
export function pickCompanyMergeKeep(
  candidates: CompanyMergeCandidate[],
  canonicalName: string,
): CompanyMergeCandidate | null {
  const live = candidates.filter((p) => !p.archived_at);
  if (!live.length) return null;
  const want = normalizeCompanyName(canonicalName);
  return live.find((p) => normalizeCompanyName(p.name) === want) ?? live[0];
}

/**
 * Dry-run for folding named company duplicates into one canonical record.
 * Does not write. Callers execute via merge_party (company kind) after review.
 */
export function dryRunCompanyNameMerge(input: {
  parties: CompanyMergeCandidate[];
  names: readonly string[];
  canonical_name: string;
}): CompanyMergeDryRun {
  const canonical_name = String(input.canonical_name || '').trim();
  const wanted = input.names.map((n) => String(n || '').trim()).filter(Boolean);
  const wantedKeys = new Set(wanted.map(normalizeCompanyName));
  const matches = input.parties.filter((p) => {
    if (String(p.kind || '') !== 'company') return false;
    if (p.archived_at) return false;
    return wantedKeys.has(normalizeCompanyName(p.name));
  });
  const foundKeys = new Set(matches.map((p) => normalizeCompanyName(p.name)));
  const missing_names = wanted.filter((n) => !foundKeys.has(normalizeCompanyName(n)));
  const keep = pickCompanyMergeKeep(matches, canonical_name);
  const merges = keep ? matches.filter((p) => p.id !== keep.id) : [];
  const alias_names = [
    ...new Set(
      [...merges.map((p) => String(p.name || '').trim()), ...EL_AL_ALIAS_NAMES.map(String)].filter(
        (n) => n && normalizeCompanyName(n) !== normalizeCompanyName(canonical_name),
      ),
    ),
  ];
  const totalRecords = (keep ? 1 : 0) + merges.length;
  const badge =
    totalRecords >= 2 ? companyMergedBadgeLabel(Math.max(0, totalRecords - 1)) : null;
  const also_known_as = companyAlsoKnownAsLabel(alias_names);
  if (!canonical_name) {
    return {
      canonical_name,
      keep: null,
      merges: [],
      missing_names: wanted,
      alias_names: [],
      badge: null,
      also_known_as: null,
      ready: false,
      message: 'Canonical company name is required.',
    };
  }
  if (!keep) {
    return {
      canonical_name,
      keep: null,
      merges: [],
      missing_names,
      alias_names: [],
      badge: null,
      also_known_as: null,
      ready: false,
      message: `No live company matches for ${canonical_name}.`,
    };
  }
  if (!merges.length && missing_names.length) {
    return {
      canonical_name,
      keep,
      merges: [],
      missing_names,
      alias_names,
      badge: null,
      also_known_as,
      ready: false,
      message: `Only ${keep.name} found. Missing: ${missing_names.join(' · ')}.`,
    };
  }
  if (!merges.length) {
    return {
      canonical_name,
      keep,
      merges: [],
      missing_names,
      alias_names: companySearchAliases(keep.details).length
        ? companySearchAliases(keep.details)
        : alias_names,
      badge: companyMergedBadgeLabel(companyMergeHistoryLength(keep.details)),
      also_known_as:
        companyAlsoKnownAsLabel(companySearchAliases(keep.details)) || also_known_as,
      ready: false,
      message: `Already one company: ${keep.name}.`,
    };
  }
  return {
    canonical_name,
    keep,
    merges,
    missing_names,
    alias_names,
    badge,
    also_known_as,
    ready: true,
    message: `Merge ${merges.length + 1} companies into “${canonical_name}” (keep ${keep.id.slice(0, 8)}). Aliases: ${alias_names.join(' · ') || 'none'}.`,
  };
}

export function dryRunElAlCompanyMerge(parties: CompanyMergeCandidate[]): CompanyMergeDryRun {
  return dryRunCompanyNameMerge({
    parties,
    names: EL_AL_MERGE_NAMES,
    canonical_name: EL_AL_CANONICAL_NAME,
  });
}

/** Merge alias list onto keep details (deduped; never invents blank aliases). */
export function withCompanyMergeAliases(
  details: Record<string, unknown> | null | undefined,
  aliasNames: Iterable<string>,
  mergeMeta?: {
    merged_id: string;
    merged_name: string;
    command_id?: string;
    date?: string;
    reason?: string;
    actor?: string;
  },
): Record<string, unknown> {
  const base = { ...(details ?? {}) };
  const aliases = companySearchAliases(base);
  const seen = new Set(aliases.map(normalizeCompanyName));
  for (const name of aliasNames) {
    const label = String(name || '').trim();
    if (!label) continue;
    const key = normalizeCompanyName(label);
    if (seen.has(key)) continue;
    seen.add(key);
    aliases.push(label);
  }
  const history = Array.isArray(base.merge_history) ? [...(base.merge_history as unknown[])] : [];
  if (mergeMeta?.merged_id) {
    history.push({
      merged_id: mergeMeta.merged_id,
      merged_name: mergeMeta.merged_name,
      command_id: mergeMeta.command_id,
      date: mergeMeta.date,
      reason: mergeMeta.reason,
      actor: mergeMeta.actor,
    });
  }
  return {
    ...base,
    search_aliases: aliases,
    merge_history: history,
  };
}
