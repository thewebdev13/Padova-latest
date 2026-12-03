# Prompt 1/6 — New booking flow audit (Plan + mock)

**At:** 2026-12-01  
**Scope:** Read-only. Production LOCKED. Sheet coverage **783 / 772 / 11 / $1,053,111.00** untouched.  
**Sources:** rules `00`, `02`, `03`, `07`, `08`; `src/components/booking-entry.tsx`; `src/lib/booking-derived.ts`; `booking-list.ts`; `booking-revise-entry.ts`; `workspace.tsx`; tests `booking-entry-*.test.ts`.

**Verdict:** Happy path largely matches Plan + mock — dedicated page (not popup), Simple fields wire to real `booking` (+ optional `payment`/`allocate`), type labels correct, edit stays on `#booking=`. Gaps are list Status chips, filter wording vs mock “Needs review”, create-time Paid>sale block vs MCI leftover, residual modal shell, and a few stale copy/dead edges.

---

## Happy-path trace (local; QA same code)

1. **Bookings list → New booking** → `/w/new-booking` (`go('New booking')`, `presentation="page"`). Sidebar highlights Bookings; CTA on list (not mock top nav).
2. **Simple:** Type · customer · travelers · route/stay · sale · cost · paid now + how/ref · booked through · date booked · type dates · two confirmations · notes.
3. **Save** → Bookings list; **Save and open** → `/w/transactions#booking=<id>`.
4. **Paid now > 0** + known sale → nested `customer_payment` with `allocate_to_booking` → real receipt + allocation (never invents sale). Unknown sale → payment, allocate false → customer credit.
5. **Edit** → same `#booking=` URL, full-page `BookingEntry` revise (not modal).
6. **Labels:** Flight Depart/Return + Airline confirmation; Hotel Check-in/Out + Hotel confirmation; Car Pick-up/Drop-off + Rental confirmation; Other Start/End + Confirmation (+ What?).

---

## Step matrix

| Step | UI | Saved fields | List / money ledgers | Status |
|------|----|--------------|----------------------|--------|
| Open New booking | Bookings CTA / person New booking | — | `/w/new-booking` page shell | **OK** |
| No popup | `action('booking')` → page | — | No `setModal` for main booking | **OK** |
| Type | Flight/Hotel/Car/Other segs | `product` | Booking cell icon/name | **OK** |
| Customer | searchable party | `customer_id` | Customer column | **OK** |
| Travelers | paste / search | `traveler_ids` / new parties | Traveler subline | **OK** |
| Route / stay | type-dependent | `summary` + travel details | Booking trip title | **OK** |
| Sale | Sale price $ | `sale`, `sale_known` (blank → known false) | Sale or Incomplete ≠ $0 | **OK** |
| Cost | Cost $ | ops `components[].cost` | Cost or Incomplete | **OK** |
| Paid now + how/ref | Paid now / How paid / Ref | `customer_payment` | Paid; Balance ↓ if allocated | **OK** |
| Paid now > sale | Save disabled | none | — | **GAP** (vs MCI leftover credit) |
| Sale blank + Paid | Paid now | payment, `allocate_to_booking:false` | Paid; Balance Incomplete; wallet credit | **OK** |
| Booked through | source method | `channel`, `source_method_id` | Booking subline | **OK** |
| Date booked | Date booked | `booked_on` | Booked … | **OK** |
| Type dates | Depart/Check-in/Pick-up… | `travel_start` / `travel_end` | travel span; missing stays missing | **OK** |
| Confirmations | where-booked + type conf | refs / confirmations | subline | **OK** |
| Notes | Notes | ops notes | note record | **OK** |
| How-booked presets | Expand only | ops `how_booked` | detail / filters | **OK** (Simple uses through) |
| Live profit / owed | footer strip | derived | display only | **OK** |
| Save | Save | `booking` (+ payment) | list columns | **OK** |
| Save and open | Save and open | same | `#booking=` | **OK** |
| Edit | Edit on booking | `revise` + money followups | same URL | **OK** |
| List columns | Customer…Status | — | mock headers | **OK** |
| Status chips | one Badge | — | follow **or** reservation; no `+N more` | **GAP** |
| Filters | Incomplete vs Needs review | — | logic OK; mock wording | **GAP** |
| Modal residual | `!pageMode` backdrop | — | latent if `bookingEntryEnabled` false | **GAP** |

