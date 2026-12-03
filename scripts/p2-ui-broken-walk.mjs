/**
 * Prompt 2/8 — Owner walk every main module (local).
 * Writes .tmp/p2-ui-broken-walk.json (+ shots under .tmp/p2-ui-broken-shots/).
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const outDir = path.resolve('.tmp/p2-ui-broken-shots');
const reportPath = path.resolve('.tmp/p2-ui-broken-walk.json');
mkdirSync(outDir, { recursive: true });

const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));

/** Sidebar labels as rendered for Super Admin / Owner */
const ROUTES = [
  { id: 'Dashboard', path: '/w/dashboard', search: null },
  { id: 'Bookings', path: '/w/bookings', search: 'bookings-search' },
  { id: 'New booking Simple', path: '/w/new-booking', search: null },
  { id: 'Customers', path: '/w/people', search: 'directory-search' },
  { id: 'Payments', path: '/w/payments', search: null },
  { id: 'Credits & points', path: '/w/credits', search: null },
  { id: 'Refunds', path: '/w/refunds', search: null },
  { id: 'Calendar', path: '/w/calendar', search: null },
  { id: 'To-do', path: '/w/todo', search: null },
  { id: 'Companies', path: '/w/companies', search: 'directory-search' },
  { id: 'Suppliers', path: '/w/suppliers', search: 'directory-search' },
  { id: 'Sources & Brokers', path: '/w/sources', search: 'directory-search' },
  { id: 'Partnerships', path: '/w/partnerships', search: null },
  { id: 'Trade desk', path: '/w/trade', search: null },
  { id: 'Expected commissions', path: '/w/expected-commissions', search: null },
  { id: 'Accounting', path: '/w/accounting', search: null },
  { id: 'Users & Permissions', path: '/w/users', search: null },
  { id: 'Activity', path: '/w/activity', search: null },
  { id: 'Settings', path: '/w/settings', search: null },
];

async function login(page) {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  const loginRes = await page.evaluate(
    async ({ base, email, password }) => {
      const r = await fetch(`${base}/api/auth`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: base },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      return { status: r.status, text: await r.text() };
    },
    { base, email: creds.email, password: creds.password },
  );
  if (loginRes.status !== 200) throw new Error(`login ${loginRes.status}: ${loginRes.text}`);
}

async function waitWorkspace(page) {
  await page.waitForFunction(
    () => document.querySelector('.sidebar') || /Sign in|Invalid email/i.test(document.body.innerText),
    { timeout: 90000 },
  );
  const signedOut = await page.evaluate(() => /Invalid email|Sign in/i.test(document.body.innerText) && !document.querySelector('.sidebar'));
  if (signedOut) throw new Error('workspace not loaded after auth');
}

function slug(id) {
  return id.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '');
}

