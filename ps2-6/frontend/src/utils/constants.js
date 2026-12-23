// Central constants for the unified Smart Utility Management System frontend.
export const APP_NAME = 'Smart Utility Management System';
export const APP_TAGLINE = 'Unified Electricity Management';

export const ROLES = {
  AUTHORITY: 'authority',
  ANALYTICS: 'analytics',
  CONSUMER: 'consumer',
  FIELD_WORKER: 'field_worker',
  GRIEVANCE_AGENT: 'grievance_agent',
};

export const ROLE_ORDER = [
  ROLES.AUTHORITY,
  ROLES.ANALYTICS,
  ROLES.CONSUMER,
  ROLES.FIELD_WORKER,
  ROLES.GRIEVANCE_AGENT,
];

export const ROLE_META = {
  [ROLES.AUTHORITY]: {
    id: ROLES.AUTHORITY,
    label: 'Authority / Super Admin',
    shortLabel: 'Authority',
    workspace: 'authority',
    dashboardPath: '/authority/dashboard',
    color: 'var(--pm-warning)',
    description:
      'Full control over every dashboard, user accounts, role permissions, navigation and system settings.',
  },
  [ROLES.ANALYTICS]: {
    id: ROLES.ANALYTICS,
    label: 'Analytics Officer',
    shortLabel: 'Analytics',
    workspace: 'analytics',
    dashboardPath: '/analytics/dashboard',
    color: 'var(--pm-info)',
    description:
      'Consumption reports, peak demand analysis, transformer health and abnormal-usage investigation.',
  },
  [ROLES.CONSUMER]: {
    id: ROLES.CONSUMER,
    label: 'Consumer',
    shortLabel: 'Consumer',
    workspace: 'consumer',
    dashboardPath: '/consumer/dashboard',
    color: 'var(--pm-success)',
    description:
      'Personal electricity consumption, billing history, service requests and complaint tracking.',
  },
  [ROLES.FIELD_WORKER]: {
    id: ROLES.FIELD_WORKER,
    label: 'Field Worker',
    shortLabel: 'Field Worker',
    workspace: 'fieldWorker',
    dashboardPath: '/field-worker/dashboard',
    color: 'var(--pm-violet)',
    description:
      'Assigned field tasks, work locations, meter inspection updates, fault reports and task history.',
  },
  [ROLES.GRIEVANCE_AGENT]: {
    id: ROLES.GRIEVANCE_AGENT,
    label: 'Grievance Agent',
    shortLabel: 'Grievance Agent',
    workspace: 'grievanceAgent',
    dashboardPath: '/grievance/dashboard',
    color: 'var(--pm-danger)',
    description:
      'Complaint triage, field-crew assignment, departmental transfers and grievance analytics.',
  },
};

export const WORKSPACES = {
  authority: {
    id: 'authority',
    label: 'Authority',
    title: 'Authority Command Center',
    subtitle: 'Super Admin workspace',
    icon: 'ShieldCheck',
    accent: 'var(--pm-warning)',
    homePath: '/authority/dashboard',
    basePath: '/authority',
    allowedRoles: [ROLES.AUTHORITY],
    description: 'Users, roles, divisions, smart meters, complaints, GIS and reporting.',
  },
  analytics: {
    id: 'analytics',
    label: 'Analytics',
    title: 'Analytics Officer Workspace',
    subtitle: 'Grid intelligence & forecasting',
    icon: 'BarChart3',
    accent: 'var(--pm-info)',
    homePath: '/analytics/dashboard',
    basePath: '/analytics',
    allowedRoles: [ROLES.AUTHORITY, ROLES.ANALYTICS],
    description: 'Consumption, peak demand, fraud signals, faults, weather and reports.',
  },
  consumer: {
    id: 'consumer',
    label: 'Consumer',
    title: 'Consumer Self-Service Portal',
    subtitle: 'Personal energy account',
    icon: 'Home',
    accent: 'var(--pm-success)',
    homePath: '/consumer/dashboard',
    basePath: '/consumer',
    allowedRoles: [ROLES.AUTHORITY, ROLES.CONSUMER],
    description: 'Consumption, history, bills, complaints, alerts and account preferences.',
  },
  fieldWorker: {
    id: 'fieldWorker',
    label: 'Field Worker',
    title: 'Field Operations Portal',
    subtitle: 'Tasks, inspections & fault reporting',
    icon: 'Wrench',
    accent: 'var(--pm-violet)',
    homePath: '/field-worker/dashboard',
    basePath: '/field-worker',
    allowedRoles: [ROLES.AUTHORITY, ROLES.FIELD_WORKER],
    description: 'Assigned work, map locations, meter inspections and field reports.',
  },
  grievanceAgent: {
    id: 'grievanceAgent',
    label: 'Grievance',
    title: 'Grievance Command Center',
    subtitle: 'Complaints, dispatch & transfers',
    icon: 'MessagesSquare',
    accent: 'var(--pm-danger)',
    homePath: '/grievance/dashboard',
    basePath: '/grievance',
    allowedRoles: [ROLES.AUTHORITY, ROLES.GRIEVANCE_AGENT],
    description: 'Complaint list, assignment, field crews, divisions and analytics.',
  },
};

