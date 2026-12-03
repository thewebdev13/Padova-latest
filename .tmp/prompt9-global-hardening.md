# Prompt 9/10 — Cross-app hardening pass

**Date:** 30 November 2026  
**Production:** LOCKED  
**Sale totals:** unchanged (783 / 105311100¢)

## Sidebar matrix

| Page | Load UX | Pager (12) | Duplicates | Stale after create/edit |
|------|---------|------------|------------|-------------------------|
| Dashboard | OK (`ListBootLoading` boot) | n/a (preview caps) | OK | n/a |
| Bookings | OK (skeleton + list-enter; voucher sales enter) | OK | OK | OK (`refresh` after command/modal) |
| Customers | OK (skeleton when busy/empty + list-enter) | OK | OK (`directory-list` id dedupe) | OK |
| Companies | OK | OK | OK | OK |
| Suppliers | OK | OK | OK | OK |
| Sources & Brokers | OK | OK | OK | OK |
| Partnerships | OK (skeleton + list-enter on queue) | OK | OK | OK (`load` after save) |
| Payments | OK (skeleton; receipts primary) | OK | OK (stable `payment.id` keys) | OK (MCI `refresh`; allocate/correct) |
| Money came in | OK | booking pager OK | OK | OK → receipts list |
| Credits & points | OK (skeleton; no inline trades clutter) | OK | OK | OK |
| Trade desk | OK (skeleton) | OK | OK | OK |
| Expected commissions | OK (ListEnter / ListEmpty) | OK | OK | OK |
| Refunds | OK (skeleton) | OK | OK | OK |
| Calendar | OK (month skeleton) | n/a | OK (endpoint dedupe Prompt 5) | n/a |
| To-do | OK (skeleton + list-enter) | OK | OK | OK |
| Accounting | OK (list-enter) | OK | OK | n/a (reports) |
| Users & Permissions | OK (skeleton + Strict ignore) | OK | OK | OK (`load` after post) |
| Activity | OK (list-enter; bulk collapse) | OK | OK (group keys) | n/a |
| Settings | OK (list-enter + pager) | OK | OK | OK |

**Legend:** Load UX = Prompt 2 skeleton / list-enter / boot — never blank white “Loading…”. Stale = list reflects post-`refresh`/`load` after mutate.

## Removals / hides (documented)

| Control | Action | Why |
|---------|--------|-----|
| To-do **Needs attention / Team tasks / Operational views** ghost toolbar | **Removed** | Audit clutter; category FilterPills + sidebar To-do cover the same work |
| Payments **Cash, card and bank activity** stacked equal to receipts | **Collapsed** into closed `<details>` under primary receipts | Dual stacks felt like a second ledger; receipts remain the day-to-day list |
| Credits **Trades to complete** inline card | **Removed** from Credits | Lives only on Trade desk (single home) |
| Credits ↔ Travel Assets ghost cross-links | **Removed** | Trade desk CTA kept; Travel Assets already hidden from sidebar |
| Dead `directoryType` state | **Removed** | Type dropdown already gone (Prompt 3); leftover state noise |
| Follow-up / operational views page size 20 | **Aligned** to `DEFAULT_LIST_PAGE_SIZE` (12) | Prompt 2 chrome consistency |

## Duplicates / Strict Mode

- Directory parties already dedupe by id (`directory-list.ts`).
- React Strict Mode may double-call initial `/api/state` / `/api/users`; state **replaces** (no append). Added `ignore` cleanup on workspace boot refresh + Users load so unmounted setState/error is skipped.
- `refreshInFlight` still serializes overlapping refreshes after commands.

## Stale cache (Customers / Bookings / Payments / Credits)

- Modal `onSubmit` → `command` → `await refresh()` → list from hydrated `s`.
- MCI save → `command('payment')` → `await refresh()` → exit mode.
- `perform` / allocate / correct → `refresh`.
- Partnerships / Users keep their own `load()` after mutate.

## Tests / typecheck

- `directory-list` · `list-pager` · `operational-followup-search` · `dashboard-todo` · `booking-list` → **33/33 pass**
- Touched files typecheck clean (`workspace`, commissions, operational-views, user-admin, partnerships)

## Files touched

- `src/app/workspace.tsx`
- `src/components/operational-views.tsx`
- `src/components/commissions-page.tsx`
- `src/components/user-administration.tsx`
- `src/components/partnerships/workspace.tsx`
- `docs/BUILD_STATE.md`
- `.tmp/prompt9-global-hardening.md`

---

READY FOR PROMPT 10
