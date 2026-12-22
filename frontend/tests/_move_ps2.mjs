// git mv + import rewrite for ps2 group (consumer + analytics modules + wrappers).
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const SRC = path.resolve('src');
const M = (o, n) => [o, n];
const MAP = Object.fromEntries([
  // consumer module
  M('modules/consumer/App.jsx', 'pages/ps2/ConsumerApp.jsx'),
  M('modules/consumer/module.css', 'styles/ps2/consumer-module.css'),
  M('modules/consumer/components/BottomNav.jsx', 'components/ps2/ConsumerBottomNav.jsx'),
  M('modules/consumer/components/ConsumptionChart.jsx', 'components/ps2/ConsumerConsumptionChart.jsx'),
  M('modules/consumer/components/Icons.jsx', 'components/ps2/ConsumerIcons.jsx'),
  M('modules/consumer/components/LogoutModal.jsx', 'components/ps2/ConsumerLogoutModal.jsx'),
  M('modules/consumer/components/MeterUpdateModal.jsx', 'components/ps2/ConsumerMeterUpdateModal.jsx'),
  M('modules/consumer/components/Sidebar.jsx', 'components/ps2/ConsumerSidebar.jsx'),
  M('modules/consumer/components/SkeletonLoader.jsx', 'components/ps2/ConsumerSkeletonLoader.jsx'),
  M('modules/consumer/components/SmartMeterChart.jsx', 'components/ps2/ConsumerSmartMeterChart.jsx'),
  M('modules/consumer/components/ToastContainer.jsx', 'components/ps2/ConsumerToastContainer.jsx'),
  M('modules/consumer/components/TopBar.jsx', 'components/ps2/ConsumerTopBar.jsx'),
  M('modules/consumer/data/initialData.js', 'services/consumerInitialData.js'),
  M('modules/consumer/data/mockRegistry.js', 'services/consumerMockRegistry.js'),
  M('modules/consumer/data/translations.js', 'services/consumerTranslations.js'),
  M('modules/consumer/pages/AccountPage.jsx', 'pages/ps2/ConsumerAccount.jsx'),
  M('modules/consumer/pages/ConsumptionPage.jsx', 'pages/ps2/ConsumerConsumption.jsx'),
  M('modules/consumer/pages/HelpSupportPage.jsx', 'pages/ps2/ConsumerHelpSupport.jsx'),
  M('modules/consumer/pages/HomePage.jsx', 'pages/ps2/ConsumerHome.jsx'),
  M('modules/consumer/pages/LanguagePage.jsx', 'pages/ps2/ConsumerLanguage.jsx'),
  M('modules/consumer/pages/NotificationsPage.jsx', 'pages/ps2/ConsumerNotifications.jsx'),
  M('modules/consumer/services/apiAdapter.js', 'services/consumerApiAdapter.js'),
  M('modules/consumer/services/apiClient.js', 'services/consumerApiClient.js'),
  M('modules/consumer/services/endpoints.js', 'services/consumerEndpoints.js'),
  M('modules/consumer/styles/animations.css', 'styles/ps2/consumer-animations.css'),
  M('modules/consumer/styles/components.css', 'styles/ps2/consumer-components.css'),
  M('modules/consumer/styles/layout.css', 'styles/ps2/consumer-layout.css'),
  M('modules/consumer/styles/pages.css', 'styles/ps2/consumer-pages.css'),
  M('modules/consumer/styles/variables.css', 'styles/ps2/consumer-variables.css'),
  M('modules/consumer/utils/billing.js', 'utils/consumerBilling.js'),
  M('modules/consumer/utils/storage.js', 'utils/consumerStorage.js'),
  // analytics module
  M('modules/analytics/PortalApp.jsx', 'pages/ps2/AnalyticsApp.jsx'),
  M('modules/analytics/module.css', 'styles/ps2/analytics-module.css'),
  M('modules/analytics/components/common/Charts.jsx', 'components/ps2/AnalyticsCharts.jsx'),
  M('modules/analytics/components/common/UI.jsx', 'components/ps2/AnalyticsUI.jsx'),
  M('modules/analytics/components/layout/MobileBottomNav.jsx', 'components/ps2/AnalyticsMobileBottomNav.jsx'),
  M('modules/analytics/components/layout/Sidebar.jsx', 'components/ps2/AnalyticsSidebar.jsx'),
  M('modules/analytics/components/layout/TopBar.jsx', 'components/ps2/AnalyticsTopBar.jsx'),
  M('modules/analytics/components/pages/AccountSettings.jsx', 'pages/ps2/AnalyticsAccountSettings.jsx'),
  M('modules/analytics/components/pages/AuthScreen.jsx', 'pages/ps2/AnalyticsAuthScreen.jsx'),
  M('modules/analytics/components/pages/ConsumptionAnalytics.jsx', 'pages/ps2/AnalyticsConsumption.jsx'),
  M('modules/analytics/components/pages/DeepAnalysis.jsx', 'pages/ps2/AnalyticsDeepAnalysis.jsx'),
  M('modules/analytics/components/pages/FileTransfer.jsx', 'pages/ps2/AnalyticsFileTransfer.jsx'),
  M('modules/analytics/components/pages/FraudAnalysis.jsx', 'pages/ps2/AnalyticsFraud.jsx'),
  M('modules/analytics/components/pages/HomeDashboard.jsx', 'pages/ps2/AnalyticsHome.jsx'),
  M('modules/analytics/components/pages/PeakDemandAnalysis.jsx', 'pages/ps2/AnalyticsPeakDemand.jsx'),
  M('modules/analytics/components/pages/TransformerMonitoring.jsx', 'pages/ps2/AnalyticsTransformer.jsx'),
  M('modules/analytics/components/pages/WeatherMonitoring.jsx', 'pages/ps2/AnalyticsWeather.jsx'),
  M('modules/analytics/data/demoData.js', 'services/analyticsDemoData.js'),
  M('modules/analytics/services/apiAdapter.js', 'services/analyticsApiAdapter.js'),
  M('modules/analytics/styles/charts.css', 'styles/ps2/analytics-charts.css'),
  M('modules/analytics/styles/components.css', 'styles/ps2/analytics-components.css'),
  M('modules/analytics/styles/layout.css', 'styles/ps2/analytics-layout.css'),
  M('modules/analytics/styles/theme.css', 'styles/ps2/analytics-theme.css'),
  M('modules/analytics/utils/analytics.js', 'utils/analyticsUtils.js'),
  M('modules/analytics/assets/images/avatar_analyst_1797801694177.jpg', 'assets/analytics/avatar_analyst.jpg'),
  M('modules/analytics/assets/images/grid_substation_night_1797801694451.jpg', 'assets/analytics/grid_substation_night.jpg'),
  // page wrappers -> pages/ps2 (MyComplaints is a complaint screen -> ps6)
  M('pages/consumer/ConsumerDashboard.jsx', 'pages/ps2/ConsumerDashboard.jsx'),
  M('pages/consumer/MyConsumption.jsx', 'pages/ps2/MyConsumption.jsx'),
  M('pages/consumer/ConsumptionHistory.jsx', 'pages/ps2/ConsumptionHistory.jsx'),
  M('pages/consumer/MyBills.jsx', 'pages/ps2/MyBills.jsx'),
  M('pages/consumer/billUtils.js', 'utils/consumerBillUtils.js'),
  M('pages/consumer/MyComplaints.jsx', 'pages/ps6/MyComplaints.jsx'),
  M('pages/analytics/AnalyticsDashboard.jsx', 'pages/ps2/AnalyticsDashboard.jsx'),
  M('pages/analytics/ConsumptionAnalytics.jsx', 'pages/ps2/ConsumptionAnalytics.jsx'),
  M('pages/analytics/PeakDemand.jsx', 'pages/ps2/PeakDemand.jsx'),
  M('pages/analytics/FraudAnalysis.jsx', 'pages/ps2/FraudAnalysis.jsx'),
  M('pages/analytics/FaultAnalysis.jsx', 'pages/ps2/FaultAnalysis.jsx'),
  M('pages/analytics/Reports.jsx', 'pages/ps2/Reports.jsx'),
  M('pages/workspaces/ConsumerWorkspace.jsx', 'pages/ps2/ConsumerWorkspace.jsx'),
  M('pages/workspaces/AnalyticsWorkspace.jsx', 'pages/ps2/AnalyticsWorkspace.jsx'),
]);