async function inspect(page, route) {
  return page.evaluate((route) => {
    const text = (document.body.innerText || '').replace(/\s+/g, ' ').trim();
    const searchInputs = [...document.querySelectorAll('input[type="search"], input[aria-label*="Search" i]')].map(
      (el) => ({
        id: el.id || null,
        aria: el.getAttribute('aria-label'),
        placeholder: el.placeholder,
        disabled: el.disabled,
        value: el.value,
      }),
    );
    const disabledBtns = [...document.querySelectorAll('button[disabled]')]
      .slice(0, 25)
      .map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80));
    const deadish = [...document.querySelectorAll('button, a')]
      .map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim())
      .filter((t) => /coming soon|not available|TODO|WIP|disabled stub/i.test(t))
      .slice(0, 10);
    const essays = [];
    for (const p of document.querySelectorAll('p, .hint, .intake-hint, .muted, .form-help')) {
      const t = (p.textContent || '').replace(/\s+/g, ' ').trim();
      if (t.length > 160 && /never invent|Excel|face≠|Paid columns|instruction/i.test(t)) {
        essays.push(t.slice(0, 180));
      }
    }
    const sticky = [...document.querySelectorAll('.booking-entry-sticky-save, .sticky-save, [class*="sticky"]')].map(
      (el) => el.className,
    );
    const loading = /Loading accounts|Loading partnerships|Opening your Padova|Please wait/i.test(text);
    const emptyish = /No matching|No drafts|No bookings|empty|Nothing here|Work queue/i.test(text);
    const filters = [...document.querySelectorAll('.booking-list-seg, .filter-pill, [role="tab"], .btn.small')]
      .slice(0, 40)
      .map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    const overflowX = document.documentElement.scrollWidth > window.innerWidth + 2;
    const clipped = [];
    for (const el of document.querySelectorAll(
      '.booking-list-primary, .directory-toolbar, .booking-entry-sticky-save, .dash-filter-bar, .intake-draft-filters',
    )) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && (r.right > window.innerWidth + 4 || r.left < -4)) {
        clipped.push(String(el.className).slice(0, 80));
      }
    }
    const headings = [...document.querySelectorAll('h1, h2, .page-title, .card-header')]
      .slice(0, 12)
      .map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80));
    const draftsStrip = Boolean(document.querySelector('.intake-drafts-block, .intake-drafts-summary-note'));
    const draftsChip = [...document.querySelectorAll('.booking-list-seg')].some((b) =>
      /^Drafts\b/i.test((b.textContent || '').trim()),
    );
    const moneyCameIn = /Money came in/i.test(text);
    const listPager = Boolean(document.querySelector('.list-pager'));
    return {
      routeId: route.id,
      path: location.pathname + location.hash,
      titleSlice: text.slice(0, 420),
      headings,
      searchInputs,
      disabledBtns,
      deadish,
      essays: essays.slice(0, 5),
      sticky,
      loading,
      emptyish,
      filters: filters.slice(0, 30),
      overflowX,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      clipped,
      draftsStrip,
      draftsChip,
      moneyCameIn,
      listPager,
      hasSidebar: Boolean(document.querySelector('.sidebar')),
    };
  }, route);
}

async function trySearch(page, inputIdOrNull, query) {
  if (!inputIdOrNull) {
    // first visible search
    const ok = await page.evaluate((q) => {
      const el =
        document.querySelector('input[type="search"]') ||
        document.querySelector('input[aria-label*="Search" i]');
      if (!el || el.disabled) return { ran: false, reason: 'no search' };
      el.focus();
      el.value = '';
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.value = q;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return { ran: true, id: el.id || null, aria: el.getAttribute('aria-label') };
    }, query);
    if (!ok.ran) return { ran: false, ...ok };
    await new Promise((r) => setTimeout(r, 700));
    const after = await page.evaluate(() => ({
      text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 300),
      hangSpinner: Boolean(document.querySelector('.spinner, .loading, [aria-busy="true"]')),
    }));
    // clear
    await page.evaluate(() => {
      const el =
        document.querySelector('input[type="search"]') ||
        document.querySelector('input[aria-label*="Search" i]');
      if (!el) return;
      el.value = '';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    return { ran: true, query, ...ok, ...after };
  }
  const ran = await page.evaluate(
    (id, q) => {
      const el = document.getElementById(id);
      if (!el) return { ran: false, reason: 'missing #' + id };
      el.focus();
      el.value = q;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return { ran: true };
    },
    inputIdOrNull,
    query,
  );
  if (!ran.ran) return ran;
  await new Promise((r) => setTimeout(r, 700));
  const after = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 280));
  await page.evaluate((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, inputIdOrNull);
  return { ran: true, query, after };
}

async function clickLabel(page, re) {
  return page.evaluate((pattern) => {
    const rx = new RegExp(pattern, 'i');
    const el = [...document.querySelectorAll('button, a, .nav-item, [role="tab"]')].find((n) =>
      rx.test((n.textContent || '').replace(/\s+/g, ' ').trim()),
    );
    if (!el) return false;
    el.click();
    return true;
  }, re);
}

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1100'],
  defaultViewport: { width: 1440, height: 1100 },
});

const page = await browser.newPage();
page.setDefaultTimeout(90000);
const report = { base, startedAt: new Date().toISOString(), screens: [] };

