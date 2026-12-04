# Padova Travel Application — Technical Change List

**Baseline (received from client):** *Padova Travel Application — Source Code Snapshot — 2026-11-13*
**Current build (delivered):** *Padova-latest — Programmer Handoff (Code, Accounting, Bank and ScanPay) — 2026-11-13*

This document summarizes, point by point, everything implemented on top of the initial source snapshot, including the issues found and fixed along the way.

---

## 1. Overall scale of change

| Area | Initial snapshot | Current build |
|---|---|---|
| TypeScript source files (`src/`) | 123 | 351 |
| Library modules (`src/lib`) | 66 | 241 (+175 new) |
| UI components | 26 | 51 (+25 new) |
| API routes | — | +17 new routes |
| Test suites | ~59 | 254 (+195 new, 15 updated) |
| Operational scripts | 0 | 127 |
| Database migrations | up to 022 | up to 030 (+11 reviewed schema extensions) |
| Framework | Next.js 16.4.3 | Next.js 16.4.6 |

All database work is **additive on the existing US Supabase `padova` project** — no duplicate schema, no destructive changes, full audit/provenance history preserved.

---

## 2. Database (Supabase `padova` schema)

**New numbered migrations (023–030):**
1. `023_hotel_directory` — hotel/supplier directory tables
2. `024_commission_iata_partner` — IATA and partner commission configuration
3. `025_fee_settings` — configurable card/service fee settings
4. `026_invoice_drafts` — invoice draft lifecycle
5. `027_held_reservation_status` — held (unpaid) reservation status handling
6. `028_booking_relations` — booking-to-booking and traveler relations
7. `029_referral_payable_confirmed` — confirmed referrer payables
8. `030_invoice_send_fields` — invoice send/mailing fields

**New reviewed schema extensions (`db/padova`):** hotel directory, commission IATA/partner, fee settings, invoice drafts, invoice send fields, held-status notes, booking relations, referral payable confirmed, AI intake extract patterns (self-learning intake), QA issue status, and Phase-4 performance indexes.

---

## 3. New backend API routes

- **Intake pipelines:** `booking-intake` (WhatsApp/email/file → booking), `booking-files` (document upload and storage), `ai` (AI agent endpoints)
- **Invoicing:** `invoices` (draft creation and send)
- **Directory:** `hotel-directory`, `directory-seed`
- **Accounting-sheet QA:** `accounting-sheet-qa`, `accounting-sheet-clear-qa`, `accounting-sheet-verify-qa`, `pm-accounting-sheet-qa`, `sheet-economics-repair-qa`
- **QA / operations:** `qa-schema`, `qa-junk-traveler-cleanup`, auth throttle-clear and owner QA-reset endpoints, recovery mail probe

---

## 4. New application modules (`src/lib` — 175 modules by feature)

- **Intake / AI:** WhatsApp intake and assistant (booking detection, staff chat, merge), Gmail/email intake with hosted OAuth, Claude-based intake, PDF OCR and audio transcription, intake confidence scoring, pattern learning, AI ops reminders and digest
- **Booking core:** tabbed detail model (travelers, payments, extras, vouchers, documents, referrer), intake-to-booking split, revise/merge logic, payment lines, draft profit drivers (Amex/Sruly), commission split, card fees, customer taxes, booking relations, held PNR, save-gap detection
- **Money & accounting:** money-came-in (receipts), refunds (proportional, card-fee, follow-up due, void/deny/deduct), credit ledger, customer wallet/statement/outstanding balances, funding settlement and cost tracking, seller unpaid, duplicate-payment flagging
- **Commissions & referrers:** expected commissions, referrer payables and payout defaults, commission confirmation, GDS commissionability, profit by "how booked"
- **Vouchers, credits, points, trade desk:** voucher ledger/expiry/face-basis/traveler lock, credits and points batches, transfer bonuses, points trade desk, asset sale economics
- **Hotel directory & data quality:** hotel directory with commission defaults and checkout commissions, company merge, customer/traveler name guards, same-person traveler matching
- **History & accounting sheets:** PM and Capital One accounting sheet ingestion, evidence panels, column/sale coverage validation, economics repair, reconciliation rehearsal
- **UI infrastructure & QA:** sidebar navigation, workspace routing, dashboard analytics/to-do, list pagination chrome, form-field error framework, QA issue status and cleanup, year-end export

