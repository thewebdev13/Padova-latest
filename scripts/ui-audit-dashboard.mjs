import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-audit');
mkdirSync(out, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1100'],
  defaultViewport: { width: 1440, height: 1100 },
});
const page = await browser.newPage();
page.setDefaultTimeout(60000);

await page.goto(base + '/', { waitUntil: 'domcontentloaded' });

// API login with Origin (same as browser form)
const loginRes = await page.evaluate(
  async ({ base, email, password }) => {
    const r = await fetch(`${base}/api/auth`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: base,
      },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });
    const text = await r.text();
    return { status: r.status, text };
  },
  { base, email: creds.email, password: creds.password },
);
console.log('login', loginRes);
if (loginRes.status !== 200) {
  await page.screenshot({ path: path.join(out, 'login-failed.png') });
  await browser.close();
  process.exit(1);
}

await page.goto(base + '/w/dashboard', { waitUntil: 'networkidle2' });
await page.waitForFunction(
  () => document.querySelector('.dashboard-page, .sidebar, .dash-filter-bar'),
  { timeout: 45000 },
).catch(() => {});
await new Promise((r) => setTimeout(r, 2000));
await page.screenshot({ path: path.join(out, 'dashboard-1440.png'), fullPage: true });

const dashMetrics = await page.evaluate(() => {
  const root = document.querySelector('.dashboard-page');
  const filter = document.querySelector('.dash-filter-bar');
  const kpis = [...document.querySelectorAll('.dash-kpi')];
  const charts = [...document.querySelectorAll('.dash-chart-card')];
  const overflows = [];
  for (const el of document.querySelectorAll(
    '.dashboard-page .card, .dash-kpi, .dash-chart-card, .metric',
  )) {
    const r = el.getBoundingClientRect();
    if (r.right > window.innerWidth + 2) overflows.push(String(el.className).slice(0, 80));
  }
  return {
    hasDashboard: Boolean(root),
    hasFilter: Boolean(filter),
    kpiCount: kpis.length,
    chartCount: charts.length,
    incompleteLabels: kpis.filter((k) => /Incomplete/i.test(k.innerText)).length,
    emptyCharts: charts.filter((c) => c.querySelector('.dash-empty')).length,
    overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    overflows: overflows.slice(0, 8),
    bodySnippet: document.body.innerText.replace(/\s+/g, ' ').slice(0, 500),
  };
});
writeFileSync(path.join(out, 'dashboard-metrics.json'), JSON.stringify(dashMetrics, null, 2));
console.log('dashboard', dashMetrics);

await page.goto(base + '/w/new-booking', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1500));
const travelerSel = 'input.booking-mock-traveler-input, input[aria-label="Travelers"]';
await page.waitForSelector(travelerSel, { timeout: 20000 });
await page.click(travelerSel);
await page.type(travelerSel, 'dsfsd', { delay: 40 });
await new Promise((r) => setTimeout(r, 500));
await page.screenshot({ path: path.join(out, 'travelers-typing.png') });
const travelerMetrics = await page.evaluate(() => {
  const control = document.querySelector('.booking-mock-traveler-control');
  const chips = [
    ...document.querySelectorAll(
      '.booking-mock-traveler-control .traveler-chip, .booking-mock-tag',
    ),
  ];
  const input = document.querySelector(
    'input.booking-mock-traveler-input, input[aria-label="Travelers"]',
  );
  return {
    chipTexts: chips.map((c) => (c.textContent || '').trim()),
    inputValue: input?.value ?? null,
    pendingCount: document.querySelectorAll('.booking-mock-tag.is-pending').length,
    controlHeight: control ? Math.round(control.getBoundingClientRect().height) : null,
    hasResize: input ? getComputedStyle(input).resize : null,
  };
});
writeFileSync(path.join(out, 'travelers-metrics.json'), JSON.stringify(travelerMetrics, null, 2));
console.log('travelers', travelerMetrics);

// Tablet viewport
await page.setViewport({ width: 1024, height: 900 });
await page.goto(base + '/w/dashboard', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1200));
await page.screenshot({ path: path.join(out, 'dashboard-1024.png'), fullPage: true });
const tablet = await page.evaluate(
  () => document.documentElement.scrollWidth > window.innerWidth + 2,
);
console.log('tabletOverflow', tablet);

await browser.close();
