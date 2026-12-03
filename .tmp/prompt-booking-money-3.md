# Prompt 3/6 — Paid now = real receipt flow

**Date:** 1 December 2026  
**Rules:** `08-payments-perfect` + `06-money-came-in`  
**Production:** LOCKED. Sheet coverage math untouched.

## Verdict

READY FOR PROMPT 4. Paid now on New booking posts one customer receipt + capped allocation; sale stays on the booking; overpay leftover = customer credit (same model as Money came in). Sheet Paid text remains evidence-only.

## Correct behavior

| # | Rule | Status |
|---|------|--------|
| 1 | Sale on booking; Paid now → receipt + allocate (not second sale) | OK |
| 2 | Partial OK; remainder visible; overpay → customer credit | OK (was blocked; fixed) |
| 3 | After Paid now: economics / detail / Payments footer agree | OK — $500 / $100 / $400 |
| 4 | Money came in later pay oldest-first still works | OK — fill helper + MCI tests |
| 5 | Sheet “Paid” historical = evidence only; never auto-pay | OK |

## Drift fixed

1. **Overpay blocked on create** — UI disabled Save + threw; server allocated full amount → fail. Now: Save allowed; hint “Extra stays as customer credit”; server allocates `min(paid, known AR)` and never `$0`; leftover unallocated on the same receipt.
2. **No fake paid** — still only via `customer_payment` → `postPayment` (no display-only paid).
3. **No double sale** — one `charges.kind=sale` row; receipt does not invent sale.
4. **Allocate $0** — empty allocations when nothing to settle; MCI fill skips ≤0.

## Verify ($500 sale / $100 Paid now)

Cents exact:

| Field | Cents |
|-------|------:|
| Sale | 50000 |
| Paid | 10000 |
| Balance | 40000 |

- One customer receipt (`Zelle`, ref `zelle-paid-now-100`), amount 10000, allocated 10000  
- One `net_allocations` line on the booking  
- One sale charge 50000  
- Payments tab footer: paid 10000, balance 40000 (warn)  
- Later MCI fill of 40000 → one line, leftover 0  

Also: overpay $500 on $100 sale → receipt 50000, allocated 10000, unallocated credit 40000, booking paid/balance settled.

## Tests

```text
npx tsx --test \
  tests/booking-paid-now-money.test.ts \
  tests/booking-entry-invalid.test.ts \
  tests/booking-entry-submit.test.ts \
  tests/money-came-in.test.ts
→ 21/21 pass
```

## Code touchpoints

- `src/lib/finance.ts` — booking create `customer_payment` allocate capped at known AR  
- `src/components/booking-entry.tsx` — overpay hint + Save enabled; Field `hint`  
- `tests/booking-paid-now-money.test.ts` — $500/$100 + evidence-only + wire asserts  
- `tests/booking-entry-invalid.test.ts` — overpay now succeeds with credit  

## READY FOR PROMPT 4