---

## Type → labels (rule 03) — verified

| Type | Start | End | 2nd confirmation | Code |
|------|-------|-----|------------------|------|
| Flight | Depart | Return (Simple forces RT) | Airline confirmation | `travelDateLabels` / `bookingTypeConfirmationLabel` |
| Hotel | Check-in | Check-out | Hotel confirmation | same |
| Car | Pick-up | Drop-off | Rental confirmation | same |
| Other | Start | End | Confirmation (+ What?) | same |

Missing end stays missing (`bookingTravelEndMissingMessage`) — never fake span.

---

## Money (rule 08) — Paid now

| Behavior | Status | Where |
|----------|--------|-------|
| Known sale + Paid now → receipt + allocate | **OK** | `booking-entry.tsx` ~2803–2815; `finance` `postPayment` |
| Never invents sale | **OK** | blank → `sale_known: false` |
| Unknown sale + Paid now → credit | **OK** | `allocate_to_booking: false` |
| Paid > sale on create | **Blocked** | UI disables Save; steers to Payments — unlike Money came in leftover→credit |
| Card fee | **OK** | separate lines; needs allocate |

---

## Breaks / mismatches / dead edges

1. **Status column** — Rule 02: reservation chip + one follow-up + `+N more`. UI shows only `follow.primary` **or** reservation (`workspace.tsx` ~2316–2324); `follow.more` unused.
2. **Primary filter label** — Mock: Needs review. App shows **Incomplete** (alias; same `bookingListNeedsReview` logic) plus Needs dates / Seller unpaid / Owed.
3. **Paid now > sale** — Create blocks; footer can still imply credit while Save disabled — confusing vs MCI leftover.
4. **Residual modal path** — `booking-entry.tsx` still has `modal-backdrop` when `presentation !== 'page'`; legacy if `bookingEntryEnabled` false.
5. **Stale past-date titles** — `travelStartPast` / `travelEndPast` hard-coded `false` (~1448) but copy still mentions “cannot be in the past.”
6. **`sale: baseSale ?? 0` with `sale_known`** — correct if paired forever; Incomplete display depends on `sale_known` (do not regress).
7. **How-booked depth** — Simple = Booked through only; full presets live in Expand (Plan-required — OK if staff know to Expand).

---

## Ordered fix backlog (Prompts 2–5)

| # | Prompt | Fix | Why |
|---|--------|-----|-----|
| 1 | **2** | Status: reservation + primary follow-up + `+N more` | Mock list correctness |
| 2 | **2** | Rename filter Incomplete → **Needs review** (keep Needs dates) | Mock wording |
| 3 | **3** | Paid-now overpay: Owner call — allow allocate-capped + leftover credit **or** clarify copy / remove misleading Credit footer | Plan 08 vs MCI parity |
| 4 | **3** | Hard-fail / quarantine modal booking path when page entry enabled | Rule 07 |
| 5 | **3** | Clean stale past-date validation titles | Dead copy |
| 6 | **4** | Regression: Simple Other (What? + Start/End) → save | Type path |
| 7 | **4** | Regression: Unknown sale + Paid now → payment, 0 alloc, Incomplete Balance | Money integrity |
| 8 | **4** | Edit money: raise Paid → payment+allocate; lower Paid blocked | Edit path |
| 9 | **5** | Simple Expand hint: Booked through ≠ full How-booked presets | Plan depth discoverability |
| 10 | **5** | QA smoke: Flight RT + Paid now on qa.padovatravel.com; list Sale/Paid/Balance + Payments receipt | Hosted proof |
| 11 | **5** | Staff permission note: no `edit_customer_charges` → Paid stays unallocated credit | ACL honesty |

**Do not:** change sheet KPI math; invent sale/dates; reintroduce booking popup as primary UX; deploy Production.

---

## QA note

Same app code as local on https://qa.padovatravel.com. Synthetic QA DB; New booking posts real QA bookings when used — keep sheet All-time coverage independent (783/772/11). Prefer local synthetic tests first; QA smoke in Prompt 5.

---

## READY FOR PROMPT 2
