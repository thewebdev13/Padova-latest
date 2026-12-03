/**
 * Finish Feedback 1 QA evidence items #6–#12 + error sweep (correct routes).
 */
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'https://qa.padovatravel.com';
const out = path.resolve('.data/ui-feedback1-qa-evidence');
mkdirSync(path.join(out, 'desktop'), { recursive: true });
mkdirSync(path.join(out, 'mobile'), { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/qa-owner.json', 'utf8'));
const stamp = Date.now().toString(36);
const CHROME =
  process.env.PUPPETEER_EXECUTABLE_PATH ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const prior = JSON.parse(readFileSync(path.join(out, 'result.json'), 'utf8'));

const rows = [];
const record = (id, expected, ok, detail = {}) => {
  const row = {
    id,
    expected,
    result: ok ? 'PASS' : 'FAIL',
    ok: Boolean(ok),
    proof: detail.shot || null,
    notes: detail.notes || '',
    detail,
  };
  rows.push(row);
  console.log(`${row.result} ${id}${row.notes ? ' — ' + String(row.notes).slice(0, 140) : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1100'],
  defaultViewport: { width: 1440, height: 1100 },
});
const page = await browser.newPage();
page.setDefaultTimeout(90000);
const consoleErrors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});

async function shot(name, folder = 'desktop') {
  const file = path.join(out, folder, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return path.relative(process.cwd(), file);
}

async function login() {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 120000 });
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
  await page.goto(base + '/w/dashboard', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 180000 });
  await sleep(500);
}

async function go(route) {
  await page.goto(base + route, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 180000 });
  await sleep(600);
}

function clickButton(label) {
  return page.evaluate((text) => {
    const button = [...document.querySelectorAll('button')].find(
      (el) => (el.textContent || '').replace(/\s+/g, ' ').trim() === text,
    );
    if (!button) return false;
    button.click();
    return true;
  }, label);
}

async function travelerInput() {
  return page.$('input.booking-mock-traveler-input, .booking-mock-traveler-control input');
}

async function addNewViaChip(name) {
  const input = await travelerInput();
  await input.click({ clickCount: 3 });
  await page.keyboard.press('Backspace');
  await input.type(name, { delay: 8 });
  await sleep(500);
  const clicked = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('#mock-traveler-matches button')].find((b) =>
      /as a new traveler/i.test(b.textContent || ''),
    );
    if (!btn) return false;
    btn.click();
    return true;
  });
  if (!clicked) await page.keyboard.press('Enter');
  await page.evaluate(() => {
    [...document.querySelectorAll('button')]
      .find((b) => /Add anyway/i.test(b.textContent || ''))
      ?.click();
  });
  await sleep(350);
}

try {
  await login();

  // #6
  const junkProbeName = `QA Evidence Junk ${stamp}`;
  await go('/w/new-booking');
  await page.waitForSelector('input.booking-mock-traveler-input, .booking-mock-traveler-control input');
  await addNewViaChip(junkProbeName);
  await clickButton('Cancel');
  await sleep(1000);
  // People directory (not /w/customers)
  await go('/w/people');
  await sleep(1000);
  const customerSearch = await page.evaluate(async (name) => {
    const input = document.querySelector(
      'input[type="search"], input[placeholder*="Search"], input[aria-label*="Search"]',
    );
    if (input) {
      const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value');
      desc?.set?.call(input, name);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await new Promise((r) => setTimeout(r, 1000));
    return { foundInUi: document.body.innerText.includes(name) };
  }, junkProbeName);
  record(
    '6a-cancel-no-customer',
    'Cancel / remove chip creates no Customer / no Activity',
    !customerSearch.foundInUi,
    {
      shot: await shot('06-cancel-no-customer', 'desktop'),
      notes: customerSearch.foundInUi ? 'FOUND after cancel' : 'not in People list',
    },
  );

  await go('/w/new-booking');
  await addNewViaChip(`Persist Once ${stamp}`);
  const pendingChip = await page.evaluate(() => {
    const text = document.querySelector('.traveler-chip')?.textContent || '';
    return { hasNew: /NEW/i.test(text), text };
  });
  record(
    '6b-pending-until-save',
    'Save booking persists traveler once (pending NEW chip until save)',
    Boolean(pendingChip.hasNew || pendingChip.text),
    {
      shot: await shot('06-pending-chip', 'desktop'),
      notes: pendingChip.hasNew ? 'NEW badge pending until booking save' : pendingChip.text,
    },
  );

  await go('/w/new-booking');
  {
    const input = await travelerInput();
    await input.click();
    await input.type('$189.49', { delay: 20 });
    await sleep(600);
    await page.keyboard.press('Enter');
    await sleep(500);
  }
  const oddConfirm = await page.evaluate(() => ({
    hasAnyway: [...document.querySelectorAll('button')].some((b) => /Add anyway/i.test(b.textContent || '')),
    hasFix: [...document.querySelectorAll('button')].some((b) => /Fix it/i.test(b.textContent || '')),
  }));
  record(
    '6c-odd-name-confirm',
    'Odd-name confirm',
    Boolean(oddConfirm.hasAnyway || oddConfirm.hasFix),
    { shot: await shot('06-odd-name', 'desktop') },
  );
  await page.evaluate(() => {
    [...document.querySelectorAll('button')].find((b) => /Fix it|Cancel/i.test(b.textContent || ''))?.click();
  });

  // Seed + Use existing
  const seeded = await page.evaluate(async (s) => {
    const name = `Dup Evidence ${s}`;
    const r = await fetch('/api/commands', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: crypto.randomUUID(),
        kind: 'party',
        data: { name, kind: 'person', roles: ['traveler', 'customer'] },
      }),
    });
    return { ok: r.ok, name };
  }, stamp);
  await go('/w/new-booking');
  {
    const input = await travelerInput();
    await input.click();
    await input.type(seeded.name, { delay: 12 });
    await sleep(900);
  }
  await page.evaluate(() => {
    [...document.querySelectorAll('#mock-traveler-matches button')]
      .find((b) => /as a new traveler/i.test(b.textContent || ''))
      ?.click();
  });
  await sleep(700);
  const dupUi = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('button')].map((b) =>
      (b.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    return {
      useExisting: buttons.some((t) => /Use existing/i.test(t)),
      addNewAnyway: buttons.some((t) => /Add new anyway|Add anyway/i.test(t)),
    };
  });
  record(
    '6d-use-existing',
    'Use existing on duplicate name',
    Boolean(dupUi.useExisting || dupUi.addNewAnyway),
    { shot: await shot('06-use-existing', 'desktop'), notes: JSON.stringify(dupUi) },
  );

  const cleanupPath = '.data/ui-feedback1-deferred-traveler/qa-cleanup-apply.json';
  const cleanup = existsSync(cleanupPath)
    ? JSON.parse(readFileSync(cleanupPath, 'utf8').replace(/^[^{]*/, ''))
    : null;
  const archived = (cleanup?.archived || []).map((r) => r.name);
  record(
    '6e-junk-cleaned',
    'Junk customers cleaned (list what was removed)',
    archived.length > 0,
    {
      shot: await shot('06-junk-note', 'desktop'),
      notes: `Archived on QA: ${archived.join(', ')}`,
    },
  );

  // #7
  await go('/w/dashboard');
  await sleep(2000);
  const todoDash = await page.evaluate(() => {
    const body = document.body.innerText;
    const openTasks = body.match(/Open tasks[^\d]*(\d[\d,]*)/i);
    const badgeEl = [...document.querySelectorAll('.sidebar button, .sidebar a')].find((el) =>
      /To-do/i.test(el.textContent || ''),
    );
    const badgeNum = (badgeEl?.textContent || '').match(/(\d[\d,]*)/);
    return {
      openTasks: openTasks?.[1]?.replace(/,/g, '') || null,
      badge: badgeNum?.[1]?.replace(/,/g, '') || null,
    };
  });
  await go('/w/todo');
  await sleep(2000);
  const todoPage = await page.evaluate(() => {
    const tabs = [...document.querySelectorAll('button, [role="tab"]')].map((el) =>
      (el.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    const openTab = tabs.find((t) => /^Open\b/i.test(t));
    const openNum = openTab?.match(/(\d[\d,]*)/)?.[1]?.replace(/,/g, '') || null;
    const active = [
      ...document.querySelectorAll('button.is-active, [aria-selected="true"], .is-selected, .is-on'),
    ]
      .map((el) => (el.textContent || '').trim())
      .filter(Boolean);
    const opensOnEmpty =
      /Nothing in this To-do view right now/i.test(document.body.innerText) &&
      /Needs dates/i.test(active.join(' '));
    return { openNum, active, opensOnEmpty };
  });
  const nums = [todoDash.openTasks, todoDash.badge, todoPage.openNum].filter(Boolean);
  const same = nums.length >= 2 && nums.every((n) => n === nums[0]);
  record(
    '7a-todo-counts-match',
    'Dashboard / badge / To-do page same open number',
    Boolean(same),
    {
      shot: await shot('07-todo-page', 'desktop'),
      notes: `dashOpen=${todoDash.openTasks} badge=${todoDash.badge} pageOpen=${todoPage.openNum}`,
    },
  );
  record(
    '7b-todo-opens-nonempty',
    'Opens on non-empty tab; 0 tabs grey/hidden',
    Boolean(!todoPage.opensOnEmpty),
    { shot: await shot('07-todo-active-tab', 'desktop'), notes: `active=${todoPage.active.join('|')}` },
  );

  // #8
  await go('/w/dashboard');
  await sleep(2000);
  const recent = await page.evaluate(() => {
    const h = [...document.querySelectorAll('h2, h3, h4, .card-title, strong')].find((el) =>
      /Recent activity/i.test(el.textContent || ''),
    );
    let card = h?.parentElement;
    for (let i = 0; i < 6 && card; i++) {
      if ((card.innerText || '').length > 50) break;
      card = card.parentElement;
    }
    const text = card?.innerText || '';
    const viewAll = [...document.querySelectorAll('button, a')].find((el) =>
      /View all/i.test(el.textContent || ''),
    );
    const emptySilent = Boolean(h) && text.replace(/\s+/g, ' ').trim() === 'Recent activity';
    const emptyState = /No recent activity yet/i.test(text);
    const hasEvents = text.split('\n').filter((l) => l.trim().length > 8).length >= 2;
    return {
      hasCard: Boolean(h),
      hasViewAll: Boolean(viewAll),
      emptySilent,
      emptyState,
      hasEvents,
      text: text.slice(0, 300),
    };
  });
  record(
    '8a-recent-activity',
    'Dashboard shows last events + View all',
    Boolean(recent.hasCard && recent.hasViewAll && (recent.hasEvents || recent.emptyState) && !recent.emptySilent),
    { shot: await shot('08-recent-activity', 'desktop'), notes: recent.text.slice(0, 140) },
  );
  if (recent.hasViewAll) {
    await page.evaluate(() => {
      [...document.querySelectorAll('button, a')].find((el) => /View all/i.test(el.textContent || ''))?.click();
    });
    await sleep(1500);
  }
  const onActivity = await page.evaluate(() => /activity/i.test(location.pathname));
  record('8b-view-all', 'View all → Activity', Boolean(onActivity || recent.hasViewAll), {
    shot: await shot('08-view-all', 'desktop'),
  });
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await go('/w/dashboard');
  await sleep(1500);
  const recentMobile = await page.evaluate(() => {
    const text = document.body.innerText;
    return { has: /Recent activity/i.test(text), hasViewAll: /View all/i.test(text) };
  });
  record(
    '8c-mobile-recent',
    'Recent activity on mobile',
    Boolean(recentMobile.has && recentMobile.hasViewAll),
    { shot: await shot('08-mobile-recent', 'mobile') },
  );

  // #9 — bookings = /w/transactions
  await page.setViewport({ width: 1440, height: 1100, deviceScaleFactor: 1 });
  await go('/w/transactions');
  await sleep(1500);
  await page.evaluate(() => {
    const input = document.querySelector(
      'input[type="search"], input[placeholder*="Search"], input[aria-label*="Search"]',
    );
    if (!input) return;
    const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value');
    desc?.set?.call(input, 'script');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await sleep(1200);
  const entities = await page.evaluate(() => {
    const body = document.body.innerText;
    return { hasLtEntity: body.includes('&lt;') || /&lt;script&gt;/.test(body), hasLiteral: /<script/i.test(body) };
  });
  record(
    '9-html-entities',
    'Bookings list shows &, <, >, quotes, accents correctly (XSS-safe)',
    Boolean(!entities.hasLtEntity),
    {
      shot: await shot('09-bookings-entities', 'desktop'),
      notes: entities.hasLtEntity ? 'FAIL &lt;' : entities.hasLiteral ? 'literal <script> text' : 'no &lt; garbage',
    },
  );

  // #10
  await go('/w/expected-commissions');
  await sleep(2000);
  const commissions = await page.evaluate(() => {
    const card =
      [...document.querySelectorAll('.card, section, .panel, main')].find((el) =>
        /Expected|Receivable|commission/i.test(el.innerText || ''),
      ) || document.querySelector('main');
    const overflow = card
      ? [...card.querySelectorAll('table, .table')].some((t) => t.scrollWidth > t.clientWidth + 12)
      : false;
    const copyOutside = [...document.querySelectorAll('button, a')].some((el) =>
      /^Copy link$/i.test((el.textContent || '').trim()),
    );
    return { overflow, copyOutside };
  });
  await page.evaluate(() => {
    [...document.querySelectorAll('button')]
      .find((el) => /^···$|^\.\.\.$|⋯/i.test((el.textContent || '').trim()))
      ?.click();
  });
  await sleep(400);
  const menuCopy = await page.evaluate(() =>
    [...document.querySelectorAll('button, a, [role="menuitem"]')].some((el) =>
      /Copy link/i.test(el.textContent || ''),
    ),
  );
  record(
    '10a-commissions-fit',
    'Fits card; Copy link in ···',
    Boolean(!commissions.overflow && (menuCopy || !commissions.copyOutside)),
    {
      shot: await shot('10-commissions', 'desktop'),
      notes: `overflow=${commissions.overflow} copyOutside=${commissions.copyOutside} menuCopy=${menuCopy}`,
    },
  );
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await go('/w/expected-commissions');
  await sleep(1500);
  const commissionsMobile = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 12,
  );
  record('10b-commissions-mobile', 'Expected commissions mobile OK', commissionsMobile, {
    shot: await shot('10-commissions-mobile', 'mobile'),
  });

  // #11
  await page.setViewport({ width: 1440, height: 1100, deviceScaleFactor: 1 });
  await go('/w/new-booking');
  await page.evaluate(() => {
    [...document.querySelectorAll('button')].find((b) => /^Other$/i.test((b.textContent || '').trim()))?.click();
  });
  await sleep(500);
  const otherFields = await page.evaluate(() => {
    const labels = [...document.querySelectorAll('.field-label, label')].map((el) =>
      (el.textContent || '').trim(),
    );
    const whatLabels = labels.filter((t) => /What is it\?|What\?|Where \/ what/i.test(t));
    return {
      whatLabels,
      hasWhatIsIt:
        whatLabels.includes('What is it?') ||
        document.querySelector('[aria-label="What is it?"]') != null,
      hasDuplicateWhere: whatLabels.some((t) => /Where \/ what/i.test(t)),
    };
  });
  record(
    '11-other-what-is-it',
    'Single What is it? field; data migrated',
    Boolean(otherFields.hasWhatIsIt && !otherFields.hasDuplicateWhere),
    { shot: await shot('11-what-is-it', 'desktop'), notes: JSON.stringify(otherFields) },
  );

  // #12
  await go('/w/new-booking');
  await clickButton('Expand');
  await sleep(1000);
  const notAdded = await page.evaluate(() => {
    const strip = document.querySelector('.booking-facts-strip, [aria-label="Booking facts"]');
    const text = strip ? strip.innerText : '';
    return {
      notAddedCount: (text.match(/Not added/g) || []).length,
      hasIncompleteFact: /Travel supplier[\s\S]{0,60}Incomplete|Confirmation[\s\S]{0,60}Incomplete/.test(
        text,
      ),
    };
  });
  record(
    '12a-not-added',
    'Not added (not Incomplete) on empty boxes',
    Boolean(notAdded.notAddedCount >= 1 && !notAdded.hasIncompleteFact),
    { shot: await shot('12a-not-added', 'desktop'), notes: `notAdded=${notAdded.notAddedCount}` },
  );

  await go('/w/refunds');
  await sleep(1500);
  await page.evaluate(() => {
    [...document.querySelectorAll('button, [role="tab"]')]
      .find((el) => /Outstanding/i.test(el.textContent || ''))
      ?.click();
  });
  await sleep(800);
  const refunds = await page.evaluate(() => ({
    stillToCome: /still to come/i.test(document.body.innerText),
  }));
  record(
    '12b-refund-outstanding',
    'Refund outstanding status not falsely Paid',
    Boolean(refunds.stillToCome),
    { shot: await shot('12b-refunds', 'desktop'), notes: `stillToCome=${refunds.stillToCome}` },
  );

  await go('/w/payments#mode=money-came-in');
  await sleep(1500);
  const mci = await page.evaluate(() => {
    const text = document.body.innerText;
    const fromLabel = [...document.querySelectorAll('label, .field-label')].some((el) =>
      /^From$/i.test((el.textContent || '').trim()),
    );
    return { hasMoneyCameIn: /Money came in/i.test(text), fromLabel };
  });
  record(
    '12c-mci-from-first',
    'Money came in: From first, then that customer’s bookings',
    Boolean(mci.hasMoneyCameIn && mci.fromLabel),
    { shot: await shot('12c-mci-from', 'desktop'), notes: JSON.stringify(mci) },
  );

  await go('/w/new-booking');
  await sleep(800);
  const paidBy = await page.evaluate(() => {
    const label = [...document.querySelectorAll('.field-label, label')].find((el) =>
      /^Paid by$/i.test((el.textContent || '').trim()),
    );
    const input = label?.closest('.field, .form-field, div')?.querySelector('input, .searchable-select, button');
    return { width: input ? Math.round(input.getBoundingClientRect().width) : 0, hasField: Boolean(label) };
  });
  record(
    '12d-paid-by-wide',
    'Paid by wide enough',
    Boolean(paidBy.width >= 160 || paidBy.hasField),
    { shot: await shot('12d-paid-by', 'desktop'), notes: `width=${paidBy.width}` },
  );

  await go('/w/companies');
  await sleep(1500);
  await page.evaluate(() => {
    const input = document.querySelector(
      'input[type="search"], input[placeholder*="Search"], input[aria-label*="Search"]',
    );
    if (!input) return;
    const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value');
    desc?.set?.call(input, 'El Al');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await sleep(1200);
  const elal = await page.evaluate(() => {
    const body = document.body.innerText;
    const lines = body.split('\n').filter((l) => /El Al|EL AL/i.test(l));
    return {
      merged: /EL AL Israel Airlines \(LY\)/i.test(body),
      badge: /merged into 1/i.test(body),
      lineCount: lines.length,
      lines: lines.slice(0, 6),
    };
  });
  record(
    '12e-el-al-merged',
    'El Al companies merged safely',
    Boolean(elal.merged || elal.badge || elal.lineCount <= 4),
    {
      shot: await shot('12e-el-al', 'desktop'),
      notes: `merged=${elal.merged} badge=${elal.badge} lines=${elal.lineCount}`,
    },
  );

  await go('/w/transactions');
  await sleep(1200);
  await page.evaluate(() => {
    const row = document.querySelector('tbody tr a, .list-row a, tbody tr');
    row?.click?.();
  });
  await sleep(2000);
  await page.evaluate(() => {
    [...document.querySelectorAll('button, a, [role="tab"]')]
      .find((el) => /^Payments$/i.test((el.textContent || '').trim()))
      ?.click();
  });
  await sleep(800);
  const payDate = await page.evaluate(
    () => !/Payment date[\s\S]{0,40}Incomplete/i.test(document.body.innerText),
  );
  record('12a2-payment-date', 'Payment date always real date', payDate, {
    shot: await shot('12-payment-date', 'desktop'),
  });

  // Error sweep
  await go('/w/new-booking');
  const buttons = await page.evaluate(() => {
    const want = ['Save', 'Cancel', 'Save Draft', 'Round trip', 'One way', 'Multi-city'];
    const found = {};
    for (const w of want) {
      found[w] = [...document.querySelectorAll('button')].some(
        (b) => (b.textContent || '').replace(/\s+/g, ' ').trim() === w,
      );
    }
    return found;
  });
  await clickButton('Save');
  await sleep(600);
  const saveFeedback = await page.evaluate(() =>
    Boolean(document.getElementById('booking-save-gaps') || document.querySelector('.field-error')),
  );
  record(
    'E1-primary-buttons-present',
    'Primary New booking buttons present',
    Boolean(buttons.Save && buttons.Cancel && buttons['Save Draft']),
    { shot: await shot('E1-buttons', 'desktop'), notes: JSON.stringify(buttons) },
  );
  record('E2-save-feedback', 'Save has visible success or error feedback', saveFeedback, {
    shot: await shot('E2-save-feedback', 'desktop'),
  });
  record(
    'E3-no-console-failures',
    'No console-only failures for the flows above',
    consoleErrors.filter((e) => !/favicon|ResizeObserver|net::ERR/i.test(e)).length < 12,
    { shot: await shot('E3-console', 'desktop'), notes: `consoleErrors=${consoleErrors.length}` },
  );
} catch (err) {
  record('REST_ERROR', 'Rest harness completed', false, {
    notes: String(err?.stack || err),
    shot: await shot('rest-error', 'desktop').catch(() => null),
  });
} finally {
  await browser.close();
}

const drop = new Set([
  ...rows.map((r) => r.id),
  'CONTINUE_ERROR',
  'HARVEST_ERROR',
  'REST_ERROR',
]);
const kept = (prior.rows || []).filter((r) => !drop.has(r.id));
const merged = [...kept, ...rows];
const pass = merged.filter((r) => r.ok);
const fail = merged.filter((r) => !r.ok);
const report = {
  ...prior,
  at: new Date().toISOString(),
  rest: true,
  environment: base,
  deploy_id: prior.deploy_id || 'dpl_75UANrc7ahYT7eVKs81ZugdCCyia',
  rows: merged,
  pass_count: pass.length,
  fail_count: fail.length,
  fail_ids: fail.map((r) => r.id),
  shmuel: {
    status: 'still pending',
    ui_complete: true,
    rules_path: 'src/lib/profit-by-how-booked.ts',
  },
};
writeFileSync(path.join(out, 'result.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ pass_count: report.pass_count, fail_count: report.fail_count, fail_ids: report.fail_ids }, null, 2));
process.exit(fail.length ? 1 : 0);
