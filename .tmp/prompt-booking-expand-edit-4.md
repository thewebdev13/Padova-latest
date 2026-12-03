# Prompt 4/6 — Expand depth + Edit on same booking URL

**Date:** 1 December 2026  
**Rules:** `03` (Simple/Expand), `07` (dedicated page Edit)  
**Production:** LOCKED.

## Verdict

READY FOR PROMPT 5. Simple ↔ Expand keeps form values; Expand Costs owns how-booked chips (no duplicate essay panel); Edit is full-page on `#booking=`; sale correction updates economics/list.

## Expand

| # | Requirement | Status |
|---|-------------|--------|
| 1 | Simple ↔ Expanded toggle stable; no lost fields | OK — `bookingEntryValuesForDepth` keeps sale/paid/notes/travelers/conf; From/To filled from route |
| 2 | How-booked extras (Cap1, points, outside seller, hotel, voucher, FHR) without essay clutter | OK — compact one-liners on Costs; duplicate how/cost/more panels gated off for page Expand |
| 3 | Tabs: Payments, Costs, Travelers, Vouchers, Extras, Referrer, Documents | OK — empty states clear; Edit Payments ledger read-only |
| 4 | More: rare items only | OK — More hidden on page Expand (chips cover presets); modal/non-Expand More stays rare |

Also: Expand Costs editable **Cost $** + **Notes** (persist across toggle / Save).

## Edit

| # | Requirement | Status |
|---|-------------|--------|
| 1 | Full-page on same `#booking=` — not popup | OK — `booking-revise-route` + `presentation="page"` |
| 2 | Revising sale/cost/dates/confirmations/notes persists; facts match | OK — revise + charge followup; confirmations/dates/notes seeded |
| 3 | No disposable temp id | OK — revise uses real `booking_id` |

## Verify path

New Simple → Expand add cost `$300` + note → Save → Edit → sale `$500` → `$550` → economics/list **55000¢**. Conf `EXPPNR1` + travel dates unchanged.

## Tests

```text
npx tsx --test \
  tests/booking-expand-edit.test.ts \
  tests/booking-entry-page-expand-shell.test.ts \
  tests/booking-revise-entry.test.ts
→ 17/17 pass
```

## Code touchpoints

- `booking-entry.tsx` — hide how/cost/more when `pageExpand`; pass Expand cost/notes
- `booking-entry-expand-preview.tsx` — Cap1/points/outside/voucher/FHR follow-ups; Cost+Notes; credit hint
- `tests/booking-expand-edit.test.ts` — toggle + create→edit sale path

## READY FOR PROMPT 5