// Sidebar navigation is generated from this single configuration.
// `page` maps a route to the embedded legacy module's internal page id.
export const WORKSPACE_NAV = {
  authority: [
    {
      group: 'Administration',
      items: [
        { label: 'Authority Dashboard', path: '/authority/dashboard', icon: 'LayoutDashboard', page: 'dashboard' },
        { label: 'Unified Overview', path: '/authority/overview', icon: 'Activity', custom: 'overview' },
        { label: 'User Management', path: '/authority/users', icon: 'Users', custom: 'users' },
        { label: 'Role & Permissions', path: '/authority/roles', icon: 'KeyRound', custom: 'roles' },
        {
          label: 'Dashboard Management',
          path: '/authority/dashboard-management',
          icon: 'PanelsTopLeft',
          custom: 'dashboard-management',
        },
        {
          label: 'System Settings',
          path: '/authority/system-settings',
          icon: 'Settings',
          custom: 'system-settings',
        },
      ],
    },
    {
      group: 'Authority Operations',
      items: [
        { label: 'Smart Meters', path: '/authority/smart-meters', icon: 'Gauge', page: 'smartmeters' },
        { label: 'Consumption Analytics', path: '/authority/analytics', icon: 'Activity', page: 'analytics' },
        { label: 'Complaint Management', path: '/authority/complaints', icon: 'ClipboardList', page: 'complaints' },
        { label: 'Consumer Form', path: '/authority/submit', icon: 'FilePlus2', page: 'submit' },
        { label: 'Geographic Monitoring', path: '/authority/map', icon: 'Map', page: 'map' },
        { label: 'Division Management', path: '/authority/divisions', icon: 'Building2', page: 'divisions' },
        { label: 'Consumer Management', path: '/authority/consumers', icon: 'Contact', page: 'consumers' },
        { label: 'Reports & Excel Export', path: '/authority/reports', icon: 'FileSpreadsheet', page: 'reports' },
        { label: 'Access & Role Matrix', path: '/authority/access', icon: 'TableProperties', page: 'roles' },
      ],
    },
  ],
  analytics: [
    {
      group: 'Analytics',
      items: [
        { label: 'Analytics Dashboard', path: '/analytics/dashboard', icon: 'LayoutDashboard', page: 'home' },
        { label: 'Consumption Analytics', path: '/analytics/consumption', icon: 'BarChart3', page: 'consumption' },
        { label: 'Deep Analysis', path: '/analytics/deep-analysis', icon: 'Layers', page: 'deep' },
        { label: 'Peak Demand Analysis', path: '/analytics/peak-demand', icon: 'Activity', page: 'peak' },
        { label: 'Fraud Analysis', path: '/analytics/fraud', icon: 'ShieldAlert', page: 'fraud' },
        { label: 'Fault & Transformer Analysis', path: '/analytics/faults', icon: 'Cpu', page: 'transformers' },
        { label: 'Weather Monitoring', path: '/analytics/weather', icon: 'CloudSun', page: 'weather' },
        { label: 'Reports & File Transfer', path: '/analytics/reports', icon: 'Send', page: 'transfer' },
        { label: 'Account & Settings', path: '/analytics/settings', icon: 'Settings', page: 'settings' },
      ],
    },
  ],
  consumer: [
    {
      group: 'My Energy',
      items: [
        { label: 'Consumer Dashboard', path: '/consumer/dashboard', icon: 'LayoutDashboard', page: 'home' },
        { label: 'My Consumption', path: '/consumer/consumption', icon: 'BarChart3', page: 'consumption' },
        { label: 'Consumption History', path: '/consumer/history', icon: 'History', custom: 'history' },
        { label: 'My Bills', path: '/consumer/bills', icon: 'ReceiptIndianRupee', custom: 'bills' },
      ],
    },
    {
      group: 'Service & Account',
      items: [
        { label: 'My Complaints & Support', path: '/consumer/complaints', icon: 'LifeBuoy', page: 'support' },
        { label: 'Area Outage Map', path: '/consumer/outages', icon: 'MapPin', custom: 'outages' },
        { label: 'Account & Profile', path: '/consumer/account', icon: 'UserRound', page: 'account' },
      ],
    },
  ],
  fieldWorker: [
    {
      group: 'Field Operations',
      items: [
        { label: 'Field Worker Dashboard', path: '/field-worker/dashboard', icon: 'LayoutDashboard', page: 'home' },
        { label: 'Assigned Tasks', path: '/field-worker/tasks', icon: 'ClipboardList', page: 'work' },
        { label: 'Meter Inspection', path: '/field-worker/inspection', icon: 'ShieldCheck', page: 'confirm' },
        { label: 'Fault Reports', path: '/field-worker/faults', icon: 'Megaphone', page: 'report' },
        { label: 'Task History', path: '/field-worker/history', icon: 'History', page: 'work', filter: 'Completed' },
        { label: 'Work Location', path: '/field-worker/location', icon: 'MapPin', page: 'location' },
      ],
    },
    {
      group: 'Account & Support',
      items: [
        { label: 'Messages', path: '/field-worker/messages', icon: 'MessageSquareText', page: 'messages' },
        { label: 'Help & Support', path: '/field-worker/support', icon: 'LifeBuoy', page: 'support' },
        { label: 'Worker Profile', path: '/field-worker/profile', icon: 'UserRound', page: 'profile' },
      ],
    },
  ],
  grievanceAgent: [
    {
      group: 'Grievance Operations',
      items: [
        { label: 'Grievance Dashboard', path: '/grievance/dashboard', icon: 'LayoutDashboard', page: 'dashboard' },
        { label: 'Complaint List & Details', path: '/grievance/complaints', icon: 'FileWarning', page: 'complaints' },
        { label: 'Transformer Complaints', path: '/grievance/transformers', icon: 'Cpu', page: 'transformers' },
        { label: 'Division-Wise Complaints', path: '/grievance/divisions', icon: 'Building2', page: 'divisions' },
        { label: 'Complaint Location Map', path: '/grievance/map', icon: 'MapPin', page: 'map' },
      ],
    },
    {
      group: 'Dispatch & Analytics',
      items: [
        { label: 'Complaint Assignment', path: '/grievance/assign', icon: 'UserCheck', page: 'assign' },
        { label: 'Ground Level Employees', path: '/grievance/employees', icon: 'Users', page: 'employees' },
        { label: 'Department Transfers', path: '/grievance/transfers', icon: 'Send', page: 'transfers' },
        { label: 'Complaint Analytics & Reports', path: '/grievance/reports', icon: 'FolderKanban', page: 'reports' },
        { label: 'Account & Settings', path: '/grievance/settings', icon: 'Settings', page: 'settings' },
      ],
    },
  ],
};