---

## 5. New UI components

Complete booking-detail panel suite (costs, payments, travelers, extras, vouchers, documents, referrer, profit breakdown and driver fields, expand preview), plus commissions page, dashboard analytics, match queue, messages panel, money-came-in, accounting-sheet evidence panels, commission bundle form, confirm dialog, form feedback, flight trip fields, and shared list chrome/pagination components.

---

## 6. Key issues found and fixed (client feedback items #1–#12 — all verified)

**Booking form:**
1. **Travel-date ordering** — return, check-out, drop-off and multi-city legs can no longer be selected before the start date; past dates remain allowed.
2. **Edit booking data loss** — editing a saved booking previously overwrote the route with the date summary and dropped saved Zelle receipts; edit now reloads sale, cost, notes and every customer receipt exactly as saved.
3. **Profit drivers not persisting** — Amex/online-price fields were computed but not re-saved on Edit or revise; drivers now seed from the operational entry and round-trip safely without touching costs or commissions.
4. **Profit breakdown not rendered** — the breakdown was calculated but never displayed; it now renders under the Simple profit footer and the Expand money strip, with "Incomplete" badges for missing values.
5. **Traveler save gate** — confirmation for unusual/duplicate traveler names could be bypassed; Save is now blocked until confirmed, and junk hotel-guest names are skipped on paste.
6. **Travelers (Pax) chip layout** — multi-chip control was clipped to one line (CSS `display: contents` height bug); fixed with proper wrapping.
7. **Payment line handling** — "+ Add payment" now adds exactly one row (double-append on the same turn fixed); payment lines sit above the amount row.
8. **Error presentation** — oversized red outline around the Customer field replaced by the field's own border and an inline message that clears on fill.
9. **Amex/Sruly layout** — form fields were misaligned on large screens when "Booked through" synced to GDS; dedicated layout with stable column rhythm.
10. **Display encoding** — HTML entities (`&amp;`) appeared in booking list names; one-pass decode applied.

**Payments & money:**
11. **Payments page** — split into tabs (Receipts & allocations / Cash, card & bank), removing a stacked double-table scroll; pill filters and clearer row actions.
12. **Unallocated overlap** — receipt amount overlapped the Copy-link button (table-cell regression); fixed.
13. **Receipt visibility** — a newly posted receipt only appeared after leaving and reopening the booking; receipts now post before the form reloads.
14. **Refunds page redesign** — combined supplier/customer amounts, status and overdue badges, clamped long reasons, primary Receive/Pay actions.

**Auth & operations:**
15. **Recovery flow** — password recovery hardened with mail probing; login throttle clearing and password-reset tooling for staff.

**Design & QA waves:**
16. Systematic design passes (waves 17–25) across To-do, Payments, Credits, Refunds, Trade desk and sidebar; mobile-responsive and premium UI phases.
17. Every release verified with automated UI QA suites; final acceptance run **28/28 PASS, repeated three times** on the QA deployment.

---

## 7. New dependencies

`@whiskeysockets/baileys` (WhatsApp), `pdf-parse` + `pdfjs-dist` (PDF intake), `tesseract.js` (OCR), `qrcode` + `qrcode-terminal`, `pino` (structured logging), `@napi-rs/canvas`.

---

## 8. Testing & verification

- 195 new test suites added covering authentication, booking economics, payments, refunds, commissions, vouchers, intake, and failure paths.
- 127 operational scripts: WhatsApp/email intake bridges, directory extraction/seeding, accounting-sheet QA and repair, and automated UI QA walkthroughs for every design wave.
- QA deployment verified at **https://qa.padovatravel.com** (PRs #1–#4 merged to main; production kept locked throughout).

---

## 9. Documentation delivered

- `docs/BUILD_STATE.md` — complete work log (3,700+ lines, 745 entries, one per implemented change/fix)
- `docs/MASTER_REQUIREMENTS.md`, `docs/REQUIREMENTS_COVERAGE.md` — requirements and coverage tracking
- Deployment handoffs, QA runbooks, recovery runbook, accounting explanation for client, and 100+ historical evidence registers

---

*Prepared from a full recursive diff between the initial snapshot and the delivered build.*
