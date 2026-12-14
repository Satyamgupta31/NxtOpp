export enum PermissionModule {
  DASHBOARD = 'dashboard',
  OPPORTUNITIES = 'opportunities',
  REPORTS = 'reports',
  AMBASSADORS = 'ambassadors',
  USERS = 'users',
  AUDIT_LOGS = 'audit_logs',
  STAFF_MANAGEMENT = 'staff_management',
  ROLES_PERMISSIONS = 'roles_permissions'
}

export enum AppPermission {
  // Dashboard
  DASHBOARD_VIEW = 'dashboard.view',

  // Opportunities
  OPPORTUNITIES_VIEW = 'opportunities.view',
  OPPORTUNITIES_CREATE = 'opportunities.create',
  OPPORTUNITIES_EDIT = 'opportunities.edit',
  OPPORTUNITIES_APPROVE = 'opportunities.approve',
  OPPORTUNITIES_REJECT = 'opportunities.reject',
  OPPORTUNITIES_SUSPEND = 'opportunities.suspend',
  OPPORTUNITIES_DELETE = 'opportunities.delete',

  // Reports
  REPORTS_VIEW = 'reports.view',
  REPORTS_REVIEW = 'reports.review',
  REPORTS_RESOLVE = 'reports.resolve',
  REPORTS_DISMISS = 'reports.dismiss',

  // Users
  USERS_VIEW = 'users.view',
  USERS_EDIT = 'users.edit',
  USERS_SUSPEND = 'users.suspend',
  USERS_DELETE = 'users.delete',

  // Ambassadors
  AMBASSADORS_VIEW = 'ambassadors.view',
  AMBASSADORS_APPROVE = 'ambassadors.approve',

  // Audit Logs
  AUDIT_LOGS_VIEW = 'audit_logs.view',

  // Staff Management
  STAFF_MANAGEMENT_VIEW = 'staff_management.view',
  STAFF_MANAGEMENT_INVITE = 'staff_management.invite',
  STAFF_MANAGEMENT_ASSIGN_ROLES = 'staff_management.assign_roles',
  STAFF_MANAGEMENT_MANAGE_PERMISSIONS = 'staff_management.manage_permissions',

  // Roles & Permissions
  ROLES_PERMISSIONS_VIEW = 'roles_permissions.view',
  ROLES_PERMISSIONS_CREATE = 'roles_permissions.create',
  ROLES_PERMISSIONS_EDIT = 'roles_permissions.edit',
  ROLES_PERMISSIONS_DELETE = 'roles_permissions.delete'
}

export interface PermissionDefinition {
  id: AppPermission | string;
  module: PermissionModule;
  action: string;
  name: string;
  description: string;
  isDangerous?: boolean;
}

