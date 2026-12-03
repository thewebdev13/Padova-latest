# Prompt 4/10 — Finance screens proof

**Date:** 30 November 2026  
**Rules obeyed:** `06-money-came-in.mdc`, `08-payments-perfect.mdc`  
**Money:** No auto-post from Paid / Payed CC / TC / Travel Credit. Receipt ≠ sale. Unknown ≠ $0. Allocate only when left > 0.  
**KPI check:** Local `sheetSaleCoverage.represented_sale_cents` = **105311100** (783 rows) — unchanged (no sheet-sale query edits). Production LOCKED.

## Checklist per screen

| Screen | Skeleton / enter | Pagination | UX / discoverability | Money-safe |
|--------|------------------|------------|----------------------|------------|
| **Payments** | `ListEnter` + `ListEmpty` (no blank tables) | Activity + receipts @ **12** (`DEFAULT_LIST_PAGE_SIZE`) | Primary **Money came in**; secondary **Other payment** (seller/commission — not a second customer path); copy clarifies sheet Paid = evidence | Yes — MCI → `payment` + allocations only |
| **Money came in** | Soft enter on booking table | Open-balance bookings **paginated (12)**; off-page ticks still allocate | Hint when selections span pages; leftover = customer credit | Yes — no sheet auto-post |
| **Credits & points** | Empty CTA + enter on cards/profiles | Assets **12**; Cap1 profiles **12**; expected events **12** | Cap1: sort positive→Incomplete→$0; **Hide $0 profiles** (Incomplete kept); Acquire primary; Trade desk secondary; removed duplicate New trade on this page | Yes — sheet TC / Travel Credit remain evidence until Acquire |
| **Trade desk** | Premium empty + CTAs | Incomplete trades **12** | Empty: New trade + Credits & points | Yes |
| **Expected commissions** | Shell wrapper | Existing `CommissionsPage` pagers @ 12 | Unchanged command paths | Yes |
| **Refunds** | `ListEmpty` + enter | **12** | Denser table; **Actions** menu (Receive / Deny / Pay / Call note / Copy) | Yes — no invented amounts |

## Duplicate paths removed / clarified

- Payments: “Add payment” → **Other payment** (Money came in is the customer receipt path).
- Credits: removed parallel **New trade** button (use Trade desk); Acquire stays primary.

## Tests

- `tests/credit-ledger-cap1-filter.test.ts` — **pass** (hideKnownZeros keeps Incomplete ≠ $0).

## Files

- `src/components/money-came-in.tsx`
- `src/app/workspace.tsx`
- `src/lib/credit-ledger.ts`
- `src/app/globals.css`
- `tests/credit-ledger-cap1-filter.test.ts`
- `docs/BUILD_STATE.md`

READY FOR PROMPT 5