await login(page);
await page.goto(base + '/w/dashboard', { waitUntil: 'domcontentloaded' });
await waitWorkspace(page);
await new Promise((r) => setTimeout(r, 2500));

for (const route of ROUTES) {
  const row = { id: route.id, path: route.path, desktop: null, mobile390: null, search: null, extras: {} };
  try {
    await page.setViewport({ width: 1440, height: 1100 });
    await page.goto(base + route.path, { waitUntil: 'domcontentloaded' });
    await waitWorkspace(page);
    await new Promise((r) => setTimeout(r, 1200));

    if (route.id === 'New booking Simple') {
      // ensure Simple mode if toggle exists
      await clickLabel(page, '^Simple$');
      await new Promise((r) => setTimeout(r, 400));
    }

    if (route.id === 'Payments') {
      row.extras.moneyCameInBtn = await clickLabel(page, 'Money came in');
      await new Promise((r) => setTimeout(r, 600));
      row.extras.mciDesktop = await inspect(page, { id: 'Money came in' });
      await page.screenshot({ path: path.join(outDir, 'Money-came-in-1440.png'), fullPage: false });
      // back to list if possible
      await clickLabel(page, 'Payments|Cancel|Back|Receipts');
      await new Promise((r) => setTimeout(r, 400));
    }

    row.desktop = await inspect(page, route);
    await page.screenshot({ path: path.join(outDir, `${slug(route.id)}-1440.png`), fullPage: false });

    if (route.id === 'Bookings') {
      row.extras.clickedDrafts = await clickLabel(page, '^Drafts');
      await new Promise((r) => setTimeout(r, 500));
      row.extras.afterDrafts = await inspect(page, route);
      await clickLabel(page, '^All$');
      await new Promise((r) => setTimeout(r, 400));
    }

    if (route.search || route.id === 'Bookings' || route.id === 'Customers' || route.id === 'Activity' || route.id === 'To-do') {
      row.search = await trySearch(page, route.search, 'zzznomatch999');
    }

    // Expand mode check
    if (route.id === 'New booking Simple') {
      const expanded = await clickLabel(page, '^Expand$');
      row.extras.expandClicked = expanded;
      await new Promise((r) => setTimeout(r, 500));
      row.extras.expand = await inspect(page, { id: 'New booking Expand' });
      await page.screenshot({ path: path.join(outDir, 'New-booking-Expand-1440.png'), fullPage: false });
      await clickLabel(page, '^Simple$');
    }

    // mobile 390
    await page.setViewport({ width: 390, height: 844 });
    await new Promise((r) => setTimeout(r, 500));
    row.mobile390 = await inspect(page, route);
    await page.screenshot({ path: path.join(outDir, `${slug(route.id)}-390.png`), fullPage: false });
    if (route.id === 'New booking Simple') {
      row.extras.mobileSticky = row.mobile390.sticky;
      row.extras.mobileClipped = row.mobile390.clipped;
    }
    if (route.id === 'Payments' && row.extras.moneyCameInBtn) {
      await page.setViewport({ width: 390, height: 844 });
      await page.goto(base + '/w/payments', { waitUntil: 'domcontentloaded' });
      await waitWorkspace(page);
      await new Promise((r) => setTimeout(r, 800));
      await clickLabel(page, 'Money came in');
      await new Promise((r) => setTimeout(r, 500));
      row.extras.mciMobile390 = await inspect(page, { id: 'Money came in' });
      await page.screenshot({ path: path.join(outDir, 'Money-came-in-390.png'), fullPage: false });
    }
  } catch (e) {
    row.error = String(e && e.message ? e.message : e);
  }
  report.screens.push(row);
  console.log(route.id, row.error ? 'ERR ' + row.error : row.desktop?.overflowX ? 'OVERFLOW' : 'ok');
}

report.finishedAt = new Date().toISOString();
writeFileSync(reportPath, JSON.stringify(report, null, 2));
console.log('Wrote', reportPath, 'screens', report.screens.length);
await browser.close();
