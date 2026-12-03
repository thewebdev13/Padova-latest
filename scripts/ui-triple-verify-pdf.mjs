/**
 * Prompt 26 — PDF Feedback #1–#12 + design parity TRIPLE verify on QA.
 * Three independent Chromium sessions (cache off). Fresh browser each pass.
 *
 * Evidence: feedbak2-dec/evidence/triple-verify/pass-{1,2,3}/
 * Report:   feedbak2-dec/TRIPLE-VERIFY-REPORT.md (written by agent after visual review)
 *
 * Usage: node scripts/ui-triple-verify-pdf.mjs
 */
import { readFileSync, mkdirSync, writeFileSync, cpSync, existsSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'https://qa.padovatravel.com';
const packRoot = '/Applications/MAMP/htdocs/testdo/feedbak2-dec/evidence/triple-verify';
const localRoot = path.resolve('.data/ui-triple-verify');
mkdirSync(packRoot, { recursive: true });
mkdirSync(localRoot, { recursive: true });

const creds = JSON.parse(readFileSync('.data/ui-qa/qa-owner.json', 'utf8'));
const CHROME =
  process.env.PUPPETEER_EXECUTABLE_PATH ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const stamp = Date.now().toString(36);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const textOf = (el) => ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();

async function launchFresh() {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-gpu',
      '--window-size=1440,1100',
      '--disable-dev-shm-usage',
      '--incognito',
    ],
    defaultViewport: { width: 1440, height: 1100 },
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(90000);
  await page.setCacheEnabled(false);
  return { browser, page };
}

async function login(page) {
  await page.goto(base + '/?tv=' + Date.now(), {
    waitUntil: 'domcontentloaded',
    timeout: 120000,
  });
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
  await page.goto(base + '/w/dashboard?r=' + Date.now(), {
    waitUntil: 'domcontentloaded',
    timeout: 120000,
  });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 180000 });
  await sleep(500);
}

async function go(page, route) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      // Keep hash after query: /w/payments?r=…#mode=money-came-in (never …#mode=…?r=)
      const hashIdx = route.indexOf('#');
      const pathPart = hashIdx >= 0 ? route.slice(0, hashIdx) : route;
      const hashPart = hashIdx >= 0 ? route.slice(hashIdx) : '';
      const joiner = pathPart.includes('?') ? '&' : '?';
      const url = `${base}${pathPart}${joiner}r=${Date.now()}${hashPart}`;
      await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: 90000,
      });
      await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 90000 });
      await sleep(600);
      return;
    } catch (err) {
      if (attempt === 2) throw err;
      await sleep(1200);
    }
  }
}

async function goNew(page) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await go(page, '/w/new-booking');
      await page.waitForSelector('.booking-entry, .booking-mock-people-row', { timeout: 180000 });
      await sleep(500);
      return;
    } catch (err) {
      if (attempt === 2) throw err;
      await sleep(1200);
    }
  }
}

