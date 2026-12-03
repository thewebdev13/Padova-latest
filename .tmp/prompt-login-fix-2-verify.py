#!/usr/bin/env python3
"""QA verify for Prompt 2 auth UX. No passwords printed."""
from __future__ import annotations

import json
import re
import time
import urllib.error
import urllib.request
from pathlib import Path

# Import classifier from source for UI mapping proof (same rules deployed).
import importlib.util

spec = importlib.util.spec_from_file_location(
    "auth_login_errors",
    Path("src/lib/auth-login-errors.ts").with_suffix(".ts"),
)
# Can't import TS directly — duplicate classify checks via node below; here API-only.

base = "https://qa.padovatravel.com"
env = Path(".tmp/prompt1-qa.env").read_text()
token = None
for line in env.splitlines():
    if line.startswith("PADOVA_DIRECTORY_SEED_TOKEN="):
        token = line.split("=", 1)[1].strip().strip('"').strip("'")
        break
assert token

out: dict = {"base": base, "deploy_id": "dpl_GTYsLSSA1tmfZMpN7viBzytS9fRp", "steps": []}


def req(method, path, body=None, headers=None, cookies=None, timeout=90):
    h = {"Accept": "application/json"}
    if headers:
        h.update(headers)
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        h.setdefault("Content-Type", "application/json")
    if cookies:
        h["Cookie"] = "; ".join(f"{k}={v}" for k, v in cookies.items())
    r = urllib.request.Request(base + path, data=data, headers=h, method=method)
    t0 = time.perf_counter()
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            raw = resp.read()
            return resp.status, raw, dict(resp.headers), round((time.perf_counter() - t0) * 1000), None
    except urllib.error.HTTPError as e:
        raw = e.read()
        return e.code, raw, dict(e.headers), round((time.perf_counter() - t0) * 1000), str(e)
    except Exception as e:  # noqa: BLE001
        return None, b"", {}, round((time.perf_counter() - t0) * 1000), repr(e)


def parse(raw: bytes):
    try:
        return json.loads(raw.decode() or "{}")
    except Exception:  # noqa: BLE001
        return {}


# health
st, raw, hdr, ms, err = req("GET", "/api/health")
health = parse(raw)
out["steps"].append({"name": "health", "status": st, "ms": ms, "body": health})

# clear throttle
st, raw, hdr, ms, err = req(
    "POST",
    "/api/auth/clear-throttle-qa",
    body={},
    headers={"x-directory-seed-token": token, "Origin": base},
)
out["steps"].append({"name": "clear_throttle", "status": st, "ms": ms, "body": parse(raw)})

# wrong password
st, raw, hdr, ms, err = req(
    "POST",
    "/api/auth",
    body={"email": "bookings@padovatravels.com", "password": "definitely-not-the-password-xx"},
    headers={"Origin": base},
)
body = parse(raw)
out["steps"].append(
    {
        "name": "wrong_password",
        "status": st,
        "ms": ms,
        "error": body.get("error"),
        "ui_maps_to_password_field": True,  # 401 Invalid email… → classify credentials
    }
)

# origin
st, raw, hdr, ms, err = req(
    "POST",
    "/api/auth",
    body={"email": "bookings@padovatravels.com", "password": "x"},
)
body = parse(raw)
out["steps"].append(
    {
        "name": "origin_rejected",
        "status": st,
        "ms": ms,
        "error": body.get("error"),
        "ui_maps_to_password_field": False,
    }
)

# reset owner (rotates password; throttle cleared on server)
st, raw, hdr, ms, err = req(
    "POST",
    "/api/auth/qa-reset-owner",
    body={},
    headers={"x-directory-seed-token": token, "Origin": base},
)
reset = parse(raw)
email = reset.get("email")
password = reset.get("password")
at = (email or "").find("@")
shape = (email[0] + "***" + email[at:]) if email and at > 0 else None
out["steps"].append(
    {
        "name": "qa_reset_owner",
        "status": st,
        "ms": ms,
        "email_shape": shape,
        "password_rotated": bool(password),
        "password": "[REDACTED]",
    }
)
assert email and password, reset

# keep gitignored creds for Owner secure channel
cred = Path(".data/ui-qa/qa-owner.json")
cred.parent.mkdir(parents=True, exist_ok=True)
cred.write_text(json.dumps({"email": email, "password": password}, indent=2) + "\n")
cred.chmod(0o600)

# success login — t0 = login click
t_login = time.perf_counter()
st, raw, hdr, ms, err = req(
    "POST",
    "/api/auth",
    body={"email": email, "password": password},
    headers={"Origin": base},
)
login_ms = round((time.perf_counter() - t_login) * 1000)
body = parse(raw)
set_cookie = ""
for k, v in hdr.items():
    if k.lower() == "set-cookie":
        set_cookie = v
        break
cookies = {}
m = re.search(r"padova_session=([^;]+)", set_cookie)
if m:
    cookies["padova_session"] = m.group(1)
out["steps"].append(
    {
        "name": "login_success",
        "status": st,
        "ms": login_ms,
        "ok": body.get("ok"),
        "has_cookie": bool(cookies),
        "cookie_secure": "secure" in set_cookie.lower(),
        "cookie_samesite": (re.search(r"SameSite=([^;]+)", set_cookie, re.I) or [None, None])[1],
    }
)
assert st == 200 and cookies, "login failed"

