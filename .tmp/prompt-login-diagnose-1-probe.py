#!/usr/bin/env python3
"""QA login diagnose probe. Never prints passwords. Writes redacted evidence JSON."""
from __future__ import annotations

import json
import re
import time
import urllib.error
import urllib.request
from pathlib import Path

base = "https://qa.padovatravel.com"
env = Path(".tmp/prompt1-qa.env").read_text()
token = None
for line in env.splitlines():
    if line.startswith("PADOVA_DIRECTORY_SEED_TOKEN="):
        v = line.split("=", 1)[1].strip().strip('"').strip("'")
        token = v
        break
assert token, "seed token missing"

out: dict = {"base": base, "steps": [], "notes": []}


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
            ms = round((time.perf_counter() - t0) * 1000)
            return resp.status, raw, dict(resp.headers), ms, None
    except urllib.error.HTTPError as e:
        raw = e.read()
        ms = round((time.perf_counter() - t0) * 1000)
        return e.code, raw, dict(e.headers), ms, str(e)
    except Exception as e:  # noqa: BLE001
        ms = round((time.perf_counter() - t0) * 1000)
        return None, b"", {}, ms, repr(e)


def parse_json(raw: bytes):
    try:
        return json.loads(raw.decode() or "{}")
    except Exception:  # noqa: BLE001
        return {"_raw": raw[:200].decode("utf-8", "replace")}


# 1) health
st, raw, hdr, ms, err = req("GET", "/api/health")
health = parse_json(raw) if raw else {}
out["steps"].append({"name": "health", "status": st, "ms": ms, "body": health, "err": err})

# 2) clear throttle
st, raw, hdr, ms, err = req(
    "POST",
    "/api/auth/clear-throttle-qa",
    body={},
    headers={"x-directory-seed-token": token, "Origin": base},
)
body = parse_json(raw)
out["steps"].append(
    {
        "name": "clear_throttle",
        "status": st,
        "ms": ms,
        "body_safe": {k: body[k] for k in body if k != "password"},
        "err": err,
    }
)

# 3) bad creds
st, raw, hdr, ms, err = req(
    "POST",
    "/api/auth",
    body={"email": "nobody@example.invalid", "password": "definitely-wrong-xx"},
    headers={"Origin": base},
)
body = parse_json(raw)
out["steps"].append(
    {
        "name": "bad_creds",
        "status": st,
        "ms": ms,
        "error": body.get("error"),
        "set_cookie": bool(hdr.get("Set-Cookie") or hdr.get("set-cookie")),
        "err": err,
    }
)

# 4) no origin
st, raw, hdr, ms, err = req(
    "POST",
    "/api/auth",
    body={"email": "nobody@example.invalid", "password": "definitely-wrong-xx"},
)
body = parse_json(raw)
out["steps"].append(
    {"name": "no_origin", "status": st, "ms": ms, "error": body.get("error"), "err": err}
)

# 5) qa-reset-owner
st, raw, hdr, ms, err = req(
    "POST",
    "/api/auth/qa-reset-owner",
    body={},
    headers={"x-directory-seed-token": token, "Origin": base},
)
reset = parse_json(raw)
email = reset.get("email")
password = reset.get("password")
at = (email or "").find("@")
shape = (email[0] + "***" + email[at:]) if email and at > 0 else None
safe_reset = {
    k: ("[REDACTED]" if k == "password" else reset[k])
    for k in reset
    if k != "email"
}
safe_reset["email_shape"] = shape
safe_reset["name"] = reset.get("name")
safe_reset["role"] = reset.get("role")
out["steps"].append(
    {
        "name": "qa_reset_owner",
        "status": st,
        "ms": ms,
        "body": safe_reset,
        "err": err,
        "password_rotated": bool(password),
    }
)

cred_path = Path(".tmp/prompt-login-diagnose-1.creds.json")
if not (email and password):
    out["notes"].append("qa-reset-owner failed; cannot continue success path")
    Path(".tmp/prompt-login-diagnose-1-raw.json").write_text(json.dumps(out, indent=2))
    print(json.dumps({"ok": False, "reset_status": st, "reset_error": reset.get("error")}, indent=2))
    raise SystemExit(1)

cred_path.write_text(
    json.dumps(
        {"email": email, "password": password, "note": "ephemeral QA reset; do not commit"},
        indent=2,
    )
)
cred_path.chmod(0o600)

# 6) success login
st, raw, hdr, ms, err = req(
    "POST",
    "/api/auth",
    body={"email": email, "password": password},
    headers={"Origin": base},
)
body = parse_json(raw)
set_cookie = hdr.get("Set-Cookie") or hdr.get("set-cookie") or ""
# urllib may expose as set-cookie; also check all header keys case-insensitively
if not set_cookie:
    for k, v in hdr.items():
        if k.lower() == "set-cookie":
            set_cookie = v
            break
cookie_attrs = {
    "has_padova_session": "padova_session=" in set_cookie,
    "HttpOnly": "httponly" in set_cookie.lower(),
    "Secure": "secure" in set_cookie.lower(),
    "SameSite": None,
    "set_cookie_redacted": re.sub(r"(padova_session=)[^;]+", r"\1[REDACTED]", set_cookie)[:400],
}
m = re.search(r"SameSite=([^;]+)", set_cookie, re.I)
if m:
    cookie_attrs["SameSite"] = m.group(1)
