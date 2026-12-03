/**
 * Feedback #8 — Dashboard Recent activity (local).
 * Artifacts: .data/ui-feedback1-recent-activity/
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-feedback1-recent-activity');
mkdirSync(out, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));

const cases = [];
const record = (id, expected, ok, detail = {}) => {
  cases.push({ id, expected, ok: Boolean(ok), ...detail });
};

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1400'],
  defaultViewport: { width: 1440, height: 1400 },
});
const page = await browser.newPage();
page.setDefaultTimeout(60000);

async function shot(name) {
  const file = path.join(out, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return file;
}

async function login() {
  await page.goto(base + '/', { waitUntil: 'networkidle2' });
  await page.waitForSelector('input[type="email"], input[type="password"]');
  await page.click('input[type="email"]', { clickCount: 3 });
  await page.type('input[type="email"]', creds.email, { delay: 5 });
  await page.click('input[type="password"]', { clickCount: 3 });
  await page.type('input[type="password"]', creds.password, { delay: 5 });
  const btn = await page.$('button[type="submit"], button.primary');
  await btn.click();
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 60000 });
  await new Promise((r) => setTimeout(r, 800));
}

async function readRecentCard() {
  return page.evaluate(() => {
    const recentHeader = [...document.querySelectorAll('h2')].find((h) =>
      /Recent activity/i.test(h.textContent || ''),
    );
    const card = recentHeader?.closest('.card, section');
    const viewAll = card
      ? [...card.querySelectorAll('button, a')].find((el) => /View all/i.test(el.textContent || ''))
      : null;
    return {
      hasTitle: Boolean(recentHeader),
      activityNodes: card ? card.querySelectorAll('.activity').length : 0,
      empty: card ? (card.querySelector('.empty')?.textContent || '').trim() : null,
      hasViewAll: Boolean(viewAll),
      cardText: card ? card.innerText.slice(0, 500) : null,
    };
  });
}

try {
  await login();
  await page.goto(base + '/w/dashboard', { waitUntil: 'networkidle2' });
  await page.waitForFunction(
    () => [...document.querySelectorAll('h2')].some((h) => /Recent activity/i.test(h.textContent || '')),
    { timeout: 60000 },
  );
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await new Promise((r) => setTimeout(r, 600));
  const desktop = await readRecentCard();
  await shot('01-dashboard-desktop-recent');
  record(
    'dashboard_recent_visible',
    'Recent events visible (or clear empty state)',
    desktop.hasTitle && desktop.hasViewAll && (desktop.activityNodes > 0 || Boolean(desktop.empty)),
    desktop,
  );
  record(
    'dashboard_not_silent_blank',
    'Never a blank silent box',
    desktop.activityNodes > 0 || /No recent activity yet/i.test(desktop.empty || ''),
    { activityNodes: desktop.activityNodes, empty: desktop.empty },
  );

  if (desktop.hasViewAll) {
    await page.evaluate(() => {
      const recentHeader = [...document.querySelectorAll('h2')].find((h) =>
        /Recent activity/i.test(h.textContent || ''),
      );
      const card = recentHeader?.closest('.card, section');
      const viewAll = [...(card?.querySelectorAll('button, a') || [])].find((el) =>
        /View all/i.test(el.textContent || ''),
      );
      viewAll?.click();
    });
    await new Promise((r) => setTimeout(r, 1200));
    const onActivity = await page.evaluate(() => ({
      url: location.href,
      hasHistory: /Activity history|Recent events/i.test(document.body.innerText),
      activityNodes: document.querySelectorAll('.activity').length,
    }));
    await shot('02-view-all-activity');
    record(
      'view_all_navigates',
      'View all goes to Activity',
      /\/w\/activity/i.test(onActivity.url) && onActivity.hasHistory,
      onActivity,
    );
  } else {
    record('view_all_navigates', 'View all goes to Activity', false, { reason: 'no View all' });
  }

  // Mobile viewport
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.goto(base + '/w/dashboard', { waitUntil: 'networkidle2' });
  await page.waitForFunction(
    () => [...document.querySelectorAll('h2')].some((h) => /Recent activity/i.test(h.textContent || '')),
    { timeout: 60000 },
  );
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await new Promise((r) => setTimeout(r, 600));
  const mobile = await readRecentCard();
  await shot('03-dashboard-mobile-recent');
  record(
    'mobile_recent',
    'Desktop + mobile Recent activity present',
    mobile.hasTitle && mobile.hasViewAll && (mobile.activityNodes > 0 || Boolean(mobile.empty)),
    mobile,
  );

  const pass = cases.every((c) => c.ok);
  const result = { pass, cases, desktop, mobile };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  await browser.close();
  process.exit(pass ? 0 : 1);
} catch (e) {
  writeFileSync(
    path.join(out, 'result.json'),
    JSON.stringify({ pass: false, error: String(e?.stack || e) }, null, 2),
  );
  console.error(e);
  await browser.close().catch(() => {});
  process.exit(1);
}
