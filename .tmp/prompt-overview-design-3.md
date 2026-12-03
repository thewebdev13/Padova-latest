# Prompt 3/4 — Overview design denser (counts kept)

**Deploy:** `dpl_A7hn6Tf7aRmt4kFEzuwXTpHot64T` → https://qa.padovatravel.com  
**Production:** LOCKED  
**Evidence:** `.tmp/prompt-overview-design-3-raw.json`  
**Tests:** `dashboard-analytics` **15/15**

---

## Design (Owner “bekar” → professional hierarchy)

| Before | After |
|--------|--------|
| One flat 9–12 equal KPI tile wall; lonely last-row hole | **Primary** row: Sales + Priced / Non-zero / Zero (sheet truth) |
| Sparse padding / min-height ~108px | Denser cards (~84px primary / ~78px secondary); less empty white |
| Incomplete pill in a sparse compare row stretching peers | Incomplete sits **inline** beside the value |
| Customer Receipts `None` looked broken | Muted “None” + “No activity in range” empty hint |
| Charts could feel narrow | Main grid `width:100%`; wider two-column chart split |

Secondary row: Confirmed / Expected profit · Recorded cost · Customer receipts · New customers.  
AR / credit / avg sale stay one flat balance strip (not nested mini-cards).  
Padova green only; no mock blue / cream / extra box layers.

---

## Counts still match `loadSheetSaleCoverage` (QA All time)

| Metric | Value |
|--------|------:|
| Sales | **$1,053,111.00** (105311100¢) |
| Priced entries | **783** |
| Non-zero entries | **772** |
| Zero-value entries | **11** |
| Consistency | 772 + 11 = 783 |
| Footer | `Sheet coverage · 783 priced · 772 non-zero · 11 zero · includes Needs dates drafts` |
| Needs dates | **181** (coverage `draft_count` + messaging) |

No hardcoded 772/11/783 in JSX — values from analytics / coverage fields.

---

## Files

- `src/components/dashboard-analytics.tsx` — primary/secondary grids + denser KpiCard
- `src/app/globals.css` — denser KPI / empty / chart width / responsive grids
- `tests/dashboard-analytics.test.ts` — structure checks

Hard-refresh QA Dashboard · All time.

---

## READY FOR PROMPT 4
