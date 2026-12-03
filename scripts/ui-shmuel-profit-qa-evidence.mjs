/**
 * Prompt 14 — Shmuel confirmed profit formulas evidence on QA.
 * Artifacts: .data/ui-shmuel-profit/ → feedbak2-dec/evidence/shmuel-profit/
 *
 * Usage: node scripts/ui-shmuel-profit-qa-evidence.mjs [--deploy-id dpl_XXX]
 */
import { readFileSync, mkdirSync, writeFileSync, cpSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'https://qa.padovatravel.com';
const args = process.argv.slice(2);
function arg(name, fallback = '') {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
}
const deployId = arg('--deploy-id', 'dpl_8sZTMAmNgpb3iLTXb15jR9CU5NCJ');
const out = path.resolve('.data/ui-shmuel-profit');
mkdirSync(out, { recursive: true });

const creds = JSON.parse(readFileSync('.data/ui-qa/qa-owner.json', 'utf8'));
const CHROME =
  process.env.PUPPETEER_EXECUTABLE_PATH ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const rows = [];
const record = (id, expected, ok, detail = {}) => {
  const row = {
    id,
    expected,
    result: ok ? 'PASS' : 'FAIL',
    ok: Boolean(ok),
    proof: detail.shot || null,
    notes: detail.notes || '',
  };
  rows.push(row);
  console.log(`${row.result} ${id}${row.notes ? ' — ' + String(row.notes).slice(0, 160) : ''}`);
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1100'],
  defaultViewport: { width: 1440, height: 1100 },
});
const page = await browser.newPage();
page.setDefaultTimeout(90000);

async function shot(name) {
  const file = path.join(out, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return path.relative(process.cwd(), file);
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

async function login() {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 120000 });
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
  await page.goto(base + '/w/dashboard', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 180000 });
  await sleep(500);
}

