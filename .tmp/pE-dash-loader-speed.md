# Prompt E — Dashboard line, loader, speed

Status: **local only.** Not `acceptance_all_pass`. Not deployed. Production stays **LOCKED**.

## Overview line

The three paragraphs under Overview are gone. One quiet line remains when sales are incomplete:

`Incomplete — 181 sheet drafts need dates/review`

KPIs on this local ledger: **$1,053,111.00 · 783 priced · 772 non-zero · 11 zero.**

## Loader

The opening card is the Padova mark plus one status (`Loading All-time totals…`). The Signing in / All-time totals / Bookings checklist is gone. Behind the card, the skeleton is the Dashboard shape: two KPI rows, a chart block, and a donut.

## Cold open (local `next dev`, cache off, until `$1,053,111.00`)

| | Time to KPI | `/api/state` |
| --- | --- | --- |
| Before | 2152 ms | coverage ×2, critical ×2 |
| After | 2601–3310 ms | coverage ×1, critical ×1 |

The duplicate snapshot download is gone. Wall time in dev still includes the large client bundle before the request starts (about 1.4 s in one trace). Bookings and New booking stay on the critical bundle. They do not request `bundle=deferred` (MORE modules).

## Shots

- Before loader (checklist): `.tmp/pE-shots/before-dashboard.png`
- After loader: `.tmp/pE-shots/after-loader.png`
- After Dashboard: `.tmp/pE-shots/after-dashboard.png`

READY FOR PROMPT F
