# Prompt 2/8 — Simple New booking captures PRIMARY day-to-day facts

**Date:** 1 December 2026  
**Based on:** `.tmp/excel-to-booking-field-matrix.md` / `.tmp/excel-to-booking-gaps.json`  
**No QA deploy** (local). Production LOCKED. → **READY FOR PROMPT 3**

## What shipped

Simple `/w/new-booking` (mock card) now covers every PRIMARY accounting column **on Simple** or with an **Expand CTA** (no Excel needed for a normal row).

| Change | Detail |
|--------|--------|
| Cost blank | Hint **Blank = Unknown (not $0)**; empty cost keeps `entry_placeholder` |
| Cap1 conditional | Booked through Cap1 / How booked Capital One → **Cap1 confirmation** + hint “not a second booking”; Cap1 profile picker in extras |
| Optional sheet extras | **Sabre / GDS**, **Voucher / hotel confirmation**, **Account** (or Cap1 profile) |
| Persist | `details.sabre`, `details.voucher_hotel_confirmation`, `details.account`; revise seeds them |
| Expand CTA | Link for **$$ / % / online price**, **Paid Cash**, **TC voucher** (face ≠ basis); never invent sale |
| Type rules | Depart/Return · Check-in/Out · Pick-up/Drop-off unchanged; Multi-city still Expand-only |
| Margin clutter | $$/%/comparable stay Expand — not on Simple money row |

## PRIMARY column checklist

| Column | Place | Status |
|--------|-------|--------|
| Customer | Simple customer | **simple** |
| $$ | Expand · Price (CTA) | **expand_cta** |
| % | Expand · Price (CTA) | **expand_cta** |
| Sale Price | Simple Sale price $ | **simple** |
| Paid | Simple Paid now $ + How paid + Reference | **simple** |
| cost | Simple Cost $ (blank = Unknown) | **simple** |
| Paid Cash | Expand · Costs funding (CTA) | **expand_cta** |
| TC voucher paid | Expand · Costs / Credits (CTA) | **expand_cta** |
| online price | Expand · comparable (CTA) | **expand_cta** |
| Pax | Simple Travelers | **simple** |
| Route/stay | Simple type-aware route | **simple** |
| date booked | Simple Date booked | **simple** |
| Date of travel | Simple type date labels | **simple** |
| airline Confirmation | Simple Airline/Hotel/Rental confirmation | **simple** |
| sabre | Simple optional Sabre / GDS | **simple** |
| voucher/airline hotel confirmation | Simple optional | **simple** |
| account | Simple optional / Cap1 profile | **simple** |
| cap1 confirmation | Simple when Cap1 channel | **simple** |
| notes | Simple Notes | **simple** |
| (trailing blank) | CSV artifact | **ignore** |

Source of truth constant: `PRIMARY_SIMPLE_COVERAGE` in `src/lib/booking-derived.ts`.

## Tests

`npx tsx --test tests/booking-excel-simple-primary.test.ts tests/booking-entry-mock-simple-shell.test.ts tests/booking-simple-create-match.test.ts` → **7/7 pass**.

## Hard rules kept

- Sale Price = sale (authoritative)
- Paid now posts real receipt (rule 08) — never invent sale from Paid text
- Cap1 confirmation ≠ second booking
- TC / Paid Cash → Expand (Prompt 3+ labeling)
- Unknown ≠ $0

## Files touched

- `src/lib/booking-derived.ts` — Cap1 helpers + `PRIMARY_SIMPLE_COVERAGE`
- `src/components/booking-entry.tsx` — Simple extras, Cap1 UI, cost hint, Expand CTA, persist
- `src/lib/booking-revise-entry.ts` — seed optional sheet fields
- `src/app/globals.css` — extras / CTA layout
- `tests/booking-excel-simple-primary.test.ts` (new)
- `tests/booking-entry-mock-simple-shell.test.ts`

## READY FOR PROMPT 3

Paid vs Paid Cash vs Payed CC/TC labeling + Paid now / MCI confirm path.
