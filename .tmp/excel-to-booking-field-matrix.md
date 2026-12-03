# Excel → New booking field matrix (gaps only)

**Date:** 1 December 2026  
**Prompt:** 1/8 — Study BOTH client CSVs → New booking field matrix  
**Sources:** `docs/client-csv/2026 Accounting - accounting.csv` (PRIMARY), `docs/client-csv/PM accounting 2026 - 2026 accounting.csv` (PM), `src/lib/how-booked.ts`, `src/components/booking-entry.tsx`, rules `03` / `07` / `08`, `docs/client-csv/PM_UNMATCHED_OR_REVIEW_NOTES.md`, Plan extract + handoff §6.1–6.2.  
**No UI rewrite.** Production LOCKED. → READY FOR PROMPT 2

---

## Hard rules (apply to every row)

| Rule | Meaning for New booking |
|------|-------------------------|
| **Sale Price = sale** | Authoritative customer charge. Never invent from Paid / Payed\* / online / Original Rate / new rate. |
| **Paid / Paid Cash / Payed CC / Payed TC** | Receipt **or** funding **evidence** — never invent sale; never auto-post payment without a person. |
| **Paid ≠ Paid Cash** | **Paid** = customer→Padova status/method text. **Paid Cash** = card/cash used to **fund the reservation** (supplier-side), not customer receipt. |
| **TC voucher / Travel Credit** | Credits & points / voucher / Cap1 credit. **Face ≠ cost basis.** Spend at face as cost; acquire/apply explicit. |
| **Cap1 Reference ≠ second booking** | Same Cap1 trip as PRIMARY — attach evidence only (`PM_UNMATCHED_OR_REVIEW_NOTES.md`). |
| **online price / Original Rate / new rate** | Comparison or Cap1 rate context per Plan — not AR; not a second sale. |
| **$$ / %** | Plan supports % off comparable online + fixed margin $. Sheet **% ≈ sale÷online** (~93% of filled). Sheet **$$** usage varies → Expand helper / evidence, never override typed sale. |

---

## Fill-rate notes

- **PRIMARY:** 815 CSV rows; **783** priced Sale Price (772 nonzero + 11 zero). Fill rates below use all 815 rows.
- **PM:** 1033 CSV rows; **~651** “active” (Cap1/PNR/client/price present); **382** empty. Table shows fill on **all 1033** and **active %** where useful.
- Neither sheet has a **Type** column — product is inferred (PRIMARY Route/stay is almost all `XXX - YYY` flight patterns).

---

## 1) PRIMARY — every column

