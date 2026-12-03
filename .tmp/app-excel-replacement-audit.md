# App ↔ Excel replacement audit (Prompt 1/10)

**Date:** 30 November 2026  
**Repo:** Padova-latest  
**Method:** Code inspection of all workspace screens + both client CSVs + local `/api/state` snapshot (`.tmp/dash-polish-local-state.json`). No UI shipped. No financial totals changed. **Production LOCKED.**

**Owner goal:** Staff stop living in Excel. Day-to-day sheet work must be manageable in-app (upload / add / edit / review) accurately. Premium UX: no blank loading screens; pagination on long lists; no duplicate/stagnant loads.

**Sheets audited:**
1. `docs/client-csv/2026 Accounting - accounting.csv` (PRIMARY) — ~1307 data rows, 783 priced Sale Price
2. `docs/client-csv/PM accounting 2026 - 2026 accounting.csv` (PM / Cap1) — ~1032 rows; attach evidence only (QA: 579 attached, 0 payments)

---

## 1) Screen matrix

| Screen | Pagination? | Loading UX | Duplicate / stagnant symptoms | Unfinished / clutter / noise | Excel-sheet capability gap |
|--------|-------------|------------|-------------------------------|------------------------------|----------------------------|
| **Dashboard** | n/a (KPIs + charts; To-do preview capped 12) | Global: text-only “Opening your Padova workspace…” (no skeleton). Once loaded: charts render. | Full `/api/state` (~2MB) on every refresh/poll; sheet-primary All-time now correct (783 / 105311100¢). | Recently polished; residual: sheet bookings all product **Other** in mix unless inferred; dual “other bookings” note can confuse. | No in-app sheet upload CTA; no “Needs dates drafts” queue deep-link from Incomplete pill beyond list filters. |
| **Bookings** | **yes** (live 20; drafts 8; voucher sales 20) | Relies on global state; no per-screen skeleton. | Client filters entire booking array after fat state load; draft/historical noise in same page. | Filter chrome dense (status + primary + how-booked + year + sort). Drafts drawer OK. | Sheet row edit/review (Paid text, confirmations, sabre, account, notes) not first-class columns; **Needs dates** drafts exist but finishing dates/customer is still a staff grind vs Excel row edit. |
| **Customers** (`People & Families`) | **yes** (12) | Global state only. | Directory re-filters full `parties` client-side. | Role chips / search OK; not Excel-dense. | No sheet-style customer ledger (all trips + Paid evidence + Cap1 + credits in one customer grid). |
| **Companies** | **yes** (12) | Global state. | Same directory pattern. | Thin vs Plan partnership/company depth. | Sheet has almost no company workflow; low priority. |
| **Suppliers** | **yes** (12) | Global state. | Same. | Usable list; seller-pay lives on booking/Payments. | PRIMARY `cost` → Unknown/known cost on booking; no sheet “cost column” bulk edit UI. |
| **Sources & Brokers** | **yes** (12) | Global state. | Same. | List OK. | PM `Website` / `Good Agent` / `Agents to avoid` not managed here as day-to-day agent quality board. |
| **Partnerships** | **yes** (API offset + ListPager) | Text “Loading partnerships…” (no skeleton). | Separate `/api/partnerships` fetch — can show empty while main workspace is rich. | **CONFIRMED sparse:** Work queue empty state (“No matching opportunities…”) when no orgs/opportunities seeded. Feels unfinished for sales CRM. | Not in either accounting sheet — do not block Excel exit. Queue content/seed is the gap, not sheet columns. |
| **Payments** | **yes** (receipts 12; cash activity 12) | Global state. | Two stacked lists; activity + receipts can feel duplicated conceptually. | Intro copy long; otherwise Plan-correct. | Sheet **Paid / Paid Cash / TC voucher / Payed CC / Payed TC** must **never** auto-post here — gap is guided “Received / price-match confirm” workflow from evidence, not a second ledger. |
| **Money came in** | n/a (full-page form on Payments) | Instant once state loaded. | Fresh UUID per save (idempotency risk on double-click — prior audit). | Premium enough structurally; not an Excel clone. | Excel “paste a payment row” ≠ MCI; staff need MCI + allocate, not a sheet grid. |
| **Credits & points** | **yes** (assets 12; expected events 8) | Global state. | Cap1 profile strip + asset list + expected events — dense. | “Trades to complete” inline can clutter. | PM **Travel Credit** is evidence-only today — no auto Cap1 asset from sheet; staff still need explicit acquire/apply. PRIMARY **TC voucher paid** same rule. |
| **Trade desk** | **no** | Global state. | Incomplete trades listed unbounded. | Minimal “To complete” list — unfinished feel if many incomplete. | Not sheet-primary; Cap1/points buy-sell is app-native. |
| **Expected commissions** | **yes** (12 per tab) | Global state via `CommissionsPage`. | Three lists (expected / payable / …). | Plan naming OK. | Sheet has no commission columns; Money Back is separate. Low Excel gap. |
| **Refunds** | **yes** (12) | Global state. | — | Outstanding/All filters OK. | Sheet has no refund columns; gap is app workflow maturity, not Excel. |
| **Calendar** | n/a (month/week grid) | Global state; **travelComponents often empty** in state → falls back to booking dates. | **Suspected:** dense single-day bars + all product **Other**; QA slim payload can omit travel dates → empty/broken calendar. Owner “same flights every day across weeks” **not reproduced** on local (all `travel_start==travel_end`, span≥7 = 0) — treat as **open defect** (hydration / product labeling / visual density). | Flight/Hotel filters useless while sheet posts as Other; no list pager under grid. | Sheet single **Date of travel** → one-day bars only (no return leg). Staff still need Excel for multi-leg mental model unless Expand travel components are filled. |
| **To-do** | **no** | Global state. | **CONFIRMED:** `buildPlanTodoList({ limit: 100 })` — hard cap; sidebar badge shows **100** when saturated; full unpaginated `<ul>`. | Category toolbar + Attention/Tasks/Follow-up ghost buttons = clutter. | Sheet “work left” (unpaid, missing cost, PM unmatched) not one Excel tab — app To-do should replace it once paginated + accurate. |
| **Accounting** | **no** (movements + journal dump) | Global state. | Month filter only; long movement tables unpaginated. | Trial balance + year-end pack Owner-only — OK; still report-ish not staff daily. | Not a replacement for PRIMARY/PM row grids; year-end CSV export ≠ live sheet. |
| **Users & Permissions** | **no** (small list) | **CONFIRMED broken UX:** white card + plain “Loading accounts…” text while `/api/users` loads; on hang/fail `state` stays null → looks empty forever (error may show above). | Separate fetch from workspace state. | Functional once loaded; loading state unfinished. | n/a to sheets. |
| **Activity** | **yes** (12 of **≤80** server audit) | Global state. | **CONFIRMED noise:** local snapshot audit **80/80** = `attach_historical_source` (PM attach flood). Summary falls through to “attach historical source” — identical bulk rows drown real staff actions. | Unusable as ops feed after sheet/PM runs. | Attach evidence belongs in booking history / review lists, not drowning Activity. |
| **Settings** | **no** | Global state. | Programs/instruments/accounts rendered as raw stacked notes. | **CONFIRMED:** programs list = raw dump; card-fee defaults OK. | `account` / Cap1 program naming from sheet not curated here. |

