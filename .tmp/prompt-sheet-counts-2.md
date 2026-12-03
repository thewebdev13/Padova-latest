# Prompt 2/3 — Overview KPIs: Non-zero / Zero / Priced

**At:** 2026-11-30  
**Production:** LOCKED  
**Depends on:** Prompt 1/3 (`sheet_sale_nonzero` / `sheet_sale_zero` from coverage)

## What Owner sees (All time / This year)

Overview KPI cards (Padova green icons, flat single-border cards, equal `min-height`):

| Card | Value | Source |
|------|-------|--------|
| Sales | $1,053,111.00 | `represented_sale_cents` (unchanged) |
| **Priced entries** | **783** | `bookings.current` (= sheet represented rows) |
| **Non-zero entries** | **772** | `sheet_sale_nonzero` |
| **Zero-value entries** | **11** | `sheet_sale_zero` |

Consistency check: **772 + 11 = 783**.

Under the balance strip, calm note (not a nested card):

`Sheet coverage · 783 priced · 772 non-zero · 11 zero · includes Needs dates drafts`

## Screenshot notes (All time)

- Overview row no longer ends with a lonely 5+2 hole: Non-zero + Zero sit beside Priced entries.
- Count cards have **no** amber Incomplete pill (honesty stays on Sales / profit / cost).
- Soft-green icon chips (`#e7f2ed` / `#184d43`); white panel; hairline `#d8e2dc` border; no box-in-box.
- Month / week / today: Non-zero / Zero / Priced-relabel **hidden** (Bookings label returns); never show 772/11 as month counts.

## Design choices

- Relabeled **Bookings → Priced entries** only while sheet-primary (All time / Year).
- Grid prefers 4 columns when sheet count cards are present (evener rows).
- Values rendered from analytics fields — **not** hardcoded `772` / `11` in JSX.

## Files

- `src/components/dashboard-analytics.tsx` — KPI cards + coverage strip
- `tests/dashboard-analytics.test.ts` — label / no-hardcode checks

## Checklist

- [x] Non-zero 772 / Zero 11 / Priced 783 (772+11=783)
- [x] Sales sum unchanged
- [x] Month hides sheet count KPIs
- [x] Padova green; no nested cards
- [x] Incomplete not on 772/11 cards
- [x] No Production deploy

## READY FOR PROMPT 3
