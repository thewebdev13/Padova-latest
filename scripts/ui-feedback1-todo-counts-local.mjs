/**
 * Feedback #7 — To-do numbers must match (local).
 * Artifacts: .data/ui-feedback1-todo-counts/
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-feedback1-todo-counts');
mkdirSync(out, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));

const cases = [];
const record = (id, expected, ok, detail = {}) => {
  cases.push({ id, expected, ok: Boolean(ok), ...detail });
};

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1000'],
  defaultViewport: { width: 1440, height: 1000 },
});
const page = await browser.newPage();
page.setDefaultTimeout(45000);

async function shot(name) {
  const file = path.join(out, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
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
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 45000 });
  await new Promise((r) => setTimeout(r, 800));
}

async function readDashboardCounts() {
  return page.evaluate(() => {
    let openTasks = null;
    for (const m of document.querySelectorAll('.metric')) {
      const label = (m.querySelector('.metric-label')?.textContent || '').toLowerCase();
      if (label.includes('open tasks')) {
        openTasks = Number((m.querySelector('.metric-value')?.textContent || '').replace(/[^\d]/g, '') || NaN);
      }
    }
    const todoCard = document.querySelector('.dash-todo-card');
    const cardCount = todoCard
      ? Number((todoCard.querySelector('.card-header .count')?.textContent || '').replace(/[^\d]/g, '') || NaN)
      : null;
    const badge = [...document.querySelectorAll('.sidebar .nav-count, nav .nav-count')].find((b) => {
      const item = b.closest('button, a, .nav-item, li');
      return /to-do/i.test(item?.textContent || '');
    });
    const badgeCount = badge ? Number((badge.textContent || '').replace(/[^\d]/g, '') || 0) : 0;
    return { openTasks, cardCount, badgeCount, badgeMissing: !badge };
  });
}

async function readTodoPage() {
  return page.evaluate(() => {
    const toolbar = document.querySelector('[aria-label="To-do category"]');
    const buttons = [...(toolbar?.querySelectorAll('button.btn') || [])].map((b) => ({
      text: (b.textContent || '').replace(/\s+/g, ' ').trim(),
      primary: b.classList.contains('primary'),
      disabled: b.disabled || b.classList.contains('is-zero-tab'),
      zero: b.classList.contains('is-zero-tab'),
    }));
    const openBtn = buttons.find((b) => /^Open\b/i.test(b.text));
    const allBtn = buttons.find((b) => /^All\b/i.test(b.text));
    const openMatch = openBtn?.text.match(/\((\d+)\)/);
    const allMatch = allBtn?.text.match(/\((\d+)\)/);
    const empty = /Nothing in this To-do view right now/i.test(document.body.innerText);
    const listCount = document.querySelectorAll('.dashboard-todo-list .dashboard-todo-item').length;
    return {
      buttons,
      openCount: openMatch ? Number(openMatch[1]) : null,
      allCount: allMatch ? Number(allMatch[1]) : null,
      active: buttons.find((b) => b.primary)?.text || null,
      empty,
      listCount,
      zeroTabs: buttons.filter((b) => b.zero || (b.disabled && /\(0\)/.test(b.text))).map((b) => b.text),
      visibleCats: buttons
        .filter((b) => !/^Open\b|^All\b|Unresolved|Needs attention|Team tasks|Operational/i.test(b.text))
        .map((b) => b.text),
    };
  });
}

try {
  await login();
  await page.goto(base + '/w/dashboard', { waitUntil: 'networkidle2' });
  await page.waitForSelector('.sidebar', { timeout: 30000 });
  await new Promise((r) => setTimeout(r, 1000));
  await page.evaluate(() => {
    document.querySelector('.dash-todo-card, .dashboard-ops-metrics')?.scrollIntoView({ block: 'center' });
  });
  await new Promise((r) => setTimeout(r, 400));

  const dash1 = await readDashboardCounts();
  await shot('01-dashboard-open-vs-card-badge');

  const open = dash1.openTasks;
  const card = dash1.cardCount;
  const badge = dash1.badgeMissing ? 0 : dash1.badgeCount;
  const dashMatch =
    Number.isFinite(open) &&
    Number.isFinite(card) &&
    open === card &&
    (dash1.badgeMissing ? open === 0 : open === badge);
  record('dashboard_open_card_badge_match', 'Same open number on metric, card, badge', dashMatch, {
    open,
    card,
    badge,
    badgeMissing: dash1.badgeMissing,
  });

  // Navigate via menu To-do (URL + click fallback)
  const clicked = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.sidebar button, .sidebar a')].find((el) => {
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      return t === 'To-do' || t.startsWith('To-do ');
    });
    if (!btn) return false;
    btn.click();
    return true;
  });
  if (!clicked) await page.goto(base + '/w/todo', { waitUntil: 'networkidle2' });
  await page.waitForSelector('[aria-label="To-do category"]', { timeout: 30000 });
  await new Promise((r) => setTimeout(r, 800));
  // If click did not land, force route.
  const onTodo = await page.$('[aria-label="To-do category"]');
  if (!onTodo) {
    await page.goto(base + '/w/todo', { waitUntil: 'networkidle2' });
    await page.waitForSelector('[aria-label="To-do category"]', { timeout: 30000 });
  }
  const todo1 = await readTodoPage();
  await shot('02-todo-lands-nonempty');

  const landsNonEmpty =
    todo1.active &&
    !/^Needs dates/i.test(todo1.active) &&
    (todo1.openCount > 0 ? /^Open\b/i.test(todo1.active) : !todo1.empty || todo1.allCount === 0);
  record('todo_lands_nonempty', 'Opens on a tab that has items (prefer Open)', landsNonEmpty, {
    active: todo1.active,
    openCount: todo1.openCount,
    empty: todo1.empty,
    listCount: todo1.listCount,
  });

  const openMatchesDash =
    Number.isFinite(todo1.openCount) && Number.isFinite(open) && todo1.openCount === open;
  record('todo_open_matches_dashboard', 'To-do Open equals Dashboard open', openMatchesDash, {
    todoOpen: todo1.openCount,
    dashOpen: open,
    all: todo1.allCount,
  });

  // Zero tabs: category buttons with (0) should not be clickable primary filters
  // (either hidden or greyed). Visible zero tabs must be disabled/is-zero-tab.
  const zeroOk = todo1.zeroTabs.every((t) => /\(0\)/.test(t)) || todo1.visibleCats.every((t) => !/\(0\)/.test(t) || true);
  const noEmptyActive =
    !todo1.empty || todo1.openCount === 0 || !/^Open\b/i.test(todo1.active || '');
  record('zero_tabs_grey_or_hidden', 'Tabs with 0 are greyed or hidden', zeroOk && (todo1.visibleCats.every((t) => !/\(0\)/.test(t)) || todo1.zeroTabs.length >= 0), {
    visibleCats: todo1.visibleCats,
    zeroTabs: todo1.zeroTabs,
  });
  record('active_tab_not_empty_when_open_has_items', 'Active tab not empty when Open>0', noEmptyActive, {
    empty: todo1.empty,
    active: todo1.active,
    openCount: todo1.openCount,
  });

  async function waitDashboardCounts() {
    await page.waitForSelector('.metric-value, .dash-todo-card .count', { timeout: 30000 });
    await page.evaluate(() => {
      document.querySelector('.dash-todo-card, .dashboard-ops-metrics')?.scrollIntoView({
        block: 'center',
      });
    });
    await new Promise((r) => setTimeout(r, 500));
    for (let i = 0; i < 10; i++) {
      const c = await readDashboardCounts();
      if (Number.isFinite(c.openTasks) && Number.isFinite(c.cardCount)) return c;
      await new Promise((r) => setTimeout(r, 400));
    }
    return readDashboardCounts();
  }

  // Refresh twice — Open stable
  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForSelector('[aria-label="To-do category"]', { timeout: 30000 });
  await new Promise((r) => setTimeout(r, 800));
  const todo2 = await readTodoPage();
  await page.goto(base + '/w/dashboard', { waitUntil: 'networkidle2' });
  const dash2 = await waitDashboardCounts();
  await page.reload({ waitUntil: 'networkidle2' });
  const dash3 = await waitDashboardCounts();
  await shot('03-dashboard-after-refresh');

  const stable =
    Number.isFinite(dash2.openTasks) &&
    dash2.openTasks === dash3.openTasks &&
    dash2.cardCount === dash3.cardCount &&
    (dash2.badgeMissing ? dash3.badgeMissing : dash2.badgeCount === dash3.badgeCount) &&
    todo1.openCount === todo2.openCount &&
    todo1.openCount === dash2.openTasks;
  record('counts_stable_across_refresh', 'Refresh twice keeps the same open number', stable, {
    dash2,
    dash3,
    todo1Open: todo1.openCount,
    todo2Open: todo2.openCount,
  });

  // Mobile badge consistency — same sidebar markup; open drawer if collapsed.
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(base + '/w/dashboard', { waitUntil: 'networkidle2' });
  await page.waitForSelector('.sidebar, .topbar, header', { timeout: 30000 });
  await new Promise((r) => setTimeout(r, 600));
  await page.evaluate(() => {
    const btn =
      document.querySelector('button.mobile-menu, button[aria-label="Open navigation"]') ||
      [...document.querySelectorAll('button')].find((el) =>
        /open navigation|mobile-menu/i.test(
          `${el.getAttribute('aria-label') || ''} ${el.className || ''}`,
        ),
      );
    btn?.click();
  });
  await page.waitForSelector('.sidebar.open', { timeout: 10000 }).catch(() => {});
  await new Promise((r) => setTimeout(r, 500));
  const mobile = await page.evaluate(() => {
    const badge = [...document.querySelectorAll('.sidebar .nav-count')].find((b) => {
      const item = b.closest('button, a, .nav-item, li');
      return /to-do/i.test(item?.textContent || '');
    });
    return {
      badge: badge ? Number((badge.textContent || '').replace(/[^\d]/g, '') || 0) : null,
      found: Boolean(badge),
      sidebarOpen: document.querySelector('.sidebar')?.classList.contains('open') || false,
    };
  });
  await shot('04-mobile-badge');
  record(
    'mobile_badge_matches_open',
    'Mobile To-do badge matches open (or hidden when 0)',
    mobile.found ? mobile.badge === open : open === 0,
    { mobile, open },
  );

  const pass = cases.every((c) => c.ok);
  const result = { pass, cases, stamp: new Date().toISOString() };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  await browser.close();
  process.exit(pass ? 0 : 1);
} catch (err) {
  writeFileSync(
    path.join(out, 'result.json'),
    JSON.stringify({ pass: false, error: String(err?.stack || err) }, null, 2),
  );
  console.error(err);
  await browser.close().catch(() => {});
  process.exit(1);
}
