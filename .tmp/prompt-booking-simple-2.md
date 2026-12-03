# Prompt 2/6 — Simple New booking: entry = Bookings list

**Date:** 1 December 2026  
**Scope:** Simple create Flight / Hotel / Car — what you enter is what list + shareable detail show.  
**Production:** LOCKED. Sheet coverage math untouched.

## Verdict

READY FOR PROMPT 3. Local create→detail→list-subline match proven for three products with distinct sales; dates persist on create and Hotel revise; entered PNR/conf no longer dropped on detail.

## Must-work checklist

| # | Requirement | Status |
|---|-------------|--------|
| 1 | `/w/new-booking` full page; sidebar highlights **Bookings** | OK — workspace `bookingsActive` includes `New booking` / revise |
| 2 | Type labels Flight/Hotel/Car (Depart/Check-in/Pick-up; confirmation labels) | OK — rule 03 + test |
| 3 | Customer search-before-create; travelers paste/split; no silent identity merge | OK — prior path; create still invents traveler only on explicit typed name |
| 4 | Sale / Cost / Paid now validation (Paid > Sale inline; Unknown ≠ 0) | OK — inline Paid exceeds sale; blank ≠ $0 |
| 5 | Save → shareable `#booking=`; list row matches facts; no invented PNR/dates | OK — primary Save opens booking; confirmations on detail + subline |
| 6 | Date booked + travel dates persist on create **and** edit revise | OK — revise command + detail assert |
| 7 | Premium layout: From⇄To / pick-up⇄drop-off; Hotel/Car selectors | OK — existing mock Simple controls |

## Code fixes (this prompt)

1. **`detail(booking)`** — attach confirmations from `confirmations` table + travel details (same joined string as list). Economics/`booking_balances` never carried PNR → detail/shareable URL dropped entered codes while list join showed them.
2. **`booking` create** — merge top-level confirmations / `primary_reference` onto `travel.details` so revise seed and list stay aligned.
3. **`booking-entry` submit** — persist `primary_reference` on travel details.
4. **`booking-revise-entry`** — do not seed Flight-only `trip_type`/`origin`/`destination` onto Hotel/Car (broke Hotel revise product assert).
5. **List UX (Prompt 1 gaps):** Status follow-up chips + `+N more`; primary filter **Needs review**; Save opens `#booking=` (secondary “Save and go to Bookings”).

## Automated proof

```text
npx tsx --test \
  tests/booking-simple-create-match.test.ts \
  tests/booking-list.test.ts \
  tests/booking-list-mock-shell.test.ts \
  tests/booking-entry-short-path.test.ts \
  tests/booking-entry-page-expand-shell.test.ts \
  tests/booking-revise-entry.test.ts \
  tests/booking-entry-submit.test.ts
→ 47/47 pass
```

`booking-simple-create-match` creates:

| Product | Sale ¢ | Cost ¢ | Paid ¢ | Conf | Booked | Travel |
|---------|--------|--------|--------|------|--------|--------|
| Flight  | 111100 | 80000  | 50000  | FLIGHTPNR1 | 2026-11-02 | 2026-12-01→15 |
| Hotel   | 222200 | 150000 | 222200 | HOTELCONF2 | 2026-11-03 | 2026-12-05→08 → revise 06→09 |
| Car     | 333300 | 200000 | 0      | RENTAL333  | 2026-11-04 | 2026-12-10→12 |

Asserts: economics money, detail dates/product/summary, `confirmations` + `bookingListBookingSubline` contain entered conf (never invent), travel `primary_reference`, Hotel revise persists booked_on + new travel dates + conf.

## Manual script (local or QA if safe)

1. Sign in → sidebar **Bookings** → **New booking** (URL `/w/new-booking`; Bookings stays highlighted).
2. **Flight:** customer search (or create), travelers paste, From⇄To, Depart/Return, Airline confirmation `FLIGHTPNR1`, Sale `$1111.00`, Cost, Paid now partial + How paid → **Save**.  
   Expect: lands on `#booking=<id>`; list row Customer | type·route·conf·dates | Sale | Cost | Paid | Balance | Status chips match; no invented PNR.
3. **Hotel:** Check-in/out, Hotel confirmation, distinct sale `$2222.00`, Paid = Sale → Save → list/detail match.
4. **Car:** Pick-up⇄Drop-off, Rental confirmation, sale `$3333.00`, Paid blank → Balance = Sale; Incomplete honest if cost/sale blank on another trial.
5. Edit Hotel on same URL → change stay dates → Save → list + detail show new dates; date booked unchanged; conf still `HOTELCONF2`.
6. Paid now > Sale → inline error under Paid now; cannot invent leftover as sale.

## Deferred (Prompts 3–5)

- Paid > sale leftover as customer credit via Money came in (create still blocks; MCI path).
- Residual modal-backdrop if `bookingEntryEnabled` false.
- QA smoke deploy of this prompt (Owner ask).

## READY FOR PROMPT 3
