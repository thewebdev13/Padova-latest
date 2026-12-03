# Prompt 5/8 — Performance (measure → root cause → fix)

**Date:** 1 December 2026  
**Production:** LOCKED  
**Before:** `.tmp/p5-speed-before.json`  
**After:** `.tmp/p5-speed-after.json` (≥3 cold runs, medians)  
**Harness:** `scripts/p5-speed-measure.mjs`

## Root cause (why prior deploy ~2.5MB critical)

1. Older critical wire hydrated **module inventories** (partnerships / accounting / credits / commissions) on first paint.  
2. Booking list rows carried **full itinerary chrome** (components, price_match history, document/confirmation status, referral blobs).  
3. Local after slim-v3 was already **905KB** (602 bookings + 1148 parties) with **module keys empty** — Bookings never pulls partnerships/accounting (`pageNeedsDeferredSnapshot('Bookings')===false`).

## Fix (slim-v4 — money accuracy kept)

- `slimBookingForSnapshot` — list identity + sale/paid/cost/balances/Incomplete flags only  
- Drop list `components` / `price_match_history` (detail/deferred still load full)  
- Omit empty deferred `[]` keys from critical; client `hydrateWorkspaceSnapshot` restores `[]`  
- Sheet coverage unchanged: **783 / 772 / 11 / $1,053,111.00** (105311100¢)

## Before → after (local medians)

| Metric | Before | After |
|--------|-------:|------:|
| critical_bytes | 905,308 | **704,255** (−22.2%) |
| critical_ms | 663 | 675 |
| coverage_bytes | 2,371 | 2,371 |
| dashboard_interactive_ms | 3,502 | **2,341** |
| bookings_first_paint_ms (cold nav) | 2,669 | **1,747** |
| SPA Bookings tab (reuse state) | — | **256ms**, state_calls=0 |
| search state_calls_during_type | 0 | **0** |
| new_booking max key ms | 34 | 34 |
| critical module inventories | empty | empty |

## Pass bar

- Shell feel: coverage KPI shell ~207ms; SPA Bookings **256ms** without refetch  
- Bookings cold paint improved; no multi-second blank on SPA switch  
- `state_calls_during_type = 0` (Bookings search + New booking)  
- Bookings path does **not** fetch deferred / partnerships / accounting  

**READY FOR PROMPT 6**
