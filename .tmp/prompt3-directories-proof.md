# Prompt 3/10 — Premium directory lists proof

**Date:** 30 November 2026  
**Kit:** Prompt 2 `ListPager` / `FilterPills` / `ListEmpty` / `ListEnter` + `DEFAULT_LIST_PAGE_SIZE=12`  
**Math:** KPI totals untouched. Production LOCKED.

## Per-page verification (local sheet snapshot)

| Page | Pagination counts | Load UX | Duplicate bug fixed |
|------|-------------------|---------|---------------------|
| **Customers** (`People & Families`) | **1–12 of 1148** (page size 12); Customers filter **233**; ids unique | Soft enter list; empty → `ListEmpty` (not blank); boot still `ListBootLoading` | **yes** — `filterDirectoryParties` dedupes by `id`; role badges deduped; page resets on search/filter/sort/`go()` |
| **Companies** | **empty** (0 local orgs) → no pager; Add company remains | `ListEmpty`: “No companies yet. Use Add company — no Excel required.” | **yes** — scoped to `kind=company` only; no customer bleed |
| **Suppliers** | **empty** (0) → no pager; Add supplier remains | `ListEmpty` with add hint | **yes** — role/kind supplier scope; pills All/Airlines/Hotels/Car rentals/Supplier |
| **Sources & brokers** | **empty** (0) → no pager; Add source / broker remains | `ListEmpty` with add hint | **yes** — seller/broker/source/partner scope |

Tests: `npx tsx --test tests/directory-list.test.ts` → **4/4 pass**.

## Fixes applied

1. **No blank baker** — empty directories use `ListEmpty`; removed legacy Type dropdown (Legacy partner/supplier noise).
2. **Pagination** — always `pageSlice(..., DEFAULT_LIST_PAGE_SIZE)`; ListPager shows “Showing x–y of z” when total > 0 (and full controls when pages > 1).
3. **Stale/dup** — filter/search/sort/`go()` reset to page 1 + sort name; invalid filter for screen falls back to All; id dedupe in helper.
4. **Chrome** — Companies = Add only (no useless role pills); Customers keep All/Customers/Travelers/Sellers; Suppliers & Sources keep Plan role pills.
5. **Visual** — tighter rows (52px), Padova green avatars (`--softgreen`/`--green`), clearer pill tags, hover row.
6. **Sheet parties** — all 1148 local persons appear on Customers; open row / Add person / edit contact without Excel.

## Files

- `src/lib/directory-list.ts` *(new)*
- `src/app/workspace.tsx` (directory screens)
- `src/app/globals.css` (directory polish)
- `tests/directory-list.test.ts`
- `docs/BUILD_STATE.md`

READY FOR PROMPT 4
