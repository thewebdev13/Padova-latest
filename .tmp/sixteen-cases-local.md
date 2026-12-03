# Sixteen business cases — local walk

At: 2026-12-02T04:48:36.963Z
Overall: **PASS**
Synthetic stamp: `mx5n8zev`
Harness: `scripts/ui-sixteen-cases-local.mjs` → `.data/ui-sixteen-cases/`

No QA upload. No production post. Unknown ≠ $0. **Production LOCKED.**

| # | Case | Result | Booking codes |
|---|------|--------|---------------|
| 1 | Normal direct airline | PASS | PDV-1739 |
| 2 | Capital One — channel ≠ travel supplier | PASS | PDV-1740 |
| 3 | Bought from someone else — supplier ≠ seller | PASS | PDV-1741 |
| 4 | Airline voucher face $1000 / paid $800 / use $500 → basis $400 | PASS | PDV-1742 |
| 5 | Hotel credit — supplier ≠ seller; remaining value/basis | PASS | PDV-1743 |
| 6 | Points — Padova lot drops; outside points not Padova stock | PASS | PDV-1744, PDV-1745 |
| 7 | Mixed funding — three lines not flattened | PASS | PDV-1746 |
| 8 | Capital One price-match — reuse does not double profit | PASS | PDV-1747, PDV-1748 |
| 9 | One receipt, many bookings — still one receipt | PASS | PDV-1749, PDV-1750, PDV-1751 |
| 10 | Many payments, one booking — payer may differ | PASS | PDV-1752 |
| 11 | Commission — IATA 10/90 only when this booking is that deal | PASS | PDV-1753 |
| 12 | Referral — not payable before commission; cancel drops unpaid / adjusts paid | PASS | PDV-1754, PDV-1755 |
| 13 | Cancellation — cash ≠ airline credit; expected ≠ received | PASS | PDV-1756, PDV-1757, PDV-1758 |
| 14 | Change — fare difference ≠ Padova fee; older itinerary remains | PASS | PDV-1759 |
| 15 | Sell an asset — remaining basis not face ($350 vs $400 → $50 loss) | PASS | — |
| 16 | Ambiguous record — Incomplete ≠ $0; Unresolved shows without posting | PASS | PDV-1760 |

## Ancillary clicks

- unresolved_opens: PASS
- names_rejects_natan_merge: PASS
- match_no_post_until_save: PASS
- documents_stay_draft: PASS
- messages_honest: PASS

## Code fixes from this walk

1. **Travel supplier Incomplete on booking View** — facts strip never received `travel_supplier`; detail also lacked joined supplier name. Wired `travel_supplier: c.supplier || b.supplier` and enriched booking detail with customer/supplier names.
2. **Payment date Incomplete** — Payments tab ignored `payments.paid_on` from the detail join. `bookingPaymentTabRows` now reads `paid_on`.
3. **Referrer tab empty on booking View** — tab read deferred `s.referrals` (empty on critical boot). Now prefers `b.commission_payables` from booking detail so Status and pay shows “Owed when commission is confirmed” without opening Commissions first.

## Still blocked / not done

- QA deploy / production upload — not requested; Production LOCKED.
- Owner credentials / historical cutover — not touched.
- Project `npm run typecheck` still reports pre-existing errors in unrelated tests/scripts.
- One pre-existing unit assertion (`progressive disclosure: cash booking hides…`) still fails outside this walk; screen walk for cases 1–16 passed.
