/**
 * Directory list filtering for Customers / Companies / Suppliers / Sources & Brokers.
 * Dedupes by party id so search/filter/sort never invents duplicate rows.
 * Sheet-imported parties (person + customer/traveler roles) appear on Customers.
 */

import { partyCustomerOwes } from '@/lib/customer-owes';

export type DirectoryPage =
  | 'People & Families'
  | 'Companies'
  | 'Suppliers'
  | 'Sources & Brokers';

export type DirectorySort = 'name' | 'name-desc' | 'owed-desc' | 'owed-asc';

type Party = {
  id: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  kind?: string | null;
  roles?: string[] | null;
  details?: Record<string, any> | null;
};

type Booking = {
  id?: string;
  customer_id?: string | null;
  customer_balance?: number | null;
  sale?: number | null;
  paid?: number | null;
};

export function isDirectoryPage(page: string): page is DirectoryPage {
  return (
    page === 'People & Families' ||
    page === 'Companies' ||
    page === 'Suppliers' ||
    page === 'Sources & Brokers'
  );
}

export function directoryPageTitle(page: DirectoryPage): string {
  if (page === 'Companies') return 'Companies';
  if (page === 'Suppliers') return 'Suppliers';
  if (page === 'Sources & Brokers') return 'Sources & brokers';
  return 'Customers';
}

export function directoryPageSubtitle(page: DirectoryPage): string {
  void page;
  return '';
}

/** Role / kind filter chips per screen (Plan). Companies stay Add-only (no noisy pills). */
export function directoryFilterOptions(page: DirectoryPage): string[] {
  if (page === 'Suppliers') return ['All', 'airline', 'property', 'rental', 'supplier'];
  if (page === 'Sources & Brokers') return ['All', 'seller', 'broker', 'source', 'partner'];
  if (page === 'Companies') return ['All'];
  return ['All', 'Customers', 'Travelers', 'Sellers'];
}

export function directoryFilterLabel(value: string): string {
  return (
    (
      {
        airline: 'Airlines',
        property: 'Hotels',
        rental: 'Car rentals',
        supplier: 'Supplier role',
        Customers: 'Customers',
        Travelers: 'Travelers',
        Sellers: 'Sellers',
        All: 'All',
      } as Record<string, string>
    )[value] || value
  );
}

function matchesPage(page: DirectoryPage, p: Party): boolean {
  const roles = Array.isArray(p.roles) ? p.roles : [];
  const kind = String(p.kind || '');
  if (page === 'Companies') return kind === 'company';
  if (page === 'Suppliers')
    return (
      kind === 'supplier' ||
      roles.some((r) => ['supplier', 'airline', 'property', 'rental'].includes(r))
    );
  if (page === 'Sources & Brokers')
    return (
      kind === 'partner' ||
      roles.some((r) => ['seller', 'broker', 'source', 'partner'].includes(r))
    );
  // Customers: people, families, orgs, partners — includes sheet-imported persons.
  return ['person', 'company', 'family', 'partner'].includes(kind);
}

function matchesRoleFilter(page: DirectoryPage, filter: string, p: Party): boolean {
  if (filter === 'All') return true;
  const roles = Array.isArray(p.roles) ? p.roles : [];
  const kind = String(p.kind || '');
  if (page === 'People & Families') {
    if (filter === 'Customers') return roles.includes('customer');
    if (filter === 'Travelers') return roles.includes('traveler');
    if (filter === 'Sellers') return roles.includes('seller');
  }
  return kind === filter || roles.includes(filter);
}

function matchesSearch(p: Party, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const aliases = Array.isArray(p.details?.search_aliases) ? p.details!.search_aliases! : [];
  return [p.name, p.email, p.phone, ...aliases]
    .map((x) => String(x || '').toLowerCase())
    .join(' ')
    .includes(q);
}

/** Stable unique roles for badges (no duplicate chips). */
export function directoryRoleLabels(roles: string[] | null | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const role of roles ?? []) {
    const key = String(role || '').trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

export function filterDirectoryParties<T extends Party = Party>(
  page: DirectoryPage,
  parties: readonly T[] | readonly Record<string, any>[],
  options: {
    filter: string;
    query: string;
    sort: DirectorySort | string;
    bookings?: Booking[];
  },
): T[] {
  const seen = new Set<string>();
  const filtered: T[] = [];
  for (const raw of parties) {
    const p = raw as T;
    if (!p?.id || seen.has(String(p.id))) continue;
    if (!matchesPage(page, p)) continue;
    if (!matchesRoleFilter(page, options.filter, p)) continue;
    if (!matchesSearch(p, options.query)) continue;
    seen.add(String(p.id));
    filtered.push(p);
  }
  const sort = options.sort || 'name';
  const bookings = options.bookings ?? [];
  filtered.sort((a, b) => {
    if (sort === 'owed-desc' || sort === 'owed-asc') {
      const ao = partyCustomerOwes(bookings, a.id);
      const bo = partyCustomerOwes(bookings, b.id);
      const av = ao.owed_cents == null ? -1 : ao.owed_cents;
      const bv = bo.owed_cents == null ? -1 : bo.owed_cents;
      return sort === 'owed-desc' ? bv - av : av - bv;
    }
    const an = String(a.name || '');
    const bn = String(b.name || '');
    return sort === 'name-desc' ? bn.localeCompare(an) : an.localeCompare(bn);
  });
  return filtered;
}

export function directoryEmptyMessage(page: DirectoryPage, filter: string, query: string): string {
  if (query.trim()) return 'No records match this search.';
  if (filter !== 'All') return 'No records in this filter. Try All, or add a new record.';
  if (page === 'Companies') return 'No companies yet.';
  if (page === 'Suppliers') return 'No suppliers yet. Use Add supplier for airlines, hotels, or rentals.';
  if (page === 'Sources & Brokers')
    return 'No sources or brokers yet. Use Add source / broker for awards and points suppliers.';
  return 'No customers yet. Sheet imports and Add person both appear here.';
}
