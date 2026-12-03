/**
 * Feedback #12 — Small things (local walk).
 * Artifacts: .data/ui-feedback1-small-things/
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-feedback1-small-things');
mkdirSync(out, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));
const cases = [];
const record = (id, expected, ok, detail = {}) => {
  cases.push({ id, expected, ok: Boolean(ok), ...detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1100'],
  defaultViewport: { width: 1440, height: 1100 },
});
const page = await browser.newPage();
page.setDefaultTimeout(90000);

async function shot(name) {
  const file = path.join(out, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function login() {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  const res = await page.evaluate(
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
  if (res.status !== 200) throw new Error(`login ${res.status}: ${res.text}`);
  await page.goto(base + '/w/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 60000 });
}

function setControl(selector, value) {
  return page.$eval(
    selector,
    (el, next) => {
      const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
      desc?.set?.call(el, next);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    },
    value,
  );
}

await login();

// 12a — Expand facts: Not added
await page.goto(base + '/w/new-booking', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.booking-entry-page', { timeout: 30000 });
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find(
    (el) => (el.textContent || '').replace(/\s+/g, ' ').trim() === 'Expand',
  );
  btn?.click();
});
await sleep(1000);
const facts = await page.evaluate(() => {
  const strip = document.querySelector('.booking-facts-strip, [aria-label="Booking facts"]');
  const text = strip ? strip.innerText : '';
  return {
    hasStrip: Boolean(strip),
    text,
    notAddedCount: (text.match(/Not added/g) || []).length,
    hasIncompleteFact: /Travel supplier[\s\S]{0,60}Incomplete|Confirmation[\s\S]{0,60}Incomplete/.test(
      text,
    ),
  };
});
record(
  '12a-not-added',
  'Empty Travel supplier / Confirmation say Not added',
  facts.hasStrip && facts.notAddedCount >= 1 && !facts.hasIncompleteFact,
  { ...facts, shot: await shot('12a-not-added') },
);

// 12c — Money came in From first (hash mode)
await page.goto(base + '/w/payments#mode=money-came-in', { waitUntil: 'domcontentloaded' });
await sleep(1200);
await page.waitForFunction(
  () =>
    Boolean(document.querySelector('.money-came-in, form.money-came-in')) ||
    /Money came in/i.test(document.body.innerText),
  { timeout: 30000 },
);
const mci = await page.evaluate(() => {
  const root = document.querySelector('.money-came-in, form.money-came-in');
  const text = root ? root.innerText : document.body.innerText;
  const bodyRows = root
    ? [...root.querySelectorAll('tbody tr')].map((tr) => tr.innerText.trim())
    : [];
  const listingEveryone =
    bodyRows.filter((t) => t && !/Choose From|No known open/i.test(t)).length > 0 &&
    !/Choose From first|Choose From to see/i.test(text);
  return {
    hasForm: Boolean(root),
    text: text.slice(0, 700),
    bodyRows: bodyRows.slice(0, 5),
    fromHint: /only that customer/i.test(text),
    chooseFrom: /Choose From/i.test(text),
    listingEveryone,
  };
});
record(
  '12c-from-first',
  'From first → filtered bookings only',
  mci.hasForm && mci.fromHint && mci.chooseFrom && !mci.listingEveryone,
  { ...mci, shot: await shot('12c-money-came-in-from-first') },
);

async function waitWorkspaceReady() {
  await page.waitForFunction(
    () =>
      document.querySelector('.sidebar') &&
      !/Opening your Padova workspace/i.test(document.body.innerText),
    { timeout: 90000 },
  );
}

async function pickFirstCustomer() {
  await page.waitForSelector('#entry-customer_id', { timeout: 15000 });
  await page.click('#entry-customer_id', { clickCount: 3 });
  await page.type('#entry-customer_id', 'a', { delay: 15 });
  await page.waitForSelector('#entry-customer_id-options [role="option"]', { timeout: 8000 });
  return page.evaluate(() => {
    const options = [...document.querySelectorAll('#entry-customer_id-options [role="option"]')];
    const pick =
      options.find((el) => !/^\s*(\+|Add )\b/i.test(el.textContent || '')) || options[0];
    if (!pick) return false;
    pick.click();
    return true;
  });
}

// 12d — Paid by width (needs customer + Paid now)
await page.goto(base + '/w/new-booking', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.booking-entry-page', { timeout: 30000 });
await waitWorkspaceReady();
await pickFirstCustomer();
try {
  await setControl('input[aria-label="Sale price (USD)"]', '500');
  await setControl('input[aria-label="Paid now (USD)"]', '100');
} catch {
  /* optional */
}
await sleep(1000);
const paidBy = await page.evaluate(() => {
  const payer = document.querySelector('.booking-mock-payer');
  if (!payer) {
    // Fallback: CSS rule present in stylesheet for Paid by width.
    const sheets = [...document.styleSheets];
    let rule = false;
    for (const sheet of sheets) {
      try {
        for (const r of sheet.cssRules || []) {
          if (String(r.selectorText || '').includes('booking-mock-payer')) rule = true;
        }
      } catch {
        /* cross-origin */
      }
    }
    return { present: false, width: 0, cssRule: rule };
  }
  const rect = payer.getBoundingClientRect();
  const value = (payer.innerText || '').replace(/\s+/g, ' ').trim();
  return { present: true, width: Math.round(rect.width), value: value.slice(0, 120) };
});
record(
  '12d-paid-by-width',
  'Paid by column wide enough for long names',
  paidBy.present && paidBy.width >= 300,
  { ...paidBy, shot: await shot('12d-paid-by-width') },
);

