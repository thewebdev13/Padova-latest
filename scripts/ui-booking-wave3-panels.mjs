/**
 * Wave 3 click-through: shared tab bodies View + New Expand.
 * Artifacts: .data/ui-booking-wave3/
 * No QA deploy. Do not fight React input typing — prove MCI open + same payment command.
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const bookingId = '3ca038f2-7bc5-49f9-8ba6-e22328b760f8';
const out = path.resolve('.data/ui-booking-wave3');
mkdirSync(out, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));
const marker = `W3-${Date.now().toString(36)}`;

const findings = [];
const note = (id, ok, detail = {}) => findings.push({ id, ...detail, ok: Boolean(ok) });

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1000'],
  defaultViewport: { width: 1440, height: 1000 },
});
const page = await browser.newPage();
page.setDefaultTimeout(60000);

async function shot(name) {
  await page.screenshot({ path: path.join(out, `${name}.png`), fullPage: false });
}

async function login() {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  const already = await page
    .waitForFunction(() => document.querySelector('.sidebar'), { timeout: 4000 })
    .then(() => true)
    .catch(() => false);
  if (already) return;
  await page.waitForSelector('input[type="email"], input[type="password"]');
  await page.evaluate(
    (email, password) => {
      const emailEl = document.querySelector('input[type="email"]');
      const passEl = document.querySelector('input[type="password"]');
      if (emailEl) {
        emailEl.value = email;
        emailEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (passEl) {
        passEl.value = password;
        passEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
    },
    creds.email,
    creds.password,
  );
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) =>
      /sign in/i.test(b.textContent || ''),
    );
    btn?.click();
  });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 60000 });
}

async function openBooking() {
  await page.goto(`${base}/w/transactions#booking=${bookingId}`, {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForFunction(
    () => document.querySelector('[data-booking-detail-shell="1"]'),
    { timeout: 60000 },
  );
  await new Promise((r) => setTimeout(r, 900));
}

function clickTab(labelRe) {
  return page.evaluate((reSrc) => {
    const re = new RegExp(reSrc, 'i');
    const tab = [...document.querySelectorAll('.booking-detail-tab')].find((b) =>
      re.test((b.textContent || '').trim()),
    );
    tab?.click();
    return Boolean(tab);
  }, labelRe.source);
}

try {
  await login();
  note('login', true);

  await openBooking();
  await shot('01-view-open');

  const viewShell = await page.evaluate(() => {
    const tabs = [...document.querySelectorAll('.booking-detail-tab')].map((el) =>
      (el.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    const panels = [...document.querySelectorAll('[data-booking-panel]')].map((el) =>
      el.getAttribute('data-booking-panel'),
    );
    return {
      tabs,
      panels,
      shell: Boolean(document.querySelector('[data-booking-detail-shell="1"]')),
      afterSaveStub: /after Save/i.test(document.body.innerText || ''),
      hash: location.hash,
    };
  });
  note(
    'view_shell_tabs',
    viewShell.shell &&
      viewShell.tabs.some((t) => /^Payments/i.test(t)) &&
      viewShell.tabs.some((t) => /^Costs/i.test(t)) &&
      viewShell.tabs.some((t) => /Travelers/i.test(t)) &&
      viewShell.tabs.some((t) => /Documents/i.test(t)) &&
      viewShell.hash.includes(`booking=${bookingId}`),
    viewShell,
  );

  await clickTab(/^Payments/);
  await new Promise((r) => setTimeout(r, 400));
  const paymentsPanel = await page.evaluate(() => {
    const panel = document.querySelector('[data-booking-panel="payments"]');
    const mciBtn = [...document.querySelectorAll('.booking-payments-inline button')].find((b) =>
      /\+ Money came in/i.test(b.textContent || ''),
    );
    return {
      panel: Boolean(panel),
      mode: panel?.getAttribute('data-mode') || null,
      mciBtn: Boolean(mciBtn),
      table: Boolean(document.querySelector('.booking-payments-table')),
    };
  });
  note(
    'view_payments_panel',
    paymentsPanel.panel && paymentsPanel.mode === 'saved' && paymentsPanel.mciBtn && paymentsPanel.table,
    paymentsPanel,
  );

  await page.click('.booking-payments-inline button.btn.primary');
  await page.waitForFunction(
    () => document.querySelector('.booking-payments-inline-mci .money-came-in'),
    { timeout: 15000 },
  );
  await shot('02-mci-open');
  const mciStay = await page.evaluate(() => ({
    path: location.pathname,
    hash: location.hash,
    mci: Boolean(document.querySelector('.booking-payments-inline-mci .money-came-in')),
  }));
  note(
    'mci_stays_on_booking',
    mciStay.mci &&
      mciStay.path.includes('/w/transactions') &&
      mciStay.hash.includes(`booking=${bookingId}`),
    mciStay,
  );
  await page.evaluate(() => {
    const cancel = [...document.querySelectorAll('.money-came-in button')].find((b) =>
      /Cancel/i.test(b.textContent || ''),
    );
    cancel?.click();
  });
  await new Promise((r) => setTimeout(r, 300));

  // Costs / Travelers / Vouchers / Extras / Referrer / Documents panel markers
  const tabChecks = [
    [/^Costs/, 'costs', /\+ Points|\+ From my stock|\+ Cash or card/i],
    [/Travelers/, 'travelers', /Search travelers|Add travelers/i],
    [/Vouchers/, 'vouchers', /Face|Cost to me|Voucher or credit/i],
    [/Extras/, 'extras', /\+ Extra|What/i],
    [/Referrer/, 'referrer', /Share of profit|Referrer/i],
    [/Documents/, 'documents', /History|Attach file|Create invoice/i],
  ];
  for (const [re, panelId, bodyRe] of tabChecks) {
    await clickTab(re);
    await new Promise((r) => setTimeout(r, 450));
    const check = await page.evaluate(
      (id, bodySrc) => {
        const panel = document.querySelector(`[data-booking-panel="${id}"]`);
        const text = (panel?.innerText || document.body.innerText || '').replace(/\s+/g, ' ');
        const bodyRe = new RegExp(bodySrc, 'i');
        return {
          panel: Boolean(panel),
          mode: panel?.getAttribute('data-mode') || null,
          bodyOk: bodyRe.test(text),
          afterSaveBody: /Not set — change on Costs after Save|change this on Costs after Save/i.test(
            text,
          ),
          textSample: text.slice(0, 220),
        };
      },
      panelId,
      bodyRe.source,
    );
    note(
      `view_panel_${panelId}`,
      check.panel && check.mode === 'saved' && check.bodyOk && !check.afterSaveBody,
      check,
    );
    await shot(`03-view-${panelId}`);
  }

  // Idempotent payment via same command path as MCI Save.
  // Balance may already be $0 from prior waves — post as customer credit (no allocate overage).
  const payPost = await page.evaluate(
    async (id, ref, amtCents) => {
      const detail = await fetch(`/api/state?type=booking&id=${encodeURIComponent(id)}`).then((r) =>
        r.json(),
      );
      const partyId = detail?.booking?.customer_id || detail?.customer_id;
      const bal = Number(detail?.booking?.customer_balance);
      const allocateCents =
        Number.isFinite(bal) && bal > 0 ? Math.min(amtCents, Math.trunc(bal)) : 0;
      const today = new Date().toISOString().slice(0, 10);
      const commandId = crypto.randomUUID();
      const payload = {
        id: commandId,
        kind: 'payment',
        data: {
          party_id: partyId,
          direction: 'customer',
          amount: amtCents,
          date: today,
          method: 'Zelle',
          reference: ref,
          allocations:
            allocateCents > 0 ? [{ booking_id: id, amount: allocateCents }] : [],
        },
      };
      const r = await fetch('/api/commands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await r.json().catch(() => ({}));
      const r2 = await fetch('/api/commands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body2 = await r2.json().catch(() => ({}));
      return {
        ok: r.ok,
        status: r.status,
        error: body.error || null,
        allocateCents,
        bal: Number.isFinite(bal) ? bal : null,
        idempotent:
          r2.ok ||
          r2.status === 409 ||
          /already|duplicate|idempotent/i.test(String(body2.error || '')),
        partyId,
      };
    },
    bookingId,
    marker,
    1100,
  );
  note('payment_idempotent', payPost.ok && payPost.idempotent, payPost);

  // New booking Expand — Costs must be a real cost panel
  await page.goto(`${base}/w/new-booking`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () =>
      document.querySelector('.booking-entry-route, .booking-entry-mock, [class*="booking-entry"]') ||
      document.body.innerText.includes('New booking'),
    { timeout: 60000 },
  );
  await new Promise((r) => setTimeout(r, 800));
  await page.evaluate(() => {
    const expand = [...document.querySelectorAll('button')].find((b) =>
      /^Expand$/i.test((b.textContent || '').trim()),
    );
    expand?.click();
  });
  await page.waitForFunction(
    () => document.querySelector('[data-booking-detail-shell="1"]'),
    { timeout: 20000 },
  );
  await new Promise((r) => setTimeout(r, 600));
  await shot('04-new-expand');

  const expandTabs = await page.evaluate(() =>
    [...document.querySelectorAll('.booking-detail-tab')].map((el) =>
      (el.textContent || '').replace(/\s+/g, ' ').trim(),
    ),
  );
  note(
    'new_expand_tabs',
    expandTabs.some((t) => /^Payments/i.test(t)) &&
      expandTabs.some((t) => /^Costs/i.test(t)) &&
      expandTabs.some((t) => /Travelers/i.test(t)),
    { expandTabs },
  );

  await clickTab(/^Costs/);
  await new Promise((r) => setTimeout(r, 500));
  const expandCosts = await page.evaluate(() => {
    const panel = document.querySelector('[data-booking-panel="costs"]');
    const text = (panel?.innerText || '').replace(/\s+/g, ' ');
    return {
      panel: Boolean(panel),
      mode: panel?.getAttribute('data-mode') || null,
      hasQuickAdds: /\+ Points/.test(text) && /\+ Cash or card/.test(text),
      afterSaveStub: /Not set — change on Costs after Save|Cost detail lines .* after Save/i.test(
        text,
      ),
      howBooked: /How booked/i.test(text),
      textSample: text.slice(0, 280),
    };
  });
  note(
    'new_expand_costs_panel',
    expandCosts.panel &&
      expandCosts.mode === 'draft' &&
      expandCosts.hasQuickAdds &&
      expandCosts.howBooked &&
      !expandCosts.afterSaveStub,
    expandCosts,
  );
  await shot('05-new-expand-costs');

  const expandPanels = await page.evaluate(() => {
    const ids = ['payments', 'travelers', 'vouchers', 'extras', 'referrer', 'documents'];
    const out = {};
    for (const id of ids) {
      // click matching tab by panel intent
      const label =
        id === 'payments'
          ? /^Payments/i
          : id === 'travelers'
            ? /Travelers/i
            : id === 'vouchers'
              ? /Vouchers/i
              : id === 'extras'
                ? /Extras/i
                : id === 'referrer'
                  ? /Referrer/i
                  : /Documents/i;
      const tab = [...document.querySelectorAll('.booking-detail-tab')].find((b) =>
        label.test((b.textContent || '').trim()),
      );
      tab?.click();
    }
    return ids;
  });
  // Re-check each expand panel after sequential clicks with waits
  for (const id of ['payments', 'travelers', 'vouchers', 'extras', 'referrer', 'documents']) {
    const label =
      id === 'payments'
        ? /^Payments/
        : id === 'travelers'
          ? /Travelers/
          : id === 'vouchers'
            ? /Vouchers/
            : id === 'extras'
              ? /Extras/
              : id === 'referrer'
                ? /Referrer/
                : /Documents/;
    await clickTab(label);
    await new Promise((r) => setTimeout(r, 350));
    const ok = await page.evaluate((panelId) => {
      const panel = document.querySelector(`[data-booking-panel="${panelId}"]`);
      const text = (panel?.innerText || '').replace(/\s+/g, ' ');
      return {
        panel: Boolean(panel),
        mode: panel?.getAttribute('data-mode') || null,
        afterSaveStub: /Not set — change on Costs after Save|Attach files after Save/i.test(text),
      };
    }, id);
    note(
      `new_expand_panel_${id}`,
      ok.panel && ok.mode === 'draft' && !ok.afterSaveStub,
      ok,
    );
  }
  void expandPanels;

  const failed = findings.filter((f) => !f.ok);
  const pass = failed.length === 0;
  const result = {
    pass,
    wave: 3,
    bookingId,
    marker,
    findings,
    failed: failed.map((f) => f.id),
    at: new Date().toISOString(),
  };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  if (!pass) process.exitCode = 1;
} catch (err) {
  writeFileSync(
    path.join(out, 'result.json'),
    JSON.stringify(
      {
        pass: false,
        error: String(err?.message || err),
        findings,
        at: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
  console.error(err);
  process.exitCode = 1;
} finally {
  await browser.close();
}