export const PERMISSION_CATALOG: PermissionDefinition[] = [
  // Dashboard
  {
    id: AppPermission.DASHBOARD_VIEW,
    module: PermissionModule.DASHBOARD,
    action: 'view',
    name: 'View Dashboard Statistics',
    description: 'Allows viewing high-level administrative metrics and operational stats.'
  },

  // Opportunities
  {
    id: AppPermission.OPPORTUNITIES_VIEW,
    module: PermissionModule.OPPORTUNITIES,
    action: 'view',
    name: 'View Opportunities Queue',
    description: 'Allows viewing submitted, verified, rejected, and draft opportunities.'
  },
  {
    id: AppPermission.OPPORTUNITIES_CREATE,
    module: PermissionModule.OPPORTUNITIES,
    action: 'create',
    name: 'Create Opportunities',
    description: 'Allows creating official platform opportunities directly.'
  },
  {
    id: AppPermission.OPPORTUNITIES_EDIT,
    module: PermissionModule.OPPORTUNITIES,
    action: 'edit',
    name: 'Edit Opportunity Details',
    description: 'Allows modifying opportunity fields, deadlines, tags, and descriptions.'
  },
  {
    id: AppPermission.OPPORTUNITIES_APPROVE,
    module: PermissionModule.OPPORTUNITIES,
    action: 'approve',
    name: 'Approve Opportunities',
    description: 'Allows approving opportunities and publishing them live to the discovery feed.'
  },
  {
    id: AppPermission.OPPORTUNITIES_REJECT,
    module: PermissionModule.OPPORTUNITIES,
    action: 'reject',
    name: 'Reject Opportunities',
    description: 'Allows rejecting submitted opportunities with reviewer feedback.'
  },
  {
    id: AppPermission.OPPORTUNITIES_SUSPEND,
    module: PermissionModule.OPPORTUNITIES,
    action: 'suspend',
    name: 'Suspend Opportunities',
    description: 'Allows archiving or flagging published opportunities immediately.',
    isDangerous: true
  },
  {
    id: AppPermission.OPPORTUNITIES_DELETE,
    module: PermissionModule.OPPORTUNITIES,
    action: 'delete',
    name: 'Delete Opportunities',
    description: 'Allows hard deletion of opportunity records.',
    isDangerous: true
  },

  // Reports
  {
    id: AppPermission.REPORTS_VIEW,
    module: PermissionModule.REPORTS,
    action: 'view',
    name: 'View Moderation Reports Queue',
    description: 'Allows viewing student reports, summaries, and inspection drawers.'
  },
  {
    id: AppPermission.REPORTS_REVIEW,
    module: PermissionModule.REPORTS,
    action: 'review',
    name: 'Triage / Review Reports',
    description: 'Allows changing report status to Under Review.'
  },
  {
    id: AppPermission.REPORTS_RESOLVE,
    module: PermissionModule.REPORTS,
    action: 'resolve',
    name: 'Resolve Reports',
    description: 'Allows recording resolution decisions and notes for moderation reports.'
  },
  {
    id: AppPermission.REPORTS_DISMISS,
    module: PermissionModule.REPORTS,
    action: 'dismiss',
    name: 'Dismiss Reports',
    description: 'Allows dismissing reports with explanation notes.'
  },

  // Users
  {
    id: AppPermission.USERS_VIEW,
    module: PermissionModule.USERS,
    action: 'view',
    name: 'View Platform Users',
    description: 'Allows viewing registered students and user directory listings.'
  },
  {
    id: AppPermission.USERS_EDIT,
    module: PermissionModule.USERS,
    action: 'edit',
    name: 'Edit User Accounts',
    description: 'Allows updating user profiles and account attributes.'
  },
  {
    id: AppPermission.USERS_SUSPEND,
    module: PermissionModule.USERS,
    action: 'suspend',
    name: 'Suspend / Activate Users',
    description: 'Allows suspending users or reactivating suspended accounts.',
    isDangerous: true
  },
  {
    id: AppPermission.USERS_DELETE,
    module: PermissionModule.USERS,
    action: 'delete',
    name: 'Delete / Deactivate Users',
    description: 'Allows permanently deleting accounts without dependencies, or safely deactivating accounts with historical records.',
    isDangerous: true
  },

  // Ambassadors
  {
    id: AppPermission.AMBASSADORS_VIEW,
    module: PermissionModule.AMBASSADORS,
    action: 'view',
    name: 'View Campus Ambassadors',
    description: 'Allows viewing ambassador applications and verified campus leads.'
  },
  {
    id: AppPermission.AMBASSADORS_APPROVE,
    module: PermissionModule.AMBASSADORS,
    action: 'approve',
    name: 'Approve / Revoke Ambassadors',
    description: 'Allows granting or revoking ambassador review privileges.'
  },

  // Audit Logs
  {
    id: AppPermission.AUDIT_LOGS_VIEW,
    module: PermissionModule.AUDIT_LOGS,
    action: 'view',
    name: 'View Immutable Audit Logs',
    description: 'Allows inspecting security event history, actor identities, and metadata.'
  },

  // Staff Management
  {
    id: AppPermission.STAFF_MANAGEMENT_VIEW,
    module: PermissionModule.STAFF_MANAGEMENT,
    action: 'view',
    name: 'View Staff & Invitations',
    description: 'Allows viewing staff members, active invitations, and assigned roles.'
  },
  {
    id: AppPermission.STAFF_MANAGEMENT_INVITE,
    module: PermissionModule.STAFF_MANAGEMENT,
    action: 'invite',
    name: 'Invite Staff Members',
    description: 'Allows creating and sending secure staff invitation links.'
  },
  {
    id: AppPermission.STAFF_MANAGEMENT_ASSIGN_ROLES,
    module: PermissionModule.STAFF_MANAGEMENT,
    action: 'assign_roles',
    name: 'Assign Staff Roles',
    description: 'Allows assigning or removing roles for staff members.',
    isDangerous: true
  },
  {
    id: AppPermission.STAFF_MANAGEMENT_MANAGE_PERMISSIONS,
    module: PermissionModule.STAFF_MANAGEMENT,
    action: 'manage_permissions',
    name: 'Manage User Permissions',
    description: 'Allows granting or revoking explicit user-level permission overrides.',
    isDangerous: true
  },

  // Roles & Permissions
  {
    id: AppPermission.ROLES_PERMISSIONS_VIEW,
    module: PermissionModule.ROLES_PERMISSIONS,
    action: 'view',
    name: 'View Roles & Permissions Catalog',
    description: 'Allows viewing role definitions, permission sets, and system roles.'
  },
  {
    id: AppPermission.ROLES_PERMISSIONS_CREATE,
    module: PermissionModule.ROLES_PERMISSIONS,
    action: 'create',
    name: 'Create Custom Roles',
    description: 'Allows creating new custom staff roles with granular permission sets.'
  },
  {
    id: AppPermission.ROLES_PERMISSIONS_EDIT,
    module: PermissionModule.ROLES_PERMISSIONS,
    action: 'edit',
    name: 'Edit Role Permissions',
    description: 'Allows updating permissions attached to custom roles.'
  },
  {
    id: AppPermission.ROLES_PERMISSIONS_DELETE,
    module: PermissionModule.ROLES_PERMISSIONS,
    action: 'delete',
    name: 'Delete Custom Roles',
    description: 'Allows deleting non-system custom roles.',
    isDangerous: true
  }
];