export const SHARED_NAV = [
  { label: 'My Profile', path: '/profile', icon: 'UserCircle' },
  { label: 'Communication', path: '/communication', icon: 'Bell' },
  { label: 'Settings', path: '/settings', icon: 'Settings' },
];

// Flat menu for a workspace: configured groups followed by the shared account
// entries. Used by the phone bottom bar so it shares the sidebar's menu source.
export const getWorkspaceNavItems = (workspaceId) => {
  const groups = WORKSPACE_NAV[workspaceId] || [];
  const items = groups.flatMap((group) => group.items);
  const seen = new Set(items.map((item) => item.path));
  SHARED_NAV.forEach((item) => {
    if (!seen.has(item.path)) items.push(item);
  });
  return items;
};

export const ROLE_PERMISSION_DEFINITIONS = [
  { key: 'viewAnalytics', label: 'View analytics dashboards', roles: ['authority', 'analytics'] },
  { key: 'manageUsers', label: 'Create & manage user accounts', roles: ['authority'] },
  { key: 'manageRoles', label: 'Change role permissions & navigation', roles: ['authority'] },
  { key: 'exportReports', label: 'Export reports', roles: ['authority', 'analytics'] },
  { key: 'assignComplaints', label: 'Assign complaints to field crews', roles: ['authority', 'grievance_agent'] },
  { key: 'submitComplaints', label: 'Submit complaints', roles: ['authority', 'consumer'] },
  { key: 'updateFieldTasks', label: 'Update field task status', roles: ['authority', 'field_worker'] },
  { key: 'manageSystem', label: 'Manage system settings', roles: ['authority'] },
];

