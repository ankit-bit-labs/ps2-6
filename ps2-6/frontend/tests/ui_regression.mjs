import { chromium } from 'playwright';

const BASE = 'http://localhost:5173';
const b = await chromium.launch();
const ctx = await b.newContext();
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const ok = (name, cond, extra = '') => log(cond ? 'PASS' : 'FAIL', name, extra);

async function loginPage(user, pass) {
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: 'commit' });
  await p.evaluate(() => {
    for (const k of ['pm_unified_session_v2', 'power_monitor_active_user_v2']) {
      localStorage.removeItem(k); sessionStorage.removeItem(k);
    }
  });
  await p.goto(`${BASE}/login`, { waitUntil: 'commit' });
  await p.waitForSelector('.login-card', { timeout: 60000 });
  const remember = await p.$('input[type="checkbox"]');
  if (remember) await remember.uncheck().catch(() => {});
  await p.locator('input[type="text"]').fill(user);
  await p.locator('input[type="password"]').fill(pass);
  await p.locator('button[type="submit"]').click();
  await p.waitForTimeout(4000);
  if (p.url().includes('/login')) throw new Error(`login failed for ${user}`);
  return p;
}
const tickets = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('ps6:tickets') || '[]'));
const ticket = async (p, id) => (await tickets(p)).find((t) => t.id === id);

// ---------- 1. CONSUMER creates ----------
const cons = await loginPage('consumer', 'Consumer@123');
await cons.goto(`${BASE}/consumer/complaints`, { waitUntil: 'commit' });
await cons.waitForTimeout(3000);
await cons.fill('input[placeholder*="Street, pole"]', 'Regression Lane 7, Bhubaneswar');
await cons.fill('input[placeholder*="Brief summary"]', 'UI regression flicker test');
await cons.fill('textarea', 'Lights flickering since evening.');
await cons.click('button:has-text("Submit Complaint")');
await cons.waitForTimeout(2500);
const created = (await tickets(cons)).filter((t) => JSON.stringify(t).includes('UI regression'));
ok('consumer creates ticket', created.length === 1, created[0]?.id);
const tid = created[0].id;

// ---------- 2. GRIEVANCE sees + verifies + assigns ----------
const gr = await loginPage('grievance', 'Grievance@123');
await gr.goto(`${BASE}/grievance/complaints`, { waitUntil: 'commit' });
await gr.waitForTimeout(3000);
const seen = await gr.evaluate((id) => document.body.innerText.includes(id), tid);
ok('grievance sees ticket', seen);
await gr.goto(`${BASE}/grievance/complaints/${tid}`, { waitUntil: 'commit' });
await gr.waitForTimeout(2500);
for (const label of ['Verify Now', 'Verify Complaint', 'Verify']) {
  const btn = gr.locator(`button:has-text("${label}")`).first();
  if (await btn.count()) { await btn.click(); await gr.waitForTimeout(2000); break; }
}
await gr.goto(`${BASE}/grievance/assign`, { waitUntil: 'commit' });
await gr.waitForTimeout(3000);
await gr.selectOption('#assign-complaint', tid);
await gr.waitForTimeout(1200);
// verify the complaint if required, then pick worker card PM-4082
const vn = gr.locator('button:has-text("Verify Now")');
if (await vn.count()) { await vn.click(); await gr.waitForTimeout(1500); }
await gr.waitForTimeout(1000);
const picked = await gr.evaluate(() => {
  const card = [...document.querySelectorAll('.assign-emp-card')].find((e) => e.textContent.includes('PM-4082'));
  if (card) { card.click(); return card.textContent.trim().slice(0, 60); }
  return null;
});
log('   worker card picked:', picked);
await gr.waitForTimeout(800);
const cfm = gr.locator('button:has-text("Confirm Employee Assignment")');
if (await cfm.count()) { await cfm.click(); await gr.waitForTimeout(2500); }
let t = await ticket(cons, tid);
ok('grievance assigns PM-4082', /assigned/.test(t?.status || '') && /PM-4082/.test(JSON.stringify(t)), t?.status);

