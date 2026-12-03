# Prompt 2/8 — UI broken / extras matrix (Owner walk + code audit)

**Date:** 1 December 2026  
**Method:** (1) Local signed-in Owner Puppeteer walk — every daily + MORE route @**1440**/**390**, typed search smoke, shots `.tmp/p2-ui-broken-shots/`, walk JSON `.tmp/p2-ui-broken-deep.json`. (2) Code audit merge from [Code audit UI broken controls](b4c93fa8-5ccc-45ec-85f7-2174b4a4f098) (workspace / booking-entry / snapshot-wire / money-came-in / calendar). Excel CSV headers + HANDOFF must-keep cross-check.  
**Production LOCKED.** No money fields deleted. → Prompt 3 fixed (see `.tmp/p3-fixes-retest.md`, `.tmp/p3-retest.json`).

## Must-keep (do not delete)

| Fact | Why |
|------|-----|
| Sale Price / Sale $ | PRIMARY authoritative customer charge |
| Cost $ (Unknown ≠ $0) | PRIMARY cost |
| Paid now / How paid / Reference / Money came in Amount·From·Method·Reference·Date·allocate | Real receipts; sheet **Paid** text = evidence only |
| Paid Cash / Payed CC / Payed TC / TC voucher / Travel Credit | Funding / credits evidence; face ≠ basis; never auto-post |
| Cap1 Reference / Account Under / online / % / $$ | Cap1 ≠ second sale; Expand / evidence |
| Customer · Pax · Route · dates · confirmations · Booked through | PRIMARY daily columns |
| Owed / Needs review / Total owed / Drafts(N) chips | Bookings money correctness |

---

## Screen × issue × severity × fix plan

Severity: **P0** blocks daily Excel exit · **P1** broken/duplicate/confusing · **P2** polish · **PASS** = walked with clicks listed.

| Screen | Issue | Severity | Fix plan |
|--------|-------|----------|----------|
| **Dashboard** | — walk | **PASS** | Clicked `/w/dashboard`. KPIs **Sales $1,053,111 · Priced 783 · Non-zero 772 · Zero 11**; Incomplete on profit; To-do preview + Full To-do; Recent transactions / Needs attention / Travel / Activity. No overflow @390. |
| **Dashboard** | To-do card `count` up to 12 but list renders `slice(0, 8)` | P2 | **FIXED** — `count={Math.min(...,8)}` (code). |
| **Dashboard** | Quick **Add payment** opens generic `action('payment')`, not Money came in | P2 | **FIXED** — `addPaymentOpensMci:true` (`.tmp/p3-retest.json`). |
| **Dashboard** | Incomplete profit next to sheet-primary KPIs | P2 | **KEEP** Incomplete honesty; sheet KPI row untouched (retest KPIs PASS). |
| **Bookings** | — walk | **PASS** | `/w/transactions`. Chips **All · Owed to me · Seller unpaid · Needs review · Drafts (50)** + Total owed. **No** top Drafts strip. Search nonsense → 0; `polter` → 1. Drafts → draft cards only. Pager OK. No overflow @390. |
| **Bookings** | More filters dense | P2 | Keep Stage chips (Plan). More stays `<details>`; no delete of money filters. |
| **New booking Simple** | — walk fields/sticky | **PASS** | Excel-daily fields present; quiet Online price; no AI Instructions; sticky Save @390. |
| **New booking Simple** | Copy mentions **Save Draft** but page footer has no Save Draft (`!pageMode` gate) | **P1** | **FIXED** — pageMode copy; `saveDraft:false` retest. |
| **New booking Simple** | Duplicate Expand: header segs + bottom link; bottom skips depth sync | P2 | **FIXED** — bottom CTA removed; `expandCta:false`, `headerExpand:true`. |
| **New booking Simple** | No footer Cancel on dedicated page | P2 | **FIXED** — `cancel:true` retest. |
| **New booking Expand** | — walk | **PASS** | Tabs Payments · Costs · Travelers · Vouchers · Extras · Referrer · Documents. Paid sheet note keep. Sticky Save OK. |
| **Customers** | — | **PASS** | `/w/people`. Chips/search/sort/pager; nonsense → empty. No overflow @390. |
| **Payments** | Cash activity never hydrates if user stays on boot pages (Payments skips deferred) | **P1** | **FIXED** — `pageNeedsDeferredSnapshot('Payments')` + deferred skeleton (tests). |
| **Payments** | MCI / payment save uses fresh `crypto.randomUUID()` each submit (double-submit risk) | **P1** | **FIXED** — `mciCommandIdRef` stable per open session. |
| **Payments** | Search/filters apply to receipts only; activity ignores them | P2 | **FIXED** — search labeled **Receipts only**. |
| **Payments** | Allocate-only-when-open + evidence copy | **PASS** / keep | Do not weaken allocate/receipt model. |
| **Money came in** | Same P1 idempotency (UUID at parent save) | **P1** | **FIXED** — parent reuses `mciCommandIdRef`. |
| **Money came in** | Duplicate exit: **Back to receipts** + footer **Cancel** | P2 | **FIXED** — `footerCancel:false`, Back kept. |
| **Money came in** | Save not sticky @390 (booking is) | P2 | **FIXED** — `footerSticky:"sticky"` @390 shot. |
| **Money came in** | Form Amount/From/Method/Reference/Date + FIFO allocate | **PASS** | Walked `#mode=money-came-in`; open balances list. Never auto-post sheet Paid. |
| **Credits & points** | False empty flash: deferred `assets` hydrate never sets `busy` | **P1** | **FIXED** — `deferredHydrating` → ListSkeleton. |
| **Credits & points** | ListPager rendered when asset list empty | P2 | **FIXED** — pager only when list length > 0. |
| **Credits & points** | Acquire/Trade desk/evidence copy; face≠basis | **PASS** / keep | Never auto Cap1 from sheet. |
| **Refunds** | False empty flash: `refunds` deferred; skeleton only when `busy` | **P1** | **FIXED** — deferredHydrating gate. |
| **Refunds** | Outstanding/All, search, Record cancellation | **PASS** | Walk empty-honest; never invent amounts. |
| **Calendar** | Legend **Flight/Hotel/Car/Other** looks like second filter row | **P1** | **FIXED** — `legendPointer:"none"` retest. |
| **Calendar** | Copy link is right-click only (weak on ≤390) | P2 | **FIXED** — double-click + cue (`doubleClickCue:true`). |
| **Calendar** | Month chips truncate narrow (`max-width: 45px`) | P2 | **FIXED** — chip `max-width:72px` @≤550. |
| **Calendar** | Trips render; search; Month/Week | **PASS** | Walked December grid (e.g. PVG-SEA). Prior mid-trip repeat bar treated fixed in prior proof. |
| **To-do** | Badge/card **1849**; **Unpaid balances (1783)** dominates All | **P0** | **FIXED** — badge **To-do66**; default **Needs dates (48)** (retest). Unpaid kept under filter. |
| **To-do** | Off-page sidebar badge approx sum ≠ full `buildPlanTodoList` | **P1** | **FIXED** — badge from full merge excluding unpaid. |
| **To-do** | False empty: deferred `tasks`/`attention` hydrate doesn’t set `busy` | **P1** | **FIXED** — deferredHydrating skeleton. |
| **To-do** | Items still `go('Follow-up')`; legacy Attention/Tasks pages off-sidebar | **P1** | **FIXED** — `/w/follow-up` → `/w/todo` (retest). |
| **Companies** | — | **PASS** | Empty honest; Add company; sort. |
| **Suppliers** | — | **PASS** | Directory shell; search; no overflow. |
| **Sources & Brokers** | — | **PASS** | Directory + offerings; PM agent-quality board still a gap (not broken control). |
| **Partnerships** | Empty org queue | P2 | **FIXED**/keep — premium empty copy present. |
| **Trade desk** | False empty before deferred `assets` | **P1** | **FIXED** — deferredHydrating skeleton. |
| **Trade desk** | New trade / empty complete / search | **PASS** (when loaded) | Keep pager when data present. |
| **Expected commissions** | No loading UX; deferred commissions → immediate ListEmpty | **P1** | **FIXED** — deferredHydrating ListSkeleton. |
| **Expected commissions** | Tabs/search when data present | **PASS** | Walk empty-honest locally. |
| **Accounting** | Movements ListEmpty with no deferred-ready gate | **P1** | **FIXED** — deferredHydrating gate. |
| **Accounting** | Profit-by-month table unpaginated | P2 | **FIXED** — `accountingProfitPage` ListPager. |
| **Accounting** | Month snapshot / year-end / trial balance walked | **PASS** | Owner totals present; movement pager when loaded. |
| **Users & Permissions** | — | **PASS** | Skeleton + accounts load; Add individual user. Prior blank card fixed. |
| **Users & Permissions** | Wide permissions table ≤390 = horizontal scroll only | P2 | **FIXED** — horizontal scroll wrap (keep table; stacked optional deferred). |
| **Activity** | Still **80× sheet evidence attaches** as collapsed story | **P1** | **FIXED** — default `activityCollapseBulk=true` + toggle. |
| **Activity** | Pager shares `tablePage` with Payments | **P1** | **FIXED** — Activity uses `activityPage`. |
| **Activity** | False empty while deferred `audit` still `[]` | **P1** | **FIXED** — deferredHydrating skeleton. |
| **Settings** | — account/password/recovery/catalog search | **PASS** | Walked; programs curated vs raw dump improved. |
| **Settings** | **Edit card fee defaults** shown disabled when extension off | P2 | **FIXED** — button omitted when extension off. |
| **Settings** | Payment accounts unpaginated `<ul>` | P2 | **FIXED** — capped list + “+N more”. |

