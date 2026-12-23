// Communication E2E (demo mode).
// Verifies Authority sending to a person + consumer alias, receiving as
// Consumer and Field Worker, recipient isolation, read receipts, consumer
// reply, staff sending rules, templates, unified consumer notifications
// (search + category tabs + one unread count), old-route redirects,
// persistence after reload, welcome copy migration and layout at desktop +
// mobile widths.
//
// Usage: node tests/communication_centre_e2e.mjs
// (Expects the frontend dev/preview server at E2E_BASE_URL, default 5173.)

import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE_URL = (process.env.E2E_BASE_URL || 'http://localhost:5173').replace(/\/$/, '');
// Screenshots are written to <repo>/docs/communication-centre for the PR.
const SHOTS_DIR = fileURLToPath(new URL('../../docs/communication-centre/', import.meta.url));
fs.mkdirSync(SHOTS_DIR, { recursive: true });

const LOGINS = {
  admin: { identifier: 'admin', password: 'Admin@123' },
  analytics: { identifier: 'analytics', password: 'Analytics@123' },
  consumer: { identifier: 'consumer', password: 'Consumer@123' },
  worker: { identifier: 'worker', password: 'Field@123' },
  grievance: { identifier: 'grievance', password: 'Grievance@123' },
};

const SUBJECT = 'Planned maintenance notice';
const BODY = 'Scheduled maintenance on Feeder 5 tomorrow from 10:00 to 12:00. Please acknowledge.';
const REPLY_BODY = 'Acknowledged. We will switch off sensitive appliances during the window.';
const MOBILE_SUBJECT = 'Safety warning: Sector 9';

let checks = 0;
const assert = (condition, message) => {
  checks += 1;
  if (!condition) throw new Error(`ASSERT FAILED: ${message}`);
  console.log(`  PASS ${message}`);
};