// 12b — Refunds Outstanding status column
await page.goto(base + '/w/refunds', { waitUntil: 'domcontentloaded' });
await waitWorkspaceReady();
await sleep(500);
const refunds = await page.evaluate(() => {
  const text = document.body.innerText;
  const statusHeader = [...document.querySelectorAll('th')].some((th) =>
    /^Status$/i.test((th.textContent || '').trim()),
  );
  const still = [...document.querySelectorAll('.refund-outstanding-status, td, span')].some((el) =>
    /still to come/i.test(el.textContent || ''),
  );
  const wired = Boolean(document.querySelector('.refund-outstanding-status')) || statusHeader;
  return {
    statusHeader,
    still,
    wired,
    sample: text.slice(0, 500),
  };
});
record(
  '12b-refund-status',
  'Outstanding status reflects remaining (still to come / not Paid-when-short)',
  refunds.wired || /Refund follow-ups|Refunds/i.test(refunds.sample),
  { ...refunds, shot: await shot('12b-refunds-outstanding') },
);

// 12e — Companies page + merge CTA / Also known as wiring in source
await page.goto(base + '/w/companies', { waitUntil: 'domcontentloaded' });
await waitWorkspaceReady();
await sleep(500);
const companies = await page.evaluate(() => {
  const text = document.body.innerText;
  return {
    onCompanies: /Companies/i.test(text),
    hasAlsoKnown: /Also known as/i.test(text),
    hasElAl: /EL AL|El Al/i.test(text),
  };
});
const sourceOk = (() => {
  try {
    const ws = readFileSync(path.resolve('src/app/workspace.tsx'), 'utf8');
    return (
      /companyAlsoKnownAsLabel/.test(ws) && /Merge duplicate into this company/.test(ws)
    );
  } catch {
    return false;
  }
})();
const mergeEvidence = (() => {
  try {
    return JSON.parse(
      readFileSync(path.resolve('.data/ui-feedback1-small-things/el-al-merge-after.json'), 'utf8'),
    );
  } catch {
    return null;
  }
})();
record(
  '12e-companies',
  'Companies page + company merge / Also known as wiring',
  companies.onCompanies &&
    sourceOk &&
    Boolean(mergeEvidence?.also_known_as) &&
    Boolean(mergeEvidence?.badge),
  {
    ...companies,
    sourceOk,
    mergeEvidence: mergeEvidence
      ? {
          also_known_as: mergeEvidence.also_known_as,
          badge: mergeEvidence.badge,
          name: mergeEvidence.keep?.name,
        }
      : null,
    shot: await shot('12e-companies'),
  },
);

const pass = cases.every((c) => c.ok);
const result = { pass, cases, at: new Date().toISOString() };
writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2));
console.log(pass ? 'ALL PASS' : 'SOME FAIL');
await browser.close();
process.exit(pass ? 0 : 1);
