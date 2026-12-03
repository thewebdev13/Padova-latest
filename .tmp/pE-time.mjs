/**
 * Prompt E — cold boot timing. Does not save records.
 */
import { readFileSync, writeFileSync } from 'fs';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const label = process.argv[2] || 'before';
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--disable-dev-shm-usage'],
});
const page = await browser.newPage();
await page.setCacheEnabled(false);
const hits = [];
page.on('request', (req) => {
  const url = req.url();
  if (url.includes('/api/state')) hits.push(url.replace(base, ''));
});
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

async function timed(path) {
  hits.length = 0;
  const started = Date.now();
  await page.goto(base + path, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => {
      const text = document.body?.innerText || '';
      return text.includes('$1,053,111.00') || text.includes('Bookings') || text.includes('New booking');
    },
    { timeout: 60000 },
  );
  const ms = Date.now() - started;
  const kpi = await page.evaluate(() => (document.body.innerText || '').includes('$1,053,111.00'));
  const nav = await page.evaluate(() => {
    const n = performance.getEntriesByType('navigation')[0];
    return n
      ? {
          domContentLoaded: Math.round(n.domContentLoadedEventEnd),
          load: Math.round(n.loadEventEnd),
        }
      : null;
  });
  return { path, ms, kpi, nav, state: [...hits] };
}

const dashboard = await timed('/w/dashboard');
await page.screenshot({ path: `.tmp/pE-shots/${label}-dashboard.png` });
const bookings = await timed('/w/transactions');
const neu = await timed('/w/new-booking');
const out = { label, dashboard, bookings, newBooking: neu };
writeFileSync(`.tmp/pE-${label}-timing.json`, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
await browser.close();
