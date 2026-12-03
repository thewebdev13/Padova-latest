/**
 * Prompt 16 — Drafts filter QA probe (no secrets printed).
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'https://qa.padovatravel.com';
const outDir = path.resolve('.tmp/p16-drafts-qa');
mkdirSync(outDir, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/qa-owner.json', 'utf8'));
const CHROME =
  process.env.PUPPETEER_EXECUTABLE_PATH ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const result = {
  at: new Date().toISOString(),
  base,
  cases: [],
};

function add(id, expected, ok, notes = '', shot = '') {
  result.cases.push({ id, expected, result: ok ? 'PASS' : 'FAIL', ok, notes, shot });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--window-size=1440,1100'],
  defaultViewport: { width: 1440, height: 1100 },
});
const page = await browser.newPage();
try {
  await page.goto(`${base}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  const login = await page.evaluate(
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
  if (login.status !== 200) throw new Error(`login ${login.status}: ${login.text.slice(0, 200)}`);

  await page.goto(`${base}/w/dashboard`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 180000 });
  await sleep(1000);

  // Prefer nav click so SPA state hydrates the same way staff use it.
  const clicked = await page.evaluate(() => {
    const link = [...document.querySelectorAll('a, button')].find((el) =>
      /^(Bookings|Transactions)$/i.test((el.textContent || '').replace(/\s+/g, ' ').trim()),
    );
    if (!link) return false;
    link.click();
    return true;
  });
  if (!clicked) {
    await page.goto(`${base}/w/bookings`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  }
  await page.waitForFunction(
    () =>
      document.querySelector('.booking-list-primary') ||
      document.querySelector('.transactions-page') ||
      document.querySelector('.bookings-page'),
    { timeout: 180000 },
  );
  await sleep(1200);

  const loadShot = path.join(outDir, '01-bookings-load.png');
  await page.screenshot({ path: loadShot, fullPage: false });
  const loadProbe = await page.evaluate(() => {
    const accordion = !!document.querySelector('.intake-drafts-block, details.intake-drafts');
    const summaryNote = !!document.querySelector('.intake-drafts-summary-note');
    const draftsChip = [...document.querySelectorAll('.booking-list-seg')].find((el) =>
      /^Drafts/.test((el.textContent || '').trim()),
    );
    return {
      accordion,
      summaryNote,
      draftsChip: draftsChip ? draftsChip.textContent.trim() : null,
      url: location.href,
      bodyHint: (document.body.innerText || '').slice(0, 200),
    };
  });
  add(
    'load-no-top-accordion',
    'No top Drafts / Not live until staff continue accordion',
    !loadProbe.accordion && !loadProbe.summaryNote,
    JSON.stringify(loadProbe),
    loadShot,
  );

  const draftsClicked = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((el) =>
      /^Drafts/.test((el.textContent || '').trim()),
    );
    if (!btn) return false;
    btn.click();
    return true;
  });
  if (!draftsClicked) throw new Error('Drafts chip missing');
  await page.waitForFunction(() => document.querySelector('[data-draft-table="bookings"]'), {
    timeout: 60000,
  });
  await sleep(1000);

  const draftsShot = path.join(outDir, '02-drafts-filter.png');
  await page.screenshot({ path: draftsShot, fullPage: false });
  const draftsProbe = await page.evaluate(() => {
    const card = document.querySelector('[data-draft-table="bookings"]');
    const countText = card?.querySelector('.card-header .count')?.textContent?.trim() || '';
    const countFromCard = countText ? Number(countText) : null;
    const rows = document.querySelectorAll('[data-draft-table="bookings"] tbody tr').length;
    const emptyLive = (document.body.innerText || '').includes('No bookings match these filters.');
    const chip = [...document.querySelectorAll('.booking-list-seg')].find((el) =>
      /^Drafts/.test((el.textContent || '').trim()),
    );
    return {
      rows,
      emptyLive,
      chip: chip ? chip.textContent.trim() : null,
      countFromCard,
      accordion: !!document.querySelector('.intake-drafts-block'),
    };
  });
  add(
    'filter-drafts-list',
    'Drafts filter lists drafts (not empty 0)',
    draftsProbe.rows > 0 && !draftsProbe.emptyLive && Number(draftsProbe.countFromCard) > 0,
    JSON.stringify(draftsProbe),
    draftsShot,
  );
  add(
    'chip-header-count',
    'Chip/header count matches draft inventory (page may be smaller)',
    Number(draftsProbe.countFromCard) > 0 &&
      draftsProbe.rows > 0 &&
      String(draftsProbe.chip || '').includes(String(draftsProbe.countFromCard)),
    JSON.stringify({
      chip: draftsProbe.chip,
      countFromCard: draftsProbe.countFromCard,
      rowsOnPage: draftsProbe.rows,
    }),
    draftsShot,
  );

  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find(
      (el) => (el.textContent || '').trim() === 'All',
    );
    if (btn) btn.click();
  });
  await page.waitForFunction(() => !document.querySelector('[data-draft-table="bookings"]'), {
    timeout: 30000,
  });
  await sleep(800);
  const allShot = path.join(outDir, '03-all-filter.png');
  await page.screenshot({ path: allShot, fullPage: false });
  const allProbe = await page.evaluate(() => ({
    draftTable: !!document.querySelector('[data-draft-table="bookings"]'),
    draftCards: document.querySelectorAll('.intake-draft-card').length,
    bookingRows: document.querySelectorAll('.booking-table-home tbody tr').length,
  }));
  add(
    'filter-all-live-only',
    'All shows live bookings only; no intake drafts mixed in',
    !allProbe.draftTable && allProbe.draftCards === 0 && allProbe.bookingRows > 0,
    JSON.stringify(allProbe),
    allShot,
  );

  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((el) =>
      /^Drafts/.test((el.textContent || '').trim()),
    );
    if (btn) btn.click();
  });
  await page.waitForSelector('[data-draft-table="bookings"] tbody tr', { timeout: 30000 });
  await page.click('[data-draft-table="bookings"] tbody tr');
  await sleep(1800);
  const openShot = path.join(outDir, '04-continue-draft.png');
  await page.screenshot({ path: openShot, fullPage: false });
  const openProbe = await page.evaluate(() => {
    const text = document.body.innerText || '';
    return {
      url: location.href,
      continueOrNew:
        /Continue Draft|New booking|Save Draft|Save booking|Can't save yet/i.test(text) ||
        /new-booking|draft=/i.test(location.href),
    };
  });
  add(
    'open-continue-draft',
    'Open / Continue a draft from Drafts filter',
    openProbe.continueOrNew,
    JSON.stringify(openProbe),
    openShot,
  );
} catch (err) {
  const failShot = path.join(outDir, '00-error.png');
  try {
    await page.screenshot({ path: failShot, fullPage: false });
  } catch {
    /* ignore */
  }
  add('probe-error', 'Probe completed without crash', false, String(err?.message || err), failShot);
} finally {
  await browser.close();
}

const pass = result.cases.filter((c) => c.ok).length;
const fail = result.cases.filter((c) => !c.ok).length;
result.pass_count = pass;
result.fail_count = fail;
result.pass = fail === 0;
writeFileSync(path.join(outDir, 'result.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify({ pass: result.pass, pass_count: pass, fail_count: fail, outDir }, null, 2));
for (const c of result.cases) {
  console.log(`${c.result} ${c.id} — ${String(c.notes).slice(0, 220)}`);
}
