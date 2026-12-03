# Prompt 4/6 — Align next work with Financial Customer Knowledge Handoff

**At:** 2026-11-30  
**Handoff (READ ONLY, private — not in Git):**  
`/Applications/MAMP/htdocs/testdo/Padova-Financial-Customer-Knowledge-Handoff-2026-11-27`  
**Mandatory sources:** `README.md`, `HANDOFF.md`, `investigations/owner-business-rules.md`  
**Production:** LOCKED  
**QA sheet Sale Price track:** DONE separately (783 / $1,053,111.00) — **do not confuse** with this Nov 27 **live production** capture.

## Layer distinction (critical)

| Layer | What it is | App today |
|-------|------------|-----------|
| **QA sheet world** | Synthetic QA + PRIMARY/PM CSV → All-time KPIs 783 / 105311100¢ | Done (Excel-replacement prompts) |
| **Handoff world** | Live prod snapshot **2026-11-27 09:47 UTC** + owner Q/A + vouchers/credits/bank/aliases/unresolved | Different population (e.g. 565 live bookings, 95 customers, 105 receipts) — investigation/migration truth |

Do **not** invent money, replay fee batches, or auto-post from unlinked bank/sheet payments.

---

## 1. Top Owner rules the UI must obey

From owner-business-rules + HANDOFF (UI-facing):

1. **Roles stay separate:** customer (billed) ≠ traveler ≠ payer ≠ booking channel ≠ travel supplier ≠ acquisition/asset seller. Never merge people from shared card/phone/surname/invoice name.
2. **Sale ≠ receipt:** customer sale is charged amount; payment is entered **once** then allocated (many↔many). Do not invent three receipts from one ACH.
3. **Unknown ≠ $0:** missing cost/sale/basis/date stays Incomplete / Needs review — never guess.
4. **Face ≠ Padova cost:** voucher/credit/points face value ≠ acquisition basis; reuse of an asset is not new profit.
5. **Funding components stay distinct:** card + existing credit + voucher on one booking; Cap1 price-match creates **new** credit with provenance — do not double-count when reused.
6. **Supplier obligation ≠ supplier payment;** customer AR down only when money is **allocated** to that booking.
7. **Bank / Zelle / email / sheet Paid text = proposal only** until a person confirms (Money came in / Credits / Refunds).
8. **Do not replay** completed proportional-fee batches or turn unlinked historical source payments into new live receipts.
9. **Aliases are owner decisions:** preserve original labels + approved canonicals (Shraga, Lonely Cat, Stefansky variants stay as owner said; Natan Cohen ≠ Vienna Natan).
10. **Powerful underneath, simple on top:** advanced funding/assets appear when needed — do not force rigid “voucher booking” types.

---

## 2. Handoff record classes → existing app screens

| Handoff class | App surface (today) | Notes |
|---------------|---------------------|--------|
| Live bookings / charges / AR gaps | **Bookings** (+ Incomplete / Needs dates / Owed) | Sheet glance + Sheet evidence on booking Payments |
| Receipts + allocations + unallocated | **Payments** / **Money came in** | Unallocated remainder = customer credit path |
| Customer / traveler / payer parties | **Customers** (+ booking travelers / payers) | Directory ≠ auto-merge aliases |
| Aliases / relationships | Evidence in import/review; **Customers** search | Full alias register UX still thin |
| Supplier obligations / payments | Booking **Costs** / seller unpaid; supplier pay | Live supplier profile export is sparse vs history |
| Vouchers / credits / Cap1 / points | **Credits & points**, Trade desk, booking **Vouchers** | Face + basis; Cap1 by profile |
| Customer / supplier refunds | **Refunds** | Promised ≠ received |
| Commissions / referrals | **Expected commissions**, Money Back, Partnerships | IATA 10/90 etc. need per-booking terms |
| Bank transactions / match candidates | Source evidence; **proposal only** | No auto-post from bank notice |
| Review cases / tasks / unresolved | **To-do**, Attention / Follow-up, Owner review index | 947 open review_cases = legacy migration noise ≠ 947 new questions |
| Sheet / PM source rows | Booking **Sheet evidence** panel | CTA → MCI / Credits; never auto-posts |
| WhatsApp / owner Q&A | Outside day-to-day CRM UI | Index for analysts — not a staff ledger |