export const DEFAULT_ROLE_PERMISSIONS = {
  authority: {
    viewAnalytics: true,
    manageUsers: true,
    manageRoles: true,
    exportReports: true,
    assignComplaints: true,
    submitComplaints: true,
    updateFieldTasks: true,
    manageSystem: true,
  },
  analytics: {
    viewAnalytics: true,
    manageUsers: false,
    manageRoles: false,
    exportReports: true,
    assignComplaints: false,
    submitComplaints: false,
    updateFieldTasks: false,
    manageSystem: false,
  },
  consumer: {
    viewAnalytics: false,
    manageUsers: false,
    manageRoles: false,
    exportReports: false,
    assignComplaints: false,
    submitComplaints: true,
    updateFieldTasks: false,
    manageSystem: false,
  },
  field_worker: {
    viewAnalytics: false,
    manageUsers: false,
    manageRoles: false,
    exportReports: false,
    assignComplaints: false,
    submitComplaints: false,
    updateFieldTasks: true,
    manageSystem: false,
  },
  grievance_agent: {
    viewAnalytics: false,
    manageUsers: false,
    manageRoles: false,
    exportReports: false,
    assignComplaints: true,
    submitComplaints: false,
    updateFieldTasks: false,
    manageSystem: false,
  },
};

export const ACCOUNT_STATUS = { ACTIVE: 'Active', INACTIVE: 'Inactive' };

export const getRoleMeta = (role) => ROLE_META[role] || ROLE_META[ROLES.CONSUMER];

export const getDashboardPath = (role) => getRoleMeta(role).dashboardPath;

export const isRoleAllowed = (user, allowedRoles = []) => {
  if (!user) return false;
  if (user.role === ROLES.AUTHORITY) return true;
  return allowedRoles.includes(user.role);
};

export const findWorkspaceByPath = (pathname = '') => {
  return Object.values(WORKSPACES).find(
    (ws) => pathname === ws.basePath || pathname.startsWith(`${ws.basePath}/`)
  );
};

export const findNavItemByPath = (pathname = '') => {
  if (pathname.startsWith('/profile')) return { label: 'My Profile', path: '/profile' };
  if (pathname.startsWith('/communication') || pathname.startsWith('/notifications')) {
    return { label: 'Communication', path: '/communication' };
  }
  if (pathname.startsWith('/settings')) return { label: 'Settings', path: '/settings' };
  for (const sections of Object.values(WORKSPACE_NAV)) {
    for (const section of sections) {
      const match = section.items.find((item) => pathname === item.path || pathname.startsWith(`${item.path}/`));
      if (match) return match;
    }
  }
  return null;
};
