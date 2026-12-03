# Prompt 7/8 — Align visible product with Financial Customer Knowledge Handoff

**Handoff (READ ONLY, private — not imported / not replayed):**  
`/Applications/MAMP/htdocs/testdo/Padova-Financial-Customer-Knowledge-Handoff-2026-11-27`  
Sources read: `README.md`, `HANDOFF.md`, `investigations/owner-business-rules.md`  
**Production:** LOCKED · No handoff batch replay · No unlinked source → new receipt

---

## Checklist (prompt)

| Check | Result | Evidence |
| --- | --- | --- |
| Customer ≠ traveler ≠ payer ≠ channel ≠ supplier on New booking | **PASS (fixed)** | Customer + Travelers on Simple; **Booked through** = `source_method_id`; **Travel supplier** = `provider_id` (Simple + Expand); **Paid by** optional when Paid now > 0 (defaults customer); **Purchased From** on Expand when Outside seller |
| Receipt ≠ sale | **PASS** | Sale / Paid now separate; Paid now → one receipt + capped allocate; leftover credit; card fee separate |
| Voucher face ≠ basis | **PASS** | Credits / Owned value / Expand voucher copy; face + remaining basis; never double-count |
| No UI inviting auto-post from Paid sheet text | **PASS (copy fix)** | Sheet evidence: **Confirm receipt…** (was Post receipt…) → opens MCI seed only; “nothing posted yet”; never invents receipt |
| Unresolved / Needs review reachable without MORE clutter | **PASS (daily)** | Bookings **Needs review** chip; Payments **Unallocated**; sidebar **To-do** in `SIDEBAR_DAILY_PAGES` — not under More |
| Gaps listed → fix or Owner defer (no silent skip) | **PASS** | See matrix below |

---

## Gaps → FIX vs Owner defer

| # | Handoff need | Action |
| --- | --- | --- |
| 1 | Travel supplier visible on dedicated New booking | **FIXED** — Simple dates row + Expand Costs / facts strip |
| 2 | Purchased From when Outside seller on page Expand | **FIXED** — Expand How/Costs Purchased From select → cost `seller_id` |
| 3 | Payer ≠ Customer on Paid now | **FIXED** — UI Paid by + `customer_payment.party_id` + auto `booking_payers` when distinct |
| 4 | Expand “Booked through” must not resolve seller IDs | **FIXED** — `channelName` from `bookingSourceMethods` / `source_method_id` |
| 5 | Sheet CTA must not sound like one-click post | **FIXED** — Confirm receipt… |
| 6 | Full Unresolved register (70 no charge / 127 no obligation / 39 unallocated / quarantine 947 legacy review_cases) | **OWNER DEFER** — daily Needs review + Unallocated + To-do suffice for now; dedicated register = next track (see prior `.tmp/handoff-alignment-next.md` §4) |
| 7 | Bank / ScanPay match → confirm → post queue | **OWNER DEFER** — proposal-only rule already enforced; full match UI not this prompt |
| 8 | Alias keep-separate UX / directory merge tools | **OWNER DEFER** — handoff alias JSON stays evidence; do not auto-merge |
| 9 | Commission / referral payable gating per booking terms | **OWNER DEFER** — Money Back / Expected commissions exist; per-deal IATA 10/90 verify later |
| 10 | Named voucher integrity cases (411522, 770 Tours unpaid, etc.) | **OWNER DEFER** — case/data work; face≠basis UI already present |
| 11 | Live receipt-linking completeness vs handoff arithmetic gaps | **OWNER DEFER** — allocate workflow exists; do not invent certified AR from sheet–live gaps |

---

## Code touched

- `src/components/booking-entry.tsx` — Travel supplier, Paid by, channel/supplier Expand props, payer on save
- `src/components/booking-entry-expand-preview.tsx` — channel vs supplier strip; Travel supplier + Purchased From editors
- `src/lib/finance.ts` — optional `customer_payment.party_id`; authorize third-party payer on create
- `src/components/sheet-evidence-panel.tsx` + coverage/tests — Confirm receipt…
- `src/app/globals.css` — mock dates / supplier / facts-strip columns

**Not done (forbidden):** import handoff tables into prod; replay proportional-fee or other batches.

---

## Verification

- `tests/sheet-evidence.test.ts` — 5/5 pass
- Typecheck: project `tsc` exit 0 (pre-existing test `any` noise only)
- Manual role separation: Customer / Travelers / Booked through / Travel supplier / Paid by / Purchased From are distinct fields on New booking Simple + Expand

**READY FOR PROMPT 8**
