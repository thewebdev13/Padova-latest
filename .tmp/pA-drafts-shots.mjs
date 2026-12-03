/**
 * Prompt A — Drafts table screenshots on the local app. Does not save a booking.
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const outDir = path.resolve('.tmp/pA-drafts-shots');
mkdirSync(outDir, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));
const CHROME =
  process.env.PUPPETEER_EXECUTABLE_PATH ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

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
      return { status: r.status };
    },
    { base, email: creds.email, password: creds.password },
  );
  if (loginRes.status !== 200) throw new Error(`login ${loginRes.status}`);
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--window-size=1440,900'],
  defaultViewport: { width: 1440, height: 900 },
});
const page = await browser.newPage();
const report = { shots: [], fail: [] };

try {
  await login(page);
  await page.goto(base + '/w/transactions', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.booking-list-primary'), {
    timeout: 90000,
  });
  await page.waitForFunction(
    () => document.querySelector('.booking-table-home') || /No bookings/i.test(document.body.innerText),
    { timeout: 90000 },
  );
  await new Promise((r) => setTimeout(r, 800));
  await page.screenshot({ path: path.join(outDir, 'all.png'), fullPage: false });
  report.shots.push('all.png');
  report.all = await page.evaluate(() => ({
    headers: [...document.querySelectorAll('.booking-table-home thead th')].map((th) =>
      (th.textContent || '').trim(),
    ),
    cards: document.querySelectorAll('.intake-draft-card').length,
    rows: document.querySelectorAll('.booking-table-home tbody tr').length,
  }));

  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.booking-list-seg')].find((el) =>
      /^Drafts\b/i.test((el.textContent || '').trim()),
    );
    if (!btn) throw new Error('Drafts filter missing');
    btn.click();
  });
  await page.waitForFunction(
    () =>
      document.querySelector('[data-draft-table="bookings"]') ||
      document.querySelector('.intake-draft-card'),
    { timeout: 20000 },
  );
  await new Promise((r) => setTimeout(r, 600));
  await page.screenshot({ path: path.join(outDir, 'drafts.png'), fullPage: false });
  report.shots.push('drafts.png');
  report.drafts = await page.evaluate(() => {
    const table = document.querySelector('[data-draft-table="bookings"]');
    const headers = [...document.querySelectorAll('[data-draft-table="bookings"] thead th')].map(
      (th) => (th.textContent || '').trim(),
    );
    const rows = [...document.querySelectorAll('[data-draft-table="bookings"] tbody tr')].map(
      (tr) => ({
        status: tr.getAttribute('data-draft-status'),
        sale: tr.getAttribute('data-draft-sale'),
        text: (tr.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 180),
      }),
    );
    return {
      table: Boolean(table),
      cards: document.querySelectorAll('.intake-draft-card').length,
      headers,
      rowCount: rows.length,
      missingDates: rows.filter((r) => r.status === 'Missing dates').length,
      withSale: rows.filter((r) => r.sale).length,
      sample: rows.find((r) => r.status === 'Missing dates' && r.sale) || rows[0] || null,
    };
  });

  const saleRow = await page.$('[data-draft-table="bookings"] tr[data-draft-sale]:not([data-draft-sale=""])');
  if (saleRow) {
    await saleRow.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.screenshot({ path: path.join(outDir, 'draft-sale-row.png'), fullPage: false });
    report.shots.push('draft-sale-row.png');
  }

  if (report.drafts.cards > 0) report.fail.push('intake-draft-card still in Drafts view');
  if (!report.drafts.table) report.fail.push('Drafts table marker missing');
  if (report.all.headers.join('|') !== report.drafts.headers.join('|'))
    report.fail.push(`headers differ all=${report.all.headers} drafts=${report.drafts.headers}`);

  writeFileSync(path.resolve('.tmp/pA-drafts-shots.json'), JSON.stringify(report, null, 2));
  if (report.fail.length) {
    console.error(JSON.stringify(report, null, 2));
    process.exitCode = 1;
  } else {
    console.log(JSON.stringify(report, null, 2));
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  await page.screenshot({ path: path.join(outDir, 'error.png'), fullPage: false }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
