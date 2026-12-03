# Prompt 2/6 — Remove 2–3 layer boxes; Dashboard spacing

**At:** 2026-11-30  
**Production:** LOCKED  
**KPI math:** unchanged (783 / $1,053,111.00 / Needs dates 181)  
**Deploy:** local ready; QA deploy deferred to Prompt 6

## Before (Owner screenshot / code)

Business performance hero was a **card** (border + gradient fill) wrapping a second **filter strip card** (border + white fill) which wrapped the **preset pill track** → box-inside-box-inside-control.

Overview balance AR / credit / avg sale were **three separate mini-cards** under the KPI row. KPI + chart cards also carried soft shadows on top of borders (double framing feel). Coverage notes were fine (plain text) but sat in a cramped post-strip gap.

## After (this prompt)

### Dashboard (fixed)

| Surface | Change |
|--------|--------|
| `.dash-hero` | Flat composition on page `--bg`: no outer card border/radius/fill; hairline bottom divider only |
| `.dash-filter-bar` | No border / white strip; pills sit on the **same plane** as the title row |
| `.dash-filter-presets` | Remains the **one** interactive control surface (segmented track) |
| `.dash-balance-strip` | **One** strip with internal dividers (not 3 nested cards) |
| `.dash-kpi` / `.dash-chart-card` / ops `.metric` | Border only; shadows removed; emphasize = flat soft green fill |
| `.dash-coverage-note` | Stays plain muted text under strip (no panel) |
| Spacing | Page/section gaps ~28px desktop; ~22px ≤720px; filter/hero padding cleaned for ~390–420 |

### Shared chrome (cheap)

| Area | Change |
|------|--------|
| `.list-block > .card` | Drop soft shadow (one card surface) |
| `.list-shell >` filters/search | Explicit flat plane above list card (no strip frame) |
| `.money-came-in-card` | `box-shadow: none` |

## Triple-nest scan (other screens — Prompt 4 depth)

| Screen | Pattern | Severity | This prompt |
|--------|---------|----------|-------------|
| **Dashboard** | hero card → filter card → presets | High | **Fixed** |
| **Payments / MCI** | page → `money-came-in-card` → field groups; receipts `Card` | Med | Shadow only |
| **Directories** | `ListShell` + filters + list `card` | Low–med | Flat filter plane |
| **Bookings list** | shell + filters + table card | Low–med | Shared list chrome |
| **Booking detail** | money sum strip + section cards | Med | Defer Prompt 4 |
| **Accounting / Activity** | stacked cards inside cards | Med | Defer Prompt 4 |
| **Settings / Users** | list-shell + card | Low | Shared chrome |

## Files touched

- `src/app/globals.css` only (no KPI / analytics TS)

## Verify

- [x] No mock blue / Inter / cream retheme — Padova green tokens kept
- [x] KPI math untouched
- [x] One clear surface for hero; one for balance strip; KPI/chart = content cards without shadow stack
- [x] Coverage / Incomplete stay under strip as text
- [x] Desktop + ≤720 / ≤420 (covers ~390) media updated
- [x] Local ready; deploy in Prompt 6

## READY FOR PROMPT 3
