# Owner visual debt — OPEN

Status: **OPEN.** Prior “all pass” was **FALSE** against Owner screenshots.

- Repo: Padova-latest
- QA: https://qa.padovatravel.com
- Production: **LOCKED**
- Sheet KPIs lock (do not break): **783 / 772 / 11 / $1,053,111.00**
- False claim: `.tmp/p8-final-acceptance.json` set `acceptance_all_pass: true` (2026-12-01, fail_count 0, pass_count 12). That flag does **not** match what the Owner saw on screen.
- Also false in the same chain: `.tmp/p6-adversarial.md`, `.tmp/p6-adversarial-qa.json`, `.tmp/p6-adversarial-local.json`, and earlier prompt acceptance JSON files that set `acceptance_all_pass: true`.

## Ban

**Do not claim `acceptance_all_pass` until Prompt F.**

No deploy “success” narrative. No item below is closed by a prior screenshot, JSON gate, or chip-count check. Owner screenshots are the contradiction. Each defect stays **OPEN** until a later prompt retests it against the live QA screen and the Owner accepts it.

## Open defects (Owner screenshots)

| ID | Status | Owner evidence | What is wrong |
| --- | --- | --- | --- |
| OV-1 | **OPEN** | Drafts filter view | Huge sparse cards, mostly “—”. This is **not** the same table as All. |
| OV-2 | **OPEN** | Booking list | Raw `<script>…` can render in the list. Output must be escaped. |
| OV-3 | **OPEN** | New booking | Still feels broken: nested New customer, Expand help essays. |
| OV-4 | **OPEN** | Mobile | Sidebar eats width; labels are truncated. |
| OV-5 | **OPEN** | Dashboard | Verbose sheet-coverage paragraph block is still on screen. |
| OV-6 | **OPEN** | Loader | Still not Owner-grade smooth. |

### OV-1 — Drafts filter view

Drafts does not reuse the All bookings table. The filtered view is a stack of large, sparse cards filled mostly with em dashes. Chip presence (Drafts in the filter row) is not acceptance of this layout.

### OV-2 — Unescaped markup in the booking list

A booking list cell can show the literal text of a `<script>…` tag. That string must be escaped as text. A list that “loads” is not a pass while raw markup is visible.

### OV-3 — New booking still feels broken

New booking still presents a nested New customer path and long Expand help essays. The screen does not feel like a finished dedicated booking page.

### OV-4 — Mobile width

On a narrow viewport the sidebar consumes the width and labels truncate. Desktop layout checks do not close this.

### OV-5 — Dashboard sheet-coverage copy

The dashboard still shows a long sheet-coverage paragraph. KPI figures may still read 783 / 772 / 11 / $1,053,111.00; the verbose block is a separate open defect. Do not “fix” the paragraph by changing those locked figures.

### OV-6 — Loader

The loading state is still not Owner-grade smooth. A finished network response is not a pass on motion.

## What this file does not do

- Does not close any OV item.
- Does not set `acceptance_all_pass`.
- Does not authorize a QA or production deploy.
- Does not change sheet KPIs.

READY FOR PROMPT A
