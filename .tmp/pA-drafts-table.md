# Prompt A — Drafts use the bookings table

Status: **local table verified.** Not `acceptance_all_pass`. Not deployed. Production stays **LOCKED**. Sheet KPI queries were not changed (lock remains 783 / 772 / 11 / $1,053,111.00).

## What changed

Drafts (50) no longer render `intake-draft-card` blocks. The filter uses the same list chrome as All:

Customer | Booking | Sale | Cost | Paid | Balance | Status

- Sheet `sale_cents` show as dollars. Explicit cost `0` stays `$0.00`. Unknown cost / paid / balance stay Incomplete or —, never invented `$0` for an unknown amount.
- Status pill is **Missing dates** (or Needs review when that is the tag).
- Email / WhatsApp appear only as a small source chip or the Source menu. They are not the row.
- Row click is **Continue draft**. It opens the booking editor with the known sale. Dates that are missing stay blank. A live save still posts with `draft_id`, which drops the draft from this list and leaves the booking on All. This run pressed **Cancel** and did not post.

## Local screenshots

App: `http://127.0.0.1:3000` (local synthetic database, not QA).

| Shot | File | Result |
| --- | --- | --- |
| All table | `.tmp/pA-drafts-shots/all.png` | Headers Customer · Booking · Sale · Cost · Paid · Balance · Status. Cards: 0. |
| Drafts table | `.tmp/pA-drafts-shots/drafts.png` | Same headers. `data-draft-table="bookings"`. Cards: 0. 12 rows on the page, 10 Missing dates, 12 with a sale. |
| Sheet row with sale | `.tmp/pA-drafts-shots/draft-sale-row.png` | `mordy mehl` · sale `$2,273.32` (`sale_cents` 227332) · status **Missing dates**. |
| Continue, not saved | `.tmp/pA-drafts-shots/continue-editor.png` | Editor title Continue Draft. Sale price `2273.32`. Depart/Return empty. Cancel used. |

Probe: `.tmp/pA-drafts-shots.json` — `fail: []`.

## Not claimed

- `acceptance_all_pass` stays banned until Prompt F.
- QA `https://qa.padovatravel.com` was not deployed, so the Owner’s QA screen is unchanged until a later deploy.
- No live booking was saved in this check, so All was not re-counted after a post.

READY FOR PROMPT B
