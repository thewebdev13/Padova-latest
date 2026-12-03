# Prompt 7/10 — CSVs operable in-app

Generated: 2026-11-30T11:23:34.266Z

## Coverage
- Mapped: **100%** (PRIMARY 20/20 · PM 26/26)
- Unmapped: none

## Sale Price (must not break)
- Priced rows: **783** (expect 783)
- Nonzero / zero: 772 / 11
- Per-row sum: **105311100¢** (expect 105311100¢)

## Improved screens (voucher / refund / credit / Paid)
- **Booking · Sheet evidence panel** — Paid / Paid Cash / Payed CC → Post receipt CTA (Money came in); TC / Travel Credit → Credits CTA; Denied / not Cap1 / agents / notes → review
- **Payments · Money came in** — Only place staff confirm a real customer receipt from sheet evidence text
- **Credits & points / Trade desk** — TC voucher / Travel Credit / Cap1 — explicit acquire/apply; never from sheet alone
- **Refunds / Money Back** — Denied Amount stays evidence until Owner posts a real refund case
- **Follow-up / Needs Review / Needs dates** — Drafts + PM unmatched review; agent quality notes until Sources board exists

## Removals (Excel-migrant confusion)
- **Booking payments mini-form as primary Excel “Paid” path** — Collapsed behind “Seed Money came in” details; primary CTA is Money came in + Sheet evidence Post receipt — avoids looking like sheet Paid auto-posts
- **Implied auto-post of Paid / Payed* / TC / Travel Credit** — Contradicts Plan; columns remain evidence-only with explicit CTAs
- **Treating PM PRICE GIVEN TO CLIENT as a second Sale Price** — Attach evidence only — PRIMARY sale coverage stays 783 / 105311100¢

## Re-import
QA `/api/accounting-sheet-qa` + `/api/pm-accounting-sheet-qa` are idempotent (alreadyPosted / alreadyAttached). Deltas re-run safely; never invent payments from Paid columns.

## READY FOR PROMPT 8: YES
