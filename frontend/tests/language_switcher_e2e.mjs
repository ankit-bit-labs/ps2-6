// Header language switcher E2E (demo mode).
// Verifies the globe switcher beside the theme toggle for every role:
// dropdown options, active checkmark, immediate translation + persistence after
// reload, keyboard access, /consumer/language redirect, sidebar/search cleanup,
// theme-matching style and mobile layout.
//
// Usage: node tests/language_switcher_e2e.mjs
// (Expects the frontend dev/preview server at E2E_BASE_URL, default 5173.)

import { chromium } from 'playwright';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const BASE_URL = (process.env.E2E_BASE_URL || 'http://localhost:5173').replace(/\/$/, '');
const SHOTS_DIR = fileURLToPath(new URL('../../docs/language-switcher/', import.meta.url));
fs.mkdirSync(SHOTS_DIR, { recursive: true });

const LOGINS = {
  admin: { identifier: 'admin', password: 'Admin@123' },
  analytics: { identifier: 'analytics', password: 'Analytics@123' },
  consumer: { identifier: 'consumer', password: 'Consumer@123' },
  worker: { identifier: 'worker', password: 'Field@123' },
  grievance: { identifier: 'grievance', password: 'Grievance@123' },
};

const LABELS = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
  or: 'ଓଡ଼ିଆ (Odia)',
};

const STORE_KEY = 'pm_portal_v2_store';

let checks = 0;
const assert = (condition, message) => {
  checks += 1;
  if (!condition) throw new Error(`ASSERT FAILED: ${message}`);
  console.log(`  PASS ${message}`);
};

const shot = async (page, name) => {
  await page.screenshot({ path: `${SHOTS_DIR}${name}`, fullPage: true });
  console.log(`  SHOT ${name}`);
};

async function newPage(browser, viewport, mobile = false) {
  const context = await browser.newContext({
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    // ApiStatusBanner probes the optional local backend; demo mode has none running.
    if ((message.location()?.url || '').includes('/api/health')) return;
    errors.push(`console: ${message.text()}`);
  });
  return { context, page, errors };
}

async function login(page, who) {
  const creds = LOGINS[who];
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
  await page.locator('input[name="identifier"]').fill(creds.identifier);
  await page.locator('input[name="password"]').fill(creds.password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 20000 });
  await page.waitForLoadState('networkidle');
}

const trigger = (page) => page.getByRole('button', { name: 'Change language' });
const themeButton = (page) => page.locator('.pm-navbar-actions .ui-theme-toggle:not(.ui-lang-trigger)');
const menu = (page) => page.locator('#ui-lang-menu');

