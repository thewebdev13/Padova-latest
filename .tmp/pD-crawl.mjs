/**
 * Prompt D — open every sidebar page, screenshot desktop + 390, log defects.
 * Does not save records.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const outDir = path.resolve('.tmp/pD-shots');
mkdirSync(outDir, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));

const pages = [
  { name: 'Dashboard', path: '/w/dashboard' },
  { name: 'Bookings', path: '/w/transactions' },
  { name: 'Customers', path: '/w/people' },
  { name: 'Payments', path: '/w/payments' },
  { name: 'Money came in', path: '/w/payments', money: true },
  { name: 'Credits', path: '/w/credits-points' },
  { name: 'Refunds', path: '/w/refunds' },
  { name: 'Calendar', path: '/w/calendar' },
  { name: 'To-do', path: '/w/todo' },
  { name: 'Companies', path: '/w/companies' },
  { name: 'Suppliers', path: '/w/suppliers' },
  { name: 'Sources', path: '/w/sources' },
  { name: 'Partnerships', path: '/w/partnerships' },
  { name: 'Trade desk', path: '/w/trade' },
  { name: 'Expected commissions', path: '/w/expected-commissions' },
  { name: 'Accounting', path: '/w/accounting' },
  { name: 'Users', path: '/w/users' },
  { name: 'Activity', path: '/w/activity' },
  { name: 'Settings', path: '/w/settings' },
];

function slug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

async function login(page) {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  const status = await page.evaluate(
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
  if (status !== 200) throw new Error('login ' + status);
}

async function audit(page) {
  return page.evaluate(() => {
    const main = document.querySelector('.main');
    const mainBox = main?.getBoundingClientRect();
    const sidebar = document.querySelector('.sidebar');
    const sideBox = sidebar?.getBoundingClientRect();
    const sideStyle = sidebar ? getComputedStyle(sidebar) : null;
    const h1 = document.querySelector('.main h1, .main h2')?.textContent?.trim() || '';
    const bodyText = (document.querySelector('.main')?.innerText || '').slice(0, 4000);
    const errorish = /something went wrong|application error|failed to load|unhandled/i.test(bodyText);
    const notes = [];
    for (const el of document.querySelectorAll('.main p, .main .muted, .main small, .main .help')) {
      const t = (el.innerText || '').replace(/\s+/g, ' ').trim();
      if (t.length < 40) continue;
      if (
        /never invent|sheet coverage|not an excel|face value|how this works|click the|this screen|instruction|do not /i.test(
          t,
        )
      ) {
        notes.push(t.slice(0, 220));
      }
    }
    const overflow = [];
    const root = main || document.body;
    for (const el of root.querySelectorAll('h1,h2,h3,button,label,th,a,.nav-item,p,strong')) {
      if (!(el instanceof HTMLElement)) continue;
      if (el.closest('.table-wrap, .search-results')) continue;
      const sw = el.scrollWidth;
      const cw = el.clientWidth;
      if (cw > 0 && sw > cw + 12) {
        overflow.push({
          tag: el.tagName,
          cls: (el.className || '').toString().slice(0, 60),
          text: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 60),
          extra: sw - cw,
        });
      }
      if (overflow.length > 12) break;
    }
    const searches = [...document.querySelectorAll('.main input')].map((el) => ({
      type: el.getAttribute('type') || 'text',
      ph: el.getAttribute('placeholder') || '',
      label: el.getAttribute('aria-label') || '',
    }));
    return {
      h1,
      errorish,
      notes: notes.slice(0, 6),
      overflow,
      searches: searches.slice(0, 6),
      mainW: Math.round(mainBox?.width || 0),
      sideW: Math.round(sideBox?.width || 0),
      sideTransform: sideStyle?.transform || '',
      sideOpen: sidebar?.classList.contains('open') || false,
      crushed: (mainBox?.width || 0) < 280,
    };
  });
}

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--disable-dev-shm-usage'],
});
const page = await browser.newPage();
const report = [];
try {
  await login(page);
  for (const item of pages) {
    const row = { name: item.name, path: item.path, desktop: null, mobile: null, load: 'fail' };
    try {
      await page.setViewport({ width: 1440, height: 900 });
      await page.goto(base + item.path, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForSelector('.main', { timeout: 40000 });
      if (item.money) {
        const btn = await page.$('button.nav-item-sub');
        if (btn) await btn.click();
        await new Promise((r) => setTimeout(r, 400));
      }
      await new Promise((r) => setTimeout(r, 2200));
      const file = `${slug(item.name)}-desktop.png`;
      await page.screenshot({ path: path.join(outDir, file), fullPage: false });
      row.desktop = { file: `.tmp/pD-shots/${file}`, ...(await audit(page)) };
      await page.setViewport({ width: 390, height: 844 });
      await new Promise((r) => setTimeout(r, 400));
      const mfile = `${slug(item.name)}-390.png`;
      await page.screenshot({ path: path.join(outDir, mfile), fullPage: false });
      row.mobile = { file: `.tmp/pD-shots/${mfile}`, ...(await audit(page)) };
      row.load = 'ok';
    } catch (error) {
      row.error = error instanceof Error ? error.message : String(error);
    }
    report.push(row);
    console.log(item.name, row.load, row.error || '');
  }
} finally {
  writeFileSync(path.resolve('.tmp/pD-crawl.json'), JSON.stringify(report, null, 2));
  await browser.close();
}