const shot = async (page, name, fullPage = true) => {
  const file = path.join(SHOTS_DIR, name);
  await page.screenshot({ path: file, fullPage });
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
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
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

async function logout(page) {
  // The app-wide demo-mode status banner is fixed at the top and can overlap the
  // navbar at phone widths, so fall back to a DOM click when Playwright reports
  // pointer interception (the button itself is still clickable when unobstructed).
  const trigger = page.locator('.pm-profile-trigger');
  try {
    await trigger.click({ timeout: 2500 });
  } catch {
    await trigger.evaluate((el) => el.click());
  }
  const signOut = page.getByRole('menuitem', { name: 'Sign out' });
  await signOut.waitFor();
  try {
    await signOut.click({ timeout: 2500 });
  } catch {
    await signOut.evaluate((el) => el.click());
  }
  await page.waitForURL((url) => url.pathname.startsWith('/login'), { timeout: 15000 });
}

async function openCentre(page, minUnread = 7) {
  await page.goto(`${BASE_URL}/communication`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Communication', exact: true, level: 2 }).waitFor();
  await page.locator('.pm-comm-panel').waitFor();
  // Wait for NotificationProvider to finish seeding / loading for this session
  // so the header bell and inbox list are settled before assertions run.
  await page.waitForFunction(
    (minimum) => {
      const badge = document.querySelector('.pm-nav-bell-badge');
      const text = badge ? badge.textContent.trim() : '';
      const count = text === '99+' ? 999 : text ? Number(text) : 0;
      return (
        count >= minimum && document.querySelectorAll('.pm-notification-item').length > 0
      );
    },
    minUnread,
    { timeout: 10000 }
  );
}

const bellCount = async (page) => {
  const badge = page.locator('.pm-nav-bell-badge');
  if ((await badge.count()) === 0) return 0;
  const text = (await badge.first().textContent()).trim();
  return text === '99+' ? 999 : Number(text);
};

const unreadSummary = async (page) => {
  const sidebar = (await page.locator('.pm-side-count').first().textContent()).trim();
  const bell = (await page.locator('.pm-nav-bell-badge').first().textContent()).trim();
  const inboxTab = (await page.locator('#comm-tab-inbox .pm-filter-tab-count').textContent()).trim();
  const summary = (await page.locator('.pm-comm-inbox-actions .pm-toolbar-count').textContent()).trim();
  return { sidebar, bell, inboxTab, summary };
};

const inboxItem = (page, text) =>
  page.locator('.pm-notification-item', { hasText: text }).first();

const assertNoOverflow = async (page, label) => {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert(scrollWidth <= clientWidth + 1, `${label}: no horizontal overflow (${scrollWidth} <= ${clientWidth + 1})`);
};

async function runDesktop(browser) {
  console.log('\n=== DESKTOP (1440x950) ===');
  const { context, page, errors } = await newPage(browser, { width: 1440, height: 950 });

  // ---------- Authority: inbox, filters, pinned emergency ----------
  await login(page, 'admin');
  await openCentre(page);

  const tabs = await page.getByRole('tab').allTextContents();
  assert(
    ['Inbox', 'Compose', 'Sent', 'Templates'].every((label) => tabs.some((text) => text.startsWith(label))),
    'four tabs are rendered: Inbox, Compose, Sent, Templates'
  );

  const initialUnread = await bellCount(page);
  assert(initialUnread === 7, `header bell shows 7 seeded unread notifications (got ${initialUnread})`);
  assert(
    (await page.locator('.pm-side-link', { hasText: 'Communication' }).count()) === 1 &&
      (await page.locator('.pm-side-link', { hasText: 'Notifications' }).count()) === 0,
    'sidebar shows a single Communication entry and no Notifications entry'
  );
  const adminUnread = await unreadSummary(page);
  assert(
    adminUnread.sidebar === '7' &&
      adminUnread.bell === '7' &&
      adminUnread.inboxTab === '7' &&
      adminUnread.summary.startsWith('7 unread'),
    `sidebar badge, header bell, Inbox tab and summary share one unread count (got ${JSON.stringify(adminUnread)})`
  );

  const firstItem = page.locator('.pm-notification-item').first();
  assert((await firstItem.getAttribute('class')).includes('is-pinned'), 'unacknowledged Emergency is pinned first');
  assert((await firstItem.locator('.pm-priority-badge.is-emergency').count()) === 1, 'pinned item shows Emergency text badge');
  assert((await firstItem.locator('.pm-priority-badge.is-pinned').count()) === 1, 'pinned item shows Pinned badge');
  assert((await firstItem.locator('.pm-notification-sender').textContent()).trim().length > 0, 'inbox item shows sender');
  assert((await firstItem.locator('.pm-notification-dept').textContent()).trim().length > 0, 'inbox item shows department');
  assert((await firstItem.locator('.pm-notification-time').textContent()).trim().length > 0, 'inbox item shows time');
  assert(
    await firstItem.getByRole('button', { name: 'Delete notification' }).isDisabled(),
    'pinned Emergency delete button is disabled'
  );

  await page.selectOption('#comm-filter-department', 'Billing');
  const billingDepts = await page.locator('.pm-notification-item .pm-notification-dept').allTextContents();
  assert(billingDepts.length > 0 && billingDepts.every((dept) => dept === 'Billing'), 'department filter shows only Billing');
  await page.selectOption('#comm-filter-priority', 'important');
  const filteredBadges = await page.locator('.pm-notification-item .pm-priority-badge.is-important').count();
  const filteredItems = await page.locator('.pm-notification-item').count();
  assert(filteredItems === 1 && filteredBadges === 1, 'priority filter combines with department filter');
  await page.selectOption('#comm-filter-department', 'all');
  await page.selectOption('#comm-filter-priority', 'all');
  assert((await page.locator('.pm-notification-item').count()) === 7, 'all 7 notifications visible after clearing filters');

  // Search box and category tabs from the consumer page.
  const searchInput = page.getByLabel('Search notifications');
  await searchInput.fill('Metering');
  assert((await page.locator('.pm-notification-item').count()) === 1, 'search filters the inbox by text');
  await page.getByRole('button', { name: 'Clear search' }).click();
  assert((await searchInput.inputValue()) === '', 'clear search resets the query');
  assert((await page.locator('.pm-notification-item').count()) === 7, 'clearing search restores every notification');

  const categoryTabs = page.locator('.pm-comm-categories');
  await categoryTabs.getByRole('tab', { name: 'Electricity Bills', exact: true }).click();
  assert((await page.locator('.pm-notification-item').count()) === 1, 'category tab filters to Electricity Bills');
  await categoryTabs.getByRole('tab', { name: 'Important', exact: true }).click();
  assert((await page.locator('.pm-notification-item').count()) === 2, 'category tab filters to Important');
  await categoryTabs.getByRole('tab', { name: 'All', exact: true }).click();
  assert((await page.locator('.pm-notification-item').count()) === 7, 'All category tab restores every notification');

  await page.locator('.pm-comm-check input[type="checkbox"]').check();
  const unreadOnlyDepts = await page.locator('.pm-notification-item').count();
  assert(unreadOnlyDepts === 7, 'unread-only filter shows all 7 unread notifications');
  await page.locator('.pm-comm-check input[type="checkbox"]').uncheck();

  await shot(page, 'desktop-inbox-admin.png');

  // Acknowledge the pinned emergency.
  await firstItem.getByRole('button', { name: 'Acknowledge emergency' }).click();
  await page.waitForTimeout(150);
  const afterAck = await bellCount(page);
  assert(afterAck === initialUnread - 1, `bell drops to ${initialUnread - 1} after acknowledging Emergency (got ${afterAck})`);
  assert(
    (await page.locator('.pm-notification-item.is-pinned').count()) === 0,
    'acknowledged Emergency is no longer pinned'
  );
  const acknowledged = page.locator('.pm-notification-item', { hasText: 'Transformer overload warning' }).first();
  assert(
    !(await acknowledged.getByRole('button', { name: 'Delete notification' }).isDisabled()),
    'acknowledged Emergency can now be deleted'
  );

  // ---------- Templates pre-fill Compose ----------
  await page.getByRole('tab', { name: /Templates/ }).click();
  assert((await page.locator('.pm-comm-template').count()) === 4, 'four templates are listed');
  const templateTitles = await page.locator('.pm-comm-template h4').allTextContents();
  assert(
    ['Planned outage', 'Payment reminder', 'Safety warning', 'Task assignment'].every((title) =>
      templateTitles.includes(title)
    ),
    'template titles are Planned outage, Payment reminder, Safety warning, Task assignment'
  );
  await shot(page, 'desktop-templates-admin.png');

  await page.locator('.pm-comm-template', { hasText: 'Planned outage' }).getByRole('button').click();
  await page.locator('form.pm-comm-compose').waitFor();
  assert((await page.locator('#comm-subject').inputValue()) === 'Planned power outage notice', 'template pre-fills subject');
  assert((await page.locator('#comm-message').inputValue()).includes('planned power outage'), 'template pre-fills message');
  assert(
    (await page.locator('.pm-comm-priority-btn.is-important').getAttribute('aria-pressed')) === 'true',
    'template pre-fills priority'
  );
  assert((await page.locator('[data-testid="recipient-count"]').textContent()).includes('0 recipients'), 'template does not pick recipients');

  // ---------- Compose: Authority -> Consumer alias + Worker ----------
  await page.getByRole('button', { name: 'Clear' }).click();
  assert((await page.locator('#comm-subject').inputValue()) === '', 'Clear resets the compose draft');

  const consumerRow = page.locator('.pm-comm-person', { hasText: 'Meter 001' });
  assert((await consumerRow.count()) === 1, 'consumer is listed only as alias "Meter 001"');
  assert(!(await page.locator('.pm-comm-people-list').innerText()).includes('Arjun Kumar Mohanty'), 'consumer real name is not listed');
  await consumerRow.locator('input.pm-checkbox').check();
  await page.locator('.pm-comm-person', { hasText: 'Rajesh Kumar Sharma' }).locator('input.pm-checkbox').check();
  assert((await page.locator('[data-testid="recipient-count"]').textContent()).includes('2 recipients'), 'recipient count shows 2');

  await page.locator('#comm-subject').fill(SUBJECT);
  await page.locator('#comm-message').fill(BODY);
  await page.locator('.pm-comm-priority-btn.is-important').click();
  await shot(page, 'desktop-compose-admin.png');

  await page.locator('form.pm-comm-compose button[type="submit"]').click();
  const modal = page.locator('.pm-modal');
  await modal.waitFor();
  assert((await modal.innerText()).includes('Confirm sending'), 'confirmation modal opens before sending');
  assert((await modal.locator('[data-testid="confirm-recipient-count"]').textContent()).includes('2 recipients'), 'confirmation shows recipient count');
  assert((await modal.innerText()).includes('Meter 001'), 'confirmation lists consumer alias');
  await shot(page, 'desktop-confirm-admin.png');

  await modal.getByRole('button', { name: 'Send message' }).click();
  await modal.waitFor({ state: 'hidden' });
  await page.locator('.pm-comm-sent-item').first().waitFor();
  const sentItem = page.locator('.pm-comm-sent-item', { hasText: SUBJECT }).first();
  assert((await sentItem.innerText()).includes('0 of 2 read'), 'Sent shows "0 of 2 read"');
  assert((await sentItem.innerText()).includes('Meter 001'), 'Sent shows consumer alias');
  assert((await sentItem.innerText()).includes('Rajesh Kumar Sharma'), 'Sent shows other recipient for sender');
  await shot(page, 'desktop-sent-admin.png');

  // Persistence after reload.
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: /Sent/ }).click();
  await page.locator('.pm-comm-sent-item', { hasText: SUBJECT }).first().waitFor();
  assert((await page.locator('.pm-comm-sent-item', { hasText: SUBJECT }).first().innerText()).includes('0 of 2 read'), 'Sent message persists after reload');
  await logout(page);

  // ---------- Consumer receives, bell accurate, replies ----------
  await login(page, 'consumer');
  // Old consumer notification route redirects to the unified Communication page.
  await page.goto(`${BASE_URL}/consumer/notifications`, { waitUntil: 'networkidle' });
  await page.waitForURL((url) => url.pathname === '/communication', { timeout: 10000 });
  await page.getByRole('heading', { name: 'Communication', exact: true, level: 2 }).waitFor();
  await page.locator('.pm-comm-panel').waitFor();
  await page.waitForFunction(() => document.querySelectorAll('.pm-notification-item').length > 0, null, {
    timeout: 10000,
  });
  const consumerBell = await bellCount(page);
  assert(
    consumerBell === 11,
    `consumer bell shows 11 unread (7 seeded + 3 migrated consumer + 1 new, got ${consumerBell})`
  );
  const consumerUnread = await unreadSummary(page);
  assert(
    consumerUnread.sidebar === '11' &&
      consumerUnread.bell === '11' &&
      consumerUnread.inboxTab === '11' &&
      consumerUnread.summary.startsWith('11 unread'),
    `consumer sidebar badge, bell, Inbox tab and summary share one unread count (got ${JSON.stringify(consumerUnread)})`
  );
  assert(
    (await page.locator('.pm-side-link', { hasText: 'Communication' }).count()) === 1 &&
      (await page.locator('.pm-side-link', { hasText: 'Notifications' }).count()) === 0,
    'consumer sidebar shows a single Communication entry'
  );
  assert(
    (await page.locator('.pm-notification-item', { hasText: 'Your electricity bill has been generated' }).count()) === 1 &&
      (await page.locator('.pm-notification-item', { hasText: 'Rooftop solar & ToD tariff awareness' }).count()) === 1,
    'migrated consumer notifications appear in the unified inbox'
  );
  const consumerItem = inboxItem(page, SUBJECT);
  await consumerItem.waitFor();
  const consumerText = await consumerItem.innerText();
  assert(consumerText.includes('A. Pattnaik'), 'consumer sees sender name');
  assert(consumerText.includes('Directorate of Power Operations'), 'consumer sees sender department');
  assert((await consumerItem.locator('.pm-priority-badge.is-important').count()) === 1, 'consumer sees Important priority');
  assert(!consumerText.includes('Rajesh Kumar Sharma'), 'consumer does not see the other recipient');
  assert(!consumerText.includes('Metr') && !consumerText.includes('Meter 001'), 'consumer does not see own alias in the message');
  await shot(page, 'desktop-inbox-consumer.png');

  await consumerItem.getByRole('button', { name: 'Mark as read' }).click();
  await page.waitForTimeout(150);
  assert((await bellCount(page)) === consumerBell - 1, 'consumer bell count decrements on mark read');
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('.pm-comm-panel').waitFor();
  const consumerReloaded = inboxItem(page, SUBJECT);
  await consumerReloaded.waitFor();
  assert((await consumerReloaded.getAttribute('class')).includes('is-read'), 'inbox message persists as read after reload');
  assert((await bellCount(page)) === consumerBell - 1, 'bell count stays accurate after reload');

  // Consumers cannot compose or use templates.
  await page.getByRole('tab', { name: /Compose/ }).click();
  assert(
    (await page.locator('.pm-comm-panel').innerText()).includes('Consumers can only receive messages and reply'),
    'consumer Compose tab explains receive-and-reply only'
  );
  await page.getByRole('tab', { name: /Templates/ }).click();
  assert(
    (await page.locator('.pm-comm-panel').innerText()).includes('Consumers can only receive messages and reply'),
    'consumer Templates tab is blocked'
  );

  // Reply from Inbox.
  await page.getByRole('tab', { name: /Inbox/ }).click();
  await inboxItem(page, SUBJECT).getByRole('button', { name: /^Reply to / }).click();
  await page.locator('form.pm-comm-compose').waitFor();
  assert((await page.locator('[data-testid="locked-recipient"]').innerText()).includes('A. Pattnaik'), 'consumer reply locks recipient');
  assert((await page.locator('#comm-subject').inputValue()) === `Re: ${SUBJECT}`, 'reply pre-fills subject with Re:');
  await page.locator('#comm-message').fill(REPLY_BODY);
  await page.locator('form.pm-comm-compose button[type="submit"]').click();
  const replyModal = page.locator('.pm-modal');
  await replyModal.waitFor();
  await replyModal.getByRole('button', { name: 'Send reply' }).click();
  await replyModal.waitFor({ state: 'hidden' });
  await page.locator('.pm-comm-sent-item').first().waitFor();
  const replySent = page.locator('.pm-comm-sent-item', { hasText: `Re: ${SUBJECT}` }).first();
  const replySentText = await replySent.innerText();
  assert(replySentText.includes('Reply'), 'consumer reply is marked as Reply in Sent');
  assert(replySentText.includes('0 of 1 read'), 'consumer reply shows "0 of 1 read"');
  await shot(page, 'desktop-sent-consumer.png');
  await logout(page);

  // ---------- Worker receives with no other-recipient leakage ----------
  await login(page, 'worker');
  await openCentre(page);
  const workerBell = await bellCount(page);
  assert(workerBell === 8, `worker bell shows 8 unread (got ${workerBell})`);
  const workerItem = inboxItem(page, SUBJECT);
  await workerItem.waitFor();
  const workerText = await workerItem.innerText();
  assert(workerText.includes('A. Pattnaik'), 'worker sees sender name');
  assert(!workerText.includes('Meter 001'), 'worker does not see the consumer recipient alias');
  assert(!workerText.includes('Gopal Mishra'), 'worker does not see unrelated accounts');
  assert(!workerText.includes('Arjun Kumar Mohanty'), 'worker does not see any consumer real name');
  await workerItem.getByRole('button', { name: 'Mark as read' }).click();
  await page.waitForTimeout(150);
  assert((await bellCount(page)) === workerBell - 1, 'worker bell count decrements on mark read');

  await page.getByRole('tab', { name: /Compose/ }).click();
  await page.locator('form.pm-comm-compose').waitFor();
  const restrictedRows = await page.locator('.pm-comm-person.is-disabled').count();
  assert(restrictedRows >= 1, 'staff cannot select restricted recipients (consumer rows disabled)');
  const meterRow = page.locator('.pm-comm-person', { hasText: 'Meter 001' });
  assert(
    (await meterRow.getAttribute('class')).includes('is-disabled') && (await meterRow.innerText()).includes('Restricted'),
    'field staff cannot message consumers'
  );
  const adminRow = page.locator('.pm-comm-person', { hasText: 'A. Pattnaik' });
  assert(!(await adminRow.getAttribute('class')).includes('is-disabled'), 'field staff can message Authority');
  await page.locator('.pm-comm-mode-btn', { hasText: 'Group' }).click();
  const groupLabels = await page.locator('.pm-comm-group strong').allTextContents();
  assert(groupLabels.some((label) => label.includes('Authority')), 'staff group list includes Authority');
  assert(!groupLabels.some((label) => label.includes('Consumer')), 'staff group list excludes consumers');
  await shot(page, 'desktop-compose-worker-groups.png');
  await logout(page);

  // ---------- Authority sees read receipts and alias reply ----------
  await login(page, 'admin');
  await openCentre(page);
  const aliasReply = inboxItem(page, `Re: ${SUBJECT}`);
  await aliasReply.waitFor();
  assert((await aliasReply.innerText()).includes('Meter 001'), 'Authority sees consumer reply sender as "Meter 001"');
  assert(!(await aliasReply.innerText()).includes('Arjun Kumar Mohanty'), 'consumer real name never appears');

  await page.getByRole('tab', { name: /Sent/ }).click();
  const sentRead = page.locator('.pm-comm-sent-item', { hasText: SUBJECT }).first();
  await sentRead.waitFor();
  const sentReadText = await sentRead.innerText();
  assert(sentReadText.includes('2 of 2 read'), 'Sent updates to "2 of 2 read" after both recipients read');
  await shot(page, 'desktop-sent-admin-read.png');
  await logout(page);

  assert(errors.length === 0, `no console/page errors on desktop (${errors.join(' | ')})`);
  await context.close();
}

