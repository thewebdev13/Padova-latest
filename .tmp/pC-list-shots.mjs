/**
 * Prompt C — list escapes script text. Does not save.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const outDir = path.resolve('.tmp/pC-list-shots');
mkdirSync(outDir, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  defaultViewport: { width: 1440, height: 900 },
});
const page = await browser.newPage();
let dialogs = 0;
page.on('dialog', async (d) => {
  dialogs += 1;
  await d.dismiss();
});
const report = { dialogs: 0, escaped: false, sample: '' };
try {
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
  await page.goto(base + '/w/transactions', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.booking-table-home', { timeout: 90000 });
  const search = await page.$('#bookings-search');
  if (search) {
    await search.click({ clickCount: 3 });
    await search.type('script', { delay: 10 });
    await new Promise((r) => setTimeout(r, 500));
  }
  await page.screenshot({ path: path.join(outDir, 'list-escaped.png'), fullPage: false });
  const found = await page.evaluate(() => {
    const text = document.body.innerText || '';
    const html = document.querySelector('.booking-table-home')?.innerHTML || '';
    return {
      visibleLt: text.includes('&lt;script&gt;'),
      visibleRaw: /<script>alert\(1\)<\/script>/.test(text),
      htmlHasRawTag: /<script>alert\(1\)<\/script>/.test(html),
      htmlHasEscaped: html.includes('&amp;lt;script&amp;gt;') || html.includes('&lt;script&gt;'),
      snippet: (text.match(/P6 unicode[^\n]{0,80}/) || text.match(/&lt;script&gt;[^\n]{0,40}/) || [''])[0],
    };
  });
  report.dialogs = dialogs;
  report.escaped = found.visibleLt && !found.visibleRaw && !found.htmlHasRawTag && dialogs === 0;
  report.sample = found.snippet;
  report.detail = found;
  writeFileSync(path.resolve('.tmp/pC-list-shots.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (!report.escaped) process.exitCode = 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  await page.screenshot({ path: path.join(outDir, 'error.png') }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
