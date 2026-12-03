/**
 * Feedback #10 — Expected commissions table fit (local).
 * Desktop: full table visible in card; Copy link only via ··· menu.
 * Mobile: stacked card rows; ··· actions reachable.
 * Artifacts: .data/ui-feedback1-commissions-fit/
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-feedback1-commissions-fit');
mkdirSync(out, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));

const cases = [];
const record = (id, expected, ok, detail = {}) => {
  cases.push({ id, expected, ok: Boolean(ok), detail });
};

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1100'],
  defaultViewport: { width: 1440, height: 1100 },
});
const page = await browser.newPage();
page.setDefaultTimeout(90000);

async function shot(name) {
  const file = path.join(out, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function login() {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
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
  await page.goto(base + '/w/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 60000 });
  await new Promise((r) => setTimeout(r, 800));
}

async function openCommissions() {
  await page.goto(base + '/w/expected-commissions', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => document.querySelector('.commissions-sample') || document.querySelector('h1'),
    { timeout: 60000 },
  );
  await page.waitForFunction(
    () => {
      const rows = document.querySelectorAll('.commissions-sample-table tbody tr');
      return rows.length > 0 || document.body.innerText.includes('No commission');
    },
    { timeout: 60000 },
  );
  await new Promise((r) => setTimeout(r, 500));
}

async function measureFit() {
  return page.evaluate(() => {
    const card = document.querySelector('.commissions-sample.card');
    const wrap = document.querySelector('.commissions-sample-table');
    const table = wrap?.querySelector('table');
    if (!card || !wrap || !table) {
      return { ok: false, reason: 'missing card/table' };
    }
    const cardRect = card.getBoundingClientRect();
    const tableRect = table.getBoundingClientRect();
    const wrapEl = wrap;
    const overflowX = wrapEl.scrollWidth - wrapEl.clientWidth;
    const tableOverflowsCard = tableRect.right > cardRect.right + 1;
    const standaloneCopy = Array.from(
      document.querySelectorAll('.commissions-sample-table .row-actions > button'),
    ).some((b) => /copy link/i.test(b.textContent || ''));
    const moreBtns = document.querySelectorAll(
      '.commissions-sample-table .commissions-more-btn',
    ).length;
    const firstActions = document.querySelector(
      '.commissions-sample-table tbody tr td.row-actions',
    );
    const actionsRect = firstActions?.getBoundingClientRect();
    const actionsInside =
      !!actionsRect && actionsRect.right <= cardRect.right + 1 && actionsRect.left >= cardRect.left - 1;
    return {
      ok: true,
      cardWidth: Math.round(cardRect.width),
      tableWidth: Math.round(tableRect.width),
      overflowX,
      tableOverflowsCard,
      standaloneCopy,
      moreBtns,
      actionsInside,
      viewport: { w: window.innerWidth, h: window.innerHeight },
    };
  });
}

try {
  await login();
  await openCommissions();

  // Prefer Receivable lane (SAMPLE columns).
  const recvTab = await page.$('.commissions-sample-tab[aria-selected="true"]');
  const tabText = recvTab
    ? await page.evaluate((el) => el.textContent || '', recvTab)
    : '';
  if (!/Receivable/i.test(tabText)) {
    const tabs = await page.$$('.commissions-sample-tab');
    for (const t of tabs) {
      const text = await page.evaluate((el) => el.textContent || '', t);
      if (/Receivable/i.test(text)) {
        await t.click();
        await new Promise((r) => setTimeout(r, 600));
        break;
      }
    }
  }

  const desktop = await measureFit();
  const desktopShot = await shot('desktop-card');
  record(
    'desktop-card',
    'Full table visible; no sideways cut-off',
    desktop.ok &&
      desktop.overflowX <= 1 &&
      !desktop.tableOverflowsCard &&
      desktop.actionsInside &&
      !desktop.standaloneCopy &&
      desktop.moreBtns > 0,
    { ...desktop, shot: desktopShot },
  );

  // ··· menu → Copy link
  let menuOk = false;
  let menuDetail = {};
  const more = await page.$('.commissions-sample-table .commissions-more-btn');
  if (!more) {
    menuDetail = { reason: 'no ··· button on visible rows' };
  } else {
    await more.click();
    await new Promise((r) => setTimeout(r, 250));
    const menuShot = await shot('desktop-menu-open');
    const menuInfo = await page.evaluate(() => {
      const menu = document.querySelector('.row-more-menu');
      const items = menu
        ? Array.from(menu.querySelectorAll('[role="menuitem"]')).map((b) =>
            (b.textContent || '').trim(),
          )
        : [];
      const copy = menu?.querySelector('[role="menuitem"][aria-label="Copy shareable link"]');
      return { open: !!menu, items, hasCopy: !!copy };
    });
    menuDetail = { ...menuInfo, shot: menuShot };
    if (menuInfo.hasCopy) {
      // Click Copy link; clipboard may be denied in headless — still verify handler runs.
      await page.evaluate(() => {
        window.__padovaCopyLinkHit = false;
        const btn = document.querySelector(
          '.row-more-menu [role="menuitem"][aria-label="Copy shareable link"]',
        );
        if (!btn) return;
        const orig = navigator.clipboard?.writeText?.bind(navigator.clipboard);
        if (navigator.clipboard) {
          navigator.clipboard.writeText = async (t) => {
            window.__padovaCopyLinkHit = true;
            window.__padovaCopyLinkText = String(t || '');
            if (orig) return orig(t);
          };
        }
        btn.click();
      });
      await new Promise((r) => setTimeout(r, 300));
      const after = await page.evaluate(() => ({
        hit: Boolean(window.__padovaCopyLinkHit),
        text: String(window.__padovaCopyLinkText || ''),
        menuClosed: !document.querySelector('.row-more-menu'),
      }));
      menuDetail = { ...menuDetail, ...after };
      menuOk = menuInfo.open && menuInfo.hasCopy && after.menuClosed;
    }
  }
  record('ellipsis-copy-link', 'Copy link works from ··· menu', menuOk, menuDetail);

  // Mobile stacked rows
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await openCommissions();
  const mobile = await page.evaluate(() => {
    const card = document.querySelector('.commissions-sample.card');
    const firstRow = document.querySelector('.commissions-sample-table tbody tr');
    const moreBtn = document.querySelector('.commissions-sample-table .commissions-more-btn');
    const standaloneCopy = Array.from(
      document.querySelectorAll('.commissions-sample-table .row-actions > button'),
    ).some((b) => /copy link/i.test(b.textContent || ''));
    if (!card || !firstRow) return { ok: false, reason: 'missing row' };
    const style = getComputedStyle(firstRow);
    const stacked = style.display === 'block';
    const cardRect = card.getBoundingClientRect();
    const rowRect = firstRow.getBoundingClientRect();
    const moreRect = moreBtn?.getBoundingClientRect();
    const moreReachable =
      !!moreRect &&
      moreRect.width > 0 &&
      moreRect.height > 0 &&
      moreRect.right <= window.innerWidth + 1 &&
      moreRect.left >= 0;
    return {
      ok: true,
      stacked,
      standaloneCopy,
      rowInsideCard: rowRect.right <= cardRect.right + 2,
      moreReachable,
      hasMore: !!moreBtn,
    };
  });
  let mobileMenuOk = false;
  if (mobile.hasMore) {
    await page.click('.commissions-sample-table .commissions-more-btn');
    await new Promise((r) => setTimeout(r, 250));
    mobileMenuOk = await page.evaluate(() => {
      const menu = document.querySelector('.row-more-menu');
      const copy = menu?.querySelector('[role="menuitem"][aria-label="Copy shareable link"]');
      const rect = copy?.getBoundingClientRect();
      return (
        !!menu &&
        !!copy &&
        !!rect &&
        rect.right <= window.innerWidth + 2 &&
        rect.left >= -2
      );
    });
  }
  const mobileShot = await shot('mobile-card');
  record(
    'mobile-actions',
    'Actions reachable (stack / menu)',
    mobile.ok &&
      mobile.stacked &&
      !mobile.standaloneCopy &&
      mobile.rowInsideCard &&
      mobile.moreReachable &&
      mobileMenuOk,
    { ...mobile, mobileMenuOk, shot: mobileShot },
  );

  const pass = cases.every((c) => c.ok);
  const result = {
    pass,
    checkedAt: new Date().toISOString(),
    base,
    cases,
  };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  await browser.close();
  process.exit(pass ? 0 : 1);
} catch (err) {
  writeFileSync(
    path.join(out, 'result.json'),
    JSON.stringify(
      { pass: false, error: String(err?.stack || err), cases },
      null,
      2,
    ),
  );
  console.error(err);
  await browser.close().catch(() => {});
  process.exit(1);
}
