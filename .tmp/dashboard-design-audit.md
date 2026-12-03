# Dashboard design audit (Prompt 1/4)

**Date:** 2026-11-30  
**Scope:** Visual / layout debt only. **Do not change KPI math** (All-time Sales `$1,053,111.00` / `105311100¢`, Bookings `783`, Needs dates `181` / `$278,523.70`).  
**Theme:** Keep existing Padova tokens (`globals.css`); no mock blue / Inter re-skin.  
**Production:** LOCKED.

## Sources reviewed

| Source | Notes |
| --- | --- |
| `src/components/dashboard-analytics.tsx` | KPI cards, `BookingTrendChart`, `ProductMixDonut`, filter bar |
| `src/app/globals.css` `.dash-*` (~8744+) | Grid, chart, donut, responsive breakpoints |
| `src/lib/dashboard-analytics.ts` | Series bucket mode + product slices (read-only for this audit) |
| `src/app/workspace.tsx` Operations / quick strip / To-do | Layout hierarchy around analytics panel |
| Live local `http://127.0.0.1:3000/w/dashboard` | Owner session; numbers match reference |
| Owner All-time still | Confirms Sales Incomplete + 181 drafts reason |

### Capture set (this audit)

Saved under `.tmp/dashboard-audit-shots/`:

- `alltime-desktop-full.png` / `alltime-desktop-perf.png` (1440×900)
- `month-desktop-full.png` / `month-desktop-perf.png` (1440×900)
- `alltime-mobile-full.png` / `alltime-mobile-perf.png` (390×844)
- `month-mobile-full.png` / `month-mobile-perf.png` (390×844)

**Verified All-time (do not change):** Sales `$1,053,111.00` Incomplete · Bookings `783` · mix center `783` · Needs dates `181` / `$278,523.70` · Other `602` / `$774,587.30`.

---

## Before notes (what looks wrong)

### Performance — Bookings by day (bar)

1. **X-axis collision (All time, desktop + mobile):** All-time uses **month** buckets (`bucketModeFor` → `month`) but the chart title still says **“Bookings by day”**. Labels like `Jan 2024` / `Mar 2026` are wide; `labelStep` still paints too many ticks for ~20+ months → illegible overlapping axis text.
2. **Bar value labels overcrowded:** `showCount` shows a count when `n ≤ 14` **or** `current_bookings >= maxCount`. On This month (~30 day stubs, many bars = `1`), `maxCount === 1` so **every** non-empty bar gets a `"1"` — redundant noise. On All time, peak counts (`40`/`75`/`103`) sit on thin bars and compete with the axis.
3. **Bottom pad too tight:** SVG `pad.b = 28` with unrotated horizontal labels; no room for angled ticks or fewer, clearer labels.
4. **Mobile (~390px):** Same SVG `viewBox` scaled down — collisions worsen; chart feels compressed under Overview coverage note.
5. **This month sparse calendar:** Empty-day stubs are correct analytically, but thin bars + dense date ticks (`11/1`…`11/30` with step) still read as clutter rather than a calm month strip.

### Performance — Booking mix (donut)

6. **Weak taxonomy on screen:** Legend is effectively **Needs dates** (23%) + **Other** (77%). `CORE_PRODUCTS` (`Flight` / `Hotel` / `Car`) exist in the component but zero-count slices are filtered out of the legend — so the donut never teaches product mix when sheet rows lack `product` (or pad into `Other`).
7. **Owner expectation gap (display, not math):** Staff expect Flight/Hotel/Car segments. Showing a two-tone ring labeled Other/Needs dates looks unfinished even though center `783` is correct. Fix path = **presentation / labeling / empty-product messaging**, not inventing product cents.
8. **Legend alignment / density:** Grid `12px | meta | value` works in principle, but on narrow / stacked mobile the `$` column feels detached; swatches are small; two near-green hues (`#184d43` / `#2f7a68`) are hard to tell apart at a glance.
9. **Donut vs KPI height:** Chart card and bar card stretch unevenly; donut sits with large unused whitespace beside a short 2-row legend.