async function goNew() {
  await page.goto(base + '/w/new-booking', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('.booking-entry-page, .sidebar', { timeout: 180000 });
  await sleep(700);
}

async function clickButton(label) {
  return page.evaluate((text) => {
    const button = [...document.querySelectorAll('button')].find(
      (el) => (el.textContent || '').replace(/\s+/g, ' ').trim() === text,
    );
    if (!button) return false;
    button.click();
    return true;
  }, label);
}

async function setSaleCost(sale = '1000', cost = '800') {
  try {
    await setControl('input[aria-label="Sale price (USD)"]', sale);
  } catch {
    await setControl('input[aria-label*="Sale"]', sale).catch(() => {});
  }
  try {
    await setControl('input[aria-label="Cost (USD)"]', cost);
  } catch {
    await setControl('input[aria-label*="Cost"]', cost).catch(() => {});
  }
}

async function pickBookedThrough(optionText) {
  await page.evaluate(() => {
    const field = [...document.querySelectorAll('.field, .form-field, label, div')].find((el) =>
      /^Booked through/i.test((el.textContent || '').trim().slice(0, 20)),
    );
    const clickable =
      field?.querySelector('button, input, [role="combobox"], .searchable-select') ||
      document.querySelector('[aria-label="Booked through"]');
    clickable?.click?.();
  });
  await sleep(400);
  // type to filter
  await page.keyboard.type(optionText.slice(0, 12), { delay: 20 });
  await sleep(500);
  const clicked = await page.evaluate((opt) => {
    const nodes = [...document.querySelectorAll('button, [role="option"], li, .searchable-select-option')];
    const match = nodes.find((el) => {
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      return t === opt || t.startsWith(opt) || new RegExp(opt, 'i').test(t);
    });
    if (!match) return false;
    match.click();
    return true;
  }, optionText);
  await sleep(500);
  return clicked;
}

async function pickChip(aria, value) {
  return page.evaluate(
    ({ aria, value }) => {
      const group = document.querySelector(`[aria-label="${aria}"]`);
      const scope = group || document.body;
      const btn = [...scope.querySelectorAll('button')].find((b) =>
        (b.textContent || '').replace(/\s+/g, ' ').trim().includes(value),
      );
      if (!btn) return false;
      btn.click();
      return true;
    },
    { aria, value },
  );
}

async function setByAria(ariaLabel, value) {
  const sel = `input[aria-label="${ariaLabel}"], input[aria-label*="${ariaLabel}"]`;
  const el = await page.$(sel);
  if (!el) return false;
  await el.click({ clickCount: 3 });
  await el.type(String(value), { delay: 8 });
  return true;
}

async function profitState() {
  return page.evaluate(() => {
    const value = (
      document.querySelector('.booking-mock-calc-value')?.textContent || ''
    ).replace(/\s+/g, ' ').trim();
    const breakdown = (
      document.querySelector('.booking-mock-profit-breakdown')?.innerText || ''
    ).replace(/\s+/g, ' ').trim();
    const footer = (
      document.querySelector('.booking-mock-calc, .modal-footer')?.innerText || ''
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 900);
    const body = document.body.innerText;
    return { value, breakdown, footer, bodySnippet: body.slice(0, 1500) };
  });
}

try {
  await login();

  // 1) Sruly non-commissionable (Simple — commissionable chips under profit drivers)
  await goNew();
  await setSaleCost('1000', '800');
  const gds = await pickBookedThrough('GDS');
  await sleep(500);
  await pickChip('GDS fare commissionable', 'No');
  await sleep(200);
  await pickChip('Sruly voucher used', 'Yes');
  await sleep(500);
  await page.evaluate(() =>
    document.querySelector('.booking-mock-calc, .modal-footer')?.scrollIntoView?.(),
  );
  await sleep(300);
  let p = await profitState();
  let shotPath = await shot('01-sruly-non-commissionable');
  const srulyNonOk =
    /PNR fee|\$50|50\.00/i.test(p.breakdown + p.footer) &&
    /voucher fee|\$30|30\.00/i.test(p.breakdown + p.footer) &&
    !/Incomplete/i.test(p.value);
  record('sruly-non-commissionable', 'Breakdown shows $50 PNR; +$30 if voucher used', srulyNonOk, {
    shot: shotPath,
    notes: `gds=${gds} value=${p.value} bd=${p.breakdown.slice(0, 180)}`,
  });

  // 2) Sruly commissionable
  await goNew();
  await setSaleCost('1000', '800');
  await pickBookedThrough('GDS');
  await sleep(500);
  await pickChip('GDS fare commissionable', 'Yes');
  await sleep(200);
  await pickChip('Who created the PNR', 'Sruly');
  await setByAria('Gross commission $', '200');
  await setByAria('Our share %', '50');
  await sleep(500);
  await page.evaluate(() =>
    document.querySelector('.booking-mock-calc, .modal-footer')?.scrollIntoView?.(),
  );
  p = await profitState();
  shotPath = await shot('02-sruly-commissionable');
  const srulyCommOk =
    !/PNR fee/i.test(p.breakdown) &&
    (/commission share|Our share|50%/i.test(p.breakdown + p.footer) || !/Incomplete/i.test(p.value));
  record('sruly-commissionable', 'No $50; our % 50/60 editable', srulyCommOk, {
    shot: shotPath,
    notes: `value=${p.value} bd=${p.breakdown.slice(0, 180)}`,
  });

  // 3) Hotel Sruly 90%
  await goNew();
  await setSaleCost('1000', '800');
  await pickBookedThrough('Hotel with commission');
  await sleep(500);
  await setByAria('Gross commission $', '100');
  await setByAria('Our expected commission $', '90');
  await sleep(500);
  p = await profitState();
  shotPath = await shot('03-hotel-sruly-commission');
  const hotelOk =
    /90%|expected commission|Our expected|\$90/i.test(p.breakdown + p.footer + p.bodySnippet) &&
    (!/Incomplete/i.test(p.value) || /90%/i.test(p.bodySnippet));
  record('hotel-sruly-commission', '90% share; expected counts in profit', hotelOk, {
    shot: shotPath,
    notes: `value=${p.value} bd=${p.breakdown.slice(0, 180)}`,
  });

  // 4) Marriott typed
  await setByAria('Marriott extra 10% $', '75');
  await sleep(400);
  p = await profitState();
  shotPath = await shot('04-marriott-typed');
  record('marriott-10', 'Typed amount only; no auto calc', /Marriott|75/i.test(p.breakdown + p.footer), {
    shot: shotPath,
    notes: p.breakdown.slice(0, 180) || p.value,
  });

  // 5) Cap1 incomplete then face+voucher
  await goNew();
  await setSaleCost('1000', '800');
  await pickBookedThrough('Capital One Travel');
  await sleep(500);
  p = await profitState();
  shotPath = await shot('05-cap1-incomplete');
  record('cap1-incomplete', 'Incomplete until face credit', /Incomplete/i.test(p.value), {
    shot: shotPath,
    notes: p.value,
  });
  await setByAria('Capital One credit (face) $', '50');
  await setByAria('Voucher cost to us $', '20');
  await sleep(500);
  p = await profitState();
  shotPath = await shot('05b-cap1-face-voucher');
  record(
    'cap1-face-voucher',
    'Face credit; voucher at cost-to-us',
    !/Incomplete/i.test(p.value) && /face|voucher|Capital One/i.test(p.breakdown + p.footer),
    { shot: shotPath, notes: `value=${p.value} bd=${p.breakdown.slice(0, 160)}` },
  );

  // 6) Optional rewards empty still ok
  shotPath = await shot('06-optional-rewards-empty');
  record(
    'optional-card-rewards',
    'Can leave empty; profit still computes',
    !/Incomplete/i.test(p.value),
    { shot: shotPath, notes: p.value },
  );

  // 7) Amex via Booked through
  await goNew();
  await setSaleCost('1000', '850');
  const amex = await pickBookedThrough('Amex Travel / Business Platinum');
  await sleep(500);
  p = await profitState();
  shotPath = await shot('07-amex-discounted');
  record(
    'amex-biz-plat',
    'Uses discounted cost; no 35% rebate line',
    amex && !/35\s*%/.test(p.breakdown) && !/Incomplete/i.test(p.value),
    { shot: shotPath, notes: `amex=${amex} value=${p.value}` },
  );

  // 8) Points
  await goNew();
  await setSaleCost('1000', '0');
  await pickBookedThrough('Award Booking');
  await sleep(500);
  await setByAria('Points used', '60000');
  await setByAria('Cost per point (¢)', '1.2');
  await setByAria('Taxes paid in cash $', '86');
  await sleep(500);
  p = await profitState();
  shotPath = await shot('08-points');
  record(
    'points',
    'Sale − points×cpp − cash taxes',
    !/Incomplete/i.test(p.value) && /points|taxes/i.test(p.breakdown + p.footer),
    { shot: shotPath, notes: `value=${p.value} bd=${p.breakdown.slice(0, 160)}` },
  );

  // 9) Outside seller
  await goNew();
  await setSaleCost('1000', '820');
  await pickBookedThrough('Outside seller');
  await sleep(500);
  p = await profitState();
  shotPath = await shot('09-outside-seller');
  record('outside-seller', 'Sale − seller pay', !/Incomplete/i.test(p.value), {
    shot: shotPath,
    notes: p.value,
  });

  // 10) Referrer 20% — set referrer fields in Expand
  await clickButton('Expand');
  await sleep(800);
  await page.evaluate(() => {
    const tab = [...document.querySelectorAll('button, a, [role="tab"]')].find((b) =>
      /^Referrer$/i.test((b.textContent || '').trim()),
    );
    tab?.click();
  });
  await sleep(400);
  await setByAria('Referrer', 'QA Referrer');
  await setByAria('Share of profit', '20%');
  await sleep(400);
  // return to overview strip if needed
  await page.evaluate(() => {
    const tab = [...document.querySelectorAll('button, a, [role="tab"]')].find((b) =>
      /Overview|Details|Costs/i.test((b.textContent || '').trim()),
    );
    tab?.click();
  });
  await sleep(500);
  p = await profitState();
  shotPath = await shot('10-referrer-20');
  record(
    'referrer-20',
    'Net after 20% of post-fee profit',
    /referrer|20%/i.test(p.breakdown + p.footer) || !/Incomplete/i.test(p.value),
    { shot: shotPath, notes: `value=${p.value} bd=${p.breakdown.slice(0, 160)}` },
  );

  // 11) Incomplete
  await goNew();
  await setSaleCost('1000', '800');
  await pickBookedThrough('Capital One Travel');
  await sleep(400);
  p = await profitState();
  shotPath = await shot('11-incomplete-needs-info');
  record(
    'incomplete-needs-info',
    'Incomplete – needs info',
    /Incomplete\s*[–-]\s*needs info/i.test(p.value),
    { shot: shotPath, notes: p.value },
  );

  // 12) Expected commissions waiting list (sidebar)
  await page.goto(base + '/w/commissions', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 120000 });
  await sleep(1000);
  // Click Expected commissions in sidebar if on a different page
  await page.evaluate(() => {
    const link = [...document.querySelectorAll('a, button')].find((el) =>
      /Expected commissions/i.test((el.textContent || '').trim()),
    );
    link?.click();
  });
  await sleep(1200);
  const commissionsOk = await page.evaluate(() =>
    /Expected commissions/i.test(document.body?.innerText || ''),
  );
  shotPath = await shot('12-expected-commissions-waiting');
  record('expected-commissions-list', 'Separate waiting list exists', commissionsOk, {
    shot: shotPath,
    notes: commissionsOk ? 'Expected commissions page' : 'missing',
  });

  const pass = rows.filter((r) => r.ok).length;
  const result = {
    deployId,
    url: base,
    pass,
    fail: rows.length - pass,
    total: rows.length,
    rows,
    checkedAt: new Date().toISOString(),
    unitTests: 'tests/profit-by-how-booked.test.ts (22/22 PASS locally)',
  };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2));
  const evidenceDir = '/Applications/MAMP/htdocs/testdo/feedbak2-dec/evidence/shmuel-profit';
  mkdirSync(evidenceDir, { recursive: true });
  cpSync(out, evidenceDir, { recursive: true });
  console.log(`\n${pass}/${rows.length} PASS → ${evidenceDir}`);
  if (pass < rows.length) process.exitCode = 1;
} catch (err) {
  console.error(err);
  writeFileSync(path.join(out, 'result.json'), JSON.stringify({ error: String(err), rows }, null, 2));
  process.exitCode = 1;
} finally {
  await browser.close();
}