**Global loading note:** Until `s` hydrates, the whole app is a blank-ish centered text loader (no spinner/skeleton chrome). After load, screen switches are synchronous against in-memory state — premium feel fails mainly on first paint, Users subfetch, Partnerships subfetch, and empty/sparse screens.

---

## 2) Sheet → App coverage matrix

### PRIMARY — `2026 Accounting - accounting.csv`

| Sheet column | App feature today | Status |
|--------------|-------------------|--------|
| Customer | Party + booking customer; blank+priced → Needs Review draft | **Covered** (draft path) |
| $$ | — | **Unused / evidence gap** (not in `sourceFields`) |
| % | — | **Unused / evidence gap** |
| Sale Price | Booking sale / draft `sale_cents`; dashboard sheet-primary KPIs | **Covered** (783 / 105311100¢) |
| **Paid** | Stored as `original_fields.paid_text` only | **Evidence-only — never invent receipt** |
| cost | Booking cost / Unknown | **Covered** (Unknown ≠ 0) |
| **Paid Cash** | `original_fields.paid_cash_text` | **Evidence-only — never invent receipt** |
| **TC voucher paid** | `original_fields.tc_voucher_paid_text` | **Evidence-only — never invent voucher/payment** |
| online price | `original_fields.online_price_text` | Evidence text |
| Pax | Travelers / parties | **Covered** |
| Route/stay | Route / summary | **Partial** (product forced/inferred Other often) |
| date booked | `booked_on`; missing → Missing dates draft | **Covered** |
| Date of travel | `travel_start`=`travel_end` (single day) | **Partial** (no return/multi-leg) |
| airline Confirmation | Confirmation codes | **Covered** when short code |
| sabre | — | **Gap** (not stored in `sourceFields`) |
| voucher/airline hotel confirmation | — | **Gap** (not stored) |
| account | — | **Gap** (not stored; Settings programs unrelated dump) |
| cap1 confirmation | Cap1 code + PM match key | **Covered** as evidence / matcher |
| notes | — | **Gap** (not in `sourceFields`) |

