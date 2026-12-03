# Phase 4 — `/api/state` query inventory (pre/post optimize)

## Architecture findings (before)

1. **Connection-per-query**: every `db.query()` did `pool.connect()` + `SET ROLE padova_app_server` + release. Snapshot issued ~50–80 round trips → connect/SET ROLE tax dominated wall clock.
2. **Serial waves**: bookings → refunds → payments → assets → commissions → parties → tasks ran strictly sequential.
3. **Asset N+1**: `effectiveAsset()` once per asset (revise_asset command scan).
4. **Correlated subqueries** on `booking_balances` list (commission/charges/confirmations/travelers/notes) × ~670 rows.
5. **Duplicates**: `payment_accounts` ×2, `booking_source_methods` ×2, `hasPayableTerms` ×2–3, `stateRevision` then `snapshot` each `freshActor` + `businessDate`.
6. **Heavy singles**: `effectiveTravelComponents()` (all bookings), supplier outstanding CTE, `funding_components`, journal/profit for Owner.

## Snapshot query groups

| Wave | Queries | Notes |
|------|---------|-------|
| Auth/revision | staff, audit aggregates, settings timezone | Parallelized with snapshot |
| Schema probes | fulfillment + 4× to_regclass | Combined into 1 + fulfillment |
| Core lists | booking_balances(+aggs), refunds, payments, assets, commissions, parties, tasks | **Parallel Promise.all** |
| Asset revise | commands revise_asset | **Batched** (`effectiveAssets`) |
| Acquisition | asset_movements, asset_acquisition_payments | Parallel |
| Enrich money | refund_movements×2, funding null-cost, booking_summary | Parallel |
| Referring orgs | pt_referrals (if commissions) | Unchanged |
| Attention batch | travel end dates, source methods, obligations, outstanding CTE | Parallel |
| Mismatch | refund form review | Unchanged |
| Catalog wave | resolutions, profit, journal, sales, audit, relationships, travelers, payment_accounts, staff, funding, reviews, settings, fee probe, travel_components | Parallel |
| Tail wave | programs/instruments/accounts/events, financialActivity, referrals*, drafts | Parallel; payableTerms once |

## Safe app-level changes (no financial record edits)

- Parallel independent SELECTs
- Batch `effectiveAssets`
- Rewrite booking list correlated subqueries → LEFT JOIN aggregates
- Dedupe payment_accounts / source methods / hasPayableTerms
- Parallel stateRevision + snapshot
- Optional Owner QA `?profile=1` → `x-padova-query-profile` (no PII/params)

## Migrations

None applied. Index proposals deferred until EXPLAIN evidence on live QA.