---

## 3. Top 8 unresolved / high-value workstreams **not** finished by Excel-replacement

(From HANDOFF unresolved register + narrative; overlaps expected.)

1. **Live receipt linking completeness** — large gaps (e.g. Lonely Cat / Shraga live sale vs linked receipts). Arithmetic “balance” ≠ certified AR. Need allocate/link workflow against source payments **without** inventing cash.
2. **Unresolved register UX** — 70 no charge, 127 no supplier obligation, 39 unallocated receipts, 947 legacy review cases, 11 tasks. Staff need a clear, overlapping-aware register (not one scary badge).
3. **Voucher / credit / Cap1 integrity** — named positions (411522, 945743, 878346, 747438, 210799); face vs basis; sale to 770 Tours unpaid; no duplicate assets (AOLZSU / BUPYP8).
4. **Alias + relationship integrity in UI** — owner-approved combines vs keep-separate; payer-for-customer vs traveler; reject invoice-only identity merges.
5. **Bank / ScanPay match → confirm → post** — candidates only; never auto-receipt; fee proportional rules already decided (don’t replay batch).
6. **Seller / acquisition source depth** — channel ≠ supplier ≠ asset seller; historical sellers mostly still in source evidence, not live supplier directory.
7. **Specific open cases** (examples): Robert 210799 refund date/account; GISLVP promised $479.10 not received; Prager Zelle 23¢; B7W5UY travel-credit origin; Stefansky $50.60 invoice purpose; Srulys check/commission split.
8. **Commission / referral payable gating** — expected vs received; referral only after commission where deal says so; IATA retention verify per booking.

---

## 4. Proposed **ONE** next implementation track (after Prompt 6)

### **Track: Unresolved / Needs-review work queue (evidence-first, no posting engine)**

**Why this track:** Unblocks staff to work the live gaps the handoff describes, reuses existing Payments / Credits / Sheet evidence / To-do, and **does not** invent receipts or replay batches.

**Scope (post–Prompt 6):**

- Owner/staff **Unresolved register** page (or To-do expansion) fed by safe live queries: unallocated receipts, bookings with Incomplete sale/cost, open tasks — **exclude or quarantine** the 947 legacy review_cases unless Owner marks them actionable.
- Row → deep-link to booking Payments (Sheet evidence), Payments allocate, Credits, Refunds.
- Explicit copy: “Source evidence · Needs review — confirm before posting.”
- Optional later: alias lookup panel (read-only from approved alias JSON) — not merge tools.

**Out of scope for that track:** auto-post from bank; replaying fee batches; rewriting certified AR from sheet–live arithmetic gaps; Production unlock.

---

## 5. Optional tiny QA UX (this prompt — safe)

Already supported path made clearer (no new money posting):

- Booking detail: when `historical_sources` exist → **“Sheet evidence · Needs review”** button jumps to Payments tab panel.
- Sheet evidence panel title/copy: stresses Needs review + never invents a receipt.

Files: `src/app/workspace.tsx`, `src/components/sheet-evidence-panel.tsx`, `src/app/globals.css`.

---

## Checklist

- [x] Handoff README / HANDOFF / owner-business-rules read (private; no PII committed)
- [x] QA sheet KPI track distinguished from live handoff snapshot
- [x] Owner UI rules summarized
- [x] Record class → screen map
- [x] Top 8 unfinished workstreams
- [x] One next track proposed (Unresolved / Needs-review queue)
- [x] Tiny evidence cue only; Production LOCKED; no unlinked payment → receipt

## READY FOR PROMPT 5
