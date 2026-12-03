# Prompt 5/6 — List filters & status chips match reality

**Date:** 1 December 2026  
**Rule:** `02-bookings-list-mock`  
**Production:** LOCKED.

## Verdict

READY FOR PROMPT 6. Primary filters match mock: **All · Owed to me · Seller unpaid · Needs review** + **Total owed**. Needs dates moved under More. Status = reservation chip (Held/Active/Completed/Cancelled/Refund pending) + one follow-up + `+N more`. Unknown AR → Incomplete ≠ $0; cancelled rows red.

## Filters (mock)

| Filter | Rule | Implementation |
|--------|------|----------------|
| All | every live row | match always |
| Owed to me | known `customer_balance` > 0; cancelled excluded | `bookingListIsOwed` |
| Seller unpaid | known `supplier_balance` > 0 | `bookingListIsSellerUnpaid` |
| Needs review | refund pending / missing sale / incomplete cost | `bookingListNeedsReview` — **not** ordinary owed bookings |
| Total owed | sum known positive AR; Unknown → `· Incomplete` | `bookingListOwedTotalLabel` |

Needs dates remains under **More → Dates** (Excel-exit), not the mock primary row.

## Status chips

- Reservation: Held · Active (Booked) · Completed (Traveled) · Cancelled · Refund pending  
- One highest-priority follow-up (`Seller unpaid` > `Refund pending` > `Balance open` > `Needs price` / `Needs review`)  
- `+N more` when additional follow-ups exist  
- Cancelled → `tr.is-cancelled` red styling  
- Held / Refund pending → amber reservation badge  

## Fixture → filter matrix

| Fixture | All | Owed | Seller unpaid | Needs review | Status | Follow-up |
|---------|:---:|:----:|:-------------:|:------------:|--------|-----------|
| Partial pay $500/$100 | ✓ | ✓ | | | Active | Balance open |
| Fully paid | ✓ | | | | Active | — |
| Unknown sale | ✓ | | | ✓ | Active | Needs price |
| Seller unpaid | ✓ | ✓ | ✓ | | Active | Seller unpaid |
| Held (unpaid) | ✓ | ✓ | | | Held | Balance open |
| Cancelled (had balance) | ✓ | | | | Cancelled | (Owed excludes) |

Unknown sale: `sale` / AR Incomplete — never shown as $0.

## Tests

```text
npx tsx --test \
  tests/booking-list-filter-matrix.test.ts \
  tests/booking-list.test.ts \
  tests/booking-list-mock-shell.test.ts
```

## Code

- `booking-list.ts` — primary filter order per rule 02  
- `workspace.tsx` — primary bar; Needs dates under More; Held amber  

## READY FOR PROMPT 6
