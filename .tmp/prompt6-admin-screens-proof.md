# Prompt 6/10 — Admin screens load UX + clutter + pager

Generated: 2026-11-30T11:17:43.953Z

Local snapshot: movements=591, audit=80, programs=0.

## Accounting & Profit

| | Before | After |
|--|--------|-------|
| Monthly movements | Unpaginated wall (peak **102** in 2026-05; 591 all-time) | Page size **12** → page 1 shows **1–12 of 102** (2026-05) |
| Hierarchy | Flat dump of metrics + tables | Section labels: Month snapshot → Owner reports → Ledger detail |
| Fee spam | Mixed into endless table | Filter pills All / Profit & adjustments / Fees (when fee kinds present) + pager |
| Trial balance | All rows at once | Pager (2 accounts) |
| Integrity | — | Totals still from full month set; CSV export still full filtered list; no amount invention |

## Users & Permissions

| | Before | After |
|--|--------|-------|
| Loading | Plain “Loading accounts…” white card (audit) | **ListSkeleton** (5×5) while `/api/users` loads |
| Error | Easy to look empty forever | **ListErrorRetry** |
| Table | Small list, no empty chrome | Real table + **ListPager** (12) + **ListEmpty** when zero |
| Source check | — | `Loading accounts…` absent in component: **true** |

## Activity

| | Before | After |
|--|--------|-------|
| Density | Loose 14px rows | `activity-dense` tighter rows |
| Bulk imports | 80/80 identical `attach_historical_source` wall | Collapse consecutive bulk → **1** feed row(s) (was 80); pages 7 → **1** |
| Toggle | — | “Bulk imports collapsed” / “Show every import row” |
| Expand | — | Group expands to show underlying rows (audit not deleted) |
| Summary | Raw kind text | `attached … evidence against CODE` |

## Settings

| | Before | After |
|--|--------|-------|
| Programs/instruments/holders | Raw stacked `.note` / `<p>` dump | Filter pills Programs · Instruments · Holders + search + table + pager |
| Empty | Prose dump | **ListEmpty** CTAs |
| Structured table present | — | **true** |

## Partnerships

| | Before | After |
|--|--------|-------|
| Loading | Text loader historically | **ListSkeleton** (already Prompt 2; kept) |
| Work queue empty | One-line “No matching opportunities…” | Premium **ListEmpty** + title + copy + Add organization CTA |
| Tabs | 12 equal pills overwhelming | **6 primary** pills + **More** select for the rest |
| Hotels empty | Plain paragraph | Premium empty chrome |
| Dead clutter | 12 always-visible views | Secondary views tucked in More (still reachable) |

Primary views: Work queue, All organizations, Follow-ups due, Active partners, Hotel directory, Imports & review.
More: Best prospects, Awaiting reply, Replies, Earlier direct, Verify contacts, Outreach approval.

## READY FOR PROMPT 7: YES
