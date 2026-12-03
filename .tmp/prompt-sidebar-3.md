# Prompt 3/7 — Sidebar: daily Excel ops vs Advanced by role

**Date:** 1 December 2026  
**Status:** READY FOR PROMPT 4  
**Production:** LOCKED

## Verdict

Daily Excel ops stay always visible. Advanced modules nest under **MORE** (Admin collapsed; Super Admin open) or are **hidden for Editor**. Plan backends unchanged — nav chrome only. Bottom Users/Activity/Settings duplicates removed. Bookings stays active on `/w/new-booking`.

## Role map (Padova ACL → Owner labels)

| Owner label | Padova actor | Nav |
|---|---|---|
| Super Admin | `OWNER` | Daily + MORE (default open) + all advanced allowed by caps |
| Admin | `EMPLOYEE` with `manage_users` / `manage_settings` / `view_accounting` | Daily + MORE (default collapsed) |
| Editor | remaining `EMPLOYEE` | Daily only — no MORE |

## Daily (always for ops roles, still cap-gated)

Dashboard · Bookings · Customers · Payments (+ Money came in) · Credits & points · Refunds · Calendar · To-do

## Advanced / Owner (MORE)

Companies · Suppliers · Sources & Brokers · Partnerships · Trade desk · Expected commissions · Accounting · Users & Permissions · Activity · Settings

## Code

- `src/lib/sidebar-nav.ts` — `SIDEBAR_DAILY_PAGES` / `SIDEBAR_ADVANCED_PAGES`, `buildSidebarNavModel`, `sidebarPageIsActive` (Bookings active on New booking / revise)
- `src/app/workspace.tsx` — DAILY + MORE; `sidebar-bottom` mark only (no duplicate Users/Activity/Settings)
- CSS `.sidebar-more*` kept on Padova theme tokens
- Tests: `tests/sidebar-nav.test.ts` + `workspace-routes.test.ts` → **25/25 pass**

## Verify

| Check | Result |
|---|---|
| Editor: daily only, `advanced=[]`, `showMore=false` | pass — `editor-model.json` |
| Admin: MORE present, collapsed by default; Users hidden without `manage_users` | pass — `admin-model.json` |
| Super Admin: MORE open; full advanced incl. Users | pass — `super-admin-model.json` |
| Live Owner `/w/new-booking`: Bookings active; DAILY+MORE; no bottom nav dupes | pass — `live-check.json` (`bookingsActive`, `bottomNavItems=[]`) |
| Tier screenshot | `.tmp/prompt-sidebar-3-shots/tiers-editor-admin-super.png` |
| Live Super Admin new-booking | `.tmp/prompt-sidebar-3-shots/live-super-admin-new-booking.png` |

## Screenshots

- `.tmp/prompt-sidebar-3-shots/tiers-editor-admin-super.png` — Editor / Admin / Super Admin side-by-side
- `.tmp/prompt-sidebar-3-shots/live-super-admin-new-booking.png` — live Owner, Bookings active on New booking

## Not done (by design)

- No Plan page/backends deleted
- Production untouched / LOCKED
- No theme re-skin

## READY FOR PROMPT 4
