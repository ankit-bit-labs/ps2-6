// One-off: git mv + import rewrite for the authority module reorg.
// Map keys are paths relative to src/ (old), values are new relative paths.
import { execSync } from 'child_process';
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

// invert: newAbs -> oldAbs ; also oldAbs -> newAbs
const oldToNew = new Map();
const newToOld = new Map();
for (const [o, n] of Object.entries(MAP)) {
  oldToNew.set(path.resolve(SRC, o), path.resolve(SRC, n));
  newToOld.set(path.resolve(SRC, n), path.resolve(SRC, o));
}

function relSpec(fromFile, toFile) {
  let r = path.relative(path.dirname(fromFile), toFile).replace(/\\/g, '/');
  if (!r.startsWith('.')) r = './' + r;
  return r;
}

function tryResolve(base, spec) {
  // spec like './x' '../x' possibly with extension omitted
  const p = path.resolve(path.dirname(base), spec);
  for (const cand of [p, p + '.jsx', p + '.js', p + '.ts', p + '.tsx', p + '.css', p + '.json',
    path.join(p, 'index.jsx'), path.join(p, 'index.js')]) {
    if (fs.existsSync(cand)) return cand;
  }
  return null;
}

// 1) git mv everything
for (const [o, n] of Object.entries(MAP)) {
  const dest = path.join(SRC, n);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  execSync(`git mv "${o}" "${n}"`, { cwd: SRC, stdio: 'pipe' });
}

// 2) rewrite imports in every file under src/
const exts = ['.jsx', '.js', '.ts', '.tsx'];
function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (exts.includes(path.extname(e.name))) yield p;
  }
}

const importRe = /(from\s+|import\s*\(\s*|import\s+)(['"])(\.{1,2}\/[^'"]+)\2/g;
let touched = 0;
for (const file of walk(SRC)) {
  const oldLoc = newToOld.get(file) || file; // file's pre-move location for resolving specifiers
  let src = fs.readFileSync(file, 'utf8');
  let changed = false;
  src = src.replace(importRe, (m, pre, q, spec) => {
    const resolvedOld = tryResolve(oldLoc, spec);
    if (!resolvedOld) return m;
    // find the moved target: exact, or with any extension variant
    let target = oldToNew.get(resolvedOld);
    if (!target) {
      // try stripping/adding extension match
      for (const [o, n] of oldToNew) {
        if (o === resolvedOld || o === resolvedOld + '.jsx' || o === resolvedOld + '.js' ||
            resolvedOld === o + '.jsx' || resolvedOld === o + '.js' ||
            resolvedOld + '.jsx' === o || resolvedOld + '.js' === o) { target = n; break; }
      }
    }
    if (!target) return m; // not a moved file; relative spec still valid only if importer didn't move
    // importer may also have moved: compute spec from NEW importer location to NEW target
    const newSpec = relSpec(file, target);
    changed = true;
    return `${pre}${q}${newSpec}${q}`;
  });
  if (changed) { fs.writeFileSync(file, src); touched++; }
}
console.log(`moved ${Object.keys(MAP).length} files, rewrote imports in ${touched} files`);
