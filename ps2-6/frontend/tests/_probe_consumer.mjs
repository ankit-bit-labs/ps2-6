import { chromium } from 'playwright';
const BASE = 'http://localhost:5173';
const b = await chromium.launch();
const c = await b.newContext();
const p = await c.newPage();
// seed a ticket awaiting consumer confirmation before app JS runs
await p.addInitScript(() => {
  const seed = [{
    id: 'TKT-0004', consumer: 'M001', category: 'voltageFluctuation',
    subject: 'UI regression flicker test', description: 'Lights flickering.',
    status: 'awaiting_consumer', assigned_worker: 'PM-4082',
    consumer_confirmed: false, worker_confirmed: true,
    created_at: '2027-01-01T00:00:00Z', updated_at: '2027-01-01T01:00:00Z',
  }];
  localStorage.setItem('ps6:tickets', JSON.stringify(seed));
});
await p.goto(`${BASE}/login`, { waitUntil: 'commit' });
await p.waitForSelector('.login-card', { timeout: 60000 });
await p.locator('input[type="text"]').fill('consumer');
await p.locator('input[type="password"]').fill('Consumer@123');
await p.locator('button[type="submit"]').click();
await p.waitForTimeout(4000);
await p.goto(`${BASE}/consumer/complaints`, { waitUntil: 'commit' });
await p.waitForTimeout(3500);
const r = await p.evaluate(() => ({
  items: [...document.querySelectorAll('.complaint-item')].map((e) => e.textContent.trim().slice(0, 90)),
  hasTkt: document.body.innerText.includes('TKT-0004'),
  tabs: [...document.querySelectorAll('.segment-btn, [role=tab]')].map((e) => e.textContent.trim()),
  buttons: [...document.querySelectorAll('button')].map((e) => e.textContent.trim()).filter((t) => /solved|confirm/i.test(t)),
}));
console.log(JSON.stringify(r, null, 1));
await b.close();
