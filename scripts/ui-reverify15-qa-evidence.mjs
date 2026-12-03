/**
 * Prompt 15 — Re-verify G1–G9 SAMPLE parity evidence on QA.
 * Artifacts: .data/ui-reverify-15/ → feedbak2-dec/evidence/reverify-15/
 *
 * Usage: node scripts/ui-reverify15-qa-evidence.mjs [--deploy-id dpl_XXX]
 */
import { readFileSync, mkdirSync, writeFileSync, cpSync, existsSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'https://qa.padovatravel.com';
const args = process.argv.slice(2);
function arg(name, fallback = '') {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
}
const deployId = arg('--deploy-id', 'dpl_86zbLkABp6LJQYjwTHLs8XHGhiYV');
const out = path.resolve('.data/ui-reverify-15');
const pack = '/Applications/MAMP/htdocs/testdo/feedbak2-dec/evidence/reverify-15';
mkdirSync(out, { recursive: true });
mkdirSync(pack, { recursive: true });

const creds = JSON.parse(readFileSync('.data/ui-qa/qa-owner.json', 'utf8'));
const stamp = Date.now().toString(36);
const CHROME =
  process.env.PUPPETEER_EXECUTABLE_PATH ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const rows = [];
const record = (id, expected, ok, detail = {}) => {
  const row = {
    id,
    expected,
    result: ok ? 'PASS' : 'FAIL',
    ok: Boolean(ok),
    proof: detail.shot || null,
    notes: detail.notes || '',
  };
  rows.push(row);
  console.log(`${row.result} ${id}${row.notes ? ' — ' + String(row.notes).slice(0, 180) : ''}`);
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

async function shot(name) {
  const file = path.join(out, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return path.relative(process.cwd(), file);
}

function setControl(selector, value) {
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

async function goNew() {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.goto(base + '/w/new-booking', {
        waitUntil: 'domcontentloaded',
        timeout: 120000,
      });
      await page.waitForSelector('.booking-entry-page, .booking-entry, .sidebar', {
        timeout: 180000,
      });
      await sleep(700);
      return;
    } catch (err) {
      if (attempt === 2) throw err;
      await sleep(1500);
    }
  }
}

async function clickButton(label) {
  return page.evaluate((text) => {
    const button = [...document.querySelectorAll('button')].find(
      (el) => (el.textContent || '').replace(/\s+/g, ' ').trim() === text,
    );
    if (!button) return false;
    button.click();
    return true;
  }, label);
}

async function setSaleCost(sale = '1000', cost = '800') {
  try {
    await setControl('input[aria-label="Sale price (USD)"]', sale);
  } catch {
    await setControl('input[aria-label*="Sale"]', sale).catch(() => {});
  }
  try {
    await setControl('input[aria-label="Cost (USD)"]', cost);
  } catch {
    await setControl('input[aria-label*="Cost"]', cost).catch(() => {});
  }
}

async function pickBookedThrough(optionText) {
  await page.evaluate(() => {
    const field = [...document.querySelectorAll('.field, .form-field, label, div')].find((el) =>
      /^Booked through/i.test((el.textContent || '').trim().slice(0, 20)),
    );
    const clickable =
      field?.querySelector('button, input, [role="combobox"], .searchable-select') ||
      document.querySelector('[aria-label="Booked through"]');
    clickable?.click?.();
  });
  await sleep(400);
  await page.keyboard.type(optionText.slice(0, 14), { delay: 20 });
  await sleep(500);
  const clicked = await page.evaluate((opt) => {
    const nodes = [
      ...document.querySelectorAll('button, [role="option"], li, .searchable-select-option'),
    ];
    const match = nodes.find((el) => {
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      return t === opt || t.startsWith(opt) || new RegExp(opt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(t);
    });
    if (!match) return false;
    match.click();
    return true;
  }, optionText);
  await sleep(500);
  return clicked;
}

async function pickChip(aria, value) {
  return page.evaluate(
    ({ aria, value }) => {
      const group = document.querySelector(`[aria-label="${aria}"]`);
      const scope = group || document.body;
      const btn = [...scope.querySelectorAll('button')].find((b) =>
        (b.textContent || '').replace(/\s+/g, ' ').trim().includes(value),
      );
      if (!btn) return false;
      btn.click();
      return true;
    },
    { aria, value },
  );
}

async function setByAria(ariaLabel, value) {
  const sel = `input[aria-label="${ariaLabel}"], input[aria-label*="${ariaLabel}"]`;
  const el = await page.$(sel);
  if (!el) return false;
  await el.click({ clickCount: 3 });
  await el.type(String(value), { delay: 8 });
  return true;
}

async function addTravelerChip(name) {
  const input = await page.$('input.booking-mock-traveler-input, .booking-mock-traveler-control input');
  if (!input) return false;
  await input.click({ clickCount: 3 });
  await input.type(name, { delay: 12 });
  await sleep(450);
  // Prefer + Add as new traveler
  const added = await page.evaluate((n) => {
    const create = [...document.querySelectorAll('button, [role="option"]')].find((el) =>
      /Add .+ as a new traveler/i.test((el.textContent || '').replace(/\s+/g, ' ')),
    );
    if (create) {
      create.click();
      return 'create';
    }
    // Odd-name prompt?
    const anyway = [...document.querySelectorAll('button')].find((b) =>
      /Add anyway/i.test(b.textContent || ''),
    );
    if (anyway) {
      anyway.click();
      return 'anyway';
    }
    return n;
  }, name);
  if (added === name) {
    await page.keyboard.press('Enter');
  }
  await sleep(400);
  const odd = await page.evaluate(() => {
    const anyway = [...document.querySelectorAll('button')].find((b) =>
      /Add anyway/i.test(b.textContent || ''),
    );
    if (anyway) {
      anyway.click();
      return true;
    }
    return false;
  });
  if (odd) await sleep(300);
  return true;
}

try {
  await login();

  // ——— G1 chips full names ———
  await goNew();
  const names = [
    `Alexandria Bartholomew Longname ${stamp}`,
    `Christopher Maximilian Voyager ${stamp}`,
    `Penelope Anastasia Traveler ${stamp}`,
  ];
  for (const n of names) await addTravelerChip(n);
  await sleep(500);
  const g1 = await page.evaluate((expected) => {
    const chips = [...document.querySelectorAll('.traveler-chip, .booking-mock-tag')];
    const texts = chips.map((c) => (c.textContent || '').replace(/\s+/g, ' ').trim());
    const styles = chips.map((c) => {
      const s = getComputedStyle(c);
      const span = c.querySelector('span');
      const ss = span ? getComputedStyle(span) : null;
      return {
        textOverflow: s.textOverflow,
        overflow: s.overflow,
        maxWidth: s.maxWidth,
        spanOverflow: ss?.textOverflow || '',
        scrollW: c.scrollWidth,
        clientW: c.clientWidth,
      };
    });
    const fullVisible = expected.every((n) =>
      texts.some((t) => t.includes(n) && !t.includes(`${n.slice(0, 20)}…`)),
    );
    const ellipsisCss = styles.some(
      (s) => s.textOverflow === 'ellipsis' || s.spanOverflow === 'ellipsis',
    );
    // Legacy 180px ellipsis width (ignore % / rem caps that allow wrap).
    const legacyCap = styles.some((s) => {
      if (!s.maxWidth || s.maxWidth === 'none' || /%|rem|em/.test(s.maxWidth)) return false;
      const px = parseFloat(s.maxWidth);
      return Number.isFinite(px) && px > 0 && px <= 200;
    });
    const control = document.querySelector('.booking-mock-traveler-control');
    return {
      chipCount: chips.length,
      texts,
      fullVisible,
      ellipsisCss,
      legacyCap,
      controlH: control?.getBoundingClientRect().height || 0,
    };
  }, names);
  const g1Shot = await shot('g1-full-chip-names');
  record(
    'G1',
    'Full traveler names in chips; no ellipsis',
    g1.chipCount >= 3 && g1.fullVisible && !g1.ellipsisCss && !g1.legacyCap,
    {
      shot: g1Shot,
      notes: `chips=${g1.chipCount} h=${Math.round(g1.controlH)} ellipsisCss=${g1.ellipsisCss} legacyCap=${g1.legacyCap} sample=${(g1.texts[0] || '').slice(0, 80)}`,
    },
  );

  // ——— G2 layout / drivers not clipped ———
  await goNew();
  await setSaleCost('1000', '800');
  await pickBookedThrough('Capital One Travel');
  await sleep(400);
  await setByAria('Capital One credit (face) $', '50');
  const g2 = await page.evaluate(() => {
    const drivers = document.querySelector('.booking-profit-drivers');
    const inputs = [...(drivers?.querySelectorAll('input') || [])];
    const clipped = inputs.some((el) => {
      const ph = el.getAttribute('placeholder') || '';
      if (!ph) return false;
      // placeholder fully in attribute; visual clip if input too narrow vs text
      return el.clientWidth < 90 && ph.length > 18;
    });
    const labels = [...(drivers?.querySelectorAll('label, .field-hint') || [])].map((el) => {
      const s = getComputedStyle(el);
      return {
        text: (el.textContent || '').trim().slice(0, 60),
        ellipsis: s.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1,
      };
    });
    const people = document.querySelector('.booking-mock-people-row');
    const travelers = document.querySelector('.booking-mock-travelers');
    const route = document.querySelector('.booking-mock-route');
    let overlap = false;
    if (travelers && route) {
      const a = travelers.getBoundingClientRect();
      const b = route.getBoundingClientRect();
      overlap = !(a.right <= b.left + 2 || b.right <= a.left + 2 || a.bottom <= b.top + 2);
    }
    return {
      clipped,
      labelEllipsis: labels.some((l) => l.ellipsis),
      overlap,
      peopleCols: people ? getComputedStyle(people).gridTemplateColumns : '',
      driverW: drivers?.getBoundingClientRect().width || 0,
    };
  });
  const g2Shot = await shot('g2-layout-drivers');
  record('G2', 'Travelers/Route stable; drivers not clipped', !g2.clipped && !g2.labelEllipsis && !g2.overlap, {
    shot: g2Shot,
    notes: `clipped=${g2.clipped} labelEllipsis=${g2.labelEllipsis} overlap=${g2.overlap}`,
  });

  // ——— G3 no Shmuel # in UI ———
  await goNew();
  await setSaleCost('1000', '800');
  await pickBookedThrough('Sruly / GDS');
  await sleep(400);
  await pickChip('Sruly fare commissionable', 'No').catch(() => {});
  await pickChip('GDS fare commissionable', 'No').catch(() => {});
  await sleep(300);
  const g3 = await page.evaluate(() => {
    const text = document.body.innerText || '';
    const hits = [];
    if (/Shmuel\s*#/i.test(text)) hits.push('Shmuel#');
    if (/Fare commissionable\?\s*\(Shmuel/i.test(text)) hits.push('fare-shmuel');
    if (/Shmuel #12/i.test(text)) hits.push('#12');
    if (/Shmuel #1/i.test(text)) hits.push('#1');
    // placeholders
    const ph = [...document.querySelectorAll('input[placeholder]')].map((el) => el.getAttribute('placeholder') || '');
    if (ph.some((p) => /Shmuel\s*#/i.test(p))) hits.push('placeholder');
    return { hits, hasSruly: /Flights through Sruly|Sruly/i.test(text) };
  });
  const g3Shot = await shot('g3-no-shmuel-copy');
  record('G3', 'No Shmuel # in labels/placeholders', g3.hits.length === 0, {
    shot: g3Shot,
    notes: `hits=${g3.hits.join(',') || 'none'} hasSruly=${g3.hasSruly}`,
  });

  // ——— G4 Paid by ———
  await goNew();
  await setControl('input[aria-label="Paid now (USD)"]', '100').catch(() =>
    setControl('input[aria-label*="Paid now"]', '100'),
  );
  await sleep(300);
  // Try to fill Paid by searchable select with long payer text via free type if possible
  const paidBy = await page.evaluate(() => {
    const field = [...document.querySelectorAll('.booking-mock-payer, .form-field, label')].find((el) =>
      /Paid by/i.test(el.textContent || ''),
    );
    if (!field) return { present: false };
    const rect = field.getBoundingClientRect();
    const trigger = field.querySelector('button, input, [role="combobox"]');
    trigger?.click?.();
    return {
      present: true,
      width: Math.round(rect.width),
      minOk: rect.width >= 300,
    };
  });
  await sleep(300);
  // Type into open select if any
  await page.keyboard.type('770 Tours +972 74-709-4770', { delay: 15 }).catch(() => {});
  await sleep(400);
  // Prefer Add / Use option
  await page.evaluate(() => {
    const opt = [...document.querySelectorAll('button, [role="option"]')].find((el) =>
      /770 Tours|Add .+770|Use “770/i.test((el.textContent || '').replace(/\s+/g, ' ')),
    );
    opt?.click?.();
  });
  await sleep(400);
  const g4Shot = await shot('g4-paid-by-wide');
  const g4Fill = await page.evaluate(() => {
    const field = document.querySelector('.booking-mock-payer');
    const t = (field?.innerText || document.body.innerText || '').replace(/\s+/g, ' ');
    return {
      present: Boolean(field),
      width: field ? Math.round(field.getBoundingClientRect().width) : 0,
      showsName: /770 Tours|\+972|74-709/i.test(t),
    };
  });
  record(
    'G4',
    'Paid by visible on New booking; wide (~320–560px)',
    g4Fill.present && g4Fill.width >= 300,
    {
      shot: g4Shot,
      notes: `w=${g4Fill.width} filled=${g4Fill.showsName} probe=${JSON.stringify(paidBy)}`,
    },
  );

  // ——— G5 two payment lines on New booking ———
  await goNew();
  await setControl('input[aria-label="Paid now (USD)"]', '250');
  await sleep(200);
  await clickButton('+ Money came in');
  await sleep(500);
  await setControl('input[aria-label="Paid now (USD)"]', '250');
  await sleep(200);
  await page.keyboard.press('Enter');
  await sleep(500);
  const g5 = await page.evaluate(() => {
    const lines = [...document.querySelectorAll('.booking-entry-payment-lines li')];
    const removes = [...document.querySelectorAll('.booking-entry-payment-lines .booking-pay-remove')];
    const amount = document.querySelector('#booking-next-payment-amount, input[aria-label="Paid now (USD)"]');
    return {
      lineCount: lines.length,
      removeCount: removes.length,
      amountCleared: !amount || !(amount.value || '').trim(),
      texts: lines.map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim()),
    };
  });
  const g5Shot = await shot('g5-two-payment-lines');
  record(
    'G5',
    'Two payment lines on New booking with ×; inputs cleared',
    g5.lineCount >= 2 && g5.removeCount >= 2 && g5.amountCleared,
    {
      shot: g5Shot,
      notes: `lines=${g5.lineCount} cleared=${g5.amountCleared} ${g5.texts.join(' | ').slice(0, 120)}`,
    },
  );

  // ——— G6 profit chrome ———
  await goNew();
  await setSaleCost('1000', '800');
  await pickBookedThrough('Capital One Travel');
  await sleep(400);
  // incomplete first
  await page.evaluate(() =>
    document.querySelector('.booking-mock-calc, .modal-footer')?.scrollIntoView?.(),
  );
  await sleep(200);
  const g6a = await page.evaluate(() => {
    const badge = document.querySelector('.profit-badge.is-needs-info');
    const hint = document.querySelector('.profit-incomplete-hint');
    const value = (document.querySelector('.booking-mock-calc-value')?.textContent || '').trim();
    return {
      needsInfo: Boolean(badge),
      hint: Boolean(hint) || /Incomplete/i.test(value),
      value,
    };
  });
  const g6IncompleteShot = await shot('g6-profit-needs-info');
  await setByAria('Capital One credit (face) $', '50');
  await setByAria('Voucher cost to us $', '20');
  await sleep(400);
  await page.evaluate(() =>
    document.querySelector('.booking-mock-calc, .modal-footer')?.scrollIntoView?.(),
  );
  const g6b = await page.evaluate(() => {
    const badge = document.querySelector('.profit-badge.is-estimated');
    const bd = (document.querySelector('.booking-mock-profit-breakdown')?.innerText || '').replace(
      /\s+/g,
      ' ',
    );
    const value = (document.querySelector('.booking-mock-calc-value')?.textContent || '').trim();
    return {
      estimated: Boolean(badge),
      hasPlusMinus: /\+|−|-/.test(bd) || /Sale to customer|Cost on Capital/i.test(bd),
      value,
      bd: bd.slice(0, 200),
    };
  });
  const g6OkShot = await shot('g6-profit-estimated-breakdown');
  record(
    'G6',
    'Profit badges + breakdown; needs-info when Cap1 incomplete',
    g6a.needsInfo && g6a.hint && g6b.estimated && g6b.hasPlusMinus && !/Incomplete/i.test(g6b.value),
    {
      shot: g6OkShot,
      notes: `needs=${g6a.needsInfo} est=${g6b.estimated} value=${g6b.value} incompleteShot=${g6IncompleteShot}`,
    },
  );

  // ——— G7 Sruly labeling ———
  await goNew();
  await setSaleCost('1000', '800');
  const srulyPick = await pickBookedThrough('Sruly / GDS');
  await sleep(400);
  await pickChip('Sruly fare commissionable', 'No');
  await sleep(200);
  await pickChip('Sruly voucher used', 'Yes');
  await sleep(400);
  const g7 = await page.evaluate(() => {
    const through = (
      document.querySelector('.booking-mock-through')?.innerText || ''
    ).replace(/\s+/g, ' ');
    const drivers = (
      document.querySelector('.booking-profit-drivers')?.innerText || ''
    ).replace(/\s+/g, ' ');
    const bd = (
      document.querySelector('.booking-mock-profit-breakdown')?.innerText || ''
    ).replace(/\s+/g, ' ');
    const body = document.body.innerText;
    return {
      bookedShowsSruly: /Sruly/i.test(through),
      heading: /Flights through Sruly/i.test(drivers) || /Flights through Sruly/i.test(body),
      feeLines: /Sruly PNR|Sruly voucher/i.test(bd + body),
      noBareGdsOnly: !(/^Booked through\s*GDS\s*$/im.test(through) && !/Sruly/i.test(through + drivers)),
    };
  });
  const g7Shot = await shot('g7-sruly-labeling');
  record(
    'G7',
    'Sruly obvious when GDS/Sruly fees apply',
    srulyPick && (g7.bookedShowsSruly || g7.heading) && g7.feeLines,
    {
      shot: g7Shot,
      notes: `pick=${srulyPick} booked=${g7.bookedShowsSruly} heading=${g7.heading} fees=${g7.feeLines}`,
    },
  );

  // ——— G8 Other: one What is it?; one Confirmation ———
  await goNew();
  await clickButton('Other');
  await sleep(500);
  const g8 = await page.evaluate(() => {
    const labels = [...document.querySelectorAll('label')].map((l) =>
      (l.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    const what = labels.filter((l) => /^What is it\??$/i.test(l));
    const whereBooked = labels.filter((l) => /Confirmation \(where booked\)/i.test(l));
    const confAt = labels.filter((l) => /^Confirmation at /i.test(l));
    const plainConf = labels.filter((l) => /^Confirmation$/i.test(l));
    return {
      whatCount: what.length,
      whereBooked: whereBooked.length,
      confAt: confAt.length,
      plainConf: plainConf.length,
      labels: labels.filter((l) => /What is it|Confirmation/i.test(l)),
    };
  });
  const g8Shot = await shot('g8-other-what-is-it');
  record(
    'G8',
    'Other: single What is it?; no duplicate Confirmation clutter',
    g8.whatCount === 1 && g8.whereBooked === 0 && g8.confAt === 0 && g8.plainConf <= 1,
    {
      shot: g8Shot,
      notes: `what=${g8.whatCount} where=${g8.whereBooked} plain=${g8.plainConf} [${g8.labels.join('; ')}]`,
    },
  );

  // ——— G9 balance numeric when Sale known ———
  await goNew();
  await setSaleCost('1000', '800');
  await sleep(300);
  await page.evaluate(() =>
    document.querySelector('.booking-mock-calc, .modal-footer')?.scrollIntoView?.(),
  );
  const g9 = await page.evaluate(() => {
    const calc = document.querySelector('.booking-mock-calc');
    const text = (calc?.innerText || '').replace(/\s+/g, ' ');
    const balanceBlock = [...(calc?.querySelectorAll('div') || [])].find((d) =>
      /Balance owed/i.test(d.textContent || ''),
    );
    const bal =
      balanceBlock?.querySelector('.booking-mock-calc-value')?.textContent?.trim() ||
      (text.match(/Balance owed \(calculated\)\s*([^\n]+)/i) || [])[1] ||
      '';
    const profit =
      calc?.querySelector('.booking-mock-calc-value')?.textContent?.trim() || '';
    return {
      bal: (bal || '').replace(/\s+/g, ' ').trim(),
      profit: profit.slice(0, 40),
      numeric: /\$[\d,]+\.\d{2}/.test(bal) && !/^Incomplete$/i.test(bal.trim()),
    };
  });
  const g9Shot = await shot('g9-balance-numeric');
  record('G9', 'When Sale known, Balance shows dollars (Sale − paid)', g9.numeric, {
    shot: g9Shot,
    notes: `bal=${g9.bal} profit=${g9.profit}`,
  });

  const summary = {
    deploy_id: deployId,
    qa: base,
    stamp,
    pass: rows.filter((r) => r.ok).length,
    fail: rows.filter((r) => !r.ok).length,
    rows,
  };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(summary, null, 2));
  for (const f of [
    'g1-full-chip-names.png',
    'g2-layout-drivers.png',
    'g3-no-shmuel-copy.png',
    'g4-paid-by-wide.png',
    'g5-two-payment-lines.png',
    'g6-profit-needs-info.png',
    'g6-profit-estimated-breakdown.png',
    'g7-sruly-labeling.png',
    'g8-other-what-is-it.png',
    'g9-balance-numeric.png',
    'result.json',
  ]) {
    const src = path.join(out, f);
    if (existsSync(src)) cpSync(src, path.join(pack, f));
  }
  console.log(
    `\nDONE ${summary.pass}/${rows.length} PASS → ${pack} (deploy ${deployId})`,
  );
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await browser.close();
}
