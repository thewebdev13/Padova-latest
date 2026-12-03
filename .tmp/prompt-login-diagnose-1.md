# Prompt 1/4 — QA sign-in diagnose (AUTH + LOAD only)

**Target:** https://qa.padovatravel.com  
**When:** 2026-11-30  
**Production:** LOCKED (no deploy in this prompt)  
**Evidence:** `.tmp/prompt-login-diagnose-1-raw.json` (redacted; no passwords)

---

## Verdict (one line)

QA Auth is healthy and wired; “incorrect credentials” is almost certainly **wrong email/password or throttle lockout**, while “stuck on Opening your Padova workspace…” is **post-login `/api/state` wait** — not a broken Set-Cookie / origin / DB outage on the success path.

---

## Trace (code)

1. `src/components/auth-screen.tsx` → `POST /api/auth` with `{ email, password }`, `AbortSignal.timeout(25000)`; on OK clears busy then `await onLogin()`.
2. `src/app/api/auth/route.ts` → `validateOrigin` → `login()` → sets `padova_session` on **response** (`HttpOnly`, `SameSite=strict`, `Secure` when `PADOVA_QA=1` or HTTPS).
3. `src/lib/users.ts` `login()` → throttle `auth_throttles` (5 / 15 min) → Supabase Auth `signIn` → staff row match + active + email confirmed → session row + sealed provider state.
4. Workspace `onLogin` → `refresh()` → `/api/state?bundle=coverage` ∥ `critical` (55s abort) while UI shows **Opening your Padova workspace…**.

---

## Failure classes (live on QA)

| Class | Probe | Status | Response `error` (redacted) |
|---|---|---:|---|
| AccessError / bad password | fake email+password + Origin | **401** | `Invalid email or password` |
| Origin rejected (no Origin) | POST without Origin | **403** | `Sign-in rejected. Reload https://qa.padovatravel.com and try again from that tab.` |
| Origin rejected (evil Origin) | `Origin: https://evil.example` | **403** | same QA reload message |
| Throttle | 6 bad attempts same email | 5×401 then **429** | `Too many attempts; try again in 15 minutes` |
| Unauth state | GET `/api/state` no cookie | **401** | `Sign in required` |
| databaseUnavailable / Auth down | not observed | — | `/api/health` **200** `database:reachable`; login success proves Auth provider wired |
| Cookie attrs (success) | after `qa-reset-owner` login | **200** | `Set-Cookie: padova_session=…; Secure; HttpOnly; SameSite=strict; Max-Age=28800` |
| Email case / whitespace | `"  EMAIL@…  "` + good password | **200** | zod trim+lower — **not** a failure mode |

---

## QA env confirmation

- `/api/health` → `{ status: healthy, environment: qa, database: reachable, projectRef: cnpyvmhgbtyleckyirye }`
- Matches `PADOVA_QA_PROJECT.ref` in `src/lib/project.ts` (`cnpyvmhgbtyleckyirye`)
- `POST /api/auth/qa-reset-owner` with seed token → **200** (proves deployed `PADOVA_QA=1`, project ref match, Auth provider + directory seed token)
- `POST /api/auth/clear-throttle-qa` → **200**, cleared **2** existing throttle buckets before probe (Owner/staff had already been failing or probes left residue)

---

## Successful login + load timing (this probe)

| Step | Result | Time |
|---|---|---:|
| `qa-reset-owner` | 200, password rotated | ~685 ms |
| `POST /api/auth` success | 200 + session cookie | **559 ms** |
| `/api/state?bundle=coverage` | 200, ~2.3 KB, sheet 783 / 105311100¢ / drafts 181 | **1331 ms** |
| `/api/state?bundle=critical` | 200, ~3.35 MB, bookings 1874 | **4129 ms** |
| `/api/state?bundle=deferred` | 200, ~1.0 MB | **1799 ms** |

**Interpretation of “stuck”:** after a real login, the login button is cleared; the boot screen waits on state. Dashboard KPIs can paint from **coverage (~1–2s)**; bookings shell waits on **critical (~4–7s)** (recent handoff p50 interactive ~933 ms via coverage race). This is load latency, not credential failure. Auth itself is sub-second when password is correct.

---

## Root cause ranking (top 3)

### 1 — Wrong credentials / wrong staff email for QA Supabase Auth (highest for “incorrect / unable to sign in”)

**Evidence**

