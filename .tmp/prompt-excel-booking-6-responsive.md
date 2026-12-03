# Prompt 6/8 — UI/UX polish + booking-flow viewports

**Date:** 1 December 2026  
**Production:** LOCKED  
**READY FOR PROMPT 7**

## Fixes shipped

| Area | Change |
|------|--------|
| Sticky Save | Page New/Edit footer `position: sticky; bottom: 0` + safe-area; body `padding-bottom: 88px` so last fields stay visible |
| Touch | Save / Cancel / How-booked chips / list filter segs / Expand tabs ≥ **44px** |
| Overflow | Route/page `max-width: min(…, 100%)`; grids `minmax(0,1fr)`; sheet extras / Cap1 / $$/% collapse |
| Conditional groups | Cap1 + How-booked chips wrap; sheet extras 3→2→1 cols; dates stack on phone |
| Filters | Bookings primary filters 2-col then 1-col on narrow; min touch height |
| Dates | Date inputs full width, min-height 44px |
| Money came in | Fields / footer stack on ≤767; full-width Save |
| Brand | Padova green `#2a6a54` Save kept; no nested box strip on mobile page card |
| KPIs | Dashboard / sheet coverage **unchanged** (no Overview CSS edits) |

Breakpoints: `419` (390) · `767` (768) · `1023` (1024) · `1280` · `1440`.

## Viewport notes + screenshots

Fixture: `.tmp/booking-flow-responsive-fixture.html`  
Shots: `.tmp/prompt-excel-booking-6-shots/vw-*.png`

| Width | Pages checked (fixture) | Notes |
|------:|-------------------------|-------|
| **390** | Simple New booking, sticky Save | Single-column money/dates/extras; Save sticky bottom; green primary; **no horizontal scroll** · `vw-390.png` |
| **768** | Simple + Expand Costs strip + filters + MCI | 2-col money/filters where useful; How-booked chips wrap; list filters usable · `vw-768.png` |
| **1024** | Same | Tablet grids 2-col Cap1/extras; money strip readable · `vw-1024.png` |
| **1280** | Same | Desk composition; sheet extras 3-col; route capped · `vw-1280.png` |
| **1440** | Same | Wide desk; entry still max ~1120 — not spreadsheet stretch · `vw-1440.png` |

Live app paths covered by the same CSS: `/w/new-booking` Simple+Expand, booking detail Expand chrome, Bookings list filters, Money came in card.

## Verify

- Tests: `tests/booking-flow-responsive.test.ts` → **2/2**
- Screenshots captured for all five widths
- Sheet KPI math **not** touched

## READY FOR PROMPT 7
