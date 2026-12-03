# Prompt 2/7 — Customer/traveler/route search: select → autofill; zero hang

**Date:** 1 December 2026  
**Production:** LOCKED  
**READY FOR PROMPT 3**

## Verdict

Typing stays responsive: **no `/api/state` per keystroke**. Traveler select no longer reloads the workspace. Customer/route/Cap1 select autofills known fields; typed Sale is never overwritten.

## Fixes

| Area | Change |
|------|--------|
| Hang | `edit_party` (traveler role link) skips full `/api/state` refresh — same as `party` create (workspace New/Edit/modal) |
| Debounce | Shared `ENTRY_SEARCH_DEBOUNCE_MS = 180`; traveler + customer directory cancel in-flight (`AbortController`) |
| Spinner | Customer `onSearch` no longer flips Searching on every letter — debounce owns it |
| Customer | Select existing → `onSelectParty` autofills known phone/email into intake contact line; compact New customer panel stays in Customer column |
| Traveler | Pick existing → tag; no form lock; no workspace reload |
| Route | Airport local text + debounce to parent; select commits immediately; recent airport/hotel/car place cache |
| Cap1 | Account Under searchable; select profile → account + Cap1 ref if known; **never touches Sale** |
| Sale | `saleAlreadyTyped` / Cap1 + online paths leave typed Sale alone |

## Live network / feel (local `/w/new-booking`)

Proof: `.tmp/prompt-autofill-fast-2-shots/network-feel.json` · shot `after-search.png`

| Action | `/api/state` | Notes |
|--------|-------------:|-------|
| Customer 1 char / 3 chars | **0** | Only `/api/directory?role=customer&q=…` after debounce |
| Traveler 1 char / 3 chars | **0** | Only `/api/directory?traveler=true&q=…` |
| Traveler select → tag | **0** | No commands/state storm |
| Route From TLV type + select | **0** | Local airport list + recent cache; From = TLV |
| Customer select | **0** | Confirmed separately (`customer-selected.png`) |

Feel: 1-char ~0.5–1.0s wall (includes debounce 180ms + type delay); inputs never locked; form stays interactive.

## Tests

`tests/entry-search-autofill.test.ts` + feedback/Cap1/simple shell — pass.

## Files

- `src/lib/entry-search.ts` (new)
- `src/app/workspace.tsx`
- `src/components/booking-party-select.tsx`
- `src/components/booking-entry.tsx`
- `src/components/airport-input.tsx`
- `src/components/cap1-pm-field-group.tsx`
- `src/components/booking-entry-expand-preview.tsx`
- `src/app/globals.css`
