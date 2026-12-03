# Prompt 7/8 — Test matrix: Excel-like bookings A–Z

**Date:** 1 December 2026  
**Production:** LOCKED  
**READY FOR PROMPT 8**

## Suite

Primary: `tests/booking-excel-matrix-az.test.ts` (**9/9**)  
Related (also green): Paid now · Cap1 · Credits · Simple create · Expand edit.

## Pass / fail table

| # | Scenario | Result | Evidence |
|---|----------|--------|----------|
| 1 | Flight RT + sale + cost + airline conf + Paid now Zelle | **PASS** | Sale $500 / Cost $300 / Paid $100 Zelle; balance $400; PNR kept |
| 2 | Hotel + check-in/out + hotel conf + cost unknown | **PASS** | Check-in/out dates; HTL conf; `funding_cost=null`, Incomplete ≠ $0 |
| 3 | Car + pick-up/drop-off | **PASS** | Pick-up/Drop-off labels + locations; rental conf |
| 4 | Cap1 how-booked + Cap1 ref + Travel Credit evidence | **PASS** | `how_booked=Capital One`; Travel Credit CTA; **payments 0** |
| 5 | TC voucher / credit use + cash taxes | **PASS** | Face $50 → basis $40 + cash $60 = cost $100; no double profit |
| 6 | Edit revise sale; list/balance match | **PASS** | $500→$550; paid $100; balance $450; same booking id + conf |
| 7 | Zero sale intentional; nonzero normal | **PASS** | Nonzero OK; sale `0` OK; blank/`sale_known=false` → sale `null` ≠ invent $0 |
| 8 | Regression sheet coverage 783/772/11/105311100¢ | **PASS** | Lock constants; 772+11=783; entry does not hardcode invent; workspace still reads `sheetSaleCoverage` |

## QA prep

Same create/revise payloads work against QA Supabase when Owner asks for deploy smoke. Live creates are **non-sheet** — All-time coverage stays **783 / 772 / 11 / $1,053,111.00**.

## READY FOR PROMPT 8