### Overview — KPI grid

10. **Incomplete reason breaks card rhythm:** Sales card inlines full `incomplete_reason` (`dash-kpi-reason`) — long wrap under `$1,053,111.00` Incomplete. CSS grid stretches **all** row cards to that height → empty vertical dead space in Receipts / Bookings / New customers.
11. **Reason duplicated:** Same draft sentence also renders as `dash-coverage-note` under the balance strip when `sheet_drafts_included > 0`. Two copies of one message.
12. **Customer Receipts empty state:** Value is `"—"` (null rollup) while Unallocated credit shows `$0.00`. Dash reads like a broken widget, not “no receipts in range.”
13. **New customers trend noise:** `0` with a prior-compare chip (`-0.0% vs 0`, or historically `-100%` when prior > 0) is visual noise for a zero / flat story. Prefer hide trend when both sides are 0 or when compare is meaningless.
14. **Dense 7-up row:** `--dash-kpi-cols` up to 7 squeezes labels/values; Incomplete pills + trend chips wrap inconsistently across cards.
15. **Section hierarchy:** Overview / Performance / Operations share similar `h2` weight and tight `gap: 12–18px`; Performance does not feel like a distinct “one job” band after the KPI wall.

### Operations / page chrome (Prompt 3 adjacency)

16. **Quick actions vs To-do CTA:** `New task` appears in `dash-quick-strip` **and** as To-do card header button — feels like a duplicate control (Owner: “lone / duplicate New task”).
17. **Ops metrics + chip strip:** Four metric cards then a long wrap of outline chips; on mobile chips scroll horizontally but still compete with Overview density above.
18. **To-do / lists typography (secondary):** Tiny muted subtext + per-row “Copy link” adds scan noise below the fold (polish after charts/KPI if time).

---

## Ordered visual punch-list (concrete bugs)

| # | Bug | Where | Severity | Prompt |
| --- | --- | --- | --- | --- |
| P2-1 | Chart title says “by day” while All-time/Year are **month** buckets | `BookingTrendChart` | High | 2 |
| P2-2 | X-axis tick collision (All time months; Month days) | SVG labels / `labelStep` / `pad.b` | High | 2 |
| P2-3 | Bar count labels on every equal-height bar (esp. month `1`s) | `showCount` rule | High | 2 |
| P2-4 | Mobile bar chart illegible at ~390px | responsive tick / count policy | High | 2 |
| P2-5 | Donut legend = Needs dates + Other only; no Flight/Hotel/Car teaching | `ProductMixDonut` filter + copy | High | 2 |
| P2-6 | Near-identical greens; legend `$` alignment on stack | CSS + color steps within brand greens | Med | 2 |
| P2-7 | Short legend leaves awkward empty space in mix card | layout | Low | 2 |
| P3-1 | Long Incomplete reason inside Sales KPI stretches row | `KpiCard` / reason placement | High | 3 |
| P3-2 | Duplicate coverage sentence (card + `dash-coverage-note`) | Overview | High | 3 |
| P3-3 | Receipts `"—"` empty state looks broken | `moneyLabel` / empty copy | Med | 3 |
| P3-4 | New customers `-0%` / `-100%` noise at 0 | `TrendChip` gating | Med | 3 |
| P3-5 | 7-column KPI density / uneven compare rows | grid + card foot slot | Med | 3 |
| P3-6 | Section spacing / one-job hierarchy Overview→Performance→Ops | `.dash-section` gaps | Med | 3 |
| P3-7 | Duplicate New task (quick strip + To-do header) | `workspace.tsx` | Low | 3 |

---

## Minimal polish plan (mapped)

### Prompt 2 — Charts only (no KPI formula changes)

**Goal:** Readable bars + legible product mix **without** changing `783` / cents / draft counts.