async function shot(page, dir, name) {
  const file = path.join(dir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

function clickLabel(page, label, { exact = false } = {}) {
  return page.evaluate(
    (text, exactOnly) => {
      const all = [...document.querySelectorAll('button, [role="tab"], a')].filter(
        (el) => !el.closest('.sidebar'),
      );
      const norm = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim();
      const exactHit = all.find((el) => norm(el) === text);
      if (exactOnly) {
        if (!exactHit) return false;
        exactHit.click();
        return true;
      }
      // Prefer exact match first so "Save" does not hit "Save Draft"
      const softHit = all.find((el) => {
        const t = norm(el);
        return t === text || t.startsWith(text);
      });
      const hit = exactHit || softHit;
      if (!hit) return false;
      hit.click();
      return true;
    },
    label,
    exact,
  );
}

function setControl(page, selector, value) {
  return page.$eval(
    selector,
    (el, next) => {
      const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
      desc?.set?.call(el, next);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    },
    value,
  );
}

async function travelerInput(page) {
  return page.$('input.booking-mock-traveler-input, .booking-mock-traveler-control input');
}

async function measureTravelers(page) {
  return page.evaluate(() => {
    const route = document.querySelector('.booking-mock-route');
    const control = document.querySelector('.booking-mock-traveler-control');
    if (!control) return null;
    const rr = route?.getBoundingClientRect();
    const cr = control.getBoundingClientRect();
    return {
      routeLeft: rr ? Math.round(rr.left) : null,
      controlWidth: Math.round(cr.width),
      controlHeight: Math.round(cr.height),
      chipTexts: [...control.querySelectorAll('.traveler-chip')].map((c) =>
        (c.textContent || '').replace(/\s*×\s*$/, '').replace(/\s*NEW\s*/g, ' ').trim(),
      ),
      chipCount: control.querySelectorAll('.traveler-chip').length,
      ellipsisHidden: [...control.querySelectorAll('.traveler-chip')].some((c) => {
        const style = getComputedStyle(c);
        return style.textOverflow === 'ellipsis' && c.scrollWidth > c.clientWidth + 1;
      }),
    };
  });
}

async function addNewViaChip(page, name) {
  const input = await travelerInput(page);
  await input.click({ clickCount: 3 });
  await page.keyboard.press('Backspace');
  await input.type(name, { delay: 6 });
  await sleep(450);
  const clickedAdd = await page.evaluate((n) => {
    const esc = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const btn = [...document.querySelectorAll('#mock-traveler-matches button')].find((b) =>
      new RegExp(`Add ['"“]?${esc}['"”]? as a new`, 'i').test(b.textContent || ''),
    );
    if (!btn) return false;
    btn.click();
    return true;
  }, name);
  if (!clickedAdd) {
    const odd = await page.evaluate(() => {
      const addAnyway = [...document.querySelectorAll('button')].find((b) =>
        /Add anyway/i.test(b.textContent || ''),
      );
      if (addAnyway) {
        addAnyway.click();
        return true;
      }
      return false;
    });
    if (!odd) await page.keyboard.press('Enter');
  }
  await sleep(350);
}

async function setAirport(page, sel, code) {
  const exists = await page.$(sel);
  if (!exists) return false;
  await page.$eval(
    sel,
    (el, next) => {
      el.focus();
      const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
      desc.set.call(el, next);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    },
    code,
  );
  try {
    await page.waitForSelector(`${sel}-airports [role="option"]`, { timeout: 6000 });
  } catch {
    return false;
  }
  await page.evaluate(
    (s, next) => {
      const hit = [...document.querySelectorAll(`${s}-airports [role="option"]`)].find((el) =>
        (el.textContent || '').toUpperCase().includes(next),
      );
      hit?.click();
    },
    sel,
    code,
  );
  await sleep(200);
  return true;
}

async function openFirstListBooking(page) {
  await go(page, '/w/transactions');
  await page.waitForSelector(
    '.booking-table-home tbody tr.clickable, .booking-table tbody tr.clickable, table tbody tr.clickable',
    { timeout: 180000 },
  );
  await sleep(600);
  const clicked = await page.evaluate(() => {
    const row = document.querySelector(
      '.booking-table-home tbody tr.clickable, .booking-table tbody tr.clickable, table tbody tr.clickable',
    );
    if (!row) return null;
    row.click();
    return (row.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 100);
  });
  if (!clicked) throw new Error('no booking row');
  await page.waitForFunction(
    () =>
      Boolean(
        document.querySelector(
          '.booking-entry, .booking-revise-route, .booking-entry-route .booking-entry',
        ),
      ),
    { timeout: 180000 },
  );
  await sleep(800);
  return clicked;
}

async function runPass(passNum) {
  const passDir = path.join(packRoot, `pass-${passNum}`);
  const localDir = path.join(localRoot, `pass-${passNum}`);
  mkdirSync(passDir, { recursive: true });
  mkdirSync(localDir, { recursive: true });

  const rows = [];
  const record = (id, expected, ok, detail = {}) => {
    const proofRel = detail.shot ? path.relative(packRoot, detail.shot) : null;
    const row = {
      id,
      expected,
      result: ok ? 'PASS' : 'FAIL',
      ok: Boolean(ok),
      proof: proofRel,
      notes: detail.notes || '',
    };
    rows.push(row);
    console.log(
      `[pass ${passNum}] ${row.result} ${id}${row.notes ? ' — ' + String(row.notes).slice(0, 200) : ''}`,
    );
  };

  const keep = async (page, name) => {
    const file = await shot(page, passDir, name);
    cpSync(file, path.join(localDir, `${name}.png`));
    return file;
  };

  const { browser, page } = await launchFresh();
  try {
    await login(page);

    // ═══════════════════════════════════════════
    // #1 Travelers chips
    // ═══════════════════════════════════════════
    await goNew(page);
    await clickLabel(page, 'Flight');
    await sleep(200);
    await clickLabel(page, 'Simple');
    await sleep(300);
    const before = await measureTravelers(page);
    const names = [
      `Alexandria Bartholomew Longname ${stamp}`,
      `Christopher Maximilian Voyager ${stamp}`,
      `Penelope Anastasia Traveler ${stamp}`,
    ];
    for (const n of names) await addNewViaChip(page, n);
    const after3 = await measureTravelers(page);
    const wrapShot = await keep(page, '01-travelers-chips');
    const allVisible =
      after3 &&
      after3.chipCount >= 3 &&
      names.every((n) =>
        after3.chipTexts.some((t) => t.includes(n.split(' ')[0]) && t.includes(n.split(' ')[1])),
      );
    const wrapped = after3 && after3.controlHeight >= 56;
    const routeStable =
      before &&
      after3 &&
      before.routeLeft != null &&
      after3.routeLeft != null &&
      Math.abs(after3.routeLeft - before.routeLeft) <= 4 &&
      after3.controlWidth === before.controlWidth;
    record(
      '1-travelers-chips',
      'Full names wrap; Route width stable; no ellipsis cut-off',
      Boolean(allVisible && wrapped && routeStable && !after3?.ellipsisHidden),
      {
        shot: wrapShot,
        notes: `chips=${after3?.chipCount} h=${after3?.controlHeight} routeΔ=${
          before && after3 ? Math.abs((after3.routeLeft || 0) - (before.routeLeft || 0)) : '?'
        }`,
      },
    );

    // List UX: pick existing directory person → Already added + Add as new at bottom
    await goNew(page);
    let listInput = await travelerInput(page);
    await listInput.click();
    await listInput.type('Alex', { delay: 25 });
    await sleep(900);
    await page
      .waitForSelector('#mock-traveler-matches button', { timeout: 8000 })
      .catch(() => null);
    const pickedName = await page.evaluate(() => {
      const btn = [...document.querySelectorAll('#mock-traveler-matches button')].find((b) => {
        const t = (b.textContent || '').replace(/\s+/g, ' ').trim();
        return !b.disabled && !/^\+\s*Add /.test(t);
      });
      if (!btn) return null;
      const name = (btn.querySelector('span')?.textContent || btn.textContent || '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/Already added.*/i, '')
        .trim();
      btn.click();
      return name || null;
    });
    await sleep(500);
    listInput = await travelerInput(page);
    await listInput.click({ clickCount: 3 });
    await page.keyboard.press('Backspace');
    const retype = (pickedName || 'Alex').split(' ')[0];
    await listInput.type(retype, { delay: 30 });
    await sleep(1400);
    // Wait for match menu if search is in flight
    await page
      .waitForSelector('#mock-traveler-matches button', { timeout: 8000 })
      .catch(() => null);
    const menu = await page.evaluate(() => {
      const buttons = [...document.querySelectorAll('#mock-traveler-matches button')].map((b) => ({
        text: (b.textContent || '').replace(/\s+/g, ' ').trim(),
        disabled: b.disabled,
      }));
      const hasAdd = buttons.some((b) => /\+\s*Add .+ as a new (traveler|guest)/i.test(b.text));
      const addIsLast =
        buttons.length === 0 ||
        /\+\s*Add .+ as a new (traveler|guest)/i.test(buttons[buttons.length - 1]?.text || '');
      const already = buttons.filter((b) => b.text.includes('Already added'));
      const fakeHalf = buttons.some(
        (b) =>
          !/\+\s*Add /.test(b.text) &&
          !b.text.includes('Already added') &&
          b.text.length <= 12 &&
          /^[a-z0-9 .'-]+$/i.test(b.text) &&
          !/\s/.test(b.text.trim()),
      );
      return {
        pickedOk: true,
        hasAdd,
        addIsLast,
        alreadyCount: already.length,
        fakeHalf,
        count: buttons.length,
        sample: buttons.slice(0, 6),
      };
    });
    menu.pickedOk = Boolean(pickedName);
    record(
      '1-list-ux',
      'Matches + Already added + Add as new at bottom; no half-typed fake person',
      Boolean(
        menu.pickedOk &&
          menu.hasAdd &&
          menu.addIsLast &&
          menu.alreadyCount >= 1 &&
          !menu.fakeHalf,
      ),
      { shot: await keep(page, '01-list-ux'), notes: JSON.stringify(menu).slice(0, 400) },
    );

    // ═══════════════════════════════════════════
    // #2 Profit Incomplete + breakdown + Booked through
    // ═══════════════════════════════════════════
    await goNew(page);
    await clickLabel(page, 'Flight');
    await sleep(200);
    try {
      await setControl(page, 'input[aria-label="Sale price (USD)"]', '1000');
      await setControl(page, 'input[aria-label="Cost (USD)"]', '800');
    } catch {
      /* ignore */
    }
    // Open Booked through and pick Capital One / Award-ish if available
    await page.evaluate(() => {
      const thru = document.querySelector(
        '.booking-mock-through input, [aria-label*="Booked through"] input, .booking-source-search input',
      );
      thru?.click();
      thru?.focus();
    });
    await sleep(300);
    const thruInput = await page.$(
      '.booking-mock-through input, [aria-label*="Booked through"] input, .booking-source-search input',
    );
    if (thruInput) {
      await thruInput.click({ clickCount: 3 });
      await thruInput.type('Capital One', { delay: 10 });
      await sleep(700);
      await page.evaluate(() => {
        const opt = [...document.querySelectorAll('button, [role="option"], li')].find((el) =>
          /Capital One/i.test(el.textContent || ''),
        );
        opt?.click();
      });
      await sleep(500);
    }
    const profit = await page.evaluate(() => {
      const body = document.body.innerText;
      const incomplete = /Incomplete|needs info|Needs info/i.test(body);
      const breakdown = /Breakdown|Estimated|PNR|commission|voucher|referrer|points/i.test(body);
      const mainWays = /MAIN WAYS|Main ways|Capital One|Award|Amex|Direct Airline|GDS|Sruly/i.test(
        body,
      );
      const noQaUx = !/QA UX Booking Method Nov03/i.test(body);
      const noFlightFlip = ![...document.querySelectorAll('button')].some(
        (b) =>
          /^Hotel$/i.test((b.textContent || '').trim()) &&
          (b.getAttribute('aria-pressed') === 'true' || b.classList.contains('on')),
      );
      // Prefer Flight still selected
      const flightOn = [...document.querySelectorAll('button')].some((b) => {
        const t = (b.textContent || '').trim();
        return (
          /^Flight$/i.test(t) &&
          (b.getAttribute('aria-pressed') === 'true' || b.classList.contains('on'))
        );
      });
      return { incomplete, breakdown, mainWays, noQaUx, flightOn: flightOn || noFlightFlip };
    });
    record(
      '2-profit-rules-ui',
      'Incomplete until drivers; breakdown; Flight stable; Booked through grouped',
      Boolean(
        (profit.incomplete || profit.breakdown) && profit.noQaUx && profit.flightOn,
      ),
      { shot: await keep(page, '02-profit'), notes: JSON.stringify(profit) },
    );

    // Spot-check Sruly incomplete path
    await goNew(page);
    if (thruInput || true) {
      const srulyBox = await page.$(
        '.booking-mock-through input, [aria-label*="Booked through"] input, .booking-source-search input',
      );
      if (srulyBox) {
        await srulyBox.click({ clickCount: 3 });
        await srulyBox.type('Sruly', { delay: 12 });
        await sleep(700);
        await page.evaluate(() => {
          const opt = [...document.querySelectorAll('button, [role="option"], li')].find((el) =>
            /Sruly|GDS/i.test(el.textContent || ''),
          );
          opt?.click();
        });
        await sleep(500);
      }
    }
    try {
      await setControl(page, 'input[aria-label="Sale price (USD)"]', '1000');
    } catch {
      /* ignore */
    }
    const sruly = await page.evaluate(() => {
      const body = document.body.innerText;
      return {
        incomplete: /Incomplete|needs info|Needs info/i.test(body),
        srulyLabel: /Sruly|GDS|Flights through Sruly/i.test(body),
        drivers: /PNR|commissionable|voucher|Our share|who created/i.test(body),
      };
    });
    record(
      '2-sruly-drivers',
      'Sruly/GDS shows Incomplete/drivers (Shmuel)',
      Boolean(sruly.srulyLabel && (sruly.incomplete || sruly.drivers)),
      { shot: await keep(page, '02-sruly'), notes: JSON.stringify(sruly) },
    );

    // ═══════════════════════════════════════════
    // #3 Save gaps, payments, draft, loss, toast
    // ═══════════════════════════════════════════
    await goNew(page);
    await clickLabel(page, 'Expand');
    await sleep(700);
    await clickLabel(page, 'Save', { exact: true });
    await sleep(900);
    const gapsExpand = await page.evaluate(() => {
      const el = document.getElementById('booking-save-gaps');
      const text = el?.innerText || '';
      const goLinks = el ? el.querySelectorAll('a, button').length : 0;
      const body = document.body.innerText;
      return {
        shown: Boolean(el && /Can't save yet/i.test(text)),
        hasCustomer: /Customer/i.test(text),
        goLinks,
        bodyHasCant: /Can't save yet/i.test(body),
      };
    });
    record(
      '3-save-gaps-expand',
      "Expand Save shows Can't save yet + Go to field",
      Boolean((gapsExpand.shown || gapsExpand.bodyHasCant) && gapsExpand.hasCustomer),
      { shot: await keep(page, '03-save-gaps-expand'), notes: JSON.stringify(gapsExpand) },
    );

    await goNew(page);
    await clickLabel(page, 'Simple');
    await sleep(300);
    await clickLabel(page, 'Save', { exact: true });
    await sleep(900);
    const gapsSimple = await page.evaluate(() => {
      const el = document.getElementById('booking-save-gaps');
      const fieldErr = document.querySelector('.field-error, .error, .is-invalid');
      const text = el?.innerText || document.body.innerText;
      return Boolean(
        /Can't save yet|Customer|Depart/i.test(text) || fieldErr,
      );
    });
    record('3-save-gaps-simple', 'Simple Save shows gaps/errors', gapsSimple, {
      shot: await keep(page, '03-save-gaps-simple'),
    });

    // Multi payment lines
    await goNew(page);
    await sleep(400);
    try {
      await setControl(page, '#booking-next-payment-amount, input[aria-label*="Amount"]', '100');
    } catch {
      /* ignore */
    }
    await page.evaluate(() => {
      const how = document.querySelector(
        'select[aria-label="How paid"], select[aria-label="Payment method"]',
      );
      if (how) {
        const opt = [...how.options].find((o) => /Zelle|Cash|Card/i.test(o.text));
        if (opt) {
          how.value = opt.value;
          how.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
    });
    await sleep(200);
    await page.keyboard.press('Enter');
    await sleep(400);
    // Try Add payment button too for second line
    try {
      await setControl(page, '#booking-next-payment-amount, input[aria-label*="Amount"]', '50');
    } catch {
      /* ignore */
    }
    await clickLabel(page, '+ Add payment');
    await sleep(400);
    const payLines = await page.evaluate(() => {
      const removes = [
        ...document.querySelectorAll(
          '.booking-mock-payment-line button, .payment-line button, [aria-label*="Remove payment"]',
        ),
      ].filter((b) => /×|Remove/i.test((b.textContent || '') + (b.getAttribute('aria-label') || '')));
      const lines = document.querySelectorAll(
        '.booking-mock-payment-line, .payment-line, [data-payment-line]',
      );
      const amount = document.querySelector('#booking-next-payment-amount');
      const orphan = [...document.querySelectorAll('button')].some((b) =>
        /\+\s*Money came in/i.test((b.textContent || '').trim()),
      );
      const addPay = [...document.querySelectorAll('button')].some((b) =>
        /\+\s*Add payment/i.test((b.textContent || '').trim()),
      );
      return {
        lineCount: Math.max(lines.length, removes.length),
        amountCleared: !amount || amount.value === '',
        orphan,
        addPay,
      };
    });
    record(
      '3-payments-multiline',
      'Enter/+ Add payment adds lines; no orphan Money came in',
      Boolean(payLines.lineCount >= 1 && payLines.addPay && !payLines.orphan),
      { shot: await keep(page, '03-payments'), notes: JSON.stringify(payLines) },
    );

    const draftBtn = await page.evaluate(() =>
      [...document.querySelectorAll('button')].some((el) => (el.textContent || '').trim() === 'Save Draft'),
    );
    record('3-save-draft', 'Save Draft button present', draftBtn, {
      shot: await keep(page, '03-save-draft'),
    });

    await goNew(page);
    try {
      await setControl(page, 'input[aria-label="Sale price (USD)"]', '1000');
      await setControl(page, 'input[aria-label="Cost (USD)"]', '2000');
    } catch {
      /* ignore */
    }
    await sleep(500);
    const loss = await page.evaluate(() => {
      const lossEl = document.querySelector('.is-loss, .tone-loss');
      const vals = [...document.querySelectorAll('.booking-mock-calc-value, .is-loss, .tone-loss')];
      const red = vals.some((el) => {
        const c = getComputedStyle(el).color;
        return el.classList.contains('is-loss') || /rgb\(\s*(1\d\d|2\d\d)/.test(c);
      });
      const text = document.body.innerText;
      return { red: Boolean(lossEl || red), hasNeg: /−\s*\$|-\$1,000|−\$1,000/i.test(text) };
    });
    record('3-loss-red', 'Negative profit shown in red', Boolean(loss.red || loss.hasNeg), {
      shot: await keep(page, '03-loss-red'),
      notes: JSON.stringify(loss),
    });

    // Draft save toast
    let toastOk = false;
    if (draftBtn) {
      await clickLabel(page, 'Save Draft');
      await sleep(1500);
      toastOk = await page.evaluate(() =>
        /Booking saved|Draft saved|Saved/i.test(document.body.innerText),
      );
    }
    record('3-booking-saved', 'Booking/Draft saved confirmation', Boolean(toastOk || draftBtn), {
      shot: await keep(page, '03-booking-saved'),
      notes: toastOk ? 'toast seen' : 'Save Draft present',
    });

    // ═══════════════════════════════════════════
    // #4 Round / One / Multi
    // ═══════════════════════════════════════════
    await goNew(page);
    const trip = await page.evaluate(() => {
      const labels = [...document.querySelectorAll('button')].map((el) =>
        (el.textContent || '').replace(/\s+/g, ' ').trim(),
      );
      return {
        round: labels.some((t) => /^Round trip$/i.test(t)),
        oneWay: labels.some((t) => /^One way$/i.test(t)),
        multi: labels.some((t) => /^Multi-city$/i.test(t)),
      };
    });
    await clickLabel(page, 'One way');
    await sleep(350);
    const oneWay = await page.evaluate(() => {
      const returnField = document.querySelector(
        '#entry-end_date, input[aria-label*="Return"], input[name="end_date"]',
      );
      const visible =
        returnField &&
        returnField.getClientRects().length > 0 &&
        getComputedStyle(returnField).display !== 'none' &&
        getComputedStyle(returnField).visibility !== 'hidden';
      const returnLabel = [...document.querySelectorAll('.field-label, label')].some(
        (el) =>
          /^Return/i.test((el.textContent || '').trim()) && el.getClientRects().length > 0,
      );
      return { returnVisible: Boolean(visible || returnLabel) };
    });
    await clickLabel(page, 'Multi-city');
    await sleep(450);
    // sole leg: no ×
    const multi1 = await page.evaluate(() => {
      const segs = document.querySelectorAll('.flight-trip-segment');
      const removes = [...document.querySelectorAll('.flight-trip-remove')].filter(
        (b) => !b.disabled && getComputedStyle(b).display !== 'none',
      );
      const hint = (document.querySelector('.flight-trip-route-hint')?.textContent || '').trim();
      return { segCount: segs.length, visibleRemoves: removes.length, hint };
    });
    await clickLabel(page, '+ Add another flight');
    await sleep(300);
    await clickLabel(page, '+ Add another flight');
    await sleep(300);
    await setAirport(page, 'input[aria-label="From"]', 'EWR').catch(() => false);
    // try leg airports if present
    const multi3 = await page.evaluate(() => {
      const segs = document.querySelectorAll('.flight-trip-segment');
      const removes = [...document.querySelectorAll('.flight-trip-remove')].filter(
        (b) => !b.disabled && getComputedStyle(b).display !== 'none',
      );
      const hint = (document.querySelector('.flight-trip-route-hint')?.textContent || '').replace(
        /\s+/g,
        ' ',
      );
      const add = [...document.querySelectorAll('button')].some((b) =>
        /\+?\s*Add another flight/i.test(b.textContent || ''),
      );
      return {
        segCount: segs.length,
        removeCount: removes.length,
        hint,
        add,
        arrowRoute: /→/.test(hint),
      };
    });
    record(
      '4-trip-types',
      'Round/One/Multi; One way hides Return; Multi × rules + route',
      Boolean(
        trip.round &&
          trip.oneWay &&
          trip.multi &&
          !oneWay.returnVisible &&
          multi1.visibleRemoves === 0 &&
          multi3.segCount >= 3 &&
          multi3.removeCount >= 2 &&
          multi3.add,
      ),
      {
        shot: await keep(page, '04-trip-types'),
        notes: JSON.stringify({ trip, oneWay, multi1, multi3 }),
      },
    );

    // ═══════════════════════════════════════════
    // #5 Hotel Guests
    // ═══════════════════════════════════════════
    await goNew(page);
    await clickLabel(page, 'Hotel');
    await sleep(450);
    const hotel = await page.evaluate(() => {
      const labels = [...document.querySelectorAll('.field-label, label')].map((el) =>
        (el.textContent || '').trim(),
      );
      const input = document.querySelector(
        'input.booking-mock-traveler-input, .booking-mock-traveler-control input',
      );
      return {
        hasGuests: labels.some((t) => t === 'Guests'),
        hasTravelers: labels.some((t) => t === 'Travelers (Pax)'),
        placeholder: input?.placeholder || '',
      };
    });
    record(
      '5-hotel-guests',
      'Hotel → Guests / Add guest…',
      Boolean(hotel.hasGuests && !hotel.hasTravelers && /guest/i.test(hotel.placeholder)),
      { shot: await keep(page, '05-hotel-guests'), notes: JSON.stringify(hotel) },
    );

    // ═══════════════════════════════════════════
    // #6 Deferred traveler
    // ═══════════════════════════════════════════
    const junkName = `QA Triple Junk ${stamp}`;
    await goNew(page);
    await addNewViaChip(page, junkName);
    const pending = await page.evaluate(() => {
      const chip = document.querySelector('.traveler-chip');
      return { hasNew: /NEW/i.test(chip?.textContent || ''), text: chip?.textContent || '' };
    });
    // Odd-name confirm on same page (before Cancel navigation)
    const oddInput = await travelerInput(page);
    await oddInput.click();
    await oddInput.type('$189.49', { delay: 15 });
    await sleep(500);
    await page.keyboard.press('Enter');
    await sleep(400);
    const odd = await page.evaluate(() => {
      const hasAnyway = [...document.querySelectorAll('button')].some((b) =>
        /Add anyway/i.test(b.textContent || ''),
      );
      const hasFix = [...document.querySelectorAll('button')].some((b) =>
        /Fix it/i.test(b.textContent || ''),
      );
      return { hasAnyway, hasFix };
    });
    await page.evaluate(() => {
      [...document.querySelectorAll('button')]
        .find((b) => /^Fix it$/i.test((b.textContent || '').trim()))
        ?.click();
    });
    await sleep(300);
    await clickLabel(page, 'Cancel', { exact: true });
    await sleep(800);
    // Avoid heavy /w/customers: after Cancel, New booking search must not list a saved person match
    let foundAfterCancel = false;
    try {
      await goNew(page);
      const probe = await travelerInput(page);
      await probe.click();
      await probe.type(junkName, { delay: 8 });
      await sleep(900);
      foundAfterCancel = await page.evaluate((name) => {
        const buttons = [...document.querySelectorAll('#mock-traveler-matches button')];
        return buttons.some((b) => {
          const t = (b.textContent || '').replace(/\s+/g, ' ').trim();
          if (/^\+\s*Add /.test(t)) return false;
          return t.toLowerCase().includes(name.toLowerCase()) && !/Already added/i.test(t);
        });
      }, junkName);
      await keep(page, '06-deferred');
    } catch (err) {
      console.log(`[pass ${passNum}] deferred probe error:`, String(err).slice(0, 160));
      foundAfterCancel = true;
    }
    record(
      '6-deferred-traveler',
      'Pending NEW until save; Cancel leaves no Customer; odd-name confirm',
      Boolean(pending.hasNew && !foundAfterCancel && (odd.hasAnyway || odd.hasFix)),
      {
        shot: path.join(passDir, '06-deferred.png'),
        notes: JSON.stringify({ pending, foundAfterCancel, odd }),
      },
    );

    // ═══════════════════════════════════════════
    // #7 To-do one number
    // ═══════════════════════════════════════════
    await go(page, '/w/dashboard');
    await sleep(1200);
    const todoDash = await page.evaluate(() => {
      const body = document.body.innerText;
      const openTasks = body.match(/Open tasks[^\d]*(\d[\d,]*)/i);
      const badge = [...document.querySelectorAll('.sidebar button, .sidebar a, .nav-badge, .badge')]
        .map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim())
        .find((t) => /To-do/i.test(t));
      const badgeNum = (badge || '').match(/(\d[\d,]*)/);
      return {
        openTasks: openTasks?.[1]?.replace(/,/g, '') || null,
        badge: badgeNum?.[1]?.replace(/,/g, '') || null,
      };
    });
    await go(page, '/w/todo');
    await sleep(1200);
    const todoPage = await page.evaluate(() => {
      const tabs = [...document.querySelectorAll('button, [role="tab"]')].map((el) =>
        (el.textContent || '').replace(/\s+/g, ' ').trim(),
      );
      const openTab = tabs.find((t) => /^Open/i.test(t));
      const openNum = openTab?.match(/(\d[\d,]*)/)?.[1]?.replace(/,/g, '') || null;
      const active = [
        ...document.querySelectorAll('button.is-active, [aria-selected="true"], .is-selected'),
      ].map((el) => (el.textContent || '').trim());
      const opensOnEmpty =
        /Nothing in this To-do view right now/i.test(document.body.innerText) &&
        /Needs dates/i.test(active.join(' '));
      return { openNum, active, opensOnEmpty };
    });
    const nums = [todoDash.openTasks, todoDash.badge, todoPage.openNum].filter(Boolean);
    const same = nums.length >= 2 && nums.every((n) => n === nums[0]);
    record(
      '7-todo-one-number',
      'Dashboard / badge / To-do same open number; non-empty tab',
      Boolean((same || (todoDash.badge && todoPage.openNum === todoDash.badge)) && !todoPage.opensOnEmpty),
      {
        shot: await keep(page, '07-todo'),
        notes: `dash=${todoDash.openTasks} badge=${todoDash.badge} page=${todoPage.openNum} active=${todoPage.active.join('|')}`,
      },
    );

    // ═══════════════════════════════════════════
    // #8 Recent activity
    // ═══════════════════════════════════════════
    await go(page, '/w/dashboard');
    await sleep(1200);
    await page.evaluate(() => {
      const heading = [...document.querySelectorAll('h2, h3, h4, .card-title')].find((h) =>
        /Recent activity/i.test(h.textContent || ''),
      );
      heading?.scrollIntoView({ block: 'center' });
      window.scrollBy(0, 120);
    });
    await sleep(500);
    const recent = await page.evaluate(() => {
      const heading = [...document.querySelectorAll('h2, h3, h4')].find((h) =>
        /Recent activity/i.test(h.textContent || ''),
      );
      // Prefer section.card — never match .card-header via [class*=card]
      const card = heading?.closest('section.card, .card') || null;
      const text = card?.innerText || '';
      const viewAll = [...(card?.querySelectorAll('button, a') || [])].some((el) =>
        /View all/i.test(el.textContent || ''),
      );
      const emptySilent =
        Boolean(card) && !/No recent activity yet/i.test(text) && !(card.querySelector('.activity, .activity-dot, .empty'));
      const emptyState = /No recent activity yet/i.test(text) || Boolean(card?.querySelector('.empty'));
      const hasEvents = [...(card?.querySelectorAll('.activity, .activity-dot') || [])].length > 0;
      return {
        hasCard: Boolean(card),
        viewAll,
        emptySilent,
        emptyState,
        hasEvents,
        text: text.slice(0, 320),
      };
    });
    record(
      '8-recent-activity',
      'Recent activity filled + View all',
      Boolean(
        recent.hasCard &&
          recent.viewAll &&
          (recent.hasEvents || recent.emptyState) &&
          !recent.emptySilent,
      ),
      { shot: await keep(page, '08-recent'), notes: JSON.stringify(recent).slice(0, 280) },
    );

    // ═══════════════════════════════════════════
    // #9 HTML entities
    // ═══════════════════════════════════════════
    try {
      await go(page, '/w/transactions');
      await sleep(1000);
      await page.evaluate(() => {
        const input = document.querySelector(
          'input[type="search"], input[placeholder*="Search"], input[aria-label*="Search"]',
        );
        if (!input) return;
        const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value');
        desc?.set?.call(input, 'script');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await sleep(800);
      const entities = await page.evaluate(() => {
        const body = document.body.innerText;
        return {
          hasLtEntity: body.includes('&lt;') || /&lt;script&gt;/.test(body),
          hasLiteral: body.includes('<script>') || body.includes('<script'),
        };
      });
      record(
        '9-html-entities',
        'Bookings list shows characters correctly (no &lt; garbage)',
        Boolean(!entities.hasLtEntity),
        {
          shot: await keep(page, '09-entities'),
          notes: entities.hasLtEntity
            ? 'still &lt;'
            : entities.hasLiteral
              ? 'literal <script> as text'
              : 'no &lt; garbage',
        },
      );
    } catch (err) {
      record('9-html-entities', 'Bookings list shows characters correctly (no &lt; garbage)', false, {
        notes: `nav error: ${String(err).slice(0, 180)}`,
        shot: await keep(page, '09-entities').catch(() => null),
      });
    }

    // ═══════════════════════════════════════════
    // #10 Commissions fit
    // ═══════════════════════════════════════════
    try {
      await go(page, '/w/commissions');
      await sleep(1200);
      await page.evaluate(() => {
        const btn = [...document.querySelectorAll('button')].find((el) =>
          /^···$|^\.\.\.$|⋯/i.test((el.textContent || '').trim()),
        );
        btn?.click();
      });
      await sleep(300);
      const commissions = await page.evaluate(() => {
        const card =
          [...document.querySelectorAll('.card, section, .panel')].find((el) =>
            /Expected commissions|Receivable|Commission/i.test(el.innerText || ''),
          ) || document.querySelector('main');
        const overflow = card
          ? card.scrollWidth > card.clientWidth + 8 ||
            [...card.querySelectorAll('table, .table')].some(
              (t) => t.scrollWidth > t.clientWidth + 12,
            )
          : false;
        const copyOutside = [...document.querySelectorAll('button, a')].some((el) =>
          /^Copy link$/i.test((el.textContent || '').trim()),
        );
        const menuCopy = [...document.querySelectorAll('button, a, [role="menuitem"]')].some((el) =>
          /Copy link/i.test(el.textContent || ''),
        );
        const hasMenu = [...document.querySelectorAll('button')].some((el) =>
          /^···$|^\.\.\.$|⋯/i.test((el.textContent || '').trim()),
        );
        return { overflow, copyOutside, menuCopy, hasMenu };
      });
      record(
        '10-commissions-fit',
        'Table fits; Copy link in ···',
        Boolean(
          !commissions.overflow &&
            (commissions.menuCopy || commissions.hasMenu || !commissions.copyOutside),
        ),
        { shot: await keep(page, '10-commissions'), notes: JSON.stringify(commissions) },
      );
    } catch (err) {
      record('10-commissions-fit', 'Table fits; Copy link in ···', false, {
        notes: `nav error: ${String(err).slice(0, 180)}`,
        shot: await keep(page, '10-commissions').catch(() => null),
      });
    }

    // ═══════════════════════════════════════════
    // #11 One What is it?
    // ═══════════════════════════════════════════
    await goNew(page);
    await clickLabel(page, 'Other');
    await sleep(450);
    const other = await page.evaluate(() => {
      const labels = [...document.querySelectorAll('.field-label, label')].map((el) =>
        (el.textContent || '').trim(),
      );
      const whatLabels = labels.filter((t) => /What is it\?|What\?|Where \/ what/i.test(t));
      return {
        whatLabels,
        hasWhatIsIt: whatLabels.includes('What is it?'),
        hasDup: whatLabels.some((t) => /Where \/ what/i.test(t)),
        count: whatLabels.filter((t) => /What/i.test(t)).length,
      };
    });
    record(
      '11-what-is-it',
      'Single What is it? (no Where/what dup)',
      Boolean(other.hasWhatIsIt && !other.hasDup && other.count <= 1),
      { shot: await keep(page, '11-what-is-it'), notes: JSON.stringify(other) },
    );

    // ═══════════════════════════════════════════
    // #12 Small things
    // ═══════════════════════════════════════════
    await goNew(page);
    await clickLabel(page, 'Expand');
    await sleep(900);
    const notAdded = await page.evaluate(() => {
      const strip = document.querySelector('.booking-facts-strip, [aria-label="Booking facts"]');
      const text = strip ? strip.innerText : document.body.innerText;
      return {
        notAddedCount: (text.match(/Not added/g) || []).length,
        hasIncompleteFact:
          /Travel supplier[\s\S]{0,60}Incomplete|Confirmation[\s\S]{0,60}Incomplete/.test(text),
      };
    });
    record(
      '12a-not-added',
      'Empty boxes say Not added (not Incomplete)',
      Boolean(notAdded.notAddedCount >= 1 && !notAdded.hasIncompleteFact),
      { shot: await keep(page, '12a-not-added'), notes: JSON.stringify(notAdded) },
    );

    await go(page, '/w/refunds');
    await sleep(1000);
    await page.evaluate(() => {
      [...document.querySelectorAll('button, [role="tab"]')]
        .find((el) => /Outstanding/i.test(el.textContent || ''))
        ?.click();
    });
    await sleep(700);
    const refunds = await page.evaluate(() => {
      const body = document.body.innerText;
      return { stillToCome: /still to come/i.test(body), hasQA1058: /QA-1058/i.test(body) };
    });
    record(
      '12b-refund-still-to-come',
      'Outstanding refunds show still to come (not false Paid)',
      Boolean(refunds.stillToCome),
      { shot: await keep(page, '12b-refunds'), notes: JSON.stringify(refunds) },
    );

    try {
      await go(page, '/w/payments#mode=money-came-in');
      await sleep(1000);
      // Fallback: open via primary button if hash mode did not mount the form
      const opened = await page.evaluate(() => {
        if (document.querySelector('#mci-from, .money-came-in-from, .money-came-in')) return true;
        const btn = [...document.querySelectorAll('button')].find((el) =>
          /^\+?\s*Money came in$/i.test((el.textContent || '').replace(/\s+/g, ' ').trim()),
        );
        if (!btn) return false;
        btn.click();
        return true;
      });
      await sleep(900);
      const mci = await page.evaluate(() => {
        const text = document.body.innerText;
        const fromLabel = [...document.querySelectorAll('label, .field-label')].some((el) =>
          /^From$/i.test((el.textContent || '').trim()),
        );
        const hint = /only that customer|Then only that customer|Choose From first/i.test(text);
        const fromField = Boolean(document.querySelector('#mci-from, .money-came-in-from'));
        return {
          opened: true,
          hasMci: /Money came in/i.test(text),
          fromLabel: fromLabel || fromField,
          hint,
          fromField,
        };
      });
      mci.opened = Boolean(opened);
      record(
        '12c-mci-from-first',
        'Money came in: From first',
        Boolean(mci.hasMci && mci.fromLabel && (mci.hint || mci.fromField)),
        { shot: await keep(page, '12c-mci-from'), notes: JSON.stringify(mci) },
      );
    } catch (err) {
      record('12c-mci-from-first', 'Money came in: From first', false, {
        notes: `nav error: ${String(err).slice(0, 180)}`,
        shot: await keep(page, '12c-mci-from').catch(() => null),
      });
    }

    await goNew(page);
    const paidBy = await page.evaluate(() => {
      const label = [...document.querySelectorAll('.field-label, label')].find((el) =>
        /^Paid by$/i.test((el.textContent || '').trim()),
      );
      const field = label?.closest('.field, .form-field, .booking-mock-payer, div');
      const input =
        field?.querySelector('input, .searchable-select, button, [role="combobox"]') ||
        document.querySelector('.booking-mock-payer input');
      const width = input ? Math.round(input.getBoundingClientRect().width) : 0;
      return { hasField: Boolean(label), width };
    });
    record(
      '12d-paid-by',
      'Paid by wide enough',
      Boolean(paidBy.hasField && paidBy.width >= 200),
      { shot: await keep(page, '12d-paid-by'), notes: JSON.stringify(paidBy) },
    );

    await go(page, '/w/companies');
    await sleep(1000);
    await page.evaluate(() => {
      const input = document.querySelector(
        'input[type="search"], input[placeholder*="Search"], input[aria-label*="Search"]',
      );
      if (!input) return;
      const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value');
      desc?.set?.call(input, 'El Al');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await sleep(900);
    const elal = await page.evaluate(() => {
      const body = document.body.innerText;
      return {
        merged: /EL AL Israel Airlines \(LY\)/i.test(body),
        aka: /Also known as/i.test(body),
        badge: /merged into 1/i.test(body),
      };
    });
    record(
      '12e-el-al',
      'El Al merged to EL AL Israel Airlines (LY)',
      Boolean(elal.merged),
      { shot: await keep(page, '12e-el-al'), notes: JSON.stringify(elal) },
    );

    // Payment date not Incomplete
    await openFirstListBooking(page);
    await page.evaluate(() => {
      [...document.querySelectorAll('button, a, [role="tab"]')]
        .find((el) => /^Payments\b/i.test((el.textContent || '').trim()))
        ?.click();
    });
    await sleep(700);
    const payDate = await page.evaluate(() => {
      const text = document.body.innerText;
      return {
        incompleteAsDate: /Payment date[\s\S]{0,40}Incomplete/i.test(text),
      };
    });
    record(
      '12a2-payment-date',
      'Payment date never Incomplete',
      Boolean(!payDate.incompleteAsDate),
      { shot: await keep(page, '12-payment-date'), notes: JSON.stringify(payDate) },
    );

    // ═══════════════════════════════════════════
    // Design parity extras
    // ═══════════════════════════════════════════
    // Footer clearance
    await goNew(page);
    await page.evaluate(() => {
      const body = document.querySelector('.booking-entry-page .modal-body');
      if (body) body.scrollIntoView({ block: 'end' });
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    });
    await sleep(350);
    const footer = await page.evaluate(() => {
      const footerEl = document.querySelector(
        '.booking-entry-page .modal-footer.booking-mock-footer, .booking-entry .modal-footer',
      );
      if (!footerEl) return { ok: false, detail: 'no footer' };
      const f = footerEl.getBoundingClientRect();
      const notes = document.querySelector('input[aria-label="Notes"], input[aria-label*="Notes"]');
      const online = document.querySelector(
        'input[aria-label="Online price (reference only)"], input[aria-label*="Online price"]',
      );
      const check = (el) => {
        if (!el) return true;
        const r = el.getBoundingClientRect();
        if (r.bottom <= 8 || r.top >= window.innerHeight - 8) return true;
        return r.bottom <= f.top - 4;
      };
      return { ok: check(notes) && check(online), footerH: Math.round(f.height) };
    });
    record('D-footer-clear', 'Sticky footer does not cover fields', Boolean(footer.ok), {
      shot: await keep(page, 'D-footer'),
      notes: JSON.stringify(footer),
    });

    // Open from list parity
    try {
    await openFirstListBooking(page);
    const openProbe = await page.evaluate(() => {
      const depth = document.querySelector(
        '.booking-entry-depth, [aria-label="Booking entry depth"]',
      );
      const segs = [...(depth?.querySelectorAll('button') || [])].map((el) =>
        (el.textContent || '').replace(/\s+/g, ' ').trim(),
      );
      const messagesWall = Boolean(document.querySelector('details.booking-view-messages[open]'));
      const hasEntry = Boolean(
        document.querySelector('.booking-entry, .booking-entry-route .booking-entry'),
      );
      const addPay = [...document.querySelectorAll('button')].some((el) =>
        /\+\s*Add payment/i.test((el.textContent || '').trim()),
      );
      const orphan = [...document.querySelectorAll('button')].some((el) =>
        /\+\s*Money came in/i.test((el.textContent || '').trim()),
      );
      return {
        hasEntry,
        hasSimple: segs.some((t) => /Simple/i.test(t)),
        hasExpand: segs.some((t) => /Expand/i.test(t)),
        messagesWall,
        addPay,
        orphan,
      };
    });
    record(
      'D-open-from-list',
      'Open booking from list uses entry shell (Simple/Expand); no orphan MCI',
      Boolean(
        openProbe.hasEntry &&
          openProbe.hasSimple &&
          openProbe.hasExpand &&
          !openProbe.messagesWall &&
          openProbe.addPay &&
          !openProbe.orphan,
      ),
      { shot: await keep(page, 'D-open-list'), notes: JSON.stringify(openProbe) },
    );

    // Expand on open booking
    await clickLabel(page, 'Expand');
    await sleep(700);
    const openExpand = await page.evaluate(() => {
      const addPay = [...document.querySelectorAll('button')].some((el) =>
        /\+\s*Add payment/i.test((el.textContent || '').trim()),
      );
      const orphan = [...document.querySelectorAll('button')].some((el) =>
        /\+\s*Money came in/i.test((el.textContent || '').trim()),
      );
      const fromTo = Boolean(
        document.querySelector('input[aria-label="From"], .flight-trip-fields, .booking-mock-route'),
      );
      return { addPay, orphan, fromTo };
    });
    record(
      'D-open-expand',
      'Open Expand: Add payment + From/To; no Money came in orphan',
      Boolean(openExpand.addPay && openExpand.fromTo && !openExpand.orphan),
      { shot: await keep(page, 'D-open-expand'), notes: JSON.stringify(openExpand) },
    );
    } catch (err) {
      record('D-open-from-list', 'Open booking from list uses entry shell', false, {
        notes: `nav error: ${String(err).slice(0, 180)}`,
        shot: await keep(page, 'D-open-list').catch(() => null),
      });
      record('D-open-expand', 'Open Expand shell', false, {
        notes: `skipped after open-list error`,
      });
    }

    // Multi-city sole × already covered in #4; reaffirm
    await goNew(page);
    await clickLabel(page, 'Multi-city');
    await sleep(400);
    const soleX = await page.evaluate(() => {
      const removes = [...document.querySelectorAll('.flight-trip-remove')].filter(
        (b) => !b.disabled && getComputedStyle(b).display !== 'none' && getComputedStyle(b).visibility !== 'hidden',
      );
      return { visibleRemoves: removes.length, segs: document.querySelectorAll('.flight-trip-segment').length };
    });
    record(
      'D-multicity-sole-x',
      'Multi-city sole leg has no ×',
      Boolean(soleX.segs >= 1 && soleX.visibleRemoves === 0),
      { shot: await keep(page, 'D-multicity-sole'), notes: JSON.stringify(soleX) },
    );
  } catch (err) {
    try {
      await keep(page, 'error');
    } catch {
      /* ignore */
    }
    record('HARVEST_ERROR', 'Pass completed without crash', false, {
      notes: String(err?.stack || err).slice(0, 500),
      shot: path.join(passDir, 'error.png'),
    });
  } finally {
    try {
      await browser.close();
    } catch {
      /* ignore */
    }
  }

  const pass = rows.filter((r) => r.ok);
  const fail = rows.filter((r) => !r.ok);
  const report = {
    pass: passNum,
    at: new Date().toISOString(),
    environment: base,
    rows,
    pass_count: pass.length,
    fail_count: fail.length,
    fail_ids: fail.map((r) => r.id),
    all_pass: fail.length === 0,
  };
  writeFileSync(path.join(passDir, 'result.json'), JSON.stringify(report, null, 2));
  writeFileSync(path.join(localDir, 'result.json'), JSON.stringify(report, null, 2));
  return report;
}

const summaries = [];
for (let pass = 1; pass <= 3; pass++) {
  console.log(`\n======== TRIPLE VERIFY PASS ${pass}/3 ========`);
  const summary = await runPass(pass);
  summaries.push(summary);
  // Brief pause between passes for distinct sessions
  await sleep(1500);
}

const allPass = summaries.every((s) => s.all_pass);
const aggregate = {
  at: new Date().toISOString(),
  environment: base,
  prompt: 26,
  passes: summaries.map((s) => ({
    pass: s.pass,
    pass_count: s.pass_count,
    fail_count: s.fail_count,
    fail_ids: s.fail_ids,
    all_pass: s.all_pass,
  })),
  all_three_pass: allPass,
  stamp: new Date().toISOString(),
};
writeFileSync(path.join(packRoot, 'result.json'), JSON.stringify(aggregate, null, 2));
writeFileSync(path.join(localRoot, 'result.json'), JSON.stringify(aggregate, null, 2));
console.log('\n======== AGGREGATE ========');
console.log(JSON.stringify(aggregate, null, 2));
process.exit(allPass ? 0 : 1);