export const ALL_APP_PERMISSIONS: AppPermission[] = Object.values(AppPermission);

export const SYSTEM_ROLE_NAMES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  MODERATOR: 'MODERATOR',
  AMBASSADOR: 'AMBASSADOR'
} as const;

export const DEFAULT_ROLE_PERMISSIONS: Record<string, AppPermission[]> = {
  [SYSTEM_ROLE_NAMES.SUPER_ADMIN]: ALL_APP_PERMISSIONS,
  [SYSTEM_ROLE_NAMES.ADMIN]: [
    AppPermission.DASHBOARD_VIEW,
    AppPermission.OPPORTUNITIES_VIEW,
    AppPermission.OPPORTUNITIES_CREATE,
    AppPermission.OPPORTUNITIES_EDIT,
    AppPermission.OPPORTUNITIES_APPROVE,
    AppPermission.OPPORTUNITIES_REJECT,
    AppPermission.OPPORTUNITIES_SUSPEND,
    AppPermission.REPORTS_VIEW,
    AppPermission.REPORTS_REVIEW,
    AppPermission.REPORTS_RESOLVE,
    AppPermission.REPORTS_DISMISS,
    AppPermission.USERS_VIEW,
    AppPermission.USERS_EDIT,
    AppPermission.USERS_SUSPEND,
    AppPermission.USERS_DELETE,
    AppPermission.AMBASSADORS_VIEW,
    AppPermission.AMBASSADORS_APPROVE,
    AppPermission.AUDIT_LOGS_VIEW,
    AppPermission.STAFF_MANAGEMENT_VIEW,
    AppPermission.STAFF_MANAGEMENT_INVITE,
    AppPermission.ROLES_PERMISSIONS_VIEW
  ],
  [SYSTEM_ROLE_NAMES.MODERATOR]: [
    AppPermission.DASHBOARD_VIEW,
    AppPermission.OPPORTUNITIES_VIEW,
    AppPermission.OPPORTUNITIES_EDIT,
    AppPermission.OPPORTUNITIES_APPROVE,
    AppPermission.OPPORTUNITIES_REJECT,
    AppPermission.REPORTS_VIEW,
    AppPermission.REPORTS_REVIEW,
    AppPermission.REPORTS_RESOLVE,
    AppPermission.REPORTS_DISMISS
  ],
  [SYSTEM_ROLE_NAMES.AMBASSADOR]: [
    AppPermission.OPPORTUNITIES_VIEW,
    AppPermission.OPPORTUNITIES_APPROVE,
    AppPermission.OPPORTUNITIES_REJECT
  ]
};

const PERMISSION_SET = new Set<string>(ALL_APP_PERMISSIONS);
const PERMISSION_MAP = new Map<string, PermissionDefinition>(
  PERMISSION_CATALOG.map((p) => [p.id, p])
);

export function isValidPermission(permission: string): boolean {
  return PERMISSION_SET.has(permission);
}

export function getPermissionDefinition(permission: string): PermissionDefinition | undefined {
  return PERMISSION_MAP.get(permission);
}

