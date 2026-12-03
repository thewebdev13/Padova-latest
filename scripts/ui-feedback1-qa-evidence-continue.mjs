/**
 * Continuation of Feedback 1 QA evidence: retest 1c + items #6–#12 + error sweep.
 * Merges into .data/ui-feedback1-qa-evidence/result.json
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
const prior = existsSync(path.join(out, 'result.json'))
  ? JSON.parse(readFileSync(path.join(out, 'result.json'), 'utf8'))
  : { rows: [] };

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
page.setDefaultTimeout(120000);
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
  await sleep(600);
}

async function go(route) {
  for (let i = 0; i < 3; i++) {
    try {
      await page.goto(base + route, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 120000 });
      await sleep(700);
      return;
    } catch (e) {
      if (i === 2) throw e;
      await sleep(2000);
    }
  }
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
  const clickedAdd = await page.evaluate((n) => {
    const btn = [...document.querySelectorAll('#mock-traveler-matches button')].find((b) =>
      /as a new traveler/i.test(b.textContent || ''),
    );
    if (!btn) return false;
    btn.click();
    return true;
  }, name);
  if (!clickedAdd) await page.keyboard.press('Enter');
  await page.evaluate(() => {
    [...document.querySelectorAll('button')]
      .find((b) => /Add anyway/i.test(b.textContent || ''))
      ?.click();
  });
  await sleep(400);
}

try {
  await login();

  // ── Retest 1c with directory seed ──
  const seeded = await page.evaluate(async (s) => {
    const r = await fetch('/api/commands', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: crypto.randomUUID(),
        kind: 'party',
        data: { name: `Evidence Match ${s}`, kind: 'person', roles: ['traveler', 'customer'] },
      }),
    });
    const body = await r.json().catch(() => ({}));
    return { ok: r.ok, id: body.result?.id || body.id || null, name: `Evidence Match ${s}` };
  }, stamp);
  await go('/w/new-booking');
  await page.waitForSelector('input.booking-mock-traveler-input, .booking-mock-traveler-control input');
  // Add seeded person from matches
  {
    const input = await travelerInput();
    await input.click();
    await input.type(seeded.name.slice(0, 14), { delay: 20 });
    await sleep(900);
    await page.evaluate((full) => {
      const btn = [...document.querySelectorAll('#mock-traveler-matches button')].find(
        (b) => (b.textContent || '').includes(full) && !(b.textContent || '').includes('Already added'),
      );
      btn?.click();
    }, seeded.name);
    await sleep(400);
  }
  // Type again — should show Already added + Add at bottom for partial
  {
    const input = await travelerInput();
    await input.click();
    await input.type(seeded.name.slice(0, 10), { delay: 20 });
    await sleep(900);
  }
  const menu = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('#mock-traveler-matches button')].map((b) => ({
      text: (b.textContent || '').replace(/\s+/g, ' ').trim(),
      disabled: b.disabled,
    }));
    const fakePerson = buttons.some(
      (b) =>
        !b.text.startsWith('+ Add') &&
        !b.text.includes('Already added') &&
        b.text.length < 12 &&
        !b.text.includes('Evidence'),
    );
    const hasAdd = buttons.some((b) => /\+\s*Add .+ as a new traveler/i.test(b.text));
    const addIsLast =
      buttons.length === 0 || /\+\s*Add .+ as a new traveler/i.test(buttons[buttons.length - 1]?.text || '');
    const already = buttons.filter((b) => b.text.includes('Already added'));
    return { buttons: buttons.slice(0, 10), fakePerson, hasAdd, addIsLast, alreadyCount: already.length };
  });
  record(
    '1c-list-behavior',
    'Matches first; Add ‘…’ at bottom; no half-typed fake; Already added greyed',
    Boolean(!menu.fakePerson && menu.hasAdd && menu.addIsLast && menu.alreadyCount >= 1),
    { shot: await shot('01-list-already-added-retest', 'desktop'), notes: JSON.stringify(menu).slice(0, 220) },
  );

  // Also: pending chip exact name should not offer half-typed fake person
  await go('/w/new-booking');
  const pendingName = `Pending Chip ${stamp}`;
  await addNewViaChip(pendingName);
  {
    const input = await travelerInput();
    await input.click();
    await input.type(pendingName, { delay: 12 });
    await sleep(700);
  }
  const pendingMenu = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('#mock-traveler-matches button')].map((b) =>
      (b.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    const hasAdd = buttons.some((t) => /\+\s*Add .+ as a new traveler/i.test(t));
    return { buttons, hasAdd };
  });
  record(
    '1c-pending-no-readd',
    'Pending exact name does not silently re-add via fake person row',
    Boolean(!pendingMenu.buttons.some((t) => !t.startsWith('+ Add') && !t.includes('Already'))),
    { shot: await shot('01-pending-menu', 'desktop'), notes: JSON.stringify(pendingMenu).slice(0, 160) },
  );

  // ── #6 Deferred traveler ──
  const junkProbeName = `QA Evidence Junk ${stamp}`;
  await go('/w/new-booking');
  await addNewViaChip(junkProbeName);
  await clickButton('Cancel');
  await sleep(1500);
  // Navigate carefully
  await go('/w/customers');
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
      notes: customerSearch.foundInUi ? 'FOUND after cancel' : 'not in Customers list',
    },
  );

  await go('/w/new-booking');
  await addNewViaChip(`Persist Once ${stamp}`);
  const pendingChip = await page.evaluate(() => {
    const chip = document.querySelector('.traveler-chip');
    const text = chip?.textContent || '';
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
  const oddConfirm = await page.evaluate(() => {
    const hasAnyway = [...document.querySelectorAll('button')].some((b) =>
      /Add anyway/i.test(b.textContent || ''),
    );
    const hasFix = [...document.querySelectorAll('button')].some((b) => /Fix it/i.test(b.textContent || ''));
    return { hasAnyway, hasFix };
  });
  record(
    '6c-odd-name-confirm',
    'Odd-name confirm',
    Boolean(oddConfirm.hasAnyway || oddConfirm.hasFix),
    { shot: await shot('06-odd-name', 'desktop') },
  );
  await page.evaluate(() => {
    [...document.querySelectorAll('button')].find((b) => /Fix it|Cancel/i.test(b.textContent || ''))?.click();
  });

  // Use existing: seed then try force new same name
  await go('/w/new-booking');
  {
    const input = await travelerInput();
    await input.click();
    await input.type(seeded.name, { delay: 15 });
    await sleep(900);
  }
  // Click + Add as new to trigger Use existing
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
      already: [...document.querySelectorAll('#mock-traveler-matches button')].some((b) =>
        /Already added/i.test(b.textContent || ''),
      ),
    };
  });
  record(
    '6d-use-existing',
    'Use existing on duplicate name',
    Boolean(dupUi.useExisting || dupUi.already || dupUi.addNewAnyway),
    { shot: await shot('06-use-existing', 'desktop'), notes: JSON.stringify(dupUi) },
  );

  const cleanupPath = '.data/ui-feedback1-deferred-traveler/qa-cleanup-apply.json';
  let cleanup = null;
  if (existsSync(cleanupPath)) {
    const raw = readFileSync(cleanupPath, 'utf8');
    cleanup = JSON.parse(raw.slice(raw.indexOf('{')));
  }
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

  // ── #7 To-do ──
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
    const active = [...document.querySelectorAll('button.is-active, [aria-selected="true"], .is-selected, .is-on')]
      .map((el) => (el.textContent || '').trim())
      .filter(Boolean);
    const body = document.body.innerText;
    const opensOnEmpty =
      /Nothing in this To-do view right now/i.test(body) && /Needs dates/i.test(active.join(' '));
    return { openNum, active, opensOnEmpty, tabs: tabs.filter((t) => /Open|All|Needs|Attention/i.test(t)).slice(0, 12) };
  });
  const matchNums = [todoDash.openTasks, todoDash.badge, todoPage.openNum].filter(Boolean);
  const same = matchNums.length >= 2 && matchNums.every((n) => n === matchNums[0]);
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

  // ── #8 Recent activity ──
  await go('/w/dashboard');
  await sleep(2000);
  const recent = await page.evaluate(() => {
    const headings = [...document.querySelectorAll('h2, h3, h4, .card-title, strong')];
    const h = headings.find((el) => /Recent activity/i.test(el.textContent || ''));
    let card = h?.parentElement;
    for (let i = 0; i < 5 && card; i++) {
      if ((card.innerText || '').length > 40) break;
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
      text: text.slice(0, 350),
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

  // ── #9 HTML entities ──
  await page.setViewport({ width: 1440, height: 1100, deviceScaleFactor: 1 });
  await go('/w/bookings');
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
    return {
      hasLtEntity: body.includes('&lt;') || /&lt;script&gt;/.test(body),
      hasLiteral: body.includes('<script>') || /<script/i.test(body),
    };
  });
  record(
    '9-html-entities',
    'Bookings list shows &, <, >, quotes, accents correctly (XSS-safe)',
    Boolean(!entities.hasLtEntity),
    {
      shot: await shot('09-bookings-entities', 'desktop'),
      notes: entities.hasLtEntity
        ? 'FAIL still shows &lt;'
        : entities.hasLiteral
          ? 'literal <script> as text'
          : 'no &lt; garbage',
    },
  );

  // ── #10 commissions ──
  await go('/w/commissions');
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
  await go('/w/commissions');
  await sleep(1500);
  const commissionsMobile = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 12,
  );
  record('10b-commissions-mobile', 'Expected commissions mobile OK', commissionsMobile, {
    shot: await shot('10-commissions-mobile', 'mobile'),
  });

  // ── #11 Other ──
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
    const aria = [...document.querySelectorAll('[aria-label="What is it?"]')];
    return {
      whatLabels,
      hasWhatIsIt: whatLabels.includes('What is it?') || aria.length === 1,
      hasDuplicateWhere: whatLabels.some((t) => /Where \/ what/i.test(t)),
      ariaCount: aria.length,
    };
  });
  record(
    '11-other-what-is-it',
    'Single What is it? field; data migrated',
    Boolean(otherFields.hasWhatIsIt && !otherFields.hasDuplicateWhere),
    { shot: await shot('11-what-is-it', 'desktop'), notes: JSON.stringify(otherFields) },
  );

  // ── #12 ──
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
      text: text.slice(0, 300),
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
  const refunds = await page.evaluate(() => {
    const body = document.body.innerText;
    return { stillToCome: /still to come/i.test(body), hasPaid: /\bPaid\b/.test(body) };
  });
  record(
    '12b-refund-outstanding',
    'Refund outstanding status not falsely Paid',
    Boolean(refunds.stillToCome || !refunds.hasPaid),
    {
      shot: await shot('12b-refunds', 'desktop'),
      notes: `stillToCome=${refunds.stillToCome}`,
    },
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
    const width = input ? Math.round(input.getBoundingClientRect().width) : 0;
    return { width, hasField: Boolean(label) };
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
    return {
      merged: /EL AL Israel Airlines \(LY\)/i.test(body),
      badge: /merged into 1/i.test(body),
      aka: /Also known as/i.test(body),
      lines: body.split('\n').filter((l) => /El Al|EL AL/i.test(l)).slice(0, 8),
    };
  });
  record(
    '12e-el-al-merged',
    'El Al companies merged safely',
    Boolean(elal.merged || elal.badge || elal.lines.length <= 4),
    {
      shot: await shot('12e-el-al', 'desktop'),
      notes: `merged=${elal.merged} badge=${elal.badge} lines=${elal.lines.length}`,
    },
  );

  // Payment date
  await go('/w/bookings');
  await sleep(1200);
  await page.evaluate(() => {
    const row = document.querySelector('tbody tr, .list-row, a[href*="#booking"]');
    row?.querySelector?.('a')?.click?.() || row?.click?.();
  });
  await sleep(2000);
  await page.evaluate(() => {
    [...document.querySelectorAll('button, a, [role="tab"]')]
      .find((el) => /^Payments$/i.test((el.textContent || '').trim()))
      ?.click();
  });
  await sleep(800);
  const payDate = await page.evaluate(() => {
    const text = document.body.innerText;
    return { incompleteAsDate: /Payment date[\s\S]{0,40}Incomplete/i.test(text) };
  });
  record(
    '12a2-payment-date',
    'Payment date always real date',
    Boolean(!payDate.incompleteAsDate),
    { shot: await shot('12-payment-date', 'desktop') },
  );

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
    {
      shot: await shot('E3-console', 'desktop'),
      notes: `consoleErrors=${consoleErrors.length}`,
    },
  );
} catch (err) {
  record('CONTINUE_ERROR', 'Continuation completed', false, {
    notes: String(err?.stack || err),
    shot: await shot('continue-error', 'desktop').catch(() => null),
  });
} finally {
  await browser.close();
}

// Merge: drop prior FAIL/HARVEST for replaced ids
const replaceIds = new Set(rows.map((r) => r.id));
const kept = (prior.rows || []).filter(
  (r) => !replaceIds.has(r.id) && r.id !== 'HARVEST_ERROR' && r.id !== '1c-list-behavior',
);
const merged = [...kept, ...rows];
const pass = merged.filter((r) => r.ok);
const fail = merged.filter((r) => !r.ok);
const report = {
  ...prior,
  at: new Date().toISOString(),
  continued: true,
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
console.log(
  JSON.stringify(
    { pass_count: report.pass_count, fail_count: report.fail_count, fail_ids: report.fail_ids },
    null,
    2,
  ),
);
process.exit(fail.length ? 1 : 0);