cookies = {}
m2 = re.search(r"padova_session=([^;]+)", set_cookie)
if m2:
    cookies["padova_session"] = m2.group(1)
out["steps"].append(
    {
        "name": "login_success",
        "status": st,
        "ms": ms,
        "ok": body.get("ok"),
        "error": body.get("error"),
        "cookie": cookie_attrs,
        "err": err,
    }
)

# 6b) whitespace + case
st2, raw2, hdr2, ms2, err2 = req(
    "POST",
    "/api/auth",
    body={"email": "  " + email.upper() + "  ", "password": password},
    headers={"Origin": base},
)
body2 = parse_json(raw2)
set_cookie2 = ""
for k, v in hdr2.items():
    if k.lower() == "set-cookie":
        set_cookie2 = v
        break
out["steps"].append(
    {
        "name": "login_whitespace_case",
        "status": st2,
        "ms": ms2,
        "ok": body2.get("ok"),
        "error": body2.get("error"),
        "got_cookie": "padova_session=" in set_cookie2,
        "err": err2,
    }
)

# Prefer freshest cookie if whitespace login also set one
if "padova_session=" in set_cookie2:
    m3 = re.search(r"padova_session=([^;]+)", set_cookie2)
    if m3:
        cookies["padova_session"] = m3.group(1)

# 7) state bundles
for bundle in ["coverage", "critical", "deferred"]:
    st, raw, hdr, ms, err = req(
        "GET",
        f"/api/state?bundle={bundle}",
        headers={"Origin": base},
        cookies=cookies,
        timeout=90,
    )
    size = len(raw or b"")
    data = parse_json(raw) if raw and st == 200 else {}
    summary = {
        "name": f"state_{bundle}",
        "status": st,
        "ms": ms,
        "bytes": size,
        "error": parse_json(raw).get("error") if raw and st and st >= 400 else None,
        "err": err,
    }
    if st == 200 and isinstance(data, dict):
        summary["keys_sample"] = sorted(list(data.keys()))[:25]
        summary["bookings"] = (
            len(data.get("bookings") or []) if isinstance(data.get("bookings"), list) else None
        )
        summary["has_actor"] = bool(data.get("actor"))
        summary["actor_role"] = (data.get("actor") or {}).get("role")
        summary["snapshot_bundle"] = data.get("snapshot_bundle")
        summary["wire"] = data.get("wire") or data.get("snapshot_wire")
        cov = data.get("sheetSaleCoverage") or {}
        if cov:
            summary["sheet_rows"] = cov.get("represented_rows")
            summary["sheet_sale_cents"] = cov.get("represented_sale_cents") or cov.get(
                "sale_sum_cents"
            )
            summary["draft_count"] = cov.get("draft_count")
    out["steps"].append(summary)

# 8) unauth state
st, raw, hdr, ms, err = req("GET", "/api/state?bundle=coverage")
body = parse_json(raw)
out["steps"].append(
    {"name": "state_unauth", "status": st, "ms": ms, "error": body.get("error"), "err": err}
)

# 9) throttle probe on distinct fake email
throttle_results = []
fake = f"throttle-probe-{int(time.time())}@example.invalid"
for i in range(6):
    st, raw, hdr, ms, err = req(
        "POST",
        "/api/auth",
        body={"email": fake, "password": "wrong-password-xxxxx"},
        headers={"Origin": base},
    )
    body = parse_json(raw)
    throttle_results.append({"i": i + 1, "status": st, "error": body.get("error"), "ms": ms})
out["steps"].append({"name": "throttle_probe", "results": throttle_results})

# cleanup throttle table after probe
req(
    "POST",
    "/api/auth/clear-throttle-qa",
    body={},
    headers={"x-directory-seed-token": token, "Origin": base},
)

Path(".tmp/prompt-login-diagnose-1-raw.json").write_text(json.dumps(out, indent=2))

summary = {
    "ok": True,
    "health": health,
    "reset_status": next(s["status"] for s in out["steps"] if s["name"] == "qa_reset_owner"),
    "owner_email_shape": shape,
    "password_rotated": True,
    "login_success": next(s for s in out["steps"] if s["name"] == "login_success"),
    "login_whitespace_case": next(s for s in out["steps"] if s["name"] == "login_whitespace_case"),
    "state": [s for s in out["steps"] if str(s.get("name", "")).startswith("state_")],
    "throttle_last": throttle_results[-1] if throttle_results else None,
    "throttle_all_statuses": [r["status"] for r in throttle_results],
    "bad_creds": next(s for s in out["steps"] if s["name"] == "bad_creds"),
    "no_origin": next(s for s in out["steps"] if s["name"] == "no_origin"),
    "clear_throttle": next(s for s in out["steps"] if s["name"] == "clear_throttle"),
}
print(json.dumps(summary, indent=2))
print("WROTE .tmp/prompt-login-diagnose-1-raw.json (+ ephemeral creds, not for proof body)")