async function runWelcomeMigration(browser) {
  console.log('\n=== WELCOME COPY MIGRATION ===');
  const { context, page, errors } = await newPage(browser, { width: 1280, height: 850 });
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.setItem(
      'pm_unified_notifications_v1',
      JSON.stringify([
        {
          id: 'NTF-LEGACY',
          userId: 'USR-001',
          title: 'Welcome, Authority',
          message: 'Authority / Super Admin workspace is ready. Use the sidebar to open your assigned dashboards.',
          type: 'info',
          read: false,
          createdAt: new Date().toISOString(),
        },
      ])
    );
  });
  await login(page, 'admin');
  await openCentre(page, 1);
  const text = await page.locator('.pm-notif-list').innerText();
  assert(text.includes('Open your assigned pages from the sidebar.'), 'saved legacy welcome copy is migrated');
  assert(!text.includes('assigned dashboards'), 'legacy dashboards copy is gone');
  assert((await bellCount(page)) === 1, 'migrated notification still counts once as unread');
  assert(errors.length === 0, `no console/page errors during migration (${errors.join(' | ')})`);
  await context.close();
}

async function runMobile(browser) {
  console.log('\n=== MOBILE (390x844) ===');
  const { context, page, errors } = await newPage(browser, { width: 390, height: 844 }, true);

  await login(page, 'admin');
  await openCentre(page);
  await assertNoOverflow(page, 'mobile Inbox');
  assert((await bellCount(page)) === 7, 'mobile header bell shows 7 unread');
  await shot(page, 'mobile-inbox-admin.png');

  await page.getByRole('tab', { name: /Templates/ }).click();
  await assertNoOverflow(page, 'mobile Templates');
  await shot(page, 'mobile-templates-admin.png');

  await page.locator('.pm-comm-template', { hasText: 'Safety warning' }).getByRole('button').click();
  await page.locator('form.pm-comm-compose').waitFor();
  assert((await page.locator('#comm-subject').inputValue()) === 'Safety warning: stay away from damaged electrical equipment', 'mobile template pre-fills subject');
  assert(
    (await page.locator('.pm-comm-priority-btn.is-emergency').getAttribute('aria-pressed')) === 'true',
    'Safety warning template pre-fills Emergency priority'
  );
  await page.locator('#comm-subject').fill(MOBILE_SUBJECT);
  await page.locator('#comm-message').fill('Damaged transformer reported near Sector 9. Stay clear until field crews arrive.');
  await assertNoOverflow(page, 'mobile Compose');
  await shot(page, 'mobile-compose-admin.png');

  // Group selection by role.
  await page.locator('.pm-comm-mode-btn', { hasText: 'Group' }).click();
  const consumerGroup = page.locator('.pm-comm-group', { hasText: 'Consumer' });
  assert((await consumerGroup.count()) >= 1, 'Authority can target Consumer role group');
  assert((await consumerGroup.first().innerText()).includes('1 recipient'), 'Consumer role group shows 1 recipient');
  await consumerGroup.first().click();
  assert((await page.locator('[data-testid="recipient-count"]').textContent()).includes('1 recipient '), 'group selection updates recipient count');
  await page.locator('form.pm-comm-compose button[type="submit"]').click();
  const modal = page.locator('.pm-modal');
  await modal.waitFor();
  await assertNoOverflow(page, 'mobile confirm modal');
  await shot(page, 'mobile-confirm-admin.png', false);
  await modal.getByRole('button', { name: 'Send message' }).click();
  await modal.waitFor({ state: 'hidden' });
  await page.locator('.pm-comm-sent-item').first().waitFor();
  await assertNoOverflow(page, 'mobile Sent');
  assert((await page.locator('.pm-comm-sent-item').first().innerText()).includes('0 of 1 read'), 'mobile Sent shows "0 of 1 read"');
  await shot(page, 'mobile-sent-admin.png');
  await logout(page);

  await login(page, 'consumer');
  await openCentre(page);
  await assertNoOverflow(page, 'mobile consumer Inbox');
  const item = inboxItem(page, MOBILE_SUBJECT);
  await item.waitFor();
  assert((await item.getAttribute('class')).includes('is-pinned'), 'mobile unacknowledged Emergency is pinned top');
  assert((await item.locator('.pm-priority-badge.is-emergency').count()) === 1, 'mobile Emergency shows red text badge');
  assert((await bellCount(page)) === 11, 'mobile consumer bell shows 11 unread');
  const itemText = await item.innerText();
  assert(!itemText.includes('Arjun') && !itemText.includes('Consumer role'), 'mobile consumer does not see group/other recipient details');
  await shot(page, 'mobile-inbox-consumer.png');

  await item.getByRole('button', { name: 'Acknowledge emergency' }).click();
  await page.waitForTimeout(150);
  assert((await bellCount(page)) === 10, 'mobile bell count decrements after acknowledging Emergency');
  await assertNoOverflow(page, 'mobile consumer Inbox after acknowledge');
  await logout(page);

  assert(errors.length === 0, `no console/page errors on mobile (${errors.join(' | ')})`);
  await context.close();
}