**PRIMARY workflows:** upload/rehearse → live booking or **Needs dates** / **Needs Review** draft; **no payments** from Paid columns. Staff day-to-day still need: finish drafts, edit sale/cost, record real receipts via Payments/MCI, apply credits explicitly.

### PM — `PM accounting 2026 - 2026 accounting.csv`

| Sheet column | App feature today | Status |
|--------------|-------------------|--------|
| % / charged / blank cols | — | Ignored / structural |
| client | Match hint only | Evidence |
| PRICE GIVEN TO CLIENT | Attach evidence (`saleCents`) — **not a second sale** | **Evidence on booking** |
| new rate / Original Rate | Attach evidence | Evidence |
| **Payed CC** | `payedCcText` on attach | **Evidence-only — never invent receipt** |
| **Payed TC** | `payedTcText` on attach | **Evidence-only — never invent receipt** |
| Name of Passengers / Route / dates | Match / evidence | Evidence |
| Airline refrence / Cap1 Reference | Matcher keys | **Covered** (attach) |
| Account Under | Evidence | Partial |
| **Travel Credit** | `travelCreditText` | **Evidence-only — never invent Cap1 asset** |
| Website / Worked / NOTES | Attach payload partial | Partial |
| Denied Rate / Denied Amount / not cap1 | — | **Gap** (not in classify payload) |
| Agents to avoid / Good Agent | — | **Gap** (no Sources quality board) |

**PM workflows:** Cap1 attach to existing PRIMARY booking (QA 579 / unmatched 64 / ambiguous 6). Review list: `docs/client-csv/PM_UNMATCHED_OR_REVIEW_NOTES.md`. Explicit Owner “price-match Received” still future — must not auto-post Payed\* columns.

### Evidence-only flags (history-accounting rules)

Never invent receipts, allocations, wallet credit, or Cap1 assets from:

- PRIMARY: **Paid**, **Paid Cash**, **TC voucher paid**
- PM: **Payed CC**, **Payed TC**, **Travel Credit**

These stay source text on `historical_sources` / attach payloads until a **person** confirms a real `payment` / allocate / acquire_asset / refund command.

---

## 3) Top 15 ordered fix backlog (Prompts 2–9)

Ordered by Owner day-to-day Excel exit + confirmed bugs first. No financial total changes. Production stays LOCKED unless Owner unlocks.

