/**
 * Prompt F — QA gate screenshots. Does not save bookings.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'https://qa.padovatravel.com';
const outDir = path.resolve('.tmp/pF-shots');
mkdirSync(outDir, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/qa-owner.json', 'utf8'));
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--disable-dev-shm-usage'],
});
const report = { login: null, gates: {} };

async function login(page) {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  const res = await page.evaluate(
    async ({ base, email, password }) => {
      const r = await fetch(`${base}/api/auth`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: base },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      return r.status;
    },
    { base, email: creds.email, password: creds.password },
  );
  if (res !== 200) throw new Error('login ' + res);
}

const page = await browser.newPage();
let dialogs = 0;
page.on('dialog', async (d) => {
  dialogs += 1;
  await d.dismiss();
});
try {
  await page.setViewport({ width: 1440, height: 900 });
  await login(page);
  report.login = 200;

  await page.setRequestInterception(true);
  page.on('request', (req) => {
    if (req.url().includes('/api/state')) setTimeout(() => req.continue().catch(() => {}), 1800);
    else req.continue().catch(() => {});
  });
  await page.goto(base + '/w/dashboard', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await new Promise((r) => setTimeout(r, 600));
  await page.screenshot({ path: path.join(outDir, 'loader.png') });
  const loaderText = await page.evaluate(() => (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 400));
  report.gates.loader = {
    checklist: /Signing in/.test(loaderText) && /Bookings/.test(loaderText) && /All-time totals/.test(loaderText),
    status: /Loading All-time totals/.test(loaderText),
    text: loaderText,
  };
  await page.setRequestInterception(false);

  const fresh = await browser.newPage();
  fresh.on('dialog', async (d) => {
    dialogs += 1;
    await d.dismiss();
  });
  await fresh.setViewport({ width: 1440, height: 900 });
  await login(fresh);
  await fresh.goto(base + '/w/dashboard', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await fresh.waitForFunction(() => (document.body.innerText || '').includes('$1,053,111'), { timeout: 180000 });
  await fresh.screenshot({ path: path.join(outDir, 'dashboard.png') });
  const dash = await fresh.evaluate(() => {
    const t = document.body.innerText || '';
    return {
      sales: t.includes('$1,053,111.00') || t.includes('$1,053,111'),
      priced: t.includes('783'),
      nonzero: t.includes('772'),
      zero: /\b11\b/.test(t),
      wall: /Sheet coverage ·/.test(t) || /other bookings not in/.test(t),
      quiet: (t.match(/Incomplete —[^\n]+/) || [''])[0],
    };
  });
  report.gates.dashboard = dash;

  await fresh.goto(base + '/w/transactions', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await fresh.waitForSelector('.booking-table-home', { timeout: 120000 });
  await fresh.screenshot({ path: path.join(outDir, 'bookings-all.png') });
  const allHeaders = await fresh.$$eval('.booking-table-home thead th', (els) =>
    els.map((e) => e.textContent.trim()),
  );
  const draftBtn = await fresh.evaluateHandle(() =>
    [...document.querySelectorAll('button')].find((b) => /^Drafts/.test((b.textContent || '').trim())),
  );
  if (draftBtn) await draftBtn.asElement().click();
  await new Promise((r) => setTimeout(r, 800));
  await fresh.screenshot({ path: path.join(outDir, 'drafts.png') });
  const drafts = await fresh.evaluate(() => ({
    headers: [...document.querySelectorAll('[data-draft-table] thead th, .booking-table-home thead th')].map(
      (e) => e.textContent.trim(),
    ),
    cards: document.querySelectorAll('.intake-draft-card').length,
    rows: document.querySelectorAll('[data-draft-table] tbody tr, .booking-table-home tbody tr').length,
  }));
  report.gates.drafts = { allHeaders, ...drafts };

  const search = await fresh.$('#bookings-search');
  if (search) {
    await search.click({ clickCount: 3 });
    await search.type('script', { delay: 8 });
    await new Promise((r) => setTimeout(r, 500));
  }
  await fresh.screenshot({ path: path.join(outDir, 'script-row.png') });
  const escaped = await fresh.evaluate(() => {
    const t = document.body.innerText || '';
    const html = document.querySelector('.booking-table-home')?.innerHTML || '';
    return {
      visibleEscaped: t.includes('&lt;script&gt;'),
      rawTag: /<script>alert\(1\)<\/script>/.test(html),
    };
  });
  report.gates.script = { ...escaped, dialogs };

  await fresh.goto(base + '/w/new-booking', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await fresh.waitForSelector('.booking-entry-module', { timeout: 60000 });
  await fresh.screenshot({ path: path.join(outDir, 'new-booking-simple.png') });
  const labels = await fresh.evaluate(() =>
    [...document.querySelectorAll('.booking-entry-module label, .booking-entry-module .booking-pay-field')].map((e) =>
      (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80),
    ),
  );
  const simpleText = await fresh.evaluate(() => document.querySelector('.booking-entry-module')?.innerText || '');
  report.gates.module = {
    open: true,
    close: !!document,
    labels: labels.slice(0, 24),
    essay: /Never invent|not an Excel|Face value|Typed Sale stays authoritative/.test(simpleText),
    hasSave: /Save/.test(simpleText),
    hasClose: /Close|Cancel/.test(simpleText),
  };
  const expand = await fresh.evaluateHandle(() =>
    [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'Expand'),
  );
  if (expand) await expand.asElement().click();
  await new Promise((r) => setTimeout(r, 400));
  await fresh.screenshot({ path: path.join(outDir, 'new-booking-expand.png') });
  const expandText = await fresh.evaluate(() => document.querySelector('.booking-entry-module')?.innerText || '');
  report.gates.expand = {
    sabre: /Sabre/i.test(expandText),
    discount: /%|Discount/.test(expandText),
    margin: /\$\$|Margin/.test(expandText),
    tc: /TC voucher/i.test(expandText),
    essay: /Never invent|Typed Sale stays authoritative|not an Excel/.test(expandText),
  };

  await fresh.setViewport({ width: 390, height: 844 });
  await new Promise((r) => setTimeout(r, 400));
  await fresh.screenshot({ path: path.join(outDir, 'new-booking-390.png') });
  const mobile = await fresh.evaluate(() => {
    const mod = document.querySelector('.booking-entry-module');
    const side = document.querySelector('.sidebar');
    const box = mod?.getBoundingClientRect();
    const st = side ? getComputedStyle(side) : null;
    return {
      width: Math.round(box?.width || 0),
      sideTransform: st?.transform || '',
    };
  });
  report.gates.mobile = mobile;

  const menus = [
    ['/w/people', 'customers'],
    ['/w/payments', 'payments'],
    ['/w/companies', 'companies'],
    ['/w/accounting', 'accounting'],
    ['/w/settings', 'settings'],
  ];
  report.gates.menus = [];
  await fresh.setViewport({ width: 1440, height: 900 });
  for (const [href, name] of menus) {
    await fresh.goto(base + href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await fresh.waitForSelector('h1', { timeout: 60000 });
    await new Promise((r) => setTimeout(r, 800));
    await fresh.screenshot({ path: path.join(outDir, `menu-${name}.png`) });
    const h1 = await fresh.$eval('h1', (e) => e.textContent.trim());
    report.gates.menus.push({ href, h1 });
  }
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  await page.screenshot({ path: path.join(outDir, 'error.png') }).catch(() => {});
} finally {
  writeFileSync(path.resolve('.tmp/pF-qa-probe.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  if (report.error) process.exitCode = 1;
}
