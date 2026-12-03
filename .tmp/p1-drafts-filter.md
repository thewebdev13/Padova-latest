# Prompt 1/8 — Bookings Drafts → filter chip (proof)

Date: 1 December 2026  
Repo: Padova-latest  
Status: **PASS**

## Required UX

| # | Requirement | Result |
|---|-------------|--------|
| 1 | Delete collapsible Drafts bar above filters (not CSS-hide) | **PASS** — removed `<details className="card section-body intake-drafts">` / `intake-drafts-block` from Bookings header. No `intake-drafts-summary*` chrome. |
| 2 | Filter chip **Drafts (N)** in same row as All / Owed to me / Seller unpaid / Needs review / Total owed | **PASS** — `BOOKING_PRIMARY_FILTERS` = `All · Owed · Seller unpaid · Needs review · Drafts`; chip count = `(s.bookingDrafts ?? []).length` (same N as old bar). Total owed span unchanged beside segs. |
| 3 | Selecting Drafts → only non-live drafts; Continue draft / Intake stay as header actions | **PASS** — `showDraftsFilter` renders draft cards only; heading keeps Continue draft + Intake draft + New booking. |
| 4 | Default All = live; document mix behavior | **PASS** — see Exact behavior below. |
| 5 | Do not break Owed / Needs review counts or Total owed $ | **PASS** — counts still from `bookingListOwedCount` / `bookingListNeedsReviewCount` / `bookingListOwedTotal`; Drafts filter returns `false` for all live rows so it cannot skew those lists. Sheet KPI modules untouched. |

## Exact behavior (All vs Drafts)

- **All (default):** live bookings only (`bookingMatchesPrimaryFilter(…, 'All') → true`). Drafts were **never** mixed into the All table before (they lived in a separate top strip). After this change they still are **not** mixed into All — they appear only when the **Drafts** chip is selected.
- **Drafts:** live table excluded (`bookingMatchesPrimaryFilter(…, 'Drafts') → false`). Main content = draft card grid (+ channel subfilters under the chip row). Not a second ledger; continue/open draft uses existing intake/booking draft open path.
- **Needs dates** remains under More filters (live Missing-dates bookings). Empty copy points staff to the Drafts chip for undated drafts.

## Before / after DOM

### Before (removed)
- `.list-block.intake-drafts-block` above search/filters
- `<details class="… intake-drafts">` with summary **Drafts** + count + “Not live until staff continue”
- Collapsible draft grid above primary filters

### After (present)
- No `intake-drafts-block` / `intake-drafts-summary*` in `workspace.tsx`
- `.booking-list-primary` / `.booking-list-segs` includes button **Drafts (N)**
- When pressed: `.intake-drafts-view` list (not a header strip)
- Subtitle “Not live until staff continue” only when Drafts filter active (heading), not a top bar

## Verify steps (automated + source)

1. Source scan: no Drafts strip markers — **PASS** (13/13 structural checks).
2. Tests: `booking-list.test.ts` + `booking-list-filter-matrix.test.ts` + `workspace-routes.test.ts` — **37/37 PASS** (includes Drafts in primary filters; Drafts never matches live rows; no `intake-drafts-block` / summary-note).
3. Click Drafts → drafts view / Click All → live list — **PASS** by code path (`showDraftsFilter` ternary; All still default `useState('All')`).
4. Sheet KPIs unchanged — **PASS** (no edits to `sheet-sale-coverage.ts` / dashboard sheet coverage path). Locked reference remains **783 / 772 / 11 / $1,053,111.00** (105311100¢) from prior QA proofs.

## Files touched

- `src/lib/booking-list.ts` — `Drafts` primary filter; live match returns false
- `src/app/workspace.tsx` — remove top strip; chip + drafts view
- `src/app/globals.css` — drafts view spacing
- `tests/booking-list.test.ts`, `tests/booking-list-filter-matrix.test.ts`
- `.cursor/rules/02-bookings-list-mock.mdc`

Production LOCKED. Ready for Prompt 2.
