# Prompt 2/4 — QA authentication UX + post-login hang (fix)

**Deploy:** `dpl_GTYsLSSA1tmfZMpN7viBzytS9fRp` → https://qa.padovatravel.com  
**Production:** LOCKED  
**Evidence:** `.tmp/prompt-login-fix-2-raw.json` (passwords redacted)  
**Owner guide:** `docs/QA_SIGN_IN.md`

---

## What shipped

1. **Honest login errors** — `classifyLoginError` (`src/lib/auth-login-errors.ts`) + `auth-screen.tsx` map by HTTP status/message. Only `401 Invalid email or password` hits the password field. Origin (403), throttle (429), unavailable (503), and generic failures stay as banners — never fake “wrong password.”
2. **Auth route fallback** — unknown errors now say `Unable to sign in. Please try again.` (no “credentials” wording that previously triggered the password-field heuristic).
3. **Post-login boot** — after Sign-in 200, workspace leaves the login form immediately (`sessionExpected`), shows Opening…, progressive coverage→critical. State 401/timeout after cookie → recoverable Retry + Back to sign in (not infinite Opening… / not silent wrong-password).
4. **Throttle on QA reset** — already cleared in `qa-reset-owner` + `clear-throttle-qa` (verified).
5. **Busy button** — still cleared before `onLogin()`; failure/success both hit `finally { setBusy(false) }`.

---

## QA verify (paste-back)

### Login success (Owner)

| Item | Result |
|---|---|
| Email | `bookings@padovatravels.com` |
| Password | **[REDACTED]** (rotated via `qa-reset-owner`; local gitignored `.data/ui-qa/qa-owner.json` — share via secure channel) |
| `POST /api/auth` | **200** in **861 ms** + `padova_session` Secure / HttpOnly / SameSite=strict |
| Login-click → shell/KPIs (`bundle=coverage`) | **5119 ms** (coverage alone **4258 ms**) |
| Login-click → critical shell | **10215 ms** (critical **~5 s** after coverage) |
| Sheet KPIs after login | **783** priced rows · **772** nonzero · **11** zero · **$1,053,111.00** (105311100¢) · Needs dates 181 |

Browser progressive path: coverage races critical after leaving AuthScreen, so Dashboard KPIs can paint at coverage time (~5s from click in this probe; critical lists follow).

### Wrong password (still honest)

- `POST /api/auth` with bad password → **401** `Invalid email or password`
- UI classifier → `kind=credentials`, **password field only** (banner empty)

### False wrong-password gone

| Case | API | UI `passwordField` |
|---|---|---|
| Origin missing | **403** reload qa.padovatravel.com message | **null** (banner only) |
| Throttle (6th fail) | **429** `Too many attempts; try again in 15 minutes` | **null** (banner only) |
| Unavailable / generic | 503 / `Unable to sign in. Please try again.` | **null** |

Unit tests: `tests/auth-login-errors.test.ts` **6/6** pass.

---

## Owner note

Password was rotated again during this verify. Email: `bookings@padovatravels.com`. Use the secure-channel copy — do not commit.

---

## READY FOR PROMPT 3
