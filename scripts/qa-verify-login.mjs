/**
 * QA login + authenticated state verification.
 * Uses seed-token QA owner reset (never prints the password). Writes creds to .data/ui-qa/qa-owner.json.
 *
 *   PADOVA_DIRECTORY_SEED_TOKEN=... node scripts/qa-verify-login.mjs
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';

const base = process.env.PADOVA_QA_URL || 'https://qa.padovatravel.com';
let token = process.env.PADOVA_DIRECTORY_SEED_TOKEN?.trim();
if (!token && existsSync('.tmp/qa.env.local')) {
  const raw = readFileSync('.tmp/qa.env.local', 'utf8');
  for (const line of raw.split(/\n/)) {
    if (!line.startsWith('PADOVA_DIRECTORY_SEED_TOKEN=')) continue;
    let v = line.slice('PADOVA_DIRECTORY_SEED_TOKEN='.length);
    if (v.startsWith('"') && v.endsWith('"')) {
      try {
        v = JSON.parse(v);
      } catch {
        /* keep */
      }
    }
    token = v.trim();
  }
}
if (!token) throw new Error('PADOVA_DIRECTORY_SEED_TOKEN required');

const t0 = Date.now();
const reset = await fetch(`${base}/api/auth/qa-reset-owner`, {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    'x-directory-seed-token': token,
  },
  body: JSON.stringify({}),
});
const resetBody = await reset.json().catch(() => ({}));
if (!reset.ok) {
  console.log(JSON.stringify({ step: 'reset', status: reset.status, error: resetBody.error }, null, 2));
  process.exit(1);
}

const { email, password, name, role } = resetBody;
mkdirSync('.data/ui-qa', { recursive: true });
writeFileSync('.data/ui-qa/qa-owner.json', JSON.stringify({ email, password }, null, 2));

const t1 = Date.now();
const auth = await fetch(`${base}/api/auth`, {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    origin: base,
    referer: `${base}/`,
  },
  body: JSON.stringify({ email, password }),
});
const authMs = Date.now() - t1;
const authJson = await auth.json().catch(() => ({}));
const setCookie =
  typeof auth.headers.getSetCookie === 'function' ? auth.headers.getSetCookie() : [];
let cookie = setCookie.map((c) => c.split(';')[0]).join('; ');
if (!cookie) {
  const raw = auth.headers.get('set-cookie') || '';
  const m = raw.match(/padova_session=[^;]+/);
  cookie = m ? m[0] : '';
}
if (!auth.ok || !cookie) {
  console.log(
    JSON.stringify(
      { step: 'auth', status: auth.status, auth_ms: authMs, error: authJson.error || null },
      null,
      2,
    ),
  );
  process.exit(2);
}

const t2 = Date.now();
const state = await fetch(`${base}/api/state`, {
  headers: { cookie, origin: base },
  cache: 'no-store',
  signal: AbortSignal.timeout(70000),
});
const stateMs = Date.now() - t2;
const text = await state.text();
let sj;
try {
  sj = JSON.parse(text);
} catch {
  sj = { parse_error: true };
}

const t3 = Date.now();
const rev = await fetch(`${base}/api/state?revision=1`, {
  headers: { cookie },
  cache: 'no-store',
});
const revMs = Date.now() - t3;
const rj = await rev.json().catch(() => ({}));

const t4 = Date.now();
const logout = await fetch(`${base}/api/auth`, {
  method: 'DELETE',
  headers: { cookie, origin: base },
});
const logoutMs = Date.now() - t4;

const t5 = Date.now();
const auth2 = await fetch(`${base}/api/auth`, {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    origin: base,
  },
  body: JSON.stringify({ email, password }),
});
const auth2Ms = Date.now() - t5;
const setCookie2 =
  typeof auth2.headers.getSetCookie === 'function' ? auth2.headers.getSetCookie() : [];
let cookie2 = setCookie2.map((c) => c.split(';')[0]).join('; ');
if (!cookie2) {
  const raw = auth2.headers.get('set-cookie') || '';
  const m = raw.match(/padova_session=[^;]+/);
  cookie2 = m ? m[0] : '';
}
const state2 = cookie2
  ? await fetch(`${base}/api/state`, {
      headers: { cookie: cookie2 },
      cache: 'no-store',
      signal: AbortSignal.timeout(70000),
    })
  : null;
const state2Ms = state2 ? Date.now() - t5 - auth2Ms : null;
const s2 = state2 ? await state2.json().catch(() => ({})) : null;

const sample = Array.isArray(sj.bookings) ? sj.bookings.slice(0, 3) : [];
const moneySample = sample.map((b) => ({
  code: b.code,
  sale: b.sale,
  funding_cost: b.funding_cost,
  paid: b.paid,
  customer_balance: b.customer_balance,
  profit: b.profit,
  referring: b.referring_organization_name || b.organization_name || null,
}));

console.log(
  JSON.stringify(
    {
      ok: state.ok && auth.ok,
      total_ms: Date.now() - t0,
      reset_ms: t1 - t0,
      actor: { name, role, email_shape: String(email).replace(/^(.).*(@.*)$/, '$1***$2') },
      auth_status: auth.status,
      auth_ms: authMs,
      state_status: state.status,
      state_ms: stateMs,
      state_bytes: text.length,
      bookings: sj.bookings?.length,
      payments: sj.payments?.length,
      attention: sj.attention?.length,
      assets: sj.assets?.length,
      parties: sj.parties?.length,
      actor_loaded: sj.actor?.name || sj.actor?.email || null,
      revision_status: rev.status,
      revision_ms: revMs,
      has_revision: !!rj.revision,
      logout_status: logout.status,
      logout_ms: logoutMs,
      relogin_auth: auth2.status,
      relogin_auth_ms: auth2Ms,
      relogin_state: state2?.status,
      relogin_state_ms: state2Ms,
      relogin_bookings: s2?.bookings?.length,
      money_sample: moneySample,
      health_after: null,
    },
    null,
    2,
  ),
);

const health = await fetch(`${base}/api/health`);
const hj = await health.json().catch(() => ({}));
console.log(JSON.stringify({ health_status: health.status, health: hj }, null, 2));

if (!state.ok) process.exit(3);
