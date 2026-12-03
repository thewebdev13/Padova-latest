/**
 * Prompt F remainder: settled dashboard, All-list script row, new booking, mobile, menus.
 * Does not save.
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
const page = await browser.newPage();
let dialogs = 0;
page.on('dialog', async (d) => {
  dialogs += 1;
  await d.dismiss();
});
const report = {};
try {
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  const login = await page.evaluate(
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
  if (login !== 200) throw new Error('login ' + login);

  await page.goto(base + '/w/dashboard', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(
    () => {
      const t = document.body.innerText || '';
      return t.includes('$1,053,111') && !t.includes('Loading bookings');
    },
    { timeout: 180000 },
  );
  await new Promise((r) => setTimeout(r, 800));
  await page.screenshot({ path: path.join(outDir, 'dashboard-settled.png') });
  report.dashboard = await page.evaluate(() => {
    const t = document.body.innerText || '';
    return {
      sales: t.includes('$1,053,111.00'),
      priced: t.includes('783'),
      nonzero: t.includes('772'),
      zero: t.includes('11'),
      wall: /Sheet coverage ·/.test(t) || /other bookings not in/.test(t),
      loading: t.includes('Loading bookings'),
      quiet: (t.match(/Incomplete —[^\n]+/) || [''])[0],
      ar: (t.match(/CUSTOMER AR\s+\$[0-9,.]+/) || [''])[0],
    };
  });

  await page.goto(base + '/w/transactions', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('.booking-table-home', { timeout: 120000 });
  const all = await page.evaluateHandle(() =>
    [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'All'),
  );
  if (all) await all.asElement().click();
  await new Promise((r) => setTimeout(r, 600));
  const search = await page.$('#bookings-search');
  await search.click({ clickCount: 3 });
  await search.type('script', { delay: 10 });
  await new Promise((r) => setTimeout(r, 700));
  await page.screenshot({ path: path.join(outDir, 'script-all.png') });
  report.script = await page.evaluate(() => {
    const t = document.body.innerText || '';
    const html = document.querySelector('.booking-table-home')?.innerHTML || '';
    return {
      escaped: t.includes('&lt;script&gt;'),
      rawVisible: t.includes('<script>'),
      rawTag: /<script>alert\(1\)<\/script>/.test(html),
      snippet: (t.match(/P6 unicode[^\n]{0,90}/) || t.match(/&lt;script&gt;[^\n]{0,40}/) || ['none'])[0],
    };
  });
  report.dialogs = dialogs;

  await page.goto(base + '/w/new-booking', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('.booking-entry-module', { timeout: 90000 });
  await page.screenshot({ path: path.join(outDir, 'new-booking-simple.png') });
  report.simple = await page.evaluate(() => {
    const t = document.querySelector('.booking-entry-module')?.innerText || '';
    const need = [
      'Customer',
      'Travelers',
      'Route',
      'Sale price',
      'Cost',
      'Paid now',
      'How paid',
      'Reference',
      'Date booked',
      'Notes',
      'Online price',
    ];
    return {
      present: Object.fromEntries(need.map((n) => [n, t.includes(n)])),
      missing: need.filter((n) => !t.includes(n)),
      save: /Save/.test(t),
      close: /Cancel|Close/.test(t),
      essay: /Never invent|Typed Sale stays authoritative|not an Excel|Face value/.test(t),
    };
  });
  const from = await page.$('#booking-customer, input[aria-label="Customer"], .booking-entry-module input');
  const customerInput = await page.$('input[placeholder*="customer" i], input[aria-label*="Customer" i]');
  if (customerInput) {
    await customerInput.click();
    await customerInput.type('mor', { delay: 40 });
    await new Promise((r) => setTimeout(r, 700));
    await page.screenshot({ path: path.join(outDir, 'autofill.png') });
    report.autofill = await page.evaluate(() => {
      const hits = [...document.querySelectorAll('[role="option"], .search-option, .party-option, li')].filter((el) =>
        /mordy|mehl/i.test(el.textContent || ''),
      );
      return { options: hits.slice(0, 3).map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80)) };
    });
  } else {
    report.autofill = { options: [], note: 'customer input not found' };
  }

  const expand = await page.evaluateHandle(() =>
    [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'Expand'),
  );
  if (expand) await expand.asElement().click();
  await new Promise((r) => setTimeout(r, 500));
  const costs = await page.evaluateHandle(() =>
    [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'Costs'),
  );
  if (costs) await costs.asElement().click();
  await new Promise((r) => setTimeout(r, 300));
  await page.screenshot({ path: path.join(outDir, 'new-booking-expand.png') });
  report.expand = await page.evaluate(() => {
    const t = document.querySelector('.booking-entry-module')?.innerText || '';
    const need = ['Sabre', 'Discount', 'Fixed margin', 'TC voucher', 'Account'];
    return {
      present: Object.fromEntries(need.map((n) => [n, t.toLowerCase().includes(n.toLowerCase())])),
      missing: need.filter((n) => !t.toLowerCase().includes(n.toLowerCase())),
      essay: /Never invent|Typed Sale stays authoritative|not an Excel/.test(t),
    };
  });

  await page.setViewport({ width: 390, height: 844 });
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: path.join(outDir, 'new-booking-390.png') });
  report.mobile = await page.evaluate(() => {
    const mod = document.querySelector('.booking-entry-module');
    const side = document.querySelector('.sidebar');
    return {
      width: Math.round(mod?.getBoundingClientRect().width || 0),
      sideTransform: side ? getComputedStyle(side).transform : '',
    };
  });

  await page.setViewport({ width: 1440, height: 900 });
  report.menus = [];
  for (const [href, name] of [
    ['/w/people', 'customers'],
    ['/w/payments', 'payments'],
    ['/w/companies', 'companies'],
    ['/w/todo', 'todo'],
    ['/w/settings', 'settings'],
  ]) {
    await page.goto(base + href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForSelector('h1, .booking-entry-module', { timeout: 90000 });
    await new Promise((r) => setTimeout(r, 900));
    await page.screenshot({ path: path.join(outDir, `menu-${name}.png`) });
    const view = await page.evaluate(() => ({
      h1: document.querySelector('h1')?.textContent?.trim() || '',
      broken: /something went wrong|unable to load/i.test(document.body?.innerText || ''),
    }));
    report.menus.push({ href, ...view });
  }
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  await page.screenshot({ path: path.join(outDir, 'error2.png') }).catch(() => {});
} finally {
  writeFileSync(path.resolve('.tmp/pF-qa-probe2.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  if (report.error) process.exitCode = 1;
}
