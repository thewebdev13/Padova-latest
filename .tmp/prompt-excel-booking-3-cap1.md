# Prompt 3/8 — Capital One / PM sheet facts (no second sale)

**Date:** 1 December 2026  
**Production:** LOCKED  
**READY FOR PROMPT 4**

## What shipped

How booked = **Capital One** reveals a **Capital One / PM facts** group (Expand Costs + non-page Expand how section). Fields persist as `operational.pm_evidence` (+ travel `details.pm_evidence`) — **evidence only**.

| PM column | Entry field | Behavior |
|-----------|-------------|----------|
| Cap1 Reference | Cap1 Reference (= `booking_source_confirmation`) | Confirmation — **≠ second booking** |
| Account Under | Cap1 profile (existing) + Account Under note | Profile picker + free-text |
| Website | Website | Review evidence |
| Original Rate | Original Rate | Evidence — **≠ sale** |
| new rate | New rate | Evidence — **≠ sale** |
| Payed CC | Payed CC | Evidence → SheetEvidence post-receipt CTA |
| Payed TC | Payed TC | Evidence → Credits CTA (face ≠ basis) |
| Travel Credit | Travel Credit | Evidence → Credits CTA — never auto-asset |
| Denied Rate/Amount | Denied Rate / Amount | Review only |
| Worked | Worked | Review |
| NOTES | PM NOTES | Review |
| Good Agent / Agents to avoid | Good Agent / Agents to avoid | Review |
| not cap1 | Not Cap1 checkbox | Review — never invents Cap1 sale |
| PRICE GIVEN TO CLIENT | **Sale price $** (authoritative) | Hint: Price given = Sale |

## Rules kept

- Same Cap1 trip ≠ second booking  
- Payed CC/TC/Travel Credit → evidence / explicit CTAs; **payments stay 0** unless staff posts  
- Denied / not Cap1 → review note, not fake sale  
- Sheet KPI math unchanged (no Cap1 invent of Sale Price / 783 coverage)

## After save

`bookingSheetEvidenceSources()` merges import `historical_sources` + live Cap1 `pm_evidence` into **Sheet evidence · Needs review** on the booking Payments tab (reuse `SheetEvidencePanel`).

## Verify

| Check | Result |
|-------|--------|
| Cap1-style booking create | Sale $850; `pm_evidence` persists Cap1 ref / Payed* / Travel Credit / Website |
| Payments created from Payed* | **0** |
| Revise seed | Cap1 ref + Payed CC + Website restored |
| Sheet evidence hints | Payed CC receipt CTA; Travel Credit Credits CTA; Denied/Not Cap1 review |
| Dashboard sheet KPIs | Untouched (no sheet import / no sale invent) |

Tests: `tests/booking-cap1-pm-entry.test.ts` + `tests/sheet-evidence.test.ts` → **9/9**.

## Files

- `src/lib/cap1-pm-entry.ts` (new)
- `src/components/cap1-pm-field-group.tsx` (new)
- `src/components/booking-entry-expand-preview.tsx` — Cap1 group when `showCap1Hints`
- `src/components/booking-entry.tsx` — persist `pm_evidence`
- `src/lib/booking-entry.ts` — zod `pm_evidence`
- `src/lib/sheet-evidence.ts` — Cap1 context review kinds
- `src/lib/booking-revise-entry.ts` — seed Cap1/PM fields
- `src/app/workspace.tsx` — `bookingSheetEvidenceSources`
- `src/app/globals.css` — Cap1 grid

## READY FOR PROMPT 4

online price + % (+ $$) Expand pricing helpers; Sale stays authoritative.
