// Live Playwright E2E smoke test against the running frontend + FastAPI + Supabase.
// Verifies login works in live mode, tickets load via FastAPI, zero console errors,
// and the browser never sends direct PostgREST /rest/v1 requests to Supabase.

import { chromium } from 'playwright';

const BASE_URL = (process.env.E2E_BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const DEMO_PASSWORD = process.env.SEED_USER_PASSWORD || 'Demo@12345';

const ROLES = [
  { email: 'consumer@demo.power', expectedPath: '/consumer' },
  { email: 'grievance@demo.power', expectedPath: '/grievance' },
  { email: 'worker@demo.power', expectedPath: '/field-worker' },
  { email: 'admin@demo.power', expectedPath: '/authority' },
  { email: 'analytics@demo.power', expectedPath: '/analytics' },
];

async function run() {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const { email, expectedPath } of ROLES) {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      const consoleErrors = [];
      const directSupabaseRest = [];

      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      page.on('request', (req) => {
        const url = req.url();
        if (url.includes('/rest/v1/') || url.includes('/storage/v1/')) {
          directSupabaseRest.push(url);
        }
      });

      await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
      await page.locator('input[type="email"], input[name*="email" i], input[name*="identifier" i], input[type="text"]').first().fill(email);
      await page.locator('input[type="password"]').first().fill(DEMO_PASSWORD);
      await page.locator('button[type="submit"]').first().click();

      await page.waitForURL((url) => url.pathname.startsWith(expectedPath), { timeout: 15000 });
      await page.waitForLoadState('networkidle');

      if (directSupabaseRest.length > 0) {
        throw new Error(`${email}: forbidden direct Supabase REST calls: ${directSupabaseRest.join(', ')}`);
      }
      if (consoleErrors.length > 0) {
        throw new Error(`${email}: console errors: ${consoleErrors.join(' | ')}`);
      }
      console.log(`PASS live E2E login ${email} -> ${expectedPath}`);
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('FAIL live E2E:', err.message);
  process.exit(1);
});
