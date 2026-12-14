import { AppPermission } from '@nxtopp/shared';

export interface NavItemConfig {
  label: string;
  href: string;
  iconName: 'LayoutDashboard' | 'Compass' | 'Award' | 'Users' | 'Clock' | 'AlertTriangle' | 'Shield' | 'UserCheck' | 'Mail';
  exact?: boolean;
  permission?: AppPermission | string;
}

export interface NavGroupConfig {
  title: string;
  items: NavItemConfig[];
}

export const ADMIN_NAV_GROUPS: NavGroupConfig[] = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', href: '/admin', iconName: 'LayoutDashboard', exact: true }
    ]
  },
  {
    title: 'Manage',
    items: [
      { label: 'Opportunities', href: '/admin/opportunities', iconName: 'Compass' },
      { label: 'Ambassadors', href: '/admin/ambassadors', iconName: 'Award' },
      { label: 'Reports', href: '/admin/reports', iconName: 'AlertTriangle' },
      { label: 'Users', href: '/admin/users', iconName: 'Users' }
    ]
  },
  {
    title: 'System',
    items: [
      { label: 'Audit Logs', href: '/admin/audit-logs', iconName: 'Clock' }
    ]
  }
];

export const EXTENDED_ADMIN_NAV_GROUPS: NavGroupConfig[] = [
  {
    title: 'Overview',
    items: [
      {
        label: 'Dashboard',
        href: '/admin',
        iconName: 'LayoutDashboard',
        exact: true,
        permission: AppPermission.DASHBOARD_VIEW
      }
    ]
  },
  {
    title: 'Manage',
    items: [
      {
        label: 'Opportunities',
        href: '/admin/opportunities',
        iconName: 'Compass',
        permission: AppPermission.OPPORTUNITIES_VIEW
      },
      {
        label: 'Ambassadors',
        href: '/admin/ambassadors',
        iconName: 'Award',
        permission: AppPermission.AMBASSADORS_VIEW
      },
      {
        label: 'Reports',
        href: '/admin/reports',
        iconName: 'AlertTriangle',
        permission: AppPermission.REPORTS_VIEW
      },
      {
        label: 'Users',
        href: '/admin/users',
        iconName: 'Users',
        permission: AppPermission.USERS_VIEW
      },
      {
        label: 'Announcements',
        href: '/admin/announcements',
        iconName: 'Mail',
        permission: AppPermission.USERS_VIEW
      }
    ]
  },
  {
    title: 'Governance',
    items: [
      {
        label: 'Roles & Permissions',
        href: '/admin/roles',
        iconName: 'Shield',
        permission: AppPermission.ROLES_PERMISSIONS_VIEW
      },
      {
        label: 'Staff Management',
        href: '/admin/staff',
        iconName: 'UserCheck',
        permission: AppPermission.STAFF_MANAGEMENT_VIEW
      }
    ]
  },
  {
    title: 'System',
    items: [
      {
        label: 'Audit Logs',
        href: '/admin/audit-logs',
        iconName: 'Clock',
        permission: AppPermission.AUDIT_LOGS_VIEW
      }
    ]
  }
];

export function getFilteredNavGroups(hasPermission: (perm: string) => boolean): NavGroupConfig[] {
  return EXTENDED_ADMIN_NAV_GROUPS.map((group) => ({
    title: group.title,
    items: group.items.filter((item) => !item.permission || hasPermission(item.permission))
  })).filter((group) => group.items.length > 0);
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export const ADMIN_ROUTE_LABELS: Record<string, string> = {
  '/admin': 'Dashboard',
  '/admin/users': 'Users',
  '/admin/opportunities': 'Opportunities',
  '/admin/ambassadors': 'Ambassadors',
  '/admin/reports': 'Reports',
  '/admin/roles': 'Roles & Permissions',
  '/admin/staff': 'Staff Management',
  '/admin/audit-logs': 'Audit Logs',
  '/admin/announcements': 'Announcements'
};

export const ADMIN_ROUTE_PERMISSIONS: Record<string, AppPermission> = {
  '/admin': AppPermission.DASHBOARD_VIEW,
  '/admin/users': AppPermission.USERS_VIEW,
  '/admin/opportunities': AppPermission.OPPORTUNITIES_VIEW,
  '/admin/ambassadors': AppPermission.AMBASSADORS_VIEW,
  '/admin/reports': AppPermission.REPORTS_VIEW,
  '/admin/roles': AppPermission.ROLES_PERMISSIONS_VIEW,
  '/admin/staff': AppPermission.STAFF_MANAGEMENT_VIEW,
  '/admin/audit-logs': AppPermission.AUDIT_LOGS_VIEW,
  '/admin/announcements': AppPermission.USERS_VIEW
};

export function getAdminBreadcrumbs(pathname: string): BreadcrumbItem[] {
  const cleanPath = pathname.split('?')[0].replace(/\/+$/, '') || '/admin';

  if (cleanPath === '/admin') {
    return [{ label: 'Dashboard' }];
  }

  const items: BreadcrumbItem[] = [
    { label: 'Dashboard', href: '/admin' }
  ];

  if (ADMIN_ROUTE_LABELS[cleanPath]) {
    items.push({ label: ADMIN_ROUTE_LABELS[cleanPath] });
  } else {
    const segments = cleanPath.replace(/^\/admin\/?/, '').split('/').filter(Boolean);
    let currentHref = '/admin';

    segments.forEach((segment, idx) => {
      currentHref += `/${segment}`;
      const isLast = idx === segments.length - 1;
      const formattedLabel = segment
        .split('-')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');

      items.push({
        label: formattedLabel,
        href: isLast ? undefined : currentHref
      });
    });
  }

  return items;
}
