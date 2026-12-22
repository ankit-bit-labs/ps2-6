// Fix pass: rewrite imports after authority move.
// For each src file, resolve each relative specifier against the file's PRE-MOVE
// location, map the target's old path -> new path, emit new relative specifier.
import fs from 'fs';
import path from 'path';

const SRC = path.resolve('src');
const MAP = {
  'modules/authority/App.jsx': 'pages/admin/AuthorityApp.jsx',
  'modules/authority/module.css': 'styles/admin/module.css',
  'modules/authority/components/AccessRolesView.jsx': 'pages/admin/AccessRolesView.jsx',
  'modules/authority/components/AccountSettingsView.jsx': 'pages/admin/AccountSettingsView.jsx',
  'modules/authority/components/ComplaintManagementView.jsx': 'pages/admin/ComplaintManagementView.jsx',
  'modules/authority/components/ComplaintSubmitView.jsx': 'pages/admin/ComplaintSubmitView.jsx',
  'modules/authority/components/ConsumerManagementView.jsx': 'pages/admin/ConsumerManagementView.jsx',
  'modules/authority/components/ConsumptionAnalyticsView.jsx': 'pages/admin/ConsumptionAnalyticsView.jsx',
  'modules/authority/components/DashboardView.jsx': 'pages/admin/DashboardView.jsx',
  'modules/authority/components/DivisionManagementView.jsx': 'pages/admin/DivisionManagementView.jsx',
  'modules/authority/components/GeographicMonitoringView.jsx': 'pages/admin/GeographicMonitoringView.jsx',
  'modules/authority/components/LoginView.jsx': 'pages/admin/LoginView.jsx',
  'modules/authority/components/ReportsExportView.jsx': 'pages/admin/ReportsExportView.jsx',
  'modules/authority/components/SmartMeterView.jsx': 'pages/admin/SmartMeterView.jsx',
  'modules/authority/components/Charts.jsx': 'components/admin/Charts.jsx',
  'modules/authority/components/ComplaintDetailModal.jsx': 'components/admin/ComplaintDetailModal.jsx',
  'modules/authority/components/ConsumerDetailModal.jsx': 'components/admin/ConsumerDetailModal.jsx',
  'modules/authority/components/Icons.jsx': 'components/admin/Icons.jsx',
  'modules/authority/components/LoadingSkeleton.jsx': 'components/admin/LoadingSkeleton.jsx',
  'modules/authority/components/MobileBottomNav.jsx': 'components/admin/MobileBottomNav.jsx',
  'modules/authority/components/Sidebar.jsx': 'components/admin/Sidebar.jsx',
  'modules/authority/components/SourceBadge.jsx': 'components/admin/SourceBadge.jsx',
  'modules/authority/components/Toast.jsx': 'components/admin/Toast.jsx',
  'modules/authority/components/TopBar.jsx': 'components/admin/TopBar.jsx',
  'modules/authority/data/demoData.js': 'services/authorityDemoData.js',
  'modules/authority/services/apiAdapter.js': 'services/authorityApiAdapter.js',
  'modules/authority/services/apiConfig.js': 'services/authorityApiConfig.js',
  'modules/authority/services/dataService.js': 'services/authorityDataService.js',
  'modules/authority/services/httpClient.js': 'services/authorityHttpClient.js',
  'modules/authority/styles/components.css': 'styles/admin/components.css',
  'modules/authority/styles/layout.css': 'styles/admin/layout.css',
  'modules/authority/styles/variables.css': 'styles/admin/variables.css',
  'modules/authority/utils/calculations.js': 'utils/authority/calculations.js',
  'modules/authority/utils/excelExport.js': 'utils/authority/excelExport.js',
  'modules/authority/utils/storage.js': 'utils/authority/storage.js',
};

const oldToNew = new Map();
const newToOld = new Map();
for (const [o, n] of Object.entries(MAP)) {
  oldToNew.set(path.resolve(SRC, o), path.resolve(SRC, n));
  newToOld.set(path.resolve(SRC, n), path.resolve(SRC, o));
}
// index old paths without extension too
const oldKeys = [...oldToNew.keys()];
function mapOld(absNoExtOrFull) {
  if (oldToNew.has(absNoExtOrFull)) return oldToNew.get(absNoExtOrFull);
  for (const ext of ['.jsx', '.js', '.ts', '.tsx', '.css', '.json']) {
    if (oldToNew.has(absNoExtOrFull + ext)) return oldToNew.get(absNoExtOrFull + ext);
    if (oldToNew.has(absNoExtOrFull.replace(new RegExp(ext.replace('.', '\\.') + '$'), '') + ext)) return oldToNew.get(absNoExtOrFull.replace(new RegExp(ext.replace('.', '\\.') + '$'), '') + ext);
  }
  // spec may already include ext: strip it and retry
  const stripped = absNoExtOrFull.replace(/\.(jsx|js|ts|tsx|css|json)$/, '');
  for (const ext of ['.jsx', '.js', '.ts', '.tsx', '.css', '.json', '']) {
    if (oldToNew.has(stripped + ext)) return oldToNew.get(stripped + ext);
  }
  return null;
}

function relSpec(fromFile, toFile) {
  let r = path.relative(path.dirname(fromFile), toFile).replace(/\\/g, '/');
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
let touched = 0, rewrites = 0;
for (const file of walk(SRC)) {
  const oldLoc = newToOld.get(file) || file;
  let src = fs.readFileSync(file, 'utf8');
  let changed = false;
  src = src.replace(importRe, (m, pre, q, spec) => {
    const resolvedOld = path.resolve(path.dirname(oldLoc), spec);
    const target = mapOld(resolvedOld);
    if (!target) return m;
    const newSpec = relSpec(file, target);
    // preserve original extension style: if spec had no ext and target has one, keep ext (vite resolves either)
    changed = true; rewrites++;
    return `${pre}${q}${newSpec}${q}`;
  });
  if (changed) { fs.writeFileSync(file, src); touched++; }
}
console.log(`rewrote ${rewrites} imports in ${touched} files`);
