/**
 * Prompt 3/9 — Unresolved register (work queue, no posting).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  bookingHasNoSalePosted,
  bookingHasNoSupplierObligationPosted,
  buildUnresolvedRegister,
  paymentIsUnallocatedReceipt,
  unresolvedCombinedBadgeTotal,
  unresolvedDefaultRows,
  unresolvedDefaultSectionCountSum,
  unresolvedQuarantineCount,
  unresolvedRowHref,
  UNRESOLVED_PAGE_COPY,
  UNRESOLVED_QUARANTINE_HINT,
} from '../src/lib/unresolved-register';
import { SIDEBAR_DAILY_PAGES } from '../src/lib/sidebar-nav';
import { workspacePageToSlug, workspaceSlugToPage } from '../src/lib/workspace-routes';

test('sections count separately; booking in two sections appears in both', () => {
  const register = buildUnresolvedRegister({
    bookings: [
      {
        id: 'b-both',
        code: 'PDV-1',
        customer: 'Ada',
        sale: null,
        itinerary: { sale_known: false, cost_status: 'Pending' },
        funding_cost: null,
        supplier_cost_incomplete: true,
      },
      {
        id: 'b-sale-only',
        code: 'PDV-2',
        sale: null,
        funding_cost: 5000,
        supplier_cost_incomplete: false,
        itinerary: { sale_known: false, cost_status: 'Known' },
      },
    ],
    payments: [],
    tasks: [],
    sourceReviews: [],
    sourceReviewCount: 0,
  });

  assert.equal(register.counts.no_sale, 2);
  assert.equal(register.counts.no_obligation, 1);
  assert.equal(register.counts.sale_unlinked, 0);
  assert.equal(register.counts.unallocated_receipt, 0);
  assert.equal(register.counts.open_tasks, 0);
  assert.equal(register.counts.legacy_review, 0);

  const saleIds = register.sections
    .find((s) => s.id === 'no_sale')!
    .rows.map((r) => r.booking_id);
  const oblIds = register.sections
    .find((s) => s.id === 'no_obligation')!
    .rows.map((r) => r.booking_id);
  assert.ok(saleIds.includes('b-both'));
  assert.ok(oblIds.includes('b-both'));
  assert.ok(saleIds.includes('b-sale-only'));
  assert.ok(!oblIds.includes('b-sale-only'));

  // Overlap means sum of section counts > unique bookings — never one badge.
  assert.equal(unresolvedDefaultSectionCountSum(register), 3);
  assert.equal(unresolvedCombinedBadgeTotal(register), null);
});

test('quarantine is not in the default list total', () => {
  const register = buildUnresolvedRegister({
    bookings: [
      {
        id: 'b1',
        code: 'PDV-9',
        sale: null,
        funding_cost: 100,
        supplier_cost_incomplete: false,
        itinerary: { sale_known: false },
      },
    ],
    tasks: [{ id: 't1', title: 'Call customer', status: 'Open' }],
    payments: [
      {
        id: 'p1',
        party: 'Ada',
        direction: 'customer',
        current_amount: 10000,
        allocated: 2500,
        commission_allocated: 0,
        reference: 'Zelle',
      },
    ],
    sourceReviews: [
      { id: 'r1', title: 'Migration flag A', category: 'migration', status: 'open' },
      { id: 'r2', title: 'Migration flag B', category: 'findings', status: 'open' },
    ],
    sourceReviewCount: 947,
  });

  assert.equal(register.counts.legacy_review, 947);
  assert.equal(unresolvedQuarantineCount(register), 947);
  const defaultRows = unresolvedDefaultRows(register);
  assert.equal(defaultRows.every((r) => r.section !== 'legacy_review'), true);
  assert.equal(
    defaultRows.length,
    register.counts.no_sale +
      register.counts.no_obligation +
      register.counts.sale_unlinked +
      register.counts.unallocated_receipt +
      register.counts.open_tasks,
  );
  assert.ok(defaultRows.length < 947);
  assert.equal(unresolvedCombinedBadgeTotal(register), null);

  const legacy = register.sections.find((s) => s.id === 'legacy_review')!;
  assert.equal(legacy.inDefaultList, false);
  assert.equal(legacy.quarantined, true);
  assert.match(legacy.rows[0].detail || '', /old migration flags/i);
  assert.equal(legacy.rows[0].target.kind, 'none');
});

test('unallocated is remainder / allocate — never “refund this”', () => {
  assert.equal(
    paymentIsUnallocatedReceipt({
      direction: 'customer',
      current_amount: 5000,
      allocated: 1000,
      commission_allocated: 0,
    }),
    true,
  );
  const register = buildUnresolvedRegister({
    payments: [
      {
        id: 'pay-1',
        party: 'Bea',
        direction: 'customer',
        current_amount: 5000,
        allocated: 1000,
        commission_allocated: 0,
        reference: 'Check 12',
      },
    ],
  });
  const row = register.sections.find((s) => s.id === 'unallocated_receipt')!.rows[0];
  assert.equal(row.amount_cents, 4000);
  assert.match(row.detail || '', /Remainder left/i);
  assert.match(row.detail || '', /not automatic refund/i);
  assert.doesNotMatch(row.title, /refund this/i);
  assert.doesNotMatch(row.detail || '', /refund this/i);
  assert.equal(row.target.kind, 'payment');
  assert.equal(unresolvedRowHref(row), '/w/payments#payment=pay-1');
});

test('opening a row is a deep-link only — helpers never post', () => {
  const src = readFileSync(join(process.cwd(), 'src/lib/unresolved-register.ts'), 'utf8');
  // Work queue may say “allocate when ready” in copy — must not call money APIs.
  assert.doesNotMatch(src, /postPayment|\/api\/commands|insert\(|db\.query/);
  assert.match(src, /UNRESOLVED_PAGE_COPY/);
  assert.equal(
    UNRESOLVED_PAGE_COPY.includes('does not create money'),
    true,
  );
  assert.equal(UNRESOLVED_QUARANTINE_HINT.includes('old migration flags'), true);

  const bookingHref = unresolvedRowHref({
    target: { kind: 'booking', booking_id: 'abc', tab: 'payments' },
  });
  assert.equal(bookingHref, '/w/transactions#booking=abc');

  assert.equal(bookingHasNoSalePosted({ sale: 100, itinerary: { sale_known: true } }), false);
  assert.equal(bookingHasNoSalePosted({ sale: null }), true);
  assert.equal(
    bookingHasNoSupplierObligationPosted({
      funding_cost: 2000,
      supplier_cost_incomplete: false,
      itinerary: { cost_status: 'Known' },
    }),
    false,
  );
  assert.equal(
    bookingHasNoSupplierObligationPosted({
      funding_cost: null,
      supplier_cost_incomplete: true,
    }),
    true,
  );
});

test('Unresolved stays on To-do path (route + To-do CTA; not Daily sidebar)', () => {
  assert.ok(!(SIDEBAR_DAILY_PAGES as readonly string[]).includes('Unresolved'));
  assert.ok(SIDEBAR_DAILY_PAGES.includes('To-do'));
  assert.equal(workspacePageToSlug('Unresolved'), 'unresolved');
  assert.equal(workspaceSlugToPage('unresolved'), 'Unresolved');

  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(ws, /page === 'Unresolved'/);
  assert.match(ws, /data-open-unresolved/);
  assert.match(ws, /go\('Unresolved'\)/);
  assert.match(ws, /data-back-to-todo/);
  assert.match(ws, /data-unresolved-register/);
  assert.match(ws, /data-legacy-quarantine/);
  assert.match(ws, /UNRESOLVED_PAGE_COPY/);
  // Counts live on filter pills only — no duplicate strip under the toolbar.
  assert.doesNotMatch(ws, /unresolved-section-counts/);
  // Default list pill must not carry a summed count of every section.
  assert.match(ws, /label: 'Default list'/);
  assert.match(ws, /count: undefined/);
  // Row open is navigation only.
  assert.match(ws, /Navigation only — never posts/);
});