| # | Column | Fill | Meaning (handoff/Plan) | Maps to today | Conditional | Gap? |
|---|--------|-----:|------------------------|---------------|-------------|------|
| 0 | Customer | 98.7% | Customer / descriptive label | **Simple** customer party | Always | Blank+priced → Needs Review (never invent name) |
| 1 | $$ | 62.3% | Extra billing/pricing amount; usage varies (≠ sale−cost in practice) | **Expand** Fixed Margin $ *or* evidence note | Expand pricing | **PARTIAL** — not a dedicated $$ field; do not treat as sale |
| 2 | % | 62.5% | Factor ≈ sale÷online (~0.90) | **Expand** `discount_percent` when pricing = % off comparable | Expand + online filled | **PARTIAL** — Plan has % off online; sheet % not auto-wired from import into entry |
| 3 | Sale Price | 96.1% | Customer selling price | **Simple** Sale $ | Always | **OK** — authoritative |
| 4 | Paid | 85.3% | Customer payment **status/method free-text** (Zelle, CC, down, na…) | **Payments** Paid now $ + How paid / MCI; sheet text = evidence | Always (receipt path) | **GAP** — Simple is numeric Paid now; sheet is free-text status. Never invent sale or auto-receipt from text |
| 5 | cost | 95.5% | Padova cost when known | **Simple** Cost $ / Expand cost lines | Always; How-booked shapes lines | **OK** (Unknown ≠ 0) |
| 6 | Paid Cash | 63.2% | **Funding** card/cash on the reservation (not customer→Padova) | **Expand** cost line Cap1 card / Padova payment; **not** Paid now | How booked Cap1 / Cash·GDS / card | **GAP** — easy to confuse with customer Paid; needs Cap1/card cost labeling |
| 7 | TC voucher paid | 47.1% | Voucher/TC **face** used toward trip | **Credits** / Expand **Owned value** / voucher use | How booked Voucher/credit *or* Cap1 old credit | **GAP** — face≠basis UX; must not invent asset or sale |
| 8 | online price | 81.6% | Comparable / reference online | **Expand** `comparable_price` (Plan % off online) | Expand pricing | **PARTIAL** — field exists collapsed; staff may leave Manual sale + note online as evidence |
| 9 | Pax | 80.7% | Traveler names | **Simple** Travelers | Always | **OK** |
| 10 | Route/stay | 79.3% | Route or stay text | **Simple** Route/summary | Type labels via product | **PARTIAL** — no Type col; Hotel/Car rare on this sheet; return/check-out not on sheet |
| 11 | date booked | 78.3% | Booked-on | **Simple** Date booked | Always | **OK** (missing → Needs dates) |
| 12 | Date of travel | 79.6% | Travel start (usually one day) | **Simple** Depart/Check-in/Pick-up | Type=Flight\|Hotel\|Car | **PARTIAL** — Return/Check-out/Drop-off often missing on sheet |
| 13 | airline Confirmation | 83.1% | Airline PNR | **Simple** Airline confirmation (Flight) | Type=Flight | **OK** when Type=Flight |
| 14 | sabre | 7.4% | GDS/Sabre or misc (sometimes a name) | Expand Booked-through / `booking_source_confirmation` | How booked Cash/GDS | **MISSING** dedicated Sabre/GDS PNR vs airline PNR |
| 15 | voucher/airline hotel confirmation | 5.3% | Hotel / voucher / alt supplier ref | **Simple** Hotel confirmation *or* Credits voucher id | Type=Hotel **or** voucher path | **PARTIAL** — dual meaning; hotel conf OK; voucher stock ≠ text |
| 16 | account | 1.3% | Account/profile free-text | Expand Cap1/FHR `source_profile` / notes | Cap1 / FHR / points | **PARTIAL** — rare on PRIMARY; profile picker exists when How booked shows it |
| 17 | cap1 confirmation | **0.0%** | Cap1 Travel id (empty on PRIMARY export) | Expand Cap1 source confirmation | How booked=Capital One | **OK structure** — live Cap1 ids live on **PM Cap1 Reference** |
| 18 | notes | 2.2% | Ops/finance free text | **Simple**/More notes | Always | **OK** |
| 19 | *(trailing blank)* | 0.5% | CSV artifact | Ignore | — | structural |

---

## 2) PM — every column

