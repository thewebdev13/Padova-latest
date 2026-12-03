# Prompt 4/8 — Listing status readability (Excel-light)

**Date:** 1 December 2026  
**Production:** LOCKED  
**Shots:** `.tmp/p4-list-status-shots/` · JSON `.tmp/p4-list-status-shots.json`

## What changed

| Signal | Treatment |
|--------|-----------|
| **Cancelled** | Soft rose row (`--list-cancelled-bg`) + light strike on trip; status pill `.badge.rose` |
| **Balance open** | Soft rose pill (unified with amount pill `.list-status-balance-open`) — no loud red |
| **Incomplete** cost/sale/profit | Soft amber pill `.list-status-incomplete` everywhere in list |
| **Active / Booked / Completed** | Calm green `.badge.green` |
| **Drafts filter** | Muted wash + dashed border + left accent — not confused with live table rows |

Tokens live on `:root` in `globals.css`. Helpers: `bookingListReservationBadgeTone` / `bookingListFollowUpBadgeTone`.

## Verify shots

| Shot | Evidence |
|------|----------|
| `all.png` | Green **Active** + rose **Balance open** + amber **Incomplete** + rose balance amounts |
| `cancelled.png` | Soft rose row wash + strike + **Cancelled** rose pill (CSS sample — local Cancelled count was 0 / filter disabled) |
| `balance-open.png` | **Owed to me** filter; open amounts + Balance open pills unified |
| `drafts.png` | Draft cards dashed/muted, DRAFT badge, not live table chrome |

## Contrast (WCAG AA label on soft bg)

| Pair | Ratio |
|------|------:|
| Active `#24623c` on `#e8f3ec` | **6.39** |
| Incomplete `#8a6420` on `#fcf3e4` | **4.86** |
| Balance open `#8f5a3d` on `#f7eee8` | **4.96** |
| Cancelled `#8a5050` on `#f7ecec` | **5.43** |

Padova greens kept; no neon; no dark mode.

## Tests

`booking-list` + `transaction-list` (+ home/mock shell) tone/CSS asserts — pass after Status column min-width restore.

**READY FOR PROMPT 5**