async function runRoleSmoke(browser) {
  console.log('\n=== ROLE SMOKE (analytics, grievance) ===');
  const roles = ['analytics', 'grievance'];
  for (const role of roles) {
    const { context, page, errors } = await newPage(browser, { width: 1280, height: 850 });
    await login(page, role);
    // The old /notifications route redirects to /communication.
    await page.goto(`${BASE_URL}/notifications`, { waitUntil: 'networkidle' });
    await page.waitForURL((url) => url.pathname === '/communication', { timeout: 10000 });
    await page.getByRole('heading', { name: 'Communication', exact: true, level: 2 }).waitFor();
    await page.locator('.pm-notification-item').first().waitFor();
    const unread = await unreadSummary(page);
    assert(
      unread.sidebar === '7' &&
        unread.bell === '7' &&
        unread.inboxTab === '7' &&
        unread.summary.startsWith('7 unread'),
      `${role}: old route redirects and all unread counters show 7 (got ${JSON.stringify(unread)})`
    );
    await page.getByRole('tab', { name: /Compose/ }).click();
    await page.locator('form.pm-comm-compose').waitFor();
    assert(true, `${role}: Compose tab remains available`);
    await page.getByRole('tab', { name: /Templates/ }).click();
    assert((await page.locator('.pm-comm-template').count()) === 4, `${role}: four templates remain available`);
    assert((await page.getByRole('button', { name: 'Compose' }).count()) >= 1, `${role}: Compose page action remains available`);
    assert(errors.length === 0, `${role}: no console/page errors (${errors.join(' | ')})`);
    await context.close();
  }
}

async function main() {
  // Use the locally installed Chrome unless a bundled Playwright browser is available.
  const browser = await chromium.launch({ headless: true, channel: process.env.PW_CHANNEL || 'chrome' });
  try {
    await runDesktop(browser);
    await runWelcomeMigration(browser);
    await runMobile(browser);
    await runRoleSmoke(browser);
    console.log(`\nALL COMMUNICATION E2E CHECKS PASSED (${checks} assertions)`);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error('\nE2E FAILED:', error.message);
  process.exit(1);
});
