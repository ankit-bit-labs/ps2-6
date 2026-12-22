import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const BASE = 'http://localhost:5173';
const OUT = process.argv[2] || 'tests/baseline';
const THEME = process.argv[3] || null;           // 'dark' | 'light' | null
const [VW, VH] = (process.argv[4] || '1440x900').split('x').map(Number);
fs.mkdirSync(OUT, { recursive: true });

const routes = JSON.parse(fs.readFileSync('tests/routes.json', 'utf8'));
const roles = [
  ['consumer', 'consumer', '/dashboard'],
  ['grievance', 'grievance', '/grievance'],
  ['fieldworker', 'worker', '/field-worker'],
  ['authority', 'admin', '/authority'],
  ['analytics', 'analytics', '/analytics'],
];
const PASSWORDS = {
  consumer: 'Consumer@123', grievance: 'Grievance@123', worker: 'Field@123',
  admin: 'Admin@123', analytics: 'Analytics@123',
};

const browser = await chromium.launch();
const results = [];

async function login(page, email, password) {
  await page.goto(`${BASE}/login`, { waitUntil: 'commit', timeout: 60000 });
  await page.waitForSelector('input[type="text"]', { timeout: 90000 });
  await page.waitForTimeout(1500);
  const remember = await page.$('input[type="checkbox"]');
  if (remember) await remember.uncheck().catch(() => {});
  await page.locator('input[type="text"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('button:has-text("Login"), button[type="submit"]').first().click();
  await page.waitForTimeout(5000);
}

for (const [role, email, first] of roles) {
  const ctx = await browser.newContext({ viewport: { width: VW || 1440, height: VH || 900 } });
  const page = await ctx.newPage();
  if (THEME) {
    await page.addInitScript((t) => { try { localStorage.setItem('pm:theme:last', t); } catch {} }, THEME);
  }
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
  page.on('response', (r) => { if (r.status() === 404) errors.push(`404 ${r.url()}`); });
  try {
    await login(page, email, PASSWORDS[email]);
    if (page.url().includes('/login')) throw new Error('still on /login after submit');
  } catch (e) {
    results.push({ role, error: `login failed: ${e.message.slice(0, 120)}` });
    await ctx.close();
    continue;
  }
  // ensure we start on the role home
  if (!page.url().includes(first)) await page.goto(`${BASE}${first}`, { waitUntil: 'commit', timeout: 60000 });
  await page.waitForTimeout(1500);
  for (const r of routes[role]) {
    const url = r === first ? page.url() : `${BASE}${r}`;
    const name = `${role}_${r.replace(/[\//]/g, '_').replace(/^_/, '') || 'home'}.png`;
    try {
      if (r !== first) await page.goto(url, { waitUntil: 'commit', timeout: 60000 });
      await page.waitForTimeout(3500);
      await page.screenshot({ path: path.join(OUT, name), fullPage: true });
      results.push({ role, route: r, file: name, errors: errors.splice(0) });
    } catch (e) {
      results.push({ role, route: r, error: e.message.slice(0, 120) });
    }
  }
  await ctx.close();
}

await browser.close();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(results, null, 2));
console.log(`Done. ${results.length} entries -> ${OUT}/report.json`);
for (const r of results.filter((x) => x.error)) console.log('ERR', r.role, r.route, r.error);
