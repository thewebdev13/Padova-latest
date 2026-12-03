# Prompt 3/6 — App-wide spacing + list chrome flatten

**At:** 2026-11-30  
**Production:** LOCKED  
**Payments rules:** 06/08 unchanged (MCI still one receipt + allocations; no Paid auto-post)  
**Skeleton/pager:** preserved (ListSkeleton / ListPager / ListEmpty)  
**Deploy:** local ready; QA → Prompt 6

## Approach

Reuse Prompt 2 flat hierarchy: **heading + filters on page plane → one list/panel surface**. Prefer CSS; light `list-shell` wraps where screens were still bare fragments.

## Matrix

| Screen | Nested-box fixed | Spacing OK | Notes |
|--------|------------------|------------|-------|
| Bookings | **Y** | **Y** | Primary + More filters no longer bordered cards; list card shadow gone; toolbar flat |
| Customers | **Y** | **Y** | Already list-shell; directory-list shadow removed |
| Companies | **Y** | **Y** | Same directory chrome |
| Suppliers | **Y** | **Y** | Same |
| Sources | **Y** | **Y** | Same |
| Payments | **Y** | **Y** | Receipts card shadow off; activity `details` flat sibling |
| Money came in | **Y** | **Y** | Dropped inner `list-block`; allocate table = one inner surface in form card |
| Credits | **Y** | **Y** | In-card toolbar flattened; asset cards no shadow stack |
| To-do | **Y** | **Y** | Wrapped in `list-shell` + `list-block`; filters on plane |
| Calendar | **Y** | **Y** | `list-shell` + flat `calendar-controls`; calendar card no shadow |
| Refunds | **Y** | **Y** | Finance list card shadow off |
| Expected commissions | **Y** | **Y** | Sample toolbar border-bottom removed (tabs remain the divider) |
| Users | **Y** | **Y** | Wrapped in `list-shell` |
| Settings | **Y** | **Y** | `list-shell settings-page`; stacked cards spaced, no shadow |
| Activity | **Y** | **Y** | `list-shell` + search on plane |
| Partnerships | **Y** | **Y** | Heading/filters flat; metrics = one strip; views = pill track; table one panel |
| Accounting | **Y** | **Y** | `list-shell`; month snapshot = one strip (not 3 metric cards) |

## Empty states

`.list-empty` no longer draws a dashed nested panel; inside cards it stays calm text only.

## Files

- `src/app/globals.css` — bookings/finance/directory/accounting/MCI/list-shell/empty
- `src/components/partnerships/workspace.module.css` — heading/views/filters/metrics/table
- `src/app/workspace.tsx` — list-shell wraps: To-do, Calendar, Accounting, Activity, Users, Settings
- `src/components/money-came-in.tsx` — remove redundant list-block around allocate table

## Checklist

- [x] No mock blue / Inter / cream retheme
- [x] Skeleton + pager not regressed
- [x] Financial MCI / payments chrome rules kept
- [x] Prompt 10 list patterns preserved
- [x] Local ready for Prompt 6 deploy

## READY FOR PROMPT 4