| # | Prompt target | Fix | Why |
|---|---------------|-----|-----|
| 1 | **2** | **Activity:** collapse/filter bulk `attach_historical_source` (and similar import noise); human-readable summary; keep evidence on booking | Local audit 80/80 identical — Activity unusable after PM/PRIMARY runs |
| 2 | **2** | **To-do:** real pagination + accurate badge (not hard `limit: 100`); remove toolbar clutter | Confirmed unpaginated list + badge 100 |
| 3 | **2** | **Users & Permissions:** skeleton/spinner + error empty-state (never perpetual “Loading accounts…” white card) | Confirmed blank loading UX |
| 4 | **3** | **Calendar:** hydrate travel dates on list/slim state; fix “repeating”/density; classify Flight vs Other from route; optional component bars | Owner bug + QA slim missing travel + all-Other product |
| 5 | **3** | **Global first paint:** non-blank loading (skeleton shell / branded progress) for `/api/state` | Blank text loader fails premium bar |
| 6 | **4** | **Bookings ↔ sheet day-to-day:** Needs dates / Needs Review queue UX; show sheet evidence fields (Paid text, Cap1, online price) read-only on booking; edit dates/customer without Excel | Core Excel replacement |
| 7 | **4** | **PRIMARY column gaps:** persist sabre, voucher/hotel conf, account, notes (and optionally $$/%) into `original_fields` on next safe import path — evidence only | Staff lose columns today |
| 8 | **5** | **Payments / MCI polish:** guided “confirm received from sheet evidence” (never auto); harden MCI idempotency; keep Allocate-only-when-open | Excel Paid columns → real receipts safely |
| 9 | **5** | **Credits & points / Cap1:** review UI for PM Travel Credit / TC voucher evidence → explicit acquire/apply; no silent assets | Cap1 is daily staff work |
| 10 | **6** | **PM review screen:** unmatched/ambiguous queue in-app (not only markdown); attach/retry without spreadsheet | 64+6 still live in Excel mental model |
| 11 | **6** | **Trade desk + Credits:** paginate incomplete trades; tighten clutter between Trade desk and Credits & points | Long lists + unfinished feel |
| 12 | **7** | **Accounting movements/journal:** paginate; keep Owner profit gates | Long unpaginated dumps |
| 13 | **7** | **Settings programs:** curated table (search + pager), not raw dump | Confirmed unfinished admin |
| 14 | **8** | **Partnerships work queue:** seed/empty premium empty-state OR hide until data; loading skeleton | Confirmed empty/sparse |
| 15 | **9** | **Directory/Customers sheet-replacement views:** per-customer trip + evidence + open balance (still not a fake Excel grid); Sources agent quality (Good Agent / avoid) if Owner still uses those PM cols | Remaining Excel habits |

---

## 4) What NOT to build

- **Do not** clone Excel as a giant editable grid of Sale/Paid/Cost columns as the system of record.
- **Do not** auto-create `payment` / allocate / wallet / Cap1 assets from Paid / Paid Cash / TC voucher / Payed CC / Payed TC / Travel Credit.
- **Do not** invent a second money ledger beside Payments + allocate (Money came in stays a mode on Payments).
- **Do not** post PM rows as a second Sale Price / second booking for the same Cap1 trip.
- **Do not** replace the real sidebar with the mock top nav (Bookings · New booking · Money came in).
- **Do not** re-theme to mock blue/Inter/cream; keep Padova tokens.
- **Do not** duplicate Payments rules on Accounting, Activity, or Dashboard.
- **Do not** change production or unlock production; do not change verified sheet sale totals (783 / 105311100¢) as part of UX work.
- **Do not** treat Partnerships / agent-quality boards as blockers for Excel exit on accounting money — optional later.
- **Do not** silently merge duplicate-looking receipts.

---

## Known bugs — confirmation

| Bug | Verdict | Evidence |
|-----|---------|----------|
| Calendar: same flights repeating every day across weeks | **Open / partial** | Local: 0 multi-day spans, 0 travelComponents; all product Other. QA slim: travel dates omitted on bookings. Not a clean code repro of “clone every day”; hydration + labeling + density are real defects for Prompt 3. |
| To-do: huge unpaginated list / badge 100 | **Confirmed** | `limit: 100` in `workspace.tsx`; no `ListPager` on To-do; nav badge = `planTodosAll.length`. |
| Users: “Loading accounts…” empty white card | **Confirmed** | `user-administration.tsx` renders subtitle only while `state==null`; failed/slow `/api/users` looks empty. |
| Partnerships work queue empty / sparse | **Confirmed** | Empty copy when `state.rows` empty; separate loader text only. |
| Settings programs list raw dump | **Confirmed** | `workspace.tsx` maps `s.programs` / instruments / accounts as stacked notes. |
| Activity: bulk identical “attach historical source” | **Confirmed** | Local audit 80/80 `attach_historical_source`; `summarizeActivity` has no special case → raw kind text. |

---

## Method notes

- Screens mapped from `workspace-routes.ts` + `workspace.tsx` branches + partnerships/user-admin/calendar/commissions components.
- Pagination via shared `ListPager` / `pageSlice` / partnerships `offsetMeta`.
- Sheet rules from `history-accounting-sheet.ts`, `history-pm-sheet.ts`, `history-pm-attach.ts`, `PM_UNMATCHED_OR_REVIEW_NOTES.md`.
- No QA browser pass in this prompt; local state snapshot used for Activity/calendar product facts.

---

READY FOR PROMPT 2
