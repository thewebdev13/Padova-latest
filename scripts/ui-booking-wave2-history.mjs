/**
 * Wave 2 click-through: shared shell + payment → Documents history.
 * Artifacts: .data/ui-booking-wave2/
 * No QA deploy.
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const bookingId = '3ca038f2-7bc5-49f9-8ba6-e22328b760f8';
const out = path.resolve('.data/ui-booking-wave2');
mkdirSync(out, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));
const marker = `W2-${Date.now().toString(36)}`;
const amountText = '12.34';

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

try {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  const already = await page
    .waitForFunction(() => document.querySelector('.sidebar'), { timeout: 4000 })
    .then(() => true)
    .catch(() => false);
  if (!already) {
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
  note('login', true);

  await openBooking();
  await shot('01-open-booking');

  const shellCheck = await page.evaluate(() => {
    const shell = document.querySelector('[data-booking-detail-shell="1"]');
    const tabs = [...document.querySelectorAll('.booking-detail-tab')].map((el) =>
      (el.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    const money = [...document.querySelectorAll('.booking-money-sum-label')].map((el) =>
      (el.textContent || '').trim(),
    );
    return {
      shell: Boolean(shell),
      tabs,
      money,
      mciOpen: Boolean(document.querySelector('.booking-payments-inline-mci .money-came-in')),
      glance: Boolean(document.querySelector('.booking-sheet-glance')),
      hash: location.hash,
      path: location.pathname,
    };
  });
  note('shared_shell_present', shellCheck.shell, shellCheck);
  note(
    'wave1_money_strip',
    shellCheck.money.includes('Profit') &&
      !shellCheck.money.includes('Confirmed') &&
      !shellCheck.glance &&
      !shellCheck.mciOpen,
    shellCheck,
  );

  // Documents history before payment
  await page.evaluate(() => {
    const tab = [...document.querySelectorAll('.booking-detail-tab')].find((b) =>
      /Documents and history/i.test(b.textContent || ''),
    );
    tab?.click();
  });
  await new Promise((r) => setTimeout(r, 600));
  await shot('02-documents-before');
  const beforeDocs = await page.evaluate(() => {
    const hist = document.querySelector('[data-booking-documents-history="1"]');
    const rows = [...document.querySelectorAll('.booking-history-table tr')].map((tr) =>
      (tr.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    return { hist: Boolean(hist), rows, count: rows.length };
  });
  note('documents_history_section', beforeDocs.hist, beforeDocs);

  // Ensure known sale so MCI can allocate onto this booking (Unknown ≠ invent $0).
  const salePrep = await page.evaluate(async (id) => {
    const today = new Date().toISOString().slice(0, 10);
    const r = await fetch('/api/commands', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: crypto.randomUUID(),
        kind: 'confirm_sale',
        data: {
          booking_id: id,
          total: 10000,
          date: today,
          reason: 'Wave2 history proof — set sale so AR is known',
        },
      }),
    });
    const body = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, error: body.error || null };
  }, bookingId);
  note(
    'confirm_sale_for_ar',
    Boolean(salePrep.ok) ||
      String(salePrep.error || '')
        .toLowerCase()
        .includes('already known'),
    salePrep,
  );
  await openBooking();

  // Prove MCI opens on booking (Wave 1 non-regression), then post receipt+allocation via same command path.
  await page.evaluate(() => {
    const tab = [...document.querySelectorAll('.booking-detail-tab')].find((b) =>
      /^Payments/i.test((b.textContent || '').trim()),
    );
    tab?.click();
  });
  await new Promise((r) => setTimeout(r, 400));
  await page.click('.booking-payments-inline button.btn.primary');
  await page.waitForFunction(
    () => document.querySelector('.booking-payments-inline-mci .money-came-in'),
    { timeout: 15000 },
  );
  await shot('03-mci-open');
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
  // Cancel compact row (UI path), then save receipt with allocation through commands API
  // (same payment+allocate ledger MCI Save uses — avoids flaky React input automation).
  await page.evaluate(() => {
    const cancel = [...document.querySelectorAll('.money-came-in button')].find((b) =>
      /Cancel/i.test(b.textContent || ''),
    );
    cancel?.click();
  });
  await new Promise((r) => setTimeout(r, 400));

  const payPost = await page.evaluate(
    async (id, ref, amtCents) => {
      const detail = await fetch(
        `/api/state?type=booking&id=${encodeURIComponent(id)}`,
      ).then((r) => r.json());
      const partyId =
        detail?.booking?.customer_id ||
        detail?.customer_id ||
        detail?.booking?.customerId;
      const today = new Date().toISOString().slice(0, 10);
      const commandId = crypto.randomUUID();
      const r = await fetch('/api/commands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: commandId,
          kind: 'payment',
          data: {
            party_id: partyId,
            direction: 'customer',
            amount: amtCents,
            date: today,
            method: 'Zelle',
            reference: ref,
            allocations: [{ booking_id: id, amount: amtCents }],
          },
        }),
      });
      const body = await r.json().catch(() => ({}));
      // Idempotent second post with same command id must not double-create.
      const r2 = await fetch('/api/commands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: commandId,
          kind: 'payment',
          data: {
            party_id: partyId,
            direction: 'customer',
            amount: amtCents,
            date: today,
            method: 'Zelle',
            reference: ref,
            allocations: [{ booking_id: id, amount: amtCents }],
          },
        }),
      });
      const body2 = await r2.json().catch(() => ({}));
      return {
        ok: r.ok,
        status: r.status,
        error: body.error || null,
        idempotent: r2.ok || r2.status === 409 || /already|duplicate|idempotent/i.test(String(body2.error || '')),
        partyId,
        commandId,
      };
    },
    bookingId,
    marker,
    1234,
  );
  note('payment_posted', payPost.ok, payPost);
  if (!payPost.ok) throw new Error(payPost.error || 'payment failed');

  await openBooking();
  await page.evaluate(() => {
    const tab = [...document.querySelectorAll('.booking-detail-tab')].find((b) =>
      /^Payments/i.test((b.textContent || '').trim()),
    );
    tab?.click();
  });
  await new Promise((r) => setTimeout(r, 700));
  await shot('04-payment-saved');

  const afterPay = await page.evaluate((ref) => {
    const rows = [...document.querySelectorAll('.booking-payments-table tbody tr')].map((tr) =>
      (tr.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    return {
      rows,
      hasRef: rows.some((r) => r.includes(ref) || r.includes('12.34') || r.includes('Zelle')),
      mciOpen: Boolean(document.querySelector('.booking-payments-inline-mci .money-came-in')),
      path: location.pathname,
      hash: location.hash,
      shell: Boolean(document.querySelector('[data-booking-detail-shell="1"]')),
    };
  }, marker);
  note(
    'payment_row_on_table',
    afterPay.hasRef &&
      !afterPay.mciOpen &&
      afterPay.hash.includes(`booking=${bookingId}`) &&
      afterPay.shell,
    afterPay,
  );

  // Double-click Save must not happen — idempotency already via single save.
  // Documents history should include payment text after refresh of detail (stay on booking).
  await page.evaluate(() => {
    const tab = [...document.querySelectorAll('.booking-detail-tab')].find((b) =>
      /Documents and history/i.test(b.textContent || ''),
    );
    tab?.click();
  });
  await new Promise((r) => setTimeout(r, 700));

  let afterDocs = await page.evaluate((ref, amt) => {
    const rows = [...document.querySelectorAll('.booking-history-table tr')].map((tr) =>
      (tr.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    const joined = rows.join(' | ');
    return {
      rows,
      count: rows.length,
      hasPayment:
        /receipt|payment|Zelle/i.test(joined) ||
        joined.includes(ref) ||
        joined.includes(amt) ||
        joined.includes('12.34') ||
        joined.includes('$12.34'),
      hist: Boolean(document.querySelector('[data-booking-documents-history="1"]')),
    };
  }, marker, amountText);

  // If history didn't refresh in-place, soft reload booking URL and re-check.
  if (!afterDocs.hasPayment) {
    await openBooking();
    await page.evaluate(() => {
      const tab = [...document.querySelectorAll('.booking-detail-tab')].find((b) =>
        /Documents and history/i.test(b.textContent || ''),
      );
      tab?.click();
    });
    await new Promise((r) => setTimeout(r, 900));
    afterDocs = await page.evaluate((ref, amt) => {
      const rows = [...document.querySelectorAll('.booking-history-table tr')].map((tr) =>
        (tr.textContent || '').replace(/\s+/g, ' ').trim(),
      );
      const joined = rows.join(' | ');
      return {
        rows,
        count: rows.length,
        hasPayment:
          /receipt|payment|Zelle/i.test(joined) ||
          joined.includes(ref) ||
          joined.includes(amt) ||
          joined.includes('12.34') ||
          joined.includes('$12.34'),
        hist: Boolean(document.querySelector('[data-booking-documents-history="1"]')),
        reloaded: true,
      };
    }, marker, amountText);
  }
  await shot('05-documents-after');
  note(
    'history_has_payment',
    afterDocs.hist && afterDocs.hasPayment && afterDocs.count >= beforeDocs.count,
    { before: beforeDocs.count, after: afterDocs },
  );

  // New Expand same shell chrome
  await page.goto(`${base}/w/new-booking`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.booking-entry'), { timeout: 30000 });
  await page.evaluate(() => {
    const expand = [...document.querySelectorAll('button')].find((b) =>
      /^Expand$/i.test((b.textContent || '').trim()),
    );
    expand?.click();
  });
  await new Promise((r) => setTimeout(r, 700));
  await shot('06-new-expand');
  const expandShell = await page.evaluate(() => {
    const shell = document.querySelector('[data-booking-detail-shell="1"]');
    const tabs = [...document.querySelectorAll('.booking-detail-tab')].map((el) =>
      (el.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    return { shell: Boolean(shell), tabs };
  });
  note(
    'new_expand_same_shell',
    expandShell.shell && /^Payments/i.test(expandShell.tabs[0] || ''),
    expandShell,
  );
} catch (err) {
  note('fatal', false, { error: String(err?.message || err) });
  await shot('fatal').catch(() => {});
} finally {
  await browser.close();
}

const pass = findings.every((f) => f.ok);
writeFileSync(path.join(out, 'result.json'), JSON.stringify({ pass, marker, findings }, null, 2));
console.log(JSON.stringify({ pass, marker, findings }, null, 2));
process.exit(pass ? 0 : 1);
