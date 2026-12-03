/**
 * Feedback #5 — Hotel label Guests (local).
 * Artifacts: .data/ui-feedback1-guests/
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-feedback1-guests');
mkdirSync(out, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));
const stamp = Date.now().toString(36);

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
  const row = await page.$('.booking-mock-people-row');
  if (row) await row.screenshot({ path: file });
  else await page.screenshot({ path: file, fullPage: false });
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
  await page.waitForSelector('.booking-mock-traveler-control input', { timeout: 30000 });
  await new Promise((r) => setTimeout(r, 400));
}

async function fieldState() {
  return page.evaluate(() => {
    const label = document.querySelector('.booking-mock-travelers label');
    const input = document.querySelector('.booking-mock-traveler-control input');
    const pressed = document.querySelector(
      '.booking-mock-type-row[aria-label="Booking type"] .booking-mock-type-seg[aria-pressed="true"]',
    );
    return {
      type: (pressed?.textContent || '').trim(),
      label: (label?.textContent || '').trim(),
      placeholder: input?.getAttribute('placeholder') || '',
      aria: input?.getAttribute('aria-label') || '',
      chips: [...document.querySelectorAll('.booking-mock-traveler-control .traveler-chip')].map(
        (c) => (c.textContent || '').replace(/\s*×\s*$/, '').replace(/\s*NEW\s*/g, ' ').trim(),
      ),
    };
  });
}

async function clickType(name) {
  await page.evaluate((typeName) => {
    const btn = [...document.querySelectorAll('.booking-mock-type-seg')].find(
      (b) => (b.textContent || '').trim() === typeName,
    );
    btn?.click();
  }, name);
  await new Promise((r) => setTimeout(r, 250));
}

async function addChip(name) {
  const input = await page.$('.booking-mock-traveler-control input');
  await input.click({ clickCount: 3 });
  await page.keyboard.press('Backspace');
  await input.type(name, { delay: 15 });
  await new Promise((r) => setTimeout(r, 400));
  const clicked = await page.evaluate((label) => {
    const btn = [...document.querySelectorAll('#mock-traveler-matches button')].find((b) =>
      (b.textContent || '').includes(`Add “${label}”`) || (b.textContent || '').includes(`Add "${label}"`),
    );
    if (btn) {
      btn.click();
      return (btn.textContent || '').trim();
    }
    return '';
  }, name);
  if (!clicked) await page.keyboard.press('Enter');
  await new Promise((r) => setTimeout(r, 300));
  return clicked;
}

try {
  await login();
  await goNewBooking();

  const flightEmpty = await fieldState();
  record(
    'flight-empty',
    'Type Flight: label Travelers (Pax), empty hint Type first and last name',
    flightEmpty.type === 'Flight' &&
      flightEmpty.label === 'Travelers (Pax)' &&
      flightEmpty.placeholder === 'Type first and last name',
    flightEmpty,
  );

  const guestName = `QA Guest ${stamp}`;
  const addText = await addChip(guestName);
  const flightChip = await fieldState();
  record(
    'flight-chip',
    'Flight chip stays; placeholder Add another…; remove control still present',
    flightChip.label === 'Travelers (Pax)' &&
      flightChip.placeholder === 'Add another…' &&
      flightChip.chips.some((c) => c.includes(guestName)),
    { ...flightChip, addText },
  );
  const flightShot = await shot('flight-travelers');

  await clickType('Hotel');
  const hotel = await fieldState();
  record(
    'hotel',
    'Type Hotel: label Guests, placeholder Add guest…, chip kept',
    hotel.type === 'Hotel' &&
      hotel.label === 'Guests' &&
      hotel.placeholder === 'Add guest…' &&
      hotel.aria === 'Guests' &&
      hotel.chips.some((c) => c.includes(guestName)),
    hotel,
  );
  const hotelShot = await shot('hotel-guests');

  const second = `QA Guest Two ${stamp}`;
  const addGuestText = await addChip(second);
  const hotelTwo = await fieldState();
  record(
    'hotel-chip-ux',
    'Hotel still adds a chip under Guests; menu says new guest',
    hotelTwo.label === 'Guests' &&
      hotelTwo.placeholder === 'Add guest…' &&
      hotelTwo.chips.length >= 2 &&
      /new guest/i.test(addGuestText),
    { ...hotelTwo, addGuestText },
  );

  await page.focus('.booking-mock-traveler-control input');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await new Promise((r) => setTimeout(r, 250));
  const afterBackspace = await fieldState();
  record(
    'hotel-backspace',
    'Empty-input Backspace still removes the last guest chip',
    afterBackspace.chips.length === hotelTwo.chips.length - 1,
    { before: hotelTwo.chips.length, after: afterBackspace.chips.length, chips: afterBackspace.chips },
  );

  await clickType('Flight');
  const backFlight = await fieldState();
  record(
    'toggle-flight',
    'Switching Hotel → Flight restores Travelers (Pax) immediately',
    backFlight.type === 'Flight' &&
      backFlight.label === 'Travelers (Pax)' &&
      (backFlight.chips.length
        ? backFlight.placeholder === 'Add another…'
        : backFlight.placeholder === 'Type first and last name'),
    backFlight,
  );

  await clickType('Car');
  const car = await fieldState();
  record(
    'car',
    'Car keeps Travelers (Pax)',
    car.type === 'Car' && car.label === 'Travelers (Pax)',
    car,
  );

  await clickType('Other');
  const other = await fieldState();
  record(
    'other',
    'Other keeps Travelers (Pax)',
    other.type === 'Other' && other.label === 'Travelers (Pax)',
    other,
  );

  await clickType('Hotel');
  const hotelAgain = await fieldState();
  record(
    'toggle-hotel-again',
    'Switching back to Hotel shows Guests again',
    hotelAgain.type === 'Hotel' &&
      hotelAgain.label === 'Guests' &&
      hotelAgain.placeholder === 'Add guest…',
    hotelAgain,
  );

  const result = {
    pass: cases.every((c) => c.ok),
    shots: { flight: flightShot, hotel: hotelShot },
    cases,
  };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ pass: result.pass, cases: cases.map((c) => ({ id: c.id, ok: c.ok, label: c.label, placeholder: c.placeholder, type: c.type })) }, null, 2));
  if (!result.pass) process.exitCode = 1;
} catch (err) {
  console.error(err);
  writeFileSync(path.join(out, 'result.json'), JSON.stringify({ pass: false, error: String(err), cases }, null, 2));
  process.exitCode = 1;
} finally {
  await browser.close();
}
