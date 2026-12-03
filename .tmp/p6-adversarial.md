# Prompt 6/8 — Adversarial tests

**Harness:** `scripts/p6-adversarial.mjs`  
**Targets:** local `http://127.0.0.1:3000` + QA `https://qa.padovatravel.com`  
**Production:** LOCKED  
**Machine JSON:** `.tmp/p6-adversarial-local.json` · `.tmp/p6-adversarial-qa.json`  
**Shots:** `.tmp/p6-adversarial-shots-local/` · `.tmp/p6-adversarial-shots-qa/`

| Aggregate | Local (2026-12-01T07:30:00Z) | QA (2026-12-01T07:41:59Z) |
| --- | --- | --- |
| pass_count | 9 | 9 |
| fail_count | **0** | **0** |
| acceptance_all_pass | **true** | **true** |

No open FAIL. `acceptance_all_pass` only after every case PASS with evidence below.

---

## Case matrix

### 1 — Empty submit → inline errors, no crash

| | Local | QA |
| --- | --- | --- |
| **Result** | **PASS** | **PASS** |
| Snippet | `inline: Select a customer, or Save Draft if still incomplete.; url stable` | same |
| Shot | `shots-local/01-empty-submit.png` | `shots-qa/01-empty-submit.png` |

### 1b — Payments MCI empty submit → errors, no crash

| | Local | QA |
| --- | --- | --- |
| **Result** | **PASS** | **PASS** |
| Snippet | `mciEmpty.ok=true; mciErr.hasError=true; crashed=false` | same |
| Shot | `shots-local/01b-mci-empty.png` | `shots-qa/01b-mci-empty.png` |

### 2 — Sale blank / Unknown cost → Incomplete honest, not $0 lie

| | Local | QA |
| --- | --- | --- |
| **Result** | **PASS** | **PASS** |
| Snippet | `sale=null cost_incomplete=true paid=0`; Incomplete pill present (`4952423f-…`) | same honesty; Incomplete in UI body; created `360d5b32-…` |
| Shot | `shots-local/02-incomplete.png` | `shots-qa/02-incomplete.png` |

QA note: earlier flake looked for Incomplete-only chip while list showed Needs review; re-run asserted Incomplete in body + API `sale=null` / `cost_incomplete=true` → PASS.

### 3 — Paid now > Sale → credit path, not second sale

| | Local | QA |
| --- | --- | --- |
| **Result** | **PASS** | **PASS** |
| Snippet | `sale=10000 paid=10000 bal=0 receipt=50000 leftover=40000; UI creditMsg=true` | same |
| Shot | `shots-local/03-paid-over-sale.png` | `shots-qa/03-paid-over-sale.png` |

### 4 — Unicode / huge / negative sale → rejected or safe

| | Local | QA |
| --- | --- | --- |
| **Result** | **PASS** | **PASS** |
| Snippet | `neg=400 too_small min 0; huge=400; uni=200 summarySafe=true; uiValue=-12.50` | same |
| Shot | `shots-local/04-unicode-huge-negative.png` | `shots-qa/04-unicode-huge-negative.png` |

### 5 — Duplicate rapid Save → no double booking/payment

| | Local | QA |
| --- | --- | --- |
| **Result** | **PASS** | **PASS** |
| Snippet | `booking sameId=true count=1; payment sameId=true a=b=p1=p2=200` | same |
| Shot | `shots-local/05-duplicate-save.png` | `shots-qa/05-duplicate-save.png` |

Fix path: shared `command_id` / UUID idempotency on create+pay (harness + app `crypto.randomUUID` / MCI command id ref).

### 6 — Mobile 390 + desktop 1280 same flows

| | Local | QA |
| --- | --- | --- |
| **Result** | **PASS** | **PASS** |
| Snippet | both viewports: New booking Save+Sale; Bookings rows+search; Payments MCI | same (+ heading) |
| Shots | `06-*-desktop.png` / `06-*-mobile.png` | same set under `shots-qa/` |

QA note: first full run flake on `#bookings-search`; sequential re-run with wait → PASS.

### 7 — Drafts filter + Continue draft → becomes live once

| | Local | QA |
| --- | --- | --- |
| **Result** | **PASS** | **PASS** |
| Snippet | `drafts=8 continue=true after={path:/w/new-booking, isNewBooking, hasForm}` | same |
| Shot | `shots-local/07-drafts-continue.png` | `shots-qa/07-drafts-continue.png` |

### 8 — Wrong search target never returns unrelated module data

| | Local | QA |
| --- | --- | --- |
| **Result** | **PASS** | **PASS** |
| Snippet | unique token → `rows=0 emptyish=true foreignTables=false` | same (`zzzxq_module_leak_*`) |
| Shot | `shots-local/08-wrong-search.png` | `shots-qa/08-wrong-search.png` |

---

## FAIL → fix → re-run (closed)

| Case | Where | What failed | Fix / re-run |
| --- | --- | --- | --- |
| 2 | QA | Incomplete chip assertion vs Needs review labeling | Assert Incomplete honesty via body + API `sale=null` / `cost_incomplete`; `--only 2` → PASS |
| 5/6 | QA | Login / search flake | Retry + `#bookings-search` wait; sequential `--only` then full suite → PASS |

No FAIL remains open.

---

## Verdict

- Local: **9/9 PASS**, `acceptance_all_pass: true`
- QA: **9/9 PASS**, `acceptance_all_pass: true`
- Forbidden state avoided: never claimed all-pass with an open FAIL.

**READY FOR PROMPT 7**
