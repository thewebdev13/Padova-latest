/**
 * Prompt B — New booking module screenshots. Does not save.
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const outDir = path.resolve('.tmp/pB-new-booking-shots');
mkdirSync(outDir, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));
const CHROME =
  process.env.PUPPETEER_EXECUTABLE_PATH ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

async function login(page) {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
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

async function openModule(page) {
  await page.goto(base + '/w/transactions', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.booking-list-primary, .btn.primary'), {
    timeout: 90000,
  });
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((el) =>
      /^\+?\s*New booking$/i.test((el.textContent || '').replace(/\s+/g, ' ').trim()),
    );
    if (!btn) throw new Error('New booking button missing');
    btn.click();
  });
  await page.waitForSelector('.booking-entry-module-backdrop', { timeout: 20000 });
  await new Promise((r) => setTimeout(r, 400));
}

async function probe(page) {
  return page.evaluate(() => {
    const moduleEl = document.querySelector('.booking-entry-module-backdrop');
    const sidebar = document.querySelector('.sidebar');
    const side = sidebar ? getComputedStyle(sidebar) : null;
    const box = moduleEl ? moduleEl.getBoundingClientRect() : null;
    const labels = [...document.querySelectorAll('.booking-entry label, .booking-entry .form-field > label')]
      .map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .slice(0, 24);
    const sermons = /Never invent|Excel clone|Face ≠|not an Excel/i.test(document.body.innerText);
    return {
      module: Boolean(moduleEl),
      close: Boolean(document.querySelector('.booking-entry-close')),
      title: document.querySelector('#booking-entry-title')?.textContent || '',
      sidebarTransform: side ? side.transform : null,
      sidebarZ: side ? side.zIndex : null,
      moduleWidth: box ? Math.round(box.width) : 0,
      viewport: window.innerWidth,
      labels,
      sermons,
      stateFetches: window.__stateFetches || 0,
    };
  });
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--window-size=1440,900'],
});
const report = { shots: [], views: {} };
try {
  const desktop = await browser.newPage();
  await desktop.setViewport({ width: 1440, height: 900 });
  await login(desktop);
  await openModule(desktop);
  await desktop.screenshot({ path: path.join(outDir, 'desktop-simple.png'), fullPage: false });
  report.shots.push('desktop-simple.png');
  report.views.desktopSimple = await probe(desktop);
  await desktop.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((el) =>
      /^Expand$/.test((el.textContent || '').trim()),
    );
    if (btn) btn.click();
  });
  await new Promise((r) => setTimeout(r, 400));
  await desktop.screenshot({ path: path.join(outDir, 'desktop-expand.png'), fullPage: false });
  report.shots.push('desktop-expand.png');
  report.views.desktopExpand = await probe(desktop);
  await desktop.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((el) =>
      /Close dialog/i.test(el.getAttribute('aria-label') || ''),
    );
    if (btn) btn.click();
  });

  const phone = await browser.newPage();
  await phone.setViewport({ width: 390, height: 844 });
  await login(phone);
  await openModule(phone);
  await phone.screenshot({ path: path.join(outDir, 'mobile-simple.png'), fullPage: false });
  report.shots.push('mobile-simple.png');
  report.views.mobileSimple = await probe(phone);
  const sidebarOpen = await phone.evaluate(() => document.querySelector('.sidebar')?.classList.contains('open'));
  report.views.mobileSidebarOpen = sidebarOpen;
  writeFileSync(path.resolve('.tmp/pB-new-booking-shots.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.stack : error);
  process.exitCode = 1;
} finally {
  await browser.close();
}
