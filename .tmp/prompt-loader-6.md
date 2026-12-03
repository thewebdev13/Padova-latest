# Prompt 6/7 — Loading / Opening workspace: premium, calm, honest

**Date:** 1 December 2026  
**Status:** READY FOR PROMPT 7  
**Production:** LOCKED

## Verdict

Replaced the weak centered spinner card with a Padova-branded boot shell: brand mark, honest stage status, Dashboard-shaped skeleton (sidebar + KPI strip + mid panels), and multi-phase progress from Prompt 5. Fail path keeps the shell + Retry / Back to sign in — never blank, never “Please wait…”. Theme greens only.

## Stages (Prompt 5 boot)

1. **Signing in…** — after Sign-in 200, before `/api/state`
2. **Loading All-time totals…** — `bundle=coverage`
3. **Loading bookings…** — `bundle=critical` (also inline chip on Dashboard while `snapshot_bundle=coverage`)

## Code

- `src/lib/workspace-boot.ts` — phase labels / stage index (no “Please wait…”)
- `src/components/list-chrome.tsx` — `DashboardBootSkeleton` + upgraded `ListBootLoading`
- `src/app/globals.css` — `.workspace-boot*` (Padova `--green` / `--nav` / `--softgreen`)
- `src/app/workspace.tsx` — `bootPhase` during `loadState` / login / retry
- `src/components/auth-screen.tsx` — button **Signing in…** (not Please wait…)
- Tests: `tests/workspace-boot.test.ts` **2/2**

## Verify

| Check | Result |
|---|---|
| Cold open shows brand + stages + Dashboard skeleton | pass — `.tmp/prompt-loader-6-shots/cold-open-loader.png` |
| Fail path: error + Retry + Back to sign in; shell remains | pass — `fail-path-retry.png` / `fail-path-after-retry.png` |
| No “Please wait…” on boot or auth busy | pass |
| Never blank after failure | pass (`stillHasContent`) |
| Theme greens only | pass |

## Screenshots

- `.tmp/prompt-loader-6-shots/cold-open-loader.png` — live delayed boot
- `.tmp/prompt-loader-6-shots/cold-open-loader-stages.png` — stage strip fixture
- `.tmp/prompt-loader-6-shots/fail-path-retry.png` — live 503 fail
- `.tmp/prompt-loader-6-shots/fail-path-after-retry.png` — retry still honest

## READY FOR PROMPT 7
