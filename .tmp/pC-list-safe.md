# Prompt C — Bookings list text is escaped

Status: **local list verified.** Not `acceptance_all_pass`. Not deployed. Production stays **LOCKED**. Sheet KPIs were not changed.

## What changed

Booking and draft list cells show summary, customer, and PNR as escaped text. `<script>` is stored in the page as text (`&lt;script&gt;`), not as a tag. Unicode stays unicode.

Status on a row is the reservation pill plus one follow-up. A follow-up that repeats the reservation label is dropped. Extra follow-ups stay behind `+N more`.

Pills use the light list colors: Active (green), Balance open (soft rose), Needs price / Incomplete / Missing dates (soft amber), Cancelled (soft rose on the cancelled row).

## Check

Adversarial row, search `script`, local `http://127.0.0.1:3000`:

- Visible text: `P6 unicode ✈️ مرحبا &lt;script&gt;alert(1)&lt;/script&gt;`
- No dialog. The HTML table does not contain a raw `<script>alert(1)</script>` tag.
- Status on that row: **Active** and **Balance open** only.

Screenshot: `.tmp/pC-list-shots/list-escaped.png`  
Probe: `.tmp/pC-list-shots.json` (`escaped: true`, `dialogs: 0`)

READY FOR PROMPT D
