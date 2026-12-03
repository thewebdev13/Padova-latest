# Prompt 5/10 — Calendar + To-do proof

Generated: 2026-11-30T11:12:05.881Z

## Calendar (critical)

**Root cause:** Round-trip Flight/Other bookings with `travel_start ≠ travel_end` and no travel components were rendered as one continuous bar across every day between outbound and return (Oct–Nov wall).

**Fix:** `calendarEntries` — Hotel/Car span nights; Flight/Other paint **endpoints only** (outbound + return once each); ISO date normalize; dedupe; `calendarOverflowCount` for `+N more · View week`; month skeleton via `ListSkeleton`.

### Three known PNR/routes — each date once

| Code | Route / stay | Dates on calendar | Once? |
|------|--------------|-------------------|-------|
| ABC123 | JFK–MIA Flight | 2026-10-05, 2026-11-20 | YES |
| XYZ789 | EWR–FLL Flight | 2026-10-12 | YES |
| HTL441 | Miami Beach Hotel | 2026-10-05, 2026-10-06, 2026-10-07, 2026-10-08 | YES |

- ABC123 (2026-10-05 → 2026-11-20): **outbound + return only** — mid-trip week bars = **0** (must be 0)
- XYZ789 same-day: **one** bar on 2026-10-12
- HTL441: **span** four nights correctly

Overflow check (8 same-day flights): bars=8, `+2 more · View week` (expect 2).

## To-do

- Page size: **12**
- Total incomplete (All): **152**
- Nav badge: **152** (matches All filtered: YES)
- Page 1 shows 1–12 of 152
- Refund filter rows: 40; duplicate ids: none
- Uncapped (was hard `limit: 100`): full=152

## Local state sample

```json
{
  "bookings": 602,
  "withTravel": 602,
  "multiDayFlightOrOther": 0,
  "sampleFixed": []
}
```

## READY FOR PROMPT 6: YES
