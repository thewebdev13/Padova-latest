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
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1200'],
  defaultViewport: { width: 1440, height: 1200 },
});
const page = await browser.newPage();
page.setDefaultTimeout(60000);
const consoleErrors = [];
page.on('pageerror', (e) => consoleErrors.push(String(e.message)));
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});

await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
const loginRes = await page.evaluate(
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
console.log('login', loginRes);
if (loginRes.status !== 200) {
  await page.screenshot({ path: path.join(out, 'login-failed.png') });
  await browser.close();
  process.exit(1);
}

await page.goto(base + '/w/dashboard', { waitUntil: 'networkidle2' });
await page.waitForSelector('.dashboard-page', { timeout: 45000 });
await new Promise((r) => setTimeout(r, 1500));

async function capture(width, height, name) {
  await page.setViewport({ width, height });
  await new Promise((r) => setTimeout(r, 600));
  await page.screenshot({ path: path.join(out, name), fullPage: true });
  return page.evaluate(() => {
    const root = document.querySelector('.dashboard-page');
    const hero = document.querySelector('.dash-hero');
    const main = document.querySelector('.dash-main-grid');
    const mid = document.querySelector('.dash-mid-grid');
    const bottom = document.querySelector('.dashboard-layout');
    const overflows = [];
    for (const el of document.querySelectorAll(
      '.dashboard-page .card, .dash-kpi, .dash-chart-card, .metric, .dash-hero',
    )) {
      const r = el.getBoundingClientRect();
      if (r.right > window.innerWidth + 2) overflows.push(String(el.className).slice(0, 60));
    }
    return {
      width: window.innerWidth,
      hasHero: Boolean(hero),
      hasMainGrid: Boolean(main),
      hasMidGrid: Boolean(mid),
      hasBottom: Boolean(bottom),
      kpiCount: document.querySelectorAll('.dash-kpi').length,
      chartCount: document.querySelectorAll('.dash-chart-card').length,
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
      scrollWidth: document.documentElement.scrollWidth,
      overflows: overflows.slice(0, 8),
      heroH: hero?.getBoundingClientRect().height ?? 0,
      mainCols: main ? getComputedStyle(main).gridTemplateColumns : '',
    };
  });
}

const results = {
  login: loginRes,
  desktop1440: await capture(1440, 1200, 'dashboard-redesign-1440.png'),
  desktop1280: await capture(1280, 1100, 'dashboard-redesign-1280.png'),
  laptop1024: await capture(1024, 1000, 'dashboard-redesign-1024.png'),
  tablet768: await capture(768, 1000, 'dashboard-redesign-768.png'),
  mobile390: await capture(390, 844, 'dashboard-redesign-390.png'),
  consoleErrors: consoleErrors.slice(0, 12),
};

writeFileSync(path.join(out, 'dashboard-redesign-metrics.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
await browser.close();

const bad =
  !results.desktop1440.hasHero ||
  !results.desktop1440.hasMainGrid ||
  results.desktop1440.overflowX ||
  results.laptop1024.overflowX ||
  results.consoleErrors.length > 0;
process.exit(bad ? 1 : 0);
