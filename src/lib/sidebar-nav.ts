/**
 * Sidebar: daily Excel ops always visible; advanced modules nest/hide by role.
 * Plan backends stay — this only controls nav chrome (do not delete pages).
 *
 * Padova ACL: OWNER | EMPLOYEE + permissions.
 * Prompt labels map: Super Admin = OWNER · Admin = elevated EMPLOYEE · Editor = ops EMPLOYEE.
 */

import { hasPermission, type Actor, type Permission } from '@/lib/permissions';

/** Owner-facing tier names (screenshots / proof). */
export type SidebarNavTier = 'super_admin' | 'admin' | 'editor';

/** Daily Excel ops — always in primary nav for ops roles (still permission-gated). */
export const SIDEBAR_DAILY_PAGES = [
  'Dashboard',
  'Bookings',
  'People & Families', // shown as Customers
  'Payments',
  'Credits & points',
  'Refunds',
  'Calendar',
  'To-do',
  // Unresolved = To-do work queue page (/w/unresolved) — not a Daily nav item
] as const;

/** Advanced / Owner modules — More group or Super Admin list. */
export const SIDEBAR_ADVANCED_PAGES = [
  'Companies',
  'Suppliers',
  'Sources & Brokers',
  'Partnerships',
  'Trade desk',
  'Expected commissions',
  'Accounting',
  'Users & Permissions',
  'Activity',
  'Settings',
] as const;

export type SidebarDailyPage = (typeof SIDEBAR_DAILY_PAGES)[number];
export type SidebarAdvancedPage = (typeof SIDEBAR_ADVANCED_PAGES)[number];
export type SidebarPage = SidebarDailyPage | SidebarAdvancedPage;

const ADVANCED_SET = new Set<string>(SIDEBAR_ADVANCED_PAGES);

export function isSidebarAdvancedPage(page: string): boolean {
  return ADVANCED_SET.has(page);
}

/**
 * Map Padova actor → sidebar tier.
 * Super Admin = OWNER. Admin = EMPLOYEE with users/settings/accounting grant.
 * Editor = remaining staff (daily ops).
 */
export function sidebarNavTier(actor: Actor | null | undefined): SidebarNavTier {
  if (!actor) return 'editor';
  if (actor.role === 'OWNER') return 'super_admin';
  if (
    hasPermission(actor, 'manage_users') ||
    hasPermission(actor, 'manage_settings') ||
    hasPermission(actor, 'view_accounting')
  ) {
    return 'admin';
  }
  return 'editor';
}

export function sidebarNavTierLabel(tier: SidebarNavTier): string {
  if (tier === 'super_admin') return 'Super Admin';
  if (tier === 'admin') return 'Admin';
  return 'Editor';
}

/** Permission gate for a nav page (backends stay; nav may hide). */
export function sidebarPageAllowed(
  page: string,
  caps: {
    canAssets: boolean;
    canCommissions: boolean;
    canRefunds: boolean;
    canPay: boolean;
    finance: boolean;
    canTotalProfit: boolean;
    viewPartnerships: boolean;
    manageUsers: boolean;
  },
): boolean {
  switch (page) {
    case 'Credits & points':
      return caps.canAssets;
    case 'Trade desk':
      return caps.canAssets;
    case 'Expected commissions':
      return caps.canCommissions;
    case 'Refunds':
      return caps.canRefunds;
    case 'Payments':
      return true;
    case 'Accounting':
      return caps.finance || caps.canTotalProfit;
    case 'Partnerships':
      return caps.viewPartnerships;
    case 'Users & Permissions':
      return caps.manageUsers;
    case 'Travel Assets':
    case 'Tasks':
    case 'New booking':
      return false; // not primary sidebar items
    default:
      return true;
  }
}

export type SidebarNavModel = {
  tier: SidebarNavTier;
  tierLabel: string;
  daily: SidebarPage[];
  advanced: SidebarPage[];
  /** Show More group at all (Admin + Super Admin). Editor = daily only. */
  showMore: boolean;
  /** Super Admin: More starts open so all advanced stay one click away. */
  moreDefaultOpen: boolean;
};

export function buildSidebarNavModel(
  actor: Actor | null | undefined,
  caps: Parameters<typeof sidebarPageAllowed>[1],
): SidebarNavModel {
  const tier = sidebarNavTier(actor);
  const daily = SIDEBAR_DAILY_PAGES.filter((p) => sidebarPageAllowed(p, caps)) as SidebarPage[];
  // Editor: hide advanced entirely (backends remain reachable only via deep link / Owner).
  const advanced =
    tier === 'editor'
      ? []
      : (SIDEBAR_ADVANCED_PAGES.filter((p) => sidebarPageAllowed(p, caps)) as SidebarPage[]);
  return {
    tier,
    tierLabel: sidebarNavTierLabel(tier),
    daily,
    advanced,
    showMore: tier !== 'editor' && advanced.length > 0,
    moreDefaultOpen: tier === 'super_admin',
  };
}

/** Display label (Customers, not People & Families). */
export function sidebarPageLabel(page: string): string {
  if (page === 'People & Families') return 'Customers';
  return page;
}

/** Bookings stays active on New booking / Edit revise. Payments covers Match + MCI mode. */
export function sidebarPageIsActive(
  name: string,
  page: string,
  opts?: { bookingRevise?: boolean; moneyCameInMode?: boolean },
): boolean {
  if (name === 'Bookings') {
    return page === 'Bookings' || page === 'New booking' || Boolean(opts?.bookingRevise);
  }
  if (name === 'Payments') {
    // Money came in / Match live on the Payments page actions — no sidebar sub-links.
    return page === 'Payments' || page === 'Match' || Boolean(opts?.moneyCameInMode);
  }
  if (name === 'To-do') {
    // Unresolved register opens from To-do — keep Daily highlight on To-do.
    return page === 'To-do' || page === 'Tasks' || page === 'Unresolved';
  }
  return page === name;
}

/** Caps helper from common workspace flags. */
export function sidebarCapsFromActor(
  actor: Actor,
  flags: {
    canAssets: boolean;
    canCommissions: boolean;
    canRefunds: boolean;
    canPay: boolean;
    finance: boolean;
    canTotalProfit: boolean;
  },
): Parameters<typeof sidebarPageAllowed>[1] {
  return {
    ...flags,
    viewPartnerships: hasPermission(actor, 'view_partnerships' as Permission),
    manageUsers: hasPermission(actor, 'manage_users' as Permission),
  };
}