- Live bad login returns exactly the Owner-visible string path: **401 `Invalid email or password`** (auth-screen also maps credential wording onto the password field).
- Fresh password via `qa-reset-owner` → **login 200 in ~0.6s** — provider + staff row + cookie path are fine.
- Historical BUILD_STATE: local Gmail Owner emails are **not** QA staff; QA Owner is `bookings@padovatravels.com` (shape `b***@padovatravels.com`). Using a local-only password or non-QA email always looks like “correct password still fails.”
- Prior ops rotations mean any remembered QA password may already be stale; this diagnose **rotated again**.

### 2 — Login throttle after failed attempts (highest for “keeps failing after a few tries”)

**Evidence**

- Probe: attempts 1–5 → 401; attempt 6 → **429** with `Too many attempts; try again in 15 minutes`.
- Before probe, clear-throttle removed **2** buckets already on QA.
- UI shows that 429 text (or generic unable-to-continue if JSON missing) — easy to lump with “incorrect credentials.”

### 3 — Post-login state wait misread as login hang (highest for “Opening your Padova workspace…” stuck)

**Evidence**

- Auth success ~0.6s; coverage ~1.3s; critical ~4.1s / 3.35MB in this run.
- Boot copy is exactly that title until `s` hydrates (`workspace.tsx` + `ListBootLoading`).
- Not cookie failure on success path (Secure/HttpOnly/SameSite=strict delivered).
- Not origin on normal same-tab `https://qa.padovatravel.com` fetch (browser sends matching Origin). Origin 403 only if opened from another host / missing Origin / weird proxy.

**Ruled down for this symptom set**

- **databaseUnavailable / 503:** health reachable; success path works.
- **Email case/whitespace bugs:** whitespace+upper email login succeeded.
- **SameSite=strict cookie broken on QA host:** success Set-Cookie accepted and `/api/state` authenticated.
- **Dashboard sparse 12-card grid:** out of scope (Prompt 3); unrelated to auth.

---

## Classification for Owner symptoms

| Symptom | Classification |
|---|---|
| Correct username/password still incorrect | **Credentials mismatch** (wrong QA email and/or stale password vs Supabase Auth) — **not** origin/DB/cookie infrastructure |
| After several tries still blocked | Likely **throttle 429** compounding #1 |
| Long stay on login “Please wait…” | Auth call slow/timeout (25s client abort) **or** waiting on network; not seen on healthy success (~0.6s) |
| Long stay on “Opening your Padova workspace…” | **Post-login state hang/latency** (`/api/state` coverage→critical), not failed login |

---

## Owner notice (password handling)

- **QA Owner email:** `bookings@padovatravels.com`
- **Password was rotated** via QA-only `qa-reset-owner` for this diagnose.
- Temporary password is **not** written in this proof file. Local ops copy (gitignored): `.data/ui-qa/qa-owner.json` and `.tmp/prompt-login-diagnose-1.creds.json`. Share to Owner only via a secure channel — **never commit / never paste into chat or Git**.

---

## Exact fix plan for Prompt 2

1. **Ops unlock (no product code required for immediate sign-in)**
   - Clear throttles: `POST /api/auth/clear-throttle-qa` (seed token).
   - Confirm Owner uses **`bookings@padovatravels.com`** on **https://qa.padovatravel.com** (hard refresh; not a preview host, not localhost).
   - Deliver the rotated QA password via secure channel (or re-run `qa-reset-owner` once and deliver once).
   - Owner signs in once; verify Network: `POST /api/auth` **200** + Set-Cookie, then `GET /api/state?bundle=coverage` **200** within ~2s and Dashboard paints.

2. **If Owner still sees 401 with the new password**
   - Capture Network status + `error` string only (no password).
   - Check staff `active` / Auth email confirmed via QA-only ops (do not invent prod access).
   - Only then dig Auth provider / `auth_version` / session seal — current probe says this path is healthy.

3. **If Owner sees 403 reload message**
   - Fix navigation: open exactly `https://qa.padovatravel.com` in that tab (origin must match Host). No code change unless a real referrer/extension strips Origin.

4. **If Owner sees 429**
   - Clear throttle again; optionally Prompt 2 UX: keep 429 copy prominent and add “wait ~15 minutes or ask Owner ops to clear QA throttle.”

5. **If login 200 but boot feels stuck**
   - Treat as load, not auth: confirm coverage race still deploys; optional Prompt 2 microcopy (“All-time totals first…”) already present — only change if coverage is not racing or critical regresses ≫10s.
   - Do **not** weaken SameSite/Secure or disable origin checks.
   - Do **not** deploy production. Prompt 2 may git-less QA deploy **only** if a real auth UX/ops fix ships.

6. **Out of scope here**
   - Dashboard Overview sparse 12-card design → Prompt 3.
   - No password in BUILD_STATE / proof / git.

---

## READY FOR PROMPT 2
