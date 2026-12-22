import { chromium } from 'playwright';
const BASE = 'http://localhost:5173';
const b = await chromium.launch();
const c = await b.newContext();
const p = await c.newPage();
await p.goto(BASE, { waitUntil: 'commit' });
await p.evaluate(() => { for (const k of ['pm_unified_session_v2', 'power_monitor_active_user_v2']) { localStorage.removeItem(k); sessionStorage.removeItem(k); } });
await p.goto(`${BASE}/login`, { waitUntil: 'commit' });
await p.waitForSelector('.login-card', { timeout: 60000 });
await p.locator('input[type="text"]').fill('worker');
await p.locator('input[type="password"]').fill('Field@123');
await p.locator('button[type="submit"]').click();
await p.waitForTimeout(4000);
await p.goto(`${BASE}/field-worker/tasks`, { waitUntil: 'commit' });
await p.waitForTimeout(3000);
const btns = () => p.evaluate(() => [...document.querySelectorAll('button')].map(x => x.textContent.trim()).filter(t => t && t.length < 40));
console.log('INITIAL:', JSON.stringify(await btns()));
await p.locator('button:has-text("Accept Work")').first().click();
await p.waitForTimeout(2000);
console.log('AFTER ACCEPT:', JSON.stringify(await btns()));
const start = p.locator('button:has-text("Start Work")').first();
if (await start.count()) { await start.click(); await p.waitForTimeout(2000); }
console.log('AFTER START:', JSON.stringify(await btns()));
const cd = p.locator('button:has-text("Confirm Done")').first();
if (await cd.count()) { await cd.click(); await p.waitForTimeout(2500); console.log('url:', p.url()); }
console.log('TICKETS', await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('ps6:tickets') || '[]').map(t => t.id + ':' + t.status))));
await b.close();
