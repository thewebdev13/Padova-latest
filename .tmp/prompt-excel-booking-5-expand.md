# Prompt 5/8 — Expand tabs: every remaining sheet column reachable

**Date:** 1 December 2026  
**Production:** LOCKED  
**READY FOR PROMPT 6**

## What shipped

Expand preview tabs now reach matrix leftovers (create-time, values kept on Simple ↔ Expand):

| Tab | Sheet leftovers |
|-----|-----------------|
| **Payments** | Paid now + **Paid (sheet note)** → MCI (never auto-receipt) |
| **Costs** | How booked presets · Cap1 (Website/Worked/Denied/agents/not Cap1) · Cost/Notes · **$$ / % / online** · sabre / voucher conf / account / Paid Cash / TC |
| **Travelers** | Pax (unchanged) |
| **Vouchers** | TC / Payed TC / Travel Credit evidence + Credits & points link (face ≠ basis) |
| **Extras** | Additional charge What · Sale |
| **Referrer** | Clear empty state + optional referrer note (no fake Excel fields) |
| **Documents** | Optional document link draft; **removed** confusing + Attach / Create invoice stubs |

Disabled Excel-style **cost quick-add** chips removed from Expand (detail lines after Save on Costs). Review queue link for Owner-deferred agent notes.

## Verify

| Check | Result |
|-------|--------|
| Matrix **MISSING** count | **0** |
| Owner-deferred | Agents to avoid / Good Agent → `/w/todo` review queue |
| Simple ↔ Expand | Preserves sabre, Paid Cash, TC, online, $$/%, Cap1, document label |
| gaps.json | **closed** |

Tests: Expand coverage + depth + Expand shell → **27/27** related suite.

## Files

- `src/lib/excel-booking-expand-coverage.ts` (new)
- `src/components/booking-entry-expand-preview.tsx` — Costs pricing/extras; Vouchers; Referrer; Documents
- `src/lib/booking-credits-online.ts` — `paidSheetEvidencePatch`
- `src/components/booking-entry.tsx` / revise / Cap1 evidence merge
- `.tmp/excel-to-booking-gaps.json` — closed
- `tests/excel-booking-expand-coverage.test.ts`

## READY FOR PROMPT 6
