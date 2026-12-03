/**
 * Prompt 4/8 — Bookings list status readability screenshots.
 * Writes .tmp/p4-list-status-shots/ + .tmp/p4-list-status-shots.json
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const outDir = path.resolve('.tmp/p4-list-status-shots');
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
      return { status: r.status, text: await r.text() };
    },
    { base, email: creds.email, password: creds.password },
  );
  if (loginRes.status !== 200) throw new Error(`login ${loginRes.status}: ${loginRes.text}`);
}

async function waitBookings(page) {
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 90000 });
  await page.waitForFunction(
    () =>
      document.querySelector('.booking-table-home, .intake-draft-card, .booking-list-primary') ||
      /No bookings|No drafts/i.test(document.body.innerText),
    { timeout: 90000 },
  );
}

async function clickFilter(page, labelRe) {
  await page.evaluate((reSrc) => {
    const re = new RegExp(reSrc, 'i');
    const btn = [...document.querySelectorAll('.booking-list-seg, button, [role="button"]')].find(
      (el) => re.test((el.textContent || '').replace(/\s+/g, ' ').trim()),
    );
    if (!btn) throw new Error('filter not found: ' + reSrc);
    btn.click();
  }, labelRe);
  await new Promise((r) => setTimeout(r, 700));
}

async function sample(page) {
  return page.evaluate(() => {
    const cs = getComputedStyle(document.documentElement);
    const tokens = {
      activeBg: cs.getPropertyValue('--list-active-bg').trim(),
      incompleteInk: cs.getPropertyValue('--list-incomplete-ink').trim(),
      openInk: cs.getPropertyValue('--list-open-ink').trim(),
      cancelledBg: cs.getPropertyValue('--list-cancelled-bg').trim(),
      draftBg: cs.getPropertyValue('--list-draft-bg').trim(),
    };
    const cancelledRows = document.querySelectorAll('.booking-table tr.is-cancelled').length;
    const roseBadges = [...document.querySelectorAll('.badge.rose')].map((el) =>
      (el.textContent || '').trim(),
    );
    const greenBadges = [...document.querySelectorAll('.badge.green, .booking-home-status .badge:not(.amber):not(.rose):not(.red):not(.gray)')]
      .slice(0, 8)
      .map((el) => (el.textContent || '').trim());
    const incomplete = [...document.querySelectorAll('.list-status-incomplete')]
      .slice(0, 6)
      .map((el) => (el.textContent || '').trim());
    const openAmt = [...document.querySelectorAll('.list-status-balance-open')]
      .slice(0, 6)
      .map((el) => (el.textContent || '').trim());
    const draftCards = document.querySelectorAll('.intake-drafts-view .intake-draft-card').length;
    const draftBorder = (() => {
      const el = document.querySelector('.intake-drafts-view .intake-draft-card');
      if (!el) return null;
      const s = getComputedStyle(el);
      return { borderStyle: s.borderStyle, background: s.backgroundColor };
    })();
    return {
      tokens,
      cancelledRows,
      roseBadges: roseBadges.slice(0, 10),
      greenBadges,
      incomplete,
      openAmt,
      draftCards,
      draftBorder,
      path: location.pathname + location.search + location.hash,
    };
  });
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--window-size=1440,900'],
  defaultViewport: { width: 1440, height: 900 },
});
const page = await browser.newPage();
const report = { shots: [], samples: {} };

try {
  await login(page);
  await page.goto(base + '/w/transactions', { waitUntil: 'domcontentloaded' });
  await waitBookings(page);
  await new Promise((r) => setTimeout(r, 1200));

  // All (default)
  await clickFilter(page, '^All\\b');
  await page.screenshot({
    path: path.join(outDir, 'all.png'),
    fullPage: false,
  });
  report.shots.push('all.png');
  report.samples.all = await sample(page);

  // Cancelled lifecycle filter if present
  const hasCancelled = await page.evaluate(() =>
    [...document.querySelectorAll('.booking-list-seg, button')].some((el) =>
      /^Cancelled\b/i.test((el.textContent || '').trim()),
    ),
  );
  if (hasCancelled) {
    await clickFilter(page, '^Cancelled\\b');
  } else {
    // More filters lifecycle
    await page.evaluate(() => {
      const details = document.querySelector('.booking-list-more-filters');
      if (details) details.open = true;
      const sel = document.querySelector(
        '.booking-list-more-field select, select[aria-label*="Lifecycle" i]',
      );
      if (sel) {
        const opt = [...sel.options].find((o) => /Cancelled/i.test(o.text));
        if (opt) {
          sel.value = opt.value;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
    });
    await new Promise((r) => setTimeout(r, 900));
  }
  await page.screenshot({ path: path.join(outDir, 'cancelled.png'), fullPage: false });
  report.shots.push('cancelled.png');
  report.samples.cancelled = await sample(page);

  // Balance open / Owed
  await clickFilter(page, '^All\\b');
  await clickFilter(page, '^Owed');
  await page.screenshot({ path: path.join(outDir, 'balance-open.png'), fullPage: false });
  report.shots.push('balance-open.png');
  report.samples.owed = await sample(page);

  // Drafts
  await clickFilter(page, '^Drafts\\b');
  await new Promise((r) => setTimeout(r, 800));
  await page.screenshot({ path: path.join(outDir, 'drafts.png'), fullPage: false });
  report.shots.push('drafts.png');
  report.samples.drafts = await sample(page);

  writeFileSync(path.resolve('.tmp/p4-list-status-shots.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