| # | Column | Fill (all / active) | Meaning | Maps to today | Conditional | Gap? |
|---|--------|---------------------|---------|---------------|-------------|------|
| 0 | % | 5.4% / 8.6% | Occasional factor | Expand % helper / ignore | Cap1 pricing rare | structural / low |
| 1 | client | 7.6% / 12% | Customer hint | Match to PRIMARY customer | Cap1 attach | evidence (not New booking create) |
| 2–3 | *(blank)* | ~0.7% | Artifact | Ignore | — | structural |
| 4 | PRICE GIVEN TO CLIENT | 62.3% / 98.9% | Quoted sale on Cap1 trip | Evidence on **existing** booking — **≠ second sale** | Cap1 | **OK rule** — never New-booking sale invent |
| 5 | charged | 0.5% / 0.8% | Inconsistent extra | Ignore / More note | — | ignore |
| 6 | new rate | 60.7% / 96.2% | Rate after approved PM | Cap1 cost context / Money Back | How booked Cap1 + price match | **PARTIAL** — not on Simple; Expand/Money Back |
| 7 | Payed CC | 51.2% / 81.3% | Original **card funding** | Expand Cap1 **card** cost line; evidence→MCI only if Owner posts | Cap1 | **GAP** — must not become Sale or customer Paid now |
| 8 | Payed TC | 36.3% / 57.6% | **Old** Cap1 credit consumed | Expand Cap1 **old credit** / Credits spend @ face | Cap1 + owned credit | **GAP** — face≠basis; never invent asset |
| 9 | Original Rate | 62.8% / 99.7% | Original portal rate | Cost / comparable context | Cap1 | **PARTIAL** — evidence or cost; ≠ sale |
| 10 | Name of Passengers | 62.2% / 98.8% | Travelers | Simple travelers (on PRIMARY booking) | Always on create | OK via PRIMARY |
| 11 | Route | 62.9% / 99.8% | Route | Simple route | Flight | OK via PRIMARY |
| 12 | Date of Booking | 63.0% / 100% | Booked-on | Simple date booked | — | OK via PRIMARY |
| 13 | Date of Travel | 62.9% / 99.8% | Travel date | Simple travel start | Type dates | OK via PRIMARY |
| 14 | Airline refrence | 62.7% / 99.5% | Airline PNR | Simple Airline confirmation | Flight | OK / matcher |
| 15 | Account Under | 62.8% / 99.7% | Cap1 profile / card ending | Expand `source_profile` | How booked=Capital One | **PARTIAL** — picker exists; sheet string→profile match soft |
| 16 | Cap1 Reference | 62.5% / 99.2% | Cap1 Travel reservation id | Expand Cap1 confirmation / matcher | How booked=Capital One | **OK** — **≠ second booking** |
| 17 | Travel Credit | 59.7% / 94.8% | **NEW** price-match credit | Credits & points / Money Back Cap1 credit | Cap1 after PM approved | **GAP** — explicit Received only; never auto-asset |
| 18 | Website | 56.7% / 90.0% | Comparison site | Expand note / comparable source | Cap1 PM | **MISSING** first-class Website on entry |
| 19 | Worked | 60.3% / 95.7% | PM request status (Done…) | Money Back / follow-up status | Cap1 PM | **MISSING** on New booking (post-save Money Back) |
| 20 | Denied Rate | 30.7% / 48.7% | Denial / mixed notes | Money Back denied | Cap1 PM denied | **PARTIAL** / review |
| 21 | Denied Amount | 32.4% / 51.5% | Often **agent name**, not $ | More note / agent quality | Cap1 | **GAP** — mislabeled sheet col |
| 22 | not cap1 | 100% / 100% | Non-Cap1 flag | How booked ≠ Capital One | Always on PM | **MISSING** as entry flag (import only) |
| 23 | NOTES | 0.8% / 1.2% | Ops notes | Notes | — | OK |
| 24 | Agents to avoid | 0.2% / 0.3% | CS quality | Sources / More | Cap1 PM calls | **MISSING** (low fill — backlog later) |
| 25 | Good Agent | 2.4% / 3.8% | CS quality | Sources / More | Cap1 PM calls | **MISSING** (low fill — backlog later) |

---

## 3) Conditional show matrix (New booking)