// ---------- 3. FIELD WORKER sees only theirs, works, confirms ----------
const fw = await loginPage('worker', 'Field@123');
await fw.goto(`${BASE}/field-worker/tasks`, { waitUntil: 'commit' });
await fw.waitForTimeout(3000);
const wHas = await fw.evaluate((id) => document.body.innerText.includes(id), tid);
ok('worker sees assigned ticket', wHas);
// step through on THIS ticket's card: Accept -> Start -> Confirm Done
const card = fw.locator('.work-card', { hasText: tid }).first();
for (const label of ['Accept Work', 'Start Work', 'Confirm Done']) {
  const btn = card.locator(`button:has-text("${label}")`).first();
  if (await btn.count()) { await btn.click(); await fw.waitForTimeout(2200); log('   clicked', label, '->', fw.url()); }
  else log('   no button:', label);
}
// inspection form if navigated there: fill required fields then submit
if (fw.url().includes('inspection')) {
  await fw.waitForTimeout(1500);
  // pick the work order whose label contains our ticket id
  const optVal = await fw.evaluate((id) => {
    const sel = document.querySelector('#confirm-work-select');
    if (!sel) return null;
    const opt = [...sel.options].find((o) => o.textContent.includes(id));
    return opt ? opt.value : sel.options[1]?.value || null;
  }, tid);
  log('   work order picked:', optVal);
  if (optVal) { await fw.selectOption('#confirm-work-select', optVal); await fw.waitForTimeout(800); }
  await fw.fill('#confirm-datetime', '2027-01-01T10:00');
  await fw.fill('#work-performed', 'Replaced fuse and tightened terminals. Voltage stable after repair.');
  await fw.fill('#completion-remarks', 'Site visited, fault corrected, readings normal.');
  await fw.locator('form button[type="submit"], button:has-text("Confirm Completion"), button:has-text("Confirm")').last().click();
  await fw.waitForTimeout(2500);
  log('   after submit url:', fw.url());
}
t = await ticket(cons, tid);
ok('worker confirms -> awaiting_consumer', /awaiting_consumer/.test(t?.status || ''), t?.status);

// ---------- 4. CONSUMER confirms -> solved ----------
// other roles' logins overwrote the shared localStorage active-user, so re-login
const cons2 = await loginPage('consumer', 'Consumer@123');
await cons2.goto(`${BASE}/consumer/complaints`, { waitUntil: 'commit' });
await cons2.waitForSelector('.complaint-item, .empty-state', { timeout: 60000 }).catch(() => {});
await cons2.waitForTimeout(1000);
// ensure the consumer's own view tab is active
await cons2.evaluate(() => {
  const tab = [...document.querySelectorAll('button, [role=tab], .segment-btn')].find((e) => /consumer view/i.test(e.textContent));
  if (tab) tab.click();
});
await cons2.waitForTimeout(1200);
const diag = await cons2.evaluate((id) => ({
  url: location.pathname,
  hasId: document.body.innerText.includes(id),
  items: document.querySelectorAll('.complaint-item').length,
  empty: !!document.querySelector('.empty-state'),
  snippet: (document.querySelector('main')?.innerText || '').replace(/\s+/g, ' ').slice(0, 220),
}), tid);
log('   consumer page diag:', JSON.stringify(diag));
log('   ticket consumer field:', (await tickets(cons2)).find((t) => t.id === tid)?.consumer);
// expand the complaint card, then click its Solved button
const clicked = await cons2.evaluate((id) => {
  const item = [...document.querySelectorAll('.complaint-item, [class*=complaint-item], tr, li')].find((el) => el.textContent.includes(id) && el.querySelector('button, [role=button]'));
  if (!item) return 'NO-ITEM';
  const header = item.querySelector('.complaint-header, [role=button], .complaint-item-head') || item;
  header.click();
  return 'expanded';
}, tid);
await cons2.waitForTimeout(1200);
const solved = await cons2.evaluate((id) => {
  const item = [...document.querySelectorAll('.complaint-item, [class*=complaint-item], tr, li')].find((el) => el.textContent.includes(id));
  if (!item) return null;
  const btn = [...item.querySelectorAll('button')].find((b) => /^solved/i.test(b.textContent.trim()) && !b.disabled);
  if (btn) { btn.click(); return btn.textContent.trim(); }
  return 'NO-BTN:' + [...item.querySelectorAll('button')].map((b) => b.textContent.trim()).join('|').slice(0, 120);
}, tid);
log('   consumer:', clicked, '->', solved);
await cons2.waitForTimeout(2500);
t = await ticket(cons, tid);
ok('consumer confirms -> solved', t?.status === 'solved', t?.status);

// ---------- 5. AUTHORITY counts ----------
const auth = await loginPage('admin', 'Admin@123');
await auth.goto(`${BASE}/authority`, { waitUntil: 'commit' });
await auth.waitForTimeout(3500);
const counts = await auth.evaluate(() => {
  const text = document.body.innerText;
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const hits = [];
  lines.forEach((l, i) => {
    if (/complaint|resolved|ticket/i.test(l)) hits.push(l.slice(0, 60) + (lines[i + 1] ? ' | ' + lines[i + 1].slice(0, 30) : ''));
  });
  return hits.slice(0, 12);
});
log('   authority complaint lines:', JSON.stringify(counts));

await b.close();