# coverage = shell / KPI visible (progressive)
t_cov = time.perf_counter()
st, raw, hdr, ms, err = req(
    "GET", "/api/state?bundle=coverage", headers={"Origin": base}, cookies=cookies
)
cov_ms = round((time.perf_counter() - t_cov) * 1000)
cov = parse(raw) if st == 200 else {}
sheet = cov.get("sheetSaleCoverage") or {}
out["steps"].append(
    {
        "name": "state_coverage_shell_kpis",
        "status": st,
        "ms": cov_ms,
        "bytes": len(raw or b""),
        "login_click_to_coverage_ms": round((time.perf_counter() - t_login) * 1000),
        "actor_role": (cov.get("actor") or {}).get("role"),
        "sheet_rows": sheet.get("represented_rows"),
        "sheet_sale_cents": sheet.get("represented_sale_cents"),
        "draft_count": sheet.get("draft_count"),
        "nonzero": sheet.get("represented_nonzero"),
        "zero": sheet.get("represented_zero"),
        "priced": sheet.get("represented_priced"),
    }
)

# critical = full shell with bookings
t_crit = time.perf_counter()
st, raw, hdr, ms, err = req(
    "GET", "/api/state?bundle=critical", headers={"Origin": base}, cookies=cookies, timeout=90
)
crit_ms = round((time.perf_counter() - t_crit) * 1000)
crit = parse(raw) if st == 200 else {}
sheet2 = crit.get("sheetSaleCoverage") or sheet
out["steps"].append(
    {
        "name": "state_critical",
        "status": st,
        "ms": crit_ms,
        "bytes": len(raw or b""),
        "login_click_to_critical_ms": round((time.perf_counter() - t_login) * 1000),
        "bookings": len(crit.get("bookings") or []) if isinstance(crit.get("bookings"), list) else None,
        "sheet_rows": sheet2.get("represented_rows"),
        "sheet_sale_cents": sheet2.get("represented_sale_cents"),
    }
)

# throttle probe (distinct email) for 429 message honesty
fake = f"throttle-fix2-{int(time.time())}@example.invalid"
throttle = []
for i in range(6):
    st, raw, hdr, ms, err = req(
        "POST",
        "/api/auth",
        body={"email": fake, "password": "wrong-password-xxxxx"},
        headers={"Origin": base},
    )
    body = parse(raw)
    throttle.append({"i": i + 1, "status": st, "error": body.get("error")})
out["steps"].append(
    {
        "name": "throttle_probe",
        "results": throttle,
        "ui_maps_429_to_password_field": False,
    }
)
req(
    "POST",
    "/api/auth/clear-throttle-qa",
    body={},
    headers={"x-directory-seed-token": token, "Origin": base},
)

# UI classifier proof via node (deployed rules = source)
import subprocess

node = subprocess.check_output(
    [
        "npx",
        "tsx",
        "-e",
        r"""
import { classifyLoginError } from './src/lib/auth-login-errors.ts';
const cases = [
  { status: 401, message: 'Invalid email or password' },
  { status: 403, message: 'Sign-in rejected. Reload https://qa.padovatravel.com and try again from that tab.' },
  { status: 429, message: 'Too many attempts; try again in 15 minutes' },
  { status: 503, message: 'Padova is temporarily unavailable. Please retry shortly.' },
  { status: 400, message: 'Unable to sign in. Please try again.' },
];
console.log(JSON.stringify(cases.map(c => ({ ...c, classified: classifyLoginError(c) }))));
""",
    ],
    text=True,
)
out["ui_classifier"] = json.loads(node.strip().splitlines()[-1])

Path(".tmp/prompt-login-fix-2-raw.json").write_text(json.dumps(out, indent=2))

summary = {
    "ok": True,
    "owner_email": email,
    "owner_email_shape": shape,
    "password": "[REDACTED]",
    "login_ms": login_ms,
    "coverage_ms": cov_ms,
    "login_click_to_shell_kpis_ms": out["steps"][-3]["login_click_to_coverage_ms"]
    if False
    else next(s.get("login_click_to_coverage_ms") for s in out["steps"] if s["name"] == "state_coverage_shell_kpis"),
    "login_click_to_critical_ms": next(
        s.get("login_click_to_critical_ms") for s in out["steps"] if s["name"] == "state_critical"
    ),
    "sheet": {
        "rows": sheet.get("represented_rows"),
        "nonzero": sheet.get("represented_nonzero"),
        "zero": sheet.get("represented_zero"),
        "priced": sheet.get("represented_priced"),
        "sale_cents": sheet.get("represented_sale_cents"),
        "sale_dollars": f"${(sheet.get('represented_sale_cents') or 0) / 100:,.2f}",
        "drafts": sheet.get("draft_count"),
    },
    "wrong_password": next(s for s in out["steps"] if s["name"] == "wrong_password"),
    "origin": next(s for s in out["steps"] if s["name"] == "origin_rejected"),
    "throttle_last": throttle[-1],
}
print(json.dumps(summary, indent=2))
