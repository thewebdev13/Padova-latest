/**
 * Prompt 3/7 — daily Excel ops vs Advanced More by role.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  SIDEBAR_ADVANCED_PAGES,
  SIDEBAR_DAILY_PAGES,
  buildSidebarNavModel,
  sidebarNavTier,
  sidebarPageIsActive,
  sidebarPageLabel,
  type SidebarNavTier,
} from '../src/lib/sidebar-nav';
import { EMPLOYEE_PERMISSIONS, OWNER_PERMISSIONS } from '../src/lib/permissions';

const fullCaps = {
  canAssets: true,
  canCommissions: true,
  canRefunds: true,
  canPay: true,
  finance: true,
  canTotalProfit: true,
  viewPartnerships: true,
  manageUsers: true,
};

const editorCaps = {
  canAssets: true,
  canCommissions: false,
  canRefunds: true,
  canPay: true,
  finance: false,
  canTotalProfit: false,
  viewPartnerships: false,
  manageUsers: false,
};

test('daily list matches Excel ops; advanced includes Users/Activity/Settings', () => {
  assert.deepEqual([...SIDEBAR_DAILY_PAGES], [
    'Dashboard',
    'Bookings',
    'People & Families',
    'Payments',
    'Credits & points',
    'Refunds',
    'Calendar',
    'To-do',
  ]);
  assert.ok(!(SIDEBAR_DAILY_PAGES as readonly string[]).includes('Unresolved'));
  assert.ok(SIDEBAR_ADVANCED_PAGES.includes('Companies'));
  assert.ok(SIDEBAR_ADVANCED_PAGES.includes('Users & Permissions'));
  assert.ok(SIDEBAR_ADVANCED_PAGES.includes('Activity'));
  assert.ok(SIDEBAR_ADVANCED_PAGES.includes('Settings'));
  assert.equal(sidebarPageLabel('People & Families'), 'Customers');
});

test('tier map: OWNER=Super Admin; elevated EMPLOYEE=Admin; ops EMPLOYEE=Editor', () => {
  assert.equal(sidebarNavTier({ id: '1', name: 'O', role: 'OWNER', permissions: [] }), 'super_admin');
  assert.equal(
    sidebarNavTier({
      id: '2',
      name: 'A',
      role: 'EMPLOYEE',
      permissions: ['manage_users', ...EMPLOYEE_PERMISSIONS],
    }),
    'admin',
  );
  assert.equal(
    sidebarNavTier({
      id: '3',
      name: 'E',
      role: 'EMPLOYEE',
      permissions: [...EMPLOYEE_PERMISSIONS],
    }),
    'editor',
  );
});

test('Editor: daily only, no More; Admin: More collapsed; Super Admin: More open', () => {
  const editor = buildSidebarNavModel(
    { id: 'e', name: 'Ed', role: 'EMPLOYEE', permissions: [...EMPLOYEE_PERMISSIONS] },
    editorCaps,
  );
  assert.equal(editor.tier, 'editor');
  assert.equal(editor.showMore, false);
  assert.ok(editor.daily.includes('Bookings'));
  assert.ok(editor.daily.includes('Payments'));
  assert.equal(editor.advanced.length, 0);

  const admin = buildSidebarNavModel(
    {
      id: 'a',
      name: 'Ad',
      role: 'EMPLOYEE',
      permissions: ['manage_settings', 'view_accounting', ...EMPLOYEE_PERMISSIONS],
    },
    { ...fullCaps, manageUsers: false },
  );
  assert.equal(admin.tier, 'admin');
  assert.equal(admin.showMore, true);
  assert.equal(admin.moreDefaultOpen, false);
  assert.ok(admin.advanced.includes('Accounting'));
  assert.ok(admin.advanced.includes('Settings'));
  assert.ok(!admin.advanced.includes('Users & Permissions'));

  const owner = buildSidebarNavModel(
    { id: 'o', name: 'Ow', role: 'OWNER', permissions: [...OWNER_PERMISSIONS] },
    fullCaps,
  );
  assert.equal(owner.tier, 'super_admin');
  assert.equal(owner.showMore, true);
  assert.equal(owner.moreDefaultOpen, true);
  assert.ok(owner.advanced.includes('Users & Permissions'));
  assert.ok(owner.advanced.includes('Trade desk'));
});

test('Bookings stays active on New booking; Payments covers Match + Money came in', () => {
  assert.equal(sidebarPageIsActive('Bookings', 'New booking'), true);
  assert.equal(sidebarPageIsActive('Bookings', 'Bookings'), true);
  assert.equal(sidebarPageIsActive('Bookings', 'Payments'), false);
  assert.equal(sidebarPageIsActive('Payments', 'Payments', { moneyCameInMode: true }), true);
  assert.equal(sidebarPageIsActive('Payments', 'Payments', { moneyCameInMode: false }), true);
  assert.equal(sidebarPageIsActive('Payments', 'Match'), true);
  assert.equal(sidebarPageIsActive('To-do', 'To-do'), true);
  assert.equal(sidebarPageIsActive('To-do', 'Unresolved'), true);
  assert.equal(sidebarPageIsActive('Unresolved', 'Unresolved'), true);
});

test('workspace wires daily/More; removes bottom Users/Activity/Settings dupes', () => {
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(ws, /buildSidebarNavModel/);
  assert.match(ws, /nav-label">DAILY/);
  assert.match(ws, /sidebar-more-toggle/);
  assert.match(ws, /MORE/);
  assert.match(ws, /sidebarPageIsActive/);
  // Bottom strip no longer duplicates Users / Activity / Settings.
  assert.doesNotMatch(
    ws,
    /sidebar-bottom[\s\S]{0,400}Users & Permissions[\s\S]{0,400}Activity[\s\S]{0,200}Settings/,
  );
  assert.match(ws, /Users & Permissions', UserCog\]/);
  assert.match(css, /\.sidebar-more-toggle/);
});

test('tier labels for proof screenshots', () => {
  const labels: Record<SidebarNavTier, string> = {
    super_admin: 'Super Admin',
    admin: 'Admin',
    editor: 'Editor',
  };
  for (const [tier, label] of Object.entries(labels)) {
    const model = buildSidebarNavModel(
      tier === 'super_admin'
        ? { id: '1', name: 'O', role: 'OWNER', permissions: [] }
        : {
            id: '2',
            name: 'X',
            role: 'EMPLOYEE',
            permissions:
              tier === 'admin'
                ? ['manage_users', ...EMPLOYEE_PERMISSIONS]
                : [...EMPLOYEE_PERMISSIONS],
          },
      tier === 'editor' ? editorCaps : fullCaps,
    );
    assert.equal(model.tierLabel, label);
  }
});
