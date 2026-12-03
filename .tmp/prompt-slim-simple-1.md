# Prompt 1/7 — Simple New booking = Excel daily columns ONLY

**Date:** 1 December 2026  
**Production:** LOCKED  
**READY FOR PROMPT 2**

## Verdict

Simple `/w/new-booking` is a short Excel-like card: no instructional walls, no Sabre/Account/Paid Cash/TC dump. Depth stays on Expand. Behavior unchanged (Paid now still posts receipt+allocate; blank Cost stays Unknown ≠ $0; dedicated page).

## Simple fields (shown)

Customer · Travelers (Pax) · Route/stay (type-aware) · Sale price · Cost · Paid now · How paid · Reference · Date booked · type travel dates · Confirmation(s) · Booked through · Notes · optional quiet **Online price (reference only)** · short **Expand** link.

## Moved to Expand

Sabre · Voucher/hotel confirmation · Account · $$/% · Cap1 PM strip (fields only, no help essay) · Paid Cash · TC voucher / Travel Credit evidence · How booked depth · Costs/Vouchers/Extras/Referrer/Documents tabs.

## Conditional

- Type Flight/Hotel/Car/Other → date + confirmation labels only (no route essays).
- Cap1 channel → Cap1 confirmation on Simple; full Cap1 strip on Expand Costs (no paragraph of help text).

## Removed sermon / clutter

- “Expand for Costs… Never invent sale from Paid columns…”
- Blank=Unknown / Does not override Sale / Same Cap1 trip / Airline locator / Search or type / Commas paste / Where or who / Later payments / Face≠basis CTAs on Simple
- Empty hint-lane spacers under money/confirm rows

## Verify

| Check | Result |
|-------|--------|
| Screenshot | `.tmp/prompt-slim-simple-1-shots/simple-new-booking.png` — short form, Expand link only |
| DOM checks | `.tmp/prompt-slim-simple-1-shots/checks.json` — banned essays **[]**; required labels present |
| Tests | `booking-excel-simple-primary` · `booking-entry-mock-simple-shell` · `booking-credits-online` · `booking-entry-short-path` · Cap1 + Expand coverage — pass |
| Sheet KPIs | Untouched (783 / 772 / 11 / $1,053,111) — no payment invent from Paid text |
| Entry | Dedicated page (`presentation=page`), not popup |

## Files

- `src/components/booking-entry.tsx`
- `src/components/cap1-pm-field-group.tsx`
- `src/lib/booking-derived.ts` (`PRIMARY_SIMPLE_COVERAGE`)
- `src/lib/excel-booking-expand-coverage.ts`
- `src/app/globals.css`
- related shell/coverage tests