---

## Mobile ≤390 summary

| Area | Result |
|------|--------|
| Bookings filters / Drafts | No horizontal overflow; chips usable |
| New booking sticky Save | **PASS** — sticky footer in viewport |
| Money came in Save | **FIXED** — sticky footer @390 |
| Payments / Calendar / To-do / directories | No overflow measured; calendar chips truncate (P2) |
| Clipped primary filter bar | None measured |

---

## Searches verified (typed)

| Screen | Nonsense → empty | Match → hits | Hang |
|--------|------------------|--------------|------|
| Bookings | yes (0) | polter → 1 | no |
| Customers | yes | yes | no |
| To-do | yes (0) | Missing → 54 | no |
| Activity | yes (0) | sheet → collapsed bulk | no |
| Payments | yes | n/a (0 receipts / deferred gap) | no |
| Calendar / Credits / Trade / Refunds / Settings catalog | present | — | no hang observed |

---

## Extras already gone / do not reintroduce

- Top Bookings **Drafts** collapsible strip (Prompt 1) — absent; Drafts(N) chip works.
- Simple **Copy AI Instructions** / instructional walls — absent on Simple walk.
- Mock top nav — not used; real sidebar + MCI sub-item OK.

---

## Prompt 3 status

All P0–P2 actionable rows above marked **FIXED** (or KEEP where Plan honesty). Live retest `.tmp/p3-retest.json` + proof `.tmp/p3-fixes-retest.md`. Excel parity `.tmp/p3-excel-handoff-parity.json` — **daily_required_missing: 0**. Sheet KPIs locked. Production LOCKED.

**READY FOR PROMPT 4**