const oldToNew = new Map(), newToOld = new Map();
for (const [o, n] of Object.entries(MAP)) {
  oldToNew.set(path.resolve(SRC, o), path.resolve(SRC, n));
  newToOld.set(path.resolve(SRC, n), path.resolve(SRC, o));
}
function mapOld(abs) {
  if (oldToNew.has(abs)) return oldToNew.get(abs);
  const stripped = abs.replace(/\.(jsx|js|ts|tsx|css|json|jpg|jpeg|png|svg|webp)$/, '');
  for (const ext of ['.jsx', '.js', '.ts', '.tsx', '.css', '.json', '.jpg', '.jpeg', '.png', '.svg', '.webp', '']) {
    if (oldToNew.has(stripped + ext)) return oldToNew.get(stripped + ext);
    if (oldToNew.has(abs + ext)) return oldToNew.get(abs + ext);
  }
  return null;
}
function relSpec(from, to) {
  let r = path.relative(path.dirname(from), to).replace(/\\/g, '/');
  if (!r.startsWith('.')) r = './' + r;
  return r;
}
const exts = ['.jsx', '.js', '.ts', '.tsx'];
function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (exts.includes(path.extname(e.name))) yield p;
  }
}
const importRe = /(from\s+|import\s*\(\s*|import\s+)(['"])(\.{1,2}\/[^'"]+)\2/g;

for (const [o, n] of Object.entries(MAP)) {
  const dest = path.join(SRC, n);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  try { execSync(`git mv "${o}" "${n}"`, { cwd: SRC, stdio: 'pipe' }); }
  catch (e) { console.log('MV FAIL', o, '->', n); }
}

let touched = 0, rewrites = 0;
for (const file of walk(SRC)) {
  const oldLoc = newToOld.get(file) || file;
  let src = fs.readFileSync(file, 'utf8');
  let changed = false;
  src = src.replace(importRe, (m, pre, q, spec) => {
    const resolvedOld = path.resolve(path.dirname(oldLoc), spec);
    const target = mapOld(resolvedOld);
    if (!target) return m;
    changed = true; rewrites++;
    return `${pre}${q}${relSpec(file, target)}${q}`;
  });
  if (changed) { fs.writeFileSync(file, src); touched++; }
}
console.log(`moved ${Object.keys(MAP).length}, rewrote ${rewrites} imports in ${touched} files`);
