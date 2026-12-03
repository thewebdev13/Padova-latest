# Prompt 4/8 — TC voucher, Travel Credit, online price wired correctly

**Date:** 1 December 2026  
**Production:** LOCKED  
**READY FOR PROMPT 5**

## What shipped

| Sheet / PM column | Entry place | Behavior |
|-------------------|-------------|----------|
| online price | Simple optional Online price | Reference only — never overrides typed Sale |
| Paid Cash | Simple Paid Cash evidence | Evidence → Money came in / Paid now post (staff confirms) |
| TC voucher paid | Simple TC voucher evidence | Evidence → Credits & points / Owned value (face ≠ basis) |
| Payed TC / Travel Credit | Cap1 group (Prompt 3) + Credits deep links | Credits CTA — never auto-asset |
| Voucher / credit use | Expand Cost · Owned value | Pick Credits balance; face cue + basis cue; deep link to acquire |

## Rules kept

1. **Face ≠ basis** — booking cost when spending Owned value uses proportional **cost basis**; face is quantity/evidence. Cue on inventory pick.
2. **Paid Cash / CC / Zelle** → Money came in or Paid now methods (deep links) — not free-text forever; staff posts.
3. **Online price** visible as reference (Simple optional + Expand comparable) — does **not** override Sale.
4. Deep links to **Credits & points** when acquiring/using; **Money came in** when posting cash.

## Verify — sale + partial cash + voucher (no double profit)

| Check | Result |
|-------|--------|
| Sale | $200.00 (20000¢) |
| Voucher face used | $50.00 face from $100 face / $80 basis batch → **$40.00 basis** on booking |
| Card / cash funding | $60.00 |
| `funding_cost` | **$100.00** (= 40 + 60) — not face+cash+basis |
| Profit | **$100.00** (sale − cost) |
| Customer paid (Cash) | $60.00 → AR left $140.00 |
| Asset left | $50.00 face · $40.00 basis |
| Sheet evidence | Paid Cash → post-receipt CTA; TC → Credits CTA; online → review reference |
| Online vs Sale | Typed Sale unchanged when online filled |

Tests: `tests/booking-credits-online.test.ts` + related Simple/sheet/Cap1 → **20/20**.

## Files

- `src/lib/booking-credits-online.ts` (new) — online reference, face/basis cue, patches, deep-link paths
- `src/components/booking-entry.tsx` — Simple Online / Paid Cash / TC fields; persist patches; Owned value cue + Credits link
- `src/components/booking-entry-expand-preview.tsx` — voucher face≠basis copy
- `src/lib/booking-derived.ts` — PRIMARY coverage: online / Paid Cash / TC → `simple`
- `src/lib/cap1-pm-entry.ts` — `bookingSheetEvidenceSources` merges live PRIMARY evidence
- `src/lib/booking-revise-entry.ts` — revise seed for online / Paid Cash / TC
- `src/lib/sheet-evidence.ts` — online price as review reference
- `src/app/globals.css` — sheet-extras linkish
- `tests/booking-credits-online.test.ts` (new)

## READY FOR PROMPT 5
