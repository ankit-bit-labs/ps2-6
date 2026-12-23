// git mv + import rewrite for ps6 group (grievanceAgent + fieldWorker + wrappers).
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const SRC = path.resolve('src');
const M = (o, n) => [o, n];
const MAP = Object.fromEntries([
  // grievanceAgent module
  M('modules/grievanceAgent/PowerMonitorApp.jsx', 'pages/ps6/GrievanceApp.jsx'),
  M('modules/grievanceAgent/module.css', 'styles/ps6/grievance-module.css'),
  M('modules/grievanceAgent/components/LoginView.jsx', 'components/ps6/GrievanceLoginView.jsx'),
  M('modules/grievanceAgent/components/SharedUI.jsx', 'components/ps6/GrievanceSharedUI.jsx'),
  M('modules/grievanceAgent/components/Sidebar.jsx', 'components/ps6/GrievanceSidebar.jsx'),
  M('modules/grievanceAgent/components/TopBar.jsx', 'components/ps6/GrievanceTopBar.jsx'),
  M('modules/grievanceAgent/data/seedData.js', 'services/grievanceSeedData.js'),
  M('modules/grievanceAgent/utils/storage.js', 'utils/grievanceStorage.js'),
  M('modules/grievanceAgent/styles/components.css', 'styles/ps6/grievance-components.css'),
  M('modules/grievanceAgent/styles/layout.css', 'styles/ps6/grievance-layout.css'),
  M('modules/grievanceAgent/styles/pages.css', 'styles/ps6/grievance-pages.css'),
  M('modules/grievanceAgent/pages/AssignEmployeesPage.jsx', 'pages/ps6/GrievanceAssignEmployees.jsx'),
  M('modules/grievanceAgent/pages/ComplaintAnalysisView.jsx', 'pages/ps6/GrievanceComplaintAnalysis.jsx'),
  M('modules/grievanceAgent/pages/ComplaintsPage.jsx', 'pages/ps6/GrievanceComplaints.jsx'),
  M('modules/grievanceAgent/pages/DashboardPage.jsx', 'pages/ps6/GrievanceDashboardPage.jsx'),
  M('modules/grievanceAgent/pages/DivisionsPage.jsx', 'pages/ps6/GrievanceDivisions.jsx'),
  M('modules/grievanceAgent/pages/EmployeesPage.jsx', 'pages/ps6/GrievanceEmployees.jsx'),
  M('modules/grievanceAgent/pages/MapPage.jsx', 'pages/ps6/GrievanceMap.jsx'),
  M('modules/grievanceAgent/pages/ReportsFilesPage.jsx', 'pages/ps6/GrievanceReportsFiles.jsx'),
  M('modules/grievanceAgent/pages/SettingsPage.jsx', 'pages/ps6/GrievanceSettings.jsx'),
  M('modules/grievanceAgent/pages/TransfersPage.jsx', 'pages/ps6/GrievanceTransfers.jsx'),
  M('modules/grievanceAgent/pages/TransformersPage.jsx', 'pages/ps6/GrievanceTransformers.jsx'),
  // fieldWorker module
  M('modules/fieldWorker/PortalApp.jsx', 'pages/ps6/FieldWorkerApp.jsx'),
  M('modules/fieldWorker/module.css', 'styles/ps6/fieldworker-module.css'),
  M('modules/fieldWorker/components/ComplaintMap.jsx', 'components/ps6/FieldWorkerComplaintMap.jsx'),
  M('modules/fieldWorker/components/NotificationsModal.jsx', 'components/ps6/FieldWorkerNotificationsModal.jsx'),
  M('modules/fieldWorker/components/Toast.jsx', 'components/ps6/FieldWorkerToast.jsx'),
  M('modules/fieldWorker/components/WorkCard.jsx', 'components/ps6/FieldWorkerWorkCard.jsx'),
  M('modules/fieldWorker/components/WorkDetailModal.jsx', 'components/ps6/FieldWorkerWorkDetailModal.jsx'),
  M('modules/fieldWorker/data/seedData.js', 'services/fieldWorkerSeedData.js'),
  M('modules/fieldWorker/pages/AssignedWorkPage.jsx', 'pages/ps6/FieldWorkerAssignedWork.jsx'),
  M('modules/fieldWorker/pages/HelpSupportPage.jsx', 'pages/ps6/FieldWorkerHelpSupport.jsx'),
  M('modules/fieldWorker/pages/HomePage.jsx', 'pages/ps6/FieldWorkerHome.jsx'),
  M('modules/fieldWorker/pages/InformDepartmentPage.jsx', 'pages/ps6/FieldWorkerInformDepartment.jsx'),
  M('modules/fieldWorker/pages/LocationPage.jsx', 'pages/ps6/FieldWorkerLocation.jsx'),
  M('modules/fieldWorker/pages/LoginPage.jsx', 'pages/ps6/FieldWorkerLogin.jsx'),
  M('modules/fieldWorker/pages/MessagesPage.jsx', 'pages/ps6/FieldWorkerMessages.jsx'),
  M('modules/fieldWorker/pages/ProfilePage.jsx', 'pages/ps6/FieldWorkerProfile.jsx'),
  M('modules/fieldWorker/pages/WorkConfirmationPage.jsx', 'pages/ps6/FieldWorkerWorkConfirmation.jsx'),
  M('modules/fieldWorker/services/apiAdapter.js', 'services/fieldWorkerApiAdapter.js'),
  M('modules/fieldWorker/services/mapService.js', 'services/fieldWorkerMapService.js'),
  M('modules/fieldWorker/services/storageService.js', 'services/fieldWorkerStorageService.js'),
  M('modules/fieldWorker/utils/workUtils.js', 'utils/fieldWorkerWorkUtils.js'),
  M('modules/fieldWorker/assets/images/hero_substation_1797798130123.jpg', 'assets/fieldworker/hero_substation.jpg'),
  M('modules/fieldWorker/assets/images/worker_avatar_1797798133348.jpg', 'assets/fieldworker/worker_avatar.jpg'),
  // page wrappers -> pages/ps6
  M('pages/grievance-agent/GrievanceDashboard.jsx', 'pages/ps6/GrievanceDashboard.jsx'),
  M('pages/grievance-agent/ComplaintList.jsx', 'pages/ps6/ComplaintList.jsx'),
  M('pages/grievance-agent/ComplaintDetails.jsx', 'pages/ps6/ComplaintDetails.jsx'),
  M('pages/grievance-agent/ComplaintAssignment.jsx', 'pages/ps6/ComplaintAssignment.jsx'),
  M('pages/grievance-agent/ComplaintAnalytics.jsx', 'pages/ps6/ComplaintAnalytics.jsx'),
  M('pages/field-worker/FieldWorkerDashboard.jsx', 'pages/ps6/FieldWorkerDashboard.jsx'),
  M('pages/field-worker/AssignedTasks.jsx', 'pages/ps6/AssignedTasks.jsx'),
  M('pages/field-worker/MeterInspection.jsx', 'pages/ps6/MeterInspection.jsx'),
  M('pages/field-worker/FaultReports.jsx', 'pages/ps6/FaultReports.jsx'),
  M('pages/field-worker/TaskHistory.jsx', 'pages/ps6/TaskHistory.jsx'),
  M('pages/workspaces/GrievanceWorkspace.jsx', 'pages/ps6/GrievanceWorkspace.jsx'),
  M('pages/workspaces/FieldWorkerWorkspace.jsx', 'pages/ps6/FieldWorkerWorkspace.jsx'),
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