async function openMenu(page) {
  // The app-wide demo-mode status banner is fixed at the top and can overlap
  // the navbar at phone widths, so fall back to a DOM click when obstructed.
  const button = trigger(page);
  const box = await button.boundingBox();
  const blocked = await page.evaluate(
    ({ x, y }) => Boolean(document.elementFromPoint(x, y)?.closest('[role="status"]')),
    { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  );
  if (blocked) await button.evaluate((el) => el.click());
  else await button.click();
  await menu(page).waitFor();
}

async function assertMenuState(page, expectedCode, label) {
  const items = menu(page).locator('.ui-lang-item');
  assert((await items.count()) === 3, `${label}: dropdown lists three languages`);
  const labels = await items.locator('.ui-lang-item-label').allTextContents();
  assert(
    LABELS.en === labels[0] && LABELS.hi === labels[1] && LABELS.or === labels[2],
    `${label}: options are English, हिन्दी (Hindi), ଓଡ଼ିଆ (Odia) (got ${JSON.stringify(labels)})`
  );
  const checked = await items.evaluateAll((nodes) =>
    nodes.map((node) => ({
      label: node.querySelector('.ui-lang-item-label')?.textContent,
      checked: node.getAttribute('aria-checked'),
      hasCheck: Boolean(node.querySelector('.ui-lang-check')),
    }))
  );
  assert(
    checked.filter((item) => item.checked === 'true').length === 1 &&
      checked.find((item) => item.label === LABELS[expectedCode])?.checked === 'true',
    `${label}: only ${expectedCode} is marked active`
  );
  assert(
    checked.filter((item) => item.hasCheck).length === 1 &&
      checked.find((item) => item.label === LABELS[expectedCode])?.hasCheck === true,
    `${label}: checkmark sits beside the active language only`
  );
}

async function storedLanguage(page) {
  return page.evaluate((key) => {
    try {
      return JSON.parse(localStorage.getItem(key) || '{}').language;
    } catch {
      return null;
    }
  }, STORE_KEY);
}

async function selectLanguage(page, code, label) {
  const target = menu(page).locator('.ui-lang-item', { hasText: LABELS[code] });
  await target.click();
  await menu(page).waitFor({ state: 'hidden' });
  assert(
    (await page.evaluate(() => document.documentElement.lang)) === code,
    `${label}: ${code} applies immediately to <html lang>`
  );
  assert((await storedLanguage(page)) === code, `${label}: ${code} is persisted to the portal store`);
}

async function testRole(browser, role, { consumer = false } = {}) {
  console.log(`\n=== ROLE: ${role} ===`);
  const { context, page, errors } = await newPage(browser, { width: 1366, height: 900 });
  await login(page, role);

  // Switcher lives in the header beside the sun/moon theme button.
  await trigger(page).waitFor();
  assert(await trigger(page).isVisible(), `${role}: header language button is visible`);
  assert(
    (await trigger(page).getAttribute('aria-label')) === 'Change language',
    `${role}: language button has an aria-label`
  );
  const themeBox = await themeButton(page).boundingBox();
  const langBox = await trigger(page).boundingBox();
  assert(
    themeBox && langBox && Math.abs(themeBox.y - langBox.y) < 2 && langBox.x > themeBox.x &&
      langBox.x - (themeBox.x + themeBox.width) <= 12,
    `${role}: switcher sits directly beside the theme button`
  );
  const stylePairs = await page.evaluate(() => {
    const theme = document.querySelector('.pm-navbar-actions .ui-theme-toggle:not(.ui-lang-trigger)');
    const lang = document.querySelector('.pm-navbar-actions .ui-lang-trigger');
    const pick = (el) => {
      const css = getComputedStyle(el);
      return {
        width: css.width,
        height: css.height,
        borderRadius: css.borderRadius,
        background: css.backgroundColor,
        color: css.color,
        border: `${css.borderTopWidth} ${css.borderTopStyle} ${css.borderTopColor}`,
      };
    };
    return { theme: pick(theme), lang: pick(lang) };
  });
  assert(
    JSON.stringify(stylePairs.theme) === JSON.stringify(stylePairs.lang),
    `${role}: switcher matches the theme button's style`
  );

  // Sidebar no longer lists Language; header search no longer finds the old page.
  assert(
    (await page.locator('.pm-side-link', { hasText: 'Language' }).count()) === 0,
    `${role}: sidebar has no Language entry`
  );
  const search = page.locator('#pm-global-search');
  await search.click();
  await search.fill('language');
  await page.locator('#pm-global-search-results').waitFor();
  assert(
    (await page.locator('.pm-searchbar-result', { hasText: 'Language' }).count()) === 0,
    `${role}: header search does not list the retired Language page`
  );
  await search.fill('');

  // Dropdown contents, active checkmark and immediate switching.
  await openMenu(page);
  await assertMenuState(page, 'en', role);
  await shot(page, `desktop-${role}-menu-open.png`);
  await selectLanguage(page, 'hi', role);
  await openMenu(page);
  await assertMenuState(page, 'hi', role);
  await menu(page).waitFor();
  await page.keyboard.press('Escape');

  if (consumer) {
    assert(
      (await page.locator('.module-consumer').innerText()).includes('स्वागत'),
      'consumer: consumer portal switches to Hindi immediately'
    );
  }

  // Persists across a full refresh.
  await page.reload({ waitUntil: 'networkidle' });
  await trigger(page).waitFor();
  assert(
    (await page.evaluate(() => document.documentElement.lang)) === 'hi',
    `${role}: Hindi survives refresh`
  );
  await openMenu(page);
  await assertMenuState(page, 'hi', role);
  await page.keyboard.press('Escape');
  assert((await storedLanguage(page)) === 'hi', `${role}: stored language remains hi after refresh`);

  // Odia, then back to English.
  await openMenu(page);
  await selectLanguage(page, 'or', role);
  if (consumer) {
    assert(
      (await page.locator('.module-consumer').innerText()).includes('ସ୍ୱାଗତ'),
      'consumer: consumer portal switches to Odia immediately'
    );
  }
  await openMenu(page);
  await assertMenuState(page, 'or', role);
  await page.keyboard.press('Escape');

  await openMenu(page);
  await selectLanguage(page, 'en', role);
  if (consumer) {
    assert(
      (await page.locator('.module-consumer').innerText()).includes('Welcome Back'),
      'consumer: switching back to English restores English copy'
    );
  }

  // Keyboard access: Enter opens, arrows move, Escape closes and restores focus.
  await trigger(page).focus();
  await page.keyboard.press('Enter');
  await menu(page).waitFor();
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(120);
  const focusedRole = await page.evaluate(() => document.activeElement?.getAttribute('role'));
  assert(focusedRole === 'menuitemradio', `${role}: ArrowDown focuses a language option`);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(80);
  const focusedLabel = await page.evaluate(() => document.activeElement?.textContent || '');
  assert(focusedLabel.includes('हिन्दी'), `${role}: ArrowDown moves to the next language`);
  await page.keyboard.press('Escape');
  await menu(page).waitFor({ state: 'hidden' });
  assert(
    (await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Change language',
    `${role}: Escape closes the menu and restores trigger focus`
  );

  // Keyboard selection applies Hindi.
  await page.keyboard.press('ArrowDown');
  await menu(page).waitFor();
  await page.waitForTimeout(120);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await menu(page).waitFor({ state: 'hidden' });
  assert(
    (await page.evaluate(() => document.documentElement.lang)) === 'hi' &&
      (await storedLanguage(page)) === 'hi',
    `${role}: keyboard selection applies and saves Hindi`
  );

  if (consumer) {
    // /consumer/language redirects to the consumer dashboard.
    await page.goto(`${BASE_URL}/consumer/language`, { waitUntil: 'networkidle' });
    await page.waitForURL((url) => url.pathname === '/consumer/dashboard', { timeout: 10000 });
    assert(true, 'consumer: /consumer/language redirects to /consumer/dashboard');
    assert(
      (await page.getByRole('heading', { name: 'Language Preference' }).count()) === 0,
      'consumer: Language Preference page is gone'
    );
    await page.locator('.module-consumer').waitFor();
    assert(
      (await page.locator('.module-consumer').innerText()).includes('स्वागत'),
      'consumer: saved Hindi is applied after redirect and reload'
    );
  }

  assert(errors.length === 0, `${role}: no console/page errors (${errors.join(' | ')})`);
  await context.close();
}

async function runMobile(browser) {
  console.log('\n=== MOBILE (390x844) ===');
  const { context, page, errors } = await newPage(browser, { width: 390, height: 844 }, true);
  await login(page, 'consumer');
  await trigger(page).waitFor();
  assert(await trigger(page).isVisible(), 'mobile: language switcher is visible in the header');
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert(scrollWidth <= clientWidth + 1, 'mobile: no horizontal overflow with switcher');

  await openMenu(page);
  const box = await menu(page).boundingBox();
  assert(
    box && box.x >= 0 && box.x + box.width <= 390 && box.y >= 0,
    `mobile: dropdown stays inside the viewport (${JSON.stringify(box)})`
  );
  await assertMenuState(page, 'en', 'mobile');
  await shot(page, 'mobile-menu-open.png');
  await selectLanguage(page, 'or', 'mobile');
  assert(
    (await page.locator('.module-consumer').innerText()).includes('ସ୍ୱାଗତ'),
    'mobile: Odia applies immediately'
  );
  await page.reload({ waitUntil: 'networkidle' });
  await trigger(page).waitFor();
  assert(
    (await page.evaluate(() => document.documentElement.lang)) === 'or',
    'mobile: Odia persists after refresh'
  );
  await openMenu(page);
  await assertMenuState(page, 'or', 'mobile');
  await shot(page, 'mobile-odia-active.png');
  await page.keyboard.press('Escape');

  assert(errors.length === 0, `mobile: no console/page errors (${errors.join(' | ')})`);
  await context.close();
}

async function main() {
  const browser = await chromium.launch({ headless: true, channel: process.env.PW_CHANNEL || 'chrome' });
  try {
    await testRole(browser, 'admin');
    await testRole(browser, 'analytics');
    await testRole(browser, 'consumer', { consumer: true });
    await testRole(browser, 'worker');
    await testRole(browser, 'grievance');
    await runMobile(browser);
    console.log(`\nALL LANGUAGE SWITCHER E2E CHECKS PASSED (${checks} assertions)`);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error('\nE2E FAILED:', error.message);
  process.exit(1);
});
