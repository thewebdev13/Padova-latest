import { mkdirSync, writeFileSync, readFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';
import {
  buildSidebarNavModel,
  sidebarPageLabel,
  type SidebarNavModel,
} from '../../src/lib/sidebar-nav.ts';
import { EMPLOYEE_PERMISSIONS, OWNER_PERMISSIONS } from '../../src/lib/permissions.ts';

const out = path.resolve('.tmp/prompt-sidebar-3-shots');
mkdirSync(out, { recursive: true });

const fullCaps = {
  canAssets: true,
  canCommissions: true,
  canRefunds: true,
  canPay: true,
  finance: true,
  canTotalProfit: true,
  viewPartnerships: true,
  manageUsers: true,
};
const editorCaps = {
  canAssets: true,
  canCommissions: false,
  canRefunds: true,
  canPay: true,
  finance: false,
  canTotalProfit: false,
  viewPartnerships: false,
  manageUsers: false,
};

const tiers = [
  {
    file: 'editor',
    actor: {
      id: 'e',
      name: 'Editor Staff',
      role: 'EMPLOYEE' as const,
      permissions: [...EMPLOYEE_PERMISSIONS],
    },
    caps: editorCaps,
  },
  {
    file: 'admin',
    actor: {
      id: 'a',
      name: 'Admin Staff',
      role: 'EMPLOYEE' as const,
      permissions: ['manage_settings', 'view_accounting', ...EMPLOYEE_PERMISSIONS],
    },
    caps: { ...fullCaps, manageUsers: false },
  },
  {
    file: 'super-admin',
    actor: {
      id: 'o',
      name: 'Owner',
      role: 'OWNER' as const,
      permissions: [...OWNER_PERMISSIONS],
    },
    caps: fullCaps,
  },
];

function renderSidebar(model: SidebarNavModel, forceMoreOpen?: boolean) {
  const moreOpen = forceMoreOpen ?? model.moreDefaultOpen;
  const item = (name: string, sub = '') =>
    `<button class="nav-item">${sidebarPageLabel(name)}</button>${sub}`;
  const daily = model.daily
    .map((n) => {
      if (n === 'Payments') {
        return item(n, `<button class="nav-item nav-item-sub">Money came in</button>`);
      }
      return item(n);
    })
    .join('\n');
  const advanced =
    model.showMore && moreOpen
      ? model.advanced.map((n) => item(n)).join('\n')
      : '';
  const more = model.showMore
    ? `<div class="sidebar-more"><button class="nav-label sidebar-more-toggle">MORE ${
        moreOpen ? '▴' : '▾'
      }</button>${advanced}</div>`
    : '';
  return `<aside class="sidebar open">
    <div class="brand">PADOVA · ${model.tierLabel}</div>
    <div class="nav-label">DAILY</div>
    ${daily}
    ${more}
    <div class="sidebar-bottom"><div class="workspace-mark"><strong>Padova Travel</strong><small>${model.tierLabel} nav</small></div></div>
  </aside>`;
}

const css = `
  body { margin:0; font: 14px/1.35 system-ui,sans-serif; background:#e8eee9; display:flex; gap:16px; padding:16px; align-items:flex-start; }
  .sidebar { width: 240px; min-height: 720px; background:#1f3d32; color:#d7e4dc; border-radius:12px; padding:14px 10px; box-sizing:border-box; }
  .brand { color:#fff; font-weight:700; margin:4px 8px 14px; font-size:13px; letter-spacing:.02em; }
  .nav-label { font-size:11px; letter-spacing:.08em; color:#9bb3a6; margin:12px 8px 6px; font-weight:700; }
  .nav-item { display:block; width:100%; text-align:left; border:0; background:transparent; color:#d7e4dc; padding:9px 10px; border-radius:8px; margin:2px 0; }
  .nav-item-sub { padding-left:22px; font-size:13px; color:#b7cfc2; }
  .sidebar-more { margin-top:8px; border-top:1px solid rgba(255,255,255,.08); padding-top:4px; }
  .sidebar-more-toggle { width:100%; display:flex; justify-content:space-between; background:transparent; border:0; color:#9bb3a6; font:inherit; font-size:11px; letter-spacing:.08em; font-weight:700; padding:8px; }
  .sidebar-bottom { margin-top:24px; padding:10px; border-top:1px solid rgba(255,255,255,.08); color:#9bb3a6; font-size:12px; }
  .col { display:flex; flex-direction:column; gap:8px; }
  h2 { margin:0; font-size:14px; color:#184536; }
`;

async function main() {
  const panels = tiers
    .map((t) => {
      const model = buildSidebarNavModel(t.actor, t.caps);
      const html = renderSidebar(model, t.file === 'admin' ? false : model.moreDefaultOpen);
      writeFileSync(path.join(out, `${t.file}-model.json`), JSON.stringify(model, null, 2));
      return `<div class="col"><h2>${model.tierLabel}</h2>${html}</div>`;
    })
    .join('\n');

  writeFileSync(
    path.join(out, 'tiers-fixture.html'),
    `<!doctype html><html><head><meta charset="utf-8"/><style>${css}</style></head><body>${panels}</body></html>`,
  );

  const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--window-size=920,900'],
    defaultViewport: { width: 920, height: 900 },
  });
  const page = await browser.newPage();
  await page.goto('file://' + path.join(out, 'tiers-fixture.html'), {
    waitUntil: 'domcontentloaded',
  });
  await page.screenshot({
    path: path.join(out, 'tiers-editor-admin-super.png'),
    fullPage: true,
  });

  const base = 'http://127.0.0.1:3000';
  const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(
    async ({ base, email, password }) => {
      await fetch(`${base}/api/auth`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: base },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
    },
    { base, email: creds.email, password: creds.password },
  );
  await page.goto(base + '/w/new-booking', { waitUntil: 'networkidle2' });
  await page.waitForSelector('.sidebar, #workspace-navigation', { timeout: 30000 });
  await new Promise((r) => setTimeout(r, 1200));
  const live = await page.evaluate(() => {
    const side = document.querySelector('.sidebar, #workspace-navigation');
    const text = (side?.textContent || '').replace(/\s+/g, ' ');
    const bookings = [...document.querySelectorAll('.nav-item')].find((b) =>
      /^Bookings/.test((b.textContent || '').trim()),
    );
    return {
      hasDaily: /DAILY/.test(text),
      hasMore: /MORE/.test(text),
      hasCompanies: /Companies/.test(text),
      bottomNavItems: side
        ? [...side.querySelectorAll('.sidebar-bottom .nav-item')].map((b) =>
            (b.textContent || '').trim(),
          )
        : [],
      bookingsActive: bookings?.classList.contains('active') || false,
      snippet: text.slice(0, 700),
    };
  });
  await page.screenshot({ path: path.join(out, 'live-super-admin-new-booking.png') });
  writeFileSync(path.join(out, 'live-check.json'), JSON.stringify(live, null, 2));
  console.log(JSON.stringify(live, null, 2));
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