1. **Bar chart density**
   - Dynamic title: “Bookings by day” vs “Bookings by month” from bucket mode (pass mode or derive from point keys).
   - Stricter tick policy: target ≤ ~6–8 x-labels; prefer first / last / max + even steps; increase bottom pad; optional `-30°` rotate on dense ranges.
   - Count labels: show at most top-N peaks (or only max + hover/`<title>` already present); never label every `1` on a month strip.
   - Mobile: fewer ticks, hide bar counts entirely under ~480px container width.

2. **Donut / mix presentation**
   - Keep center = `bookingsTotal` (783). Keep Needs dates slice as-is (draft coverage).
   - **Do not invent** Flight/Hotel/Car amounts from Other.
   - Presentation options (pick minimal):
     - Always list Flight / Hotel / Car in legend with `0` when absent **or**
     - Keep filtering zeros but add one muted line: “Product type not set on N bookings (Other)” so Owner sees why Flight/Hotel are missing.
   - Widen hue steps within existing green family (still brand tokens / greens already used — no blue theme).
   - Tighten legend grid; stack cleanly under donut on mobile with value on second line if needed.

3. **Out of Prompt 2:** Changing how `product` is sourced from sheet import (would alter slice membership) — note only; needs Owner if data remapping is desired later.

### Prompt 3 — KPI / layout polish (no formula changes)

**Goal:** Calm Overview + clearer section jobs; same numbers.

1. Sales card: keep **Incomplete** pill only; move full reason to **one** `dash-coverage-note` (or a single dismissible callout) under the strip — remove in-card `incompleteReason` when coverage note already shows it.
2. Empty receipts: short muted “None in range” (or `$0.00` only if rollup is known zero — do **not** coerce Unknown→0). Prefer clearer empty copy than a lonely em dash.
3. Hide trend chip when `change_pct` is null/0-vs-0 or `trend === 'flat'` with both zeros.
4. KPI grid: cap columns (e.g. 4→3 responsive already exists; consider max 4–5 on desktop with wrap) so cards keep equal rhythm; reserved foot slot so Incomplete pills align.
5. Section gaps: slightly more space before Performance; optional one-line subhead (“Volume & mix”) so charts read as one job.
6. Ops: drop `New task` from quick strip **or** from To-do header (keep one). Optional: soft-wrap chip strip spacing only.

### Explicit non-goals (all prompts)

- No change to sheet Sales / Bookings / mix **math** (`105311100¢`, `783`, `181` drafts).
- No theme recolor / Inter / mock blue.
- No Production deploy; QA only if Owner asks later.
- No financial command / allocation behavior changes.

---

## File touch map (for Prompts 2–3)

| Prompt | Likely files |
| --- | --- |
| 2 | `src/components/dashboard-analytics.tsx` (charts), `src/app/globals.css` (`.dash-chart-*`, `.dash-donut-*`, `.dash-bar-count`, `.dash-axis`) |
| 3 | `src/components/dashboard-analytics.tsx` (KpiCard / Overview), `src/app/globals.css` (`.dash-kpi-*`, `.dash-section`, balance strip), maybe `src/app/workspace.tsx` (New task duplicate) |

---

## Sign-off

- Visual bugs listed; KPI numbers left untouched.
- Screenshots archived under `.tmp/dashboard-audit-shots/`.
- Polish split cleanly: **Prompt 2 = charts**, **Prompt 3 = KPI/layout**.

**READY FOR PROMPT 2**

---

## Prompt 2 implemented (2026-11-30)

- Bars: adaptive ticks + month title; peak counts only; short `Jan '26` ticks (no rotate collision).
- Mix: Flight/Car/Unclassified + Needs dates 181; center **783**; blank/Other → Unclassified (+ route infer).
- Shots: `.tmp/dashboard-audit-shots/p2-alltime-perf-v2.png` (+ month/year/mobile).
- Tests 19/19. Math unchanged (105311100¢ / 783).

**READY FOR PROMPT 3**