| Show when | Fields / sheet columns |
|-----------|------------------------|
| **Type = Flight** | Depart / Return; Airline confirmation; Route `XXX-YYY`; sabre/GDS conf (gap) |
| **Type = Hotel** | Check-in / Check-out; Hotel confirmation; Route/stay as property |
| **Type = Car** | Pick-up / Drop-off; Rental confirmation |
| **How booked = Capital One** | Source profile (Account Under); Cap1 Reference; card amount (Payed CC / Paid Cash); old credit (Payed TC); price-match Travel Credit **after** save; Website note |
| **How booked = Points (Padova-owned)** | Program; account; points used; batch cost; cash taxes |
| **How booked = Voucher / credit** | Which voucher/credit; face as cost; optional Sruly $30 |
| **How booked = Outside seller** | Seller; agreed cost; paid/unpaid; BP points info-only |
| **How booked = Hotel with commission** | Property; commission payer; how hotel paid |
| **How booked = FHR / program rate** | Whose account (profile); perks in More |
| **How booked = Cash / GDS** | Booked through; commissionable; Sruly $50/PNR; sabre |
| **Pricing Expand** | online price → comparable; % → discount_percent; $$ → fixed margin / evidence |

---

## 4) Simple vs Expand vs Payments vs Credits (summary)

| Layer | Sheet columns that belong here |
|-------|--------------------------------|
| **Simple** | Customer, Pax, Route/stay, Sale Price, cost, Paid→Paid now (numeric only), date booked, travel date(s), type confirmations, notes |
| **Expand / How-booked** | %, $$, online price, Paid Cash (funding), sabre, account, Cap1 Reference, Account Under, Payed CC/TC as cost roles, Original/new rate context, Website |
| **Payments / MCI** | Customer **Paid** free-text → person confirms receipt; never from Payed CC/TC alone |
| **Credits & points** | TC voucher paid, Payed TC (spend), Travel Credit (new Cap1 credit) — face≠basis; explicit acquire/apply |
| **Not New booking** | PM Worked/Denied/agents; unmatched PM queue; Cap1 ≠ second create |

---

## 5) Gaps only (actionable for New booking)

1. **Paid free-text vs Paid now $** — staff Excel habit ≠ Simple numeric; need clear “status/evidence vs receipt” without inventing sale.  
2. **Paid Cash / Payed CC as funding cost** — Cap1/card lines labeled; not customer AR.  
3. **TC voucher / Payed TC / Travel Credit** — Credits path @ face; basis separate; no auto-asset.  
4. **% + online price → Expand pricing** — wire/staff-guide Plan % off comparable; typed Sale stays king.  
5. **$$** — Expand-only / evidence; do not map to sale.  
6. **Sabre vs Airline PNR** — missing distinct GDS confirmation.  
7. **Return / Check-out / Drop-off** — sheet often single travel date; Type-conditional second date Incomplete OK.  
8. **Cap1 pack** — Cap1 Reference + Account Under on Expand when Capital One; never second booking from PM.  
9. **Website / Worked / Denied\*** — Expand More or Money Back; not Simple.  
10. **Agents Good/Avoid** — optional Sources later (low fill).

---

## 6) Ordered backlog — Prompts 2–7

| Prompt | Focus | Why |
|--------|-------|-----|
| **2** | Cap1 How-booked entry pack (Reference, Account Under, card/old-credit cost lines) — **no second booking** | Daily Cap1; PM columns drive Expand; hard rule Cap1 ≠ sale |
| **3** | Paid vs Paid Cash vs Payed CC/TC labeling + Paid now / MCI confirm path | Prevents inventing sale/receipts; rule 08 |
| **4** | online price + % (+ $$ Expand) pricing helpers | Plan % off online; Sale Price remains authoritative |
| **5** | TC voucher / Travel Credit / Payed TC → Credits & points @ face≠basis | Credits integrity |
| **6** | Type-conditional dates + dual confirmations (Airline vs Sabre vs Hotel/voucher) | Mock Type labels + sheet conf gaps |
| **7** | Cap1 PM follow-ups on Expand/Money Back (Website, Worked, Denied) + unmatched review link | Close PM Excel habit without New-booking clone |

**Out of scope for 2–7:** UI rewrite of whole app; auto-post from Paid/Payed\*; changing sheet KPI math 783/772/11/$1,053,111.00; Production unlock.

---

## READY FOR PROMPT 2
