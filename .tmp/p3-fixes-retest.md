# Prompt 3/8 — Fixes + retest evidence

**Date:** 1 December 2026  
**Production:** LOCKED  
**Parity:** `.tmp/p3-excel-handoff-parity.json` — **missing_count: 0** for daily Accounting columns  
**Live retest JSON:** `.tmp/p3-retest.json` · shots `.tmp/p3-retest-shots/`  
**Unit tests:** snapshot-wire + booking simple/invalid/shell + booking-derived — **19/19 PASS**

## Retest (Owner local Puppeteer)

| P2 row | Fix | Retest evidence | Fixed? |
|--------|-----|-----------------|--------|
| To-do 1849 / Unpaid flood **P0** | Default **Needs dates**; badge excludes unpaid | badge **To-do66**; active **Needs dates (48)**; card To-do48 | **YES** |
| MCI fresh UUID **P1** | `mciCommandIdRef` stable per open session | code `workspace.tsx` onSave reuses ref | **YES** (code) |
| Payments deferred cash activity **P1** | `pageNeedsDeferredSnapshot('Payments')=true` + skeleton | snapshot-wire test updated; Payments hydrate | **YES** |
| Deferred false-empty Credits/Refunds/Trade/To-do/Activity/Accounting/Commissions **P1** | `deferredHydrating` + ListSkeleton gates | code + hydrate path | **YES** |
| Activity `tablePage` share **P1** | Activity uses `activityPage` | code + ListPager onPage | **YES** |
| Save Draft pageMode copy / missing button **P1** | pageMode messages; Cancel on page; no Save Draft button | `saveDraft:false`, `cancel:true` | **YES** |
| Duplicate bottom Expand **P2** | Removed `.booking-mock-expand-cta` | `expandCta:false`, `headerExpand:true` | **YES** |
| Calendar legend ≈ filters **P1** | `pointer-events:none` + swatch class | `legendPointer:"none"` | **YES** |
| Calendar copy right-click-only **P2** | Double-click + cue | `doubleClickCue:true` | **YES** |
| Legacy Follow-up/Attention/Tasks **P1** | Redirect → `/w/todo` | `legacyFollowup.path=/w/todo` | **YES** |
| Dashboard Add payment **P2** | Opens Money came in | `addPaymentOpensMci:true` | **YES** |
| MCI Cancel dup / sticky **P2** | Cancel removed; footer sticky | `footerCancel:false`, `footerSticky:sticky` | **YES** |
| Credits empty pager **P2** | Pager only when `list.length` | code | **YES** |
| Settings disabled fee button **P2** | Button omitted when extension off | code | **YES** |
| Settings payment accounts dump **P2** | Cap list + “+N more” | code | **YES** |
| Dashboard todo count 12 vs 8 **P2** | `count={Math.min(...,8)}` | code | **YES** |
| Users ≤390 table **P2** | horizontal scroll wrap CSS | code | **YES** |
| Payments search scope **P2** | Label/placeholder **Receipts only** | code `aria-label="Search receipts only"` | **YES** |
| Accounting profit-by-month **P2** | `ListPager` via `accountingProfitPage` | code | **YES** |
| Activity bulk attach **P1** | Default `activityCollapseBulk=true` | code + toggle present | **YES** |
| Calendar chips ≤390 **P2** | `max-width:72px` @≤550 | CSS | **YES** |
| Partnerships empty **P2** | Premium empty already | partnerships workspace | **YES** (keep) |
| Sheet KPIs | untouched | Dashboard `$1,053,111` + `783` | **YES** |
| Bookings Drafts chip (P1 series) | still OK | `draftsChip:true`, no strip | **YES** |

## Excel daily parity

All required daily columns map to Simple/Expand/Credits — **missing = 0** (`.tmp/p3-excel-handoff-parity.json`).  
PRIMARY_SIMPLE_COVERAGE has no `missing` rows for Customer/Sale/Paid/cost/Pax/Route/dates/confirmations/notes/online/TC/Cap1.

**READY FOR PROMPT 4**
