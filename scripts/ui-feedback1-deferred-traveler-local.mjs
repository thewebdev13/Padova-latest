/**
 * Feedback #6 — deferred traveler save + odd-name / use-existing (local).
 * Artifacts: .data/ui-feedback1-deferred-traveler/
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-feedback1-deferred-traveler');
mkdirSync(out, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));
const stamp = Date.now().toString(36);
const uniqueName = `Defer Chip ${stamp}`;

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
  await new Promise((r) => setTimeout(r, 600));
}

async function goNewBooking() {
  await page.goto(base + '/w/new-booking', { waitUntil: 'networkidle2' });
  await page.waitForSelector('input.booking-mock-traveler-input', { timeout: 30000 });
  await new Promise((r) => setTimeout(r, 400));
}

async function travelerState() {
  return page.evaluate(() => {
    const control = document.querySelector('.booking-mock-traveler-control');
    const chips = [...(control?.querySelectorAll('.traveler-chip') || [])].map((c) => ({
      text: (c.textContent || '').replace(/\s*×\s*$/, '').trim(),
      hasNew: Boolean(c.querySelector('.traveler-chip-new-badge')),
    }));
    return {
      chips,
      hint: document.querySelector('.booking-mock-traveler-deferred-hint')?.textContent?.trim() || '',
      odd: document.querySelector('.booking-traveler-name-prompt.is-odd')?.textContent?.trim() || '',
      dup: document.querySelector('.booking-traveler-name-prompt.is-duplicate')?.textContent?.trim() || '',
      input: document.querySelector('input.booking-mock-traveler-input')?.value || '',
    };
  });
}

async function directoryHasName(name) {
  // Prefer API-backed directory search over brittle Customers DOM.
  const hit = await page.evaluate(async (n) => {
    try {
      const r = await fetch(`/api/directory?q=${encodeURIComponent(n)}`);
      if (!r.ok) return null;
      const data = await r.json();
      const results = data.results || data.parties || [];
      return results.some((p) => String(p.name || '').toLowerCase() === n.toLowerCase());
    } catch {
      return null;
    }
  }, name);
  if (hit != null) return hit;
  await page.goto(base + '/w/customers', { waitUntil: 'networkidle2' });
  await page.waitForFunction(() => document.querySelector('.sidebar, .workspace, main'), {
    timeout: 45000,
  });
  await new Promise((r) => setTimeout(r, 800));
  return page.evaluate((n) => (document.body?.innerText || '').includes(n), name);
}

try {
  await login();
  await goNewBooking();

  const hintOk = (await travelerState()).hint.includes('only saved to Customers when the booking is saved');
  record('deferred-hint', 'Helper text under travelers', hintOk);
  await shot('01-hint');

  // Odd name confirm
  const input = await page.$('input.booking-mock-traveler-input');
  await input.click({ clickCount: 3 });
  await input.type('$189.49', { delay: 20 });
  await new Promise((r) => setTimeout(r, 700));
  await page.keyboard.press('Enter');
  await new Promise((r) => setTimeout(r, 400));
  let st = await travelerState();
  const oddOk = /doesn't look like a name/i.test(st.odd) && st.chips.length === 0;
  record('odd-name-confirm', 'Odd amount asks before chip', oddOk, { odd: st.odd, chips: st.chips });
  await shot('02-odd-confirm');

  const fix = await page.$('.booking-traveler-name-prompt.is-odd .btn.primary');
  if (fix) await fix.click();
  await new Promise((r) => setTimeout(r, 200));

  // Pending chip + cancel → not in Customers
  await input.click({ clickCount: 3 });
  await page.keyboard.press('Backspace');
  await input.type(uniqueName, { delay: 15 });
  await new Promise((r) => setTimeout(r, 900));
  // Pick + Add as new
  const createBtn = await page.$('.traveler-match-create');
  if (createBtn) await createBtn.click();
  else await page.keyboard.press('Enter');
  await new Promise((r) => setTimeout(r, 400));
  st = await travelerState();
  const pendingOk =
    st.chips.some((c) => c.text.includes(uniqueName) && c.hasNew) && !st.odd;
  record('pending-chip-new-badge', 'New name is NEW pending chip', pendingOk, { chips: st.chips });
  await shot('03-pending-chip');

  // Cancel booking
  const cancel = await page.$('button.cancel, .booking-mock-footer button.btn:not(.primary)');
  // Prefer explicit Cancel label
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')];
    const c = btns.find((b) => /cancel/i.test(b.textContent || ''));
    c?.click();
  });
  await new Promise((r) => setTimeout(r, 800));
  const stillThere = await directoryHasName(uniqueName);
  record('cancel-no-customer', 'Cancel leaves no Customer row', !stillThere, { stillThere });
  await shot('04-customers-after-cancel');

  // Duplicate offer: pick a real directory person, then + Add as new
  await goNewBooking();
  const realName = await page.evaluate(async () => {
    const r = await fetch('/api/directory?traveler=true&q=a');
    if (!r.ok) return '';
    const data = await r.json();
    const hit = (data.results || []).find(
      (p) => p?.name && String(p.name).trim().length > 3 && !/^\$|\d/.test(String(p.name)),
    );
    return hit ? String(hit.name) : '';
  });
  if (realName) {
    const t3 = await page.$('input.booking-mock-traveler-input');
    await t3.click({ clickCount: 3 });
    await t3.type(realName, { delay: 10 });
    await new Promise((r) => setTimeout(r, 1100));
    const addNew = await page.$('.traveler-match-create');
    if (addNew) {
      await addNew.click();
      await new Promise((r) => setTimeout(r, 400));
      st = await travelerState();
      const dupOk = /Already in Customers/i.test(st.dup) && /Use existing/i.test(st.dup);
      record('use-existing-offer', 'Duplicate name offers Use existing', dupOk, {
        realName,
        dup: st.dup,
      });
      await shot('05-use-existing');
    } else {
      await page.keyboard.press('Enter');
      await new Promise((r) => setTimeout(r, 400));
      st = await travelerState();
      const linked = st.chips.some((c) => c.text.includes(realName.split(' ')[0]) && !c.hasNew);
      record('use-existing-offer', 'Exact match links existing (no NEW chip)', linked, {
        realName,
        chips: st.chips,
      });
      await shot('05-use-existing-autolink');
    }
  } else {
    record('use-existing-offer', 'Could not find directory name via API', false);
  }

  // Add anyway for a unique odd amount → pending NEW chip (avoid fuzzy-matching old junk rows)
  await goNewBooking();
  const oddUnique = `$77.${String(Date.now()).slice(-2)}`;
  const t4 = await page.$('input.booking-mock-traveler-input');
  await t4.click({ clickCount: 3 });
  await t4.type(oddUnique, { delay: 20 });
  await new Promise((r) => setTimeout(r, 700));
  const createOdd = await page.$('.traveler-match-create');
  if (createOdd) await createOdd.click();
  else await page.keyboard.press('Enter');
  await new Promise((r) => setTimeout(r, 350));
  const addAnyway = await page.$('.booking-traveler-name-prompt.is-odd button.btn:not(.primary)');
  if (addAnyway) await addAnyway.click();
  await new Promise((r) => setTimeout(r, 350));
  st = await travelerState();
  record(
    'odd-add-anyway-pending',
    'Add anyway creates NEW pending chip only',
    st.chips.some((c) => c.text.includes(oddUnique) && c.hasNew),
    { chips: st.chips, oddUnique },
  );
  await shot('06-odd-add-anyway');
} catch (err) {
  record('script-error', String(err), false, { stack: err?.stack });
  await shot('error');
} finally {
  const pass = cases.length > 0 && cases.every((c) => c.ok);
  const result = { pass, cases, at: new Date().toISOString() };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  await browser.close();
  process.exit(pass ? 0 : 1);
}
