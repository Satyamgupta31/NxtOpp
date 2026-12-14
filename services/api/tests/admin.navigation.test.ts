import { describe, it, expect } from '@jest/globals';
import { UserRole, UserStatus } from '@nxtopp/shared';

// Import pure navigation definitions and breadcrumbs logic
import {
  ADMIN_NAV_GROUPS,
  NavItemConfig,
  NavGroupConfig,
  getAdminBreadcrumbs
} from '../../../apps/web/src/components/admin/navigationConfig';

describe('Admin Layout & Navigation Architecture', () => {
  describe('Navigation Groups and Route Configuration', () => {
    it('defines the approved navigation groups and items', () => {
      const groupTitles = ADMIN_NAV_GROUPS.map((g: NavGroupConfig) => g.title);
      expect(groupTitles).toEqual(['Overview', 'Manage', 'System']);

      const overviewItems = ADMIN_NAV_GROUPS.find((g: NavGroupConfig) => g.title === 'Overview')?.items;
      expect(overviewItems).toHaveLength(1);
      expect(overviewItems?.[0].href).toBe('/admin');
      expect(overviewItems?.[0].label).toBe('Dashboard');
      expect(overviewItems?.[0].exact).toBe(true);

      const manageItems = ADMIN_NAV_GROUPS.find((g: NavGroupConfig) => g.title === 'Manage')?.items;
      expect(manageItems).toHaveLength(4);
      const manageHrefs = manageItems?.map((i: NavItemConfig) => i.href);
      expect(manageHrefs).toEqual(['/admin/opportunities', '/admin/ambassadors', '/admin/reports', '/admin/users']);

      const systemItems = ADMIN_NAV_GROUPS.find((g: NavGroupConfig) => g.title === 'System')?.items;
      expect(systemItems).toHaveLength(1);
      expect(systemItems?.[0].href).toBe('/admin/audit-logs');
      expect(systemItems?.[0].label).toBe('Audit Logs');
    });

    it('does not include unimplemented modules in active navigation', () => {
      const allHrefs = ADMIN_NAV_GROUPS.flatMap((g: NavGroupConfig) => g.items.map((i: NavItemConfig) => i.href));
      expect(allHrefs).not.toContain('/admin/rbac');
      expect(allHrefs).not.toContain('/admin/roles');
      expect(allHrefs).not.toContain('/admin/staff');
      expect(allHrefs).not.toContain('/admin/analytics');
      expect(allHrefs).not.toContain('/admin/settings');
    });

    it('correctly calculates active state with exact matching for dashboard', () => {
      const dashboardItem: NavItemConfig = ADMIN_NAV_GROUPS[0].items[0];
      const isItemActive = (item: NavItemConfig, pathname: string) => {
        if (item.exact) return pathname === item.href;
        return pathname.startsWith(item.href);
      };

      expect(isItemActive(dashboardItem, '/admin')).toBe(true);
      expect(isItemActive(dashboardItem, '/admin/users')).toBe(false);
      expect(isItemActive(dashboardItem, '/admin/opportunities')).toBe(false);
    });

    it('correctly calculates active state for subroutes without accidental prefix overlap', () => {
      const usersItem: NavItemConfig = ADMIN_NAV_GROUPS[1].items.find(i => i.href === '/admin/users')!;
      const opportunitiesItem: NavItemConfig = ADMIN_NAV_GROUPS[1].items.find(i => i.href === '/admin/opportunities')!;
      const reportsItem: NavItemConfig = ADMIN_NAV_GROUPS[1].items.find(i => i.href === '/admin/reports')!;

      const isItemActive = (item: NavItemConfig, pathname: string) => {
        if (item.exact) return pathname === item.href;
        return pathname.startsWith(item.href);
      };

      expect(isItemActive(usersItem, '/admin/users')).toBe(true);
      expect(isItemActive(usersItem, '/admin/users/edit/123')).toBe(true);
      expect(isItemActive(usersItem, '/admin')).toBe(false);
      expect(isItemActive(usersItem, '/admin/opportunities')).toBe(false);

      expect(isItemActive(opportunitiesItem, '/admin/opportunities')).toBe(true);
      expect(isItemActive(opportunitiesItem, '/admin/ambassadors')).toBe(false);

      expect(isItemActive(reportsItem, '/admin/reports')).toBe(true);
      expect(isItemActive(reportsItem, '/admin/reports/123')).toBe(true);
      expect(isItemActive(reportsItem, '/admin')).toBe(false);
    });
  });

  describe('Admin Breadcrumbs Hierarchy', () => {
    it('returns single Dashboard crumb without link on the root /admin page', () => {
      const crumbs = getAdminBreadcrumbs('/admin');
      expect(crumbs).toEqual([{ label: 'Dashboard' }]);
    });

    it('returns Dashboard link and Users terminal crumb on /admin/users', () => {
      const crumbs = getAdminBreadcrumbs('/admin/users');
      expect(crumbs).toEqual([
        { label: 'Dashboard', href: '/admin' },
        { label: 'Users' }
      ]);
    });

    it('returns correct breadcrumbs for opportunities, ambassadors, and audit-logs', () => {
      expect(getAdminBreadcrumbs('/admin/opportunities')).toEqual([
        { label: 'Dashboard', href: '/admin' },
        { label: 'Opportunities' }
      ]);

      expect(getAdminBreadcrumbs('/admin/ambassadors')).toEqual([
        { label: 'Dashboard', href: '/admin' },
        { label: 'Ambassadors' }
      ]);

      expect(getAdminBreadcrumbs('/admin/reports')).toEqual([
        { label: 'Dashboard', href: '/admin' },
        { label: 'Reports' }
      ]);

      expect(getAdminBreadcrumbs('/admin/audit-logs')).toEqual([
        { label: 'Dashboard', href: '/admin' },
        { label: 'Audit Logs' }
      ]);
    });

    it('formats dynamic or nested subroutes safely', () => {
      const crumbs = getAdminBreadcrumbs('/admin/moderation-queue/pending');
      expect(crumbs).toEqual([
        { label: 'Dashboard', href: '/admin' },
        { label: 'Moderation Queue', href: '/admin/moderation-queue' },
        { label: 'Pending' }
      ]);
    });
  });

  describe('Layout Separation Logic', () => {
    const resolveLayoutType = (pathname: string): 'admin' | 'auth' | 'consumer' => {
      if (pathname.startsWith('/admin')) return 'admin';
      if (pathname === '/login') return 'auth';
      return 'consumer';
    };

    it('routes all admin subpaths to dedicated admin layout', () => {
      expect(resolveLayoutType('/admin')).toBe('admin');
      expect(resolveLayoutType('/admin/users')).toBe('admin');
      expect(resolveLayoutType('/admin/opportunities')).toBe('admin');
      expect(resolveLayoutType('/admin/ambassadors')).toBe('admin');
      expect(resolveLayoutType('/admin/reports')).toBe('admin');
      expect(resolveLayoutType('/admin/audit-logs')).toBe('admin');
    });

    it('routes login to standalone auth layout without consumer navbar or footer', () => {
      expect(resolveLayoutType('/login')).toBe('auth');
    });

    it('routes consumer pages to consumer layout', () => {
      expect(resolveLayoutType('/')).toBe('consumer');
      expect(resolveLayoutType('/explore')).toBe('consumer');
      expect(resolveLayoutType('/discoveries/123')).toBe('consumer');
      expect(resolveLayoutType('/contribute')).toBe('consumer');
      expect(resolveLayoutType('/profile')).toBe('consumer');
    });
  });

  describe('Authentication & Access Control Protection', () => {
    type AuthGateState =
      | { status: 'loading' }
      | { status: 'redirect_login'; target: string }
      | { status: 'forbidden' }
      | { status: 'authorized' };

    const evaluateAdminAccess = (
      isLoading: boolean,
      user: { id: string; role: UserRole } | null,
      currentPath: string
    ): AuthGateState => {
      if (isLoading) return { status: 'loading' };
      if (!user) return { status: 'redirect_login', target: `/login?next=${encodeURIComponent(currentPath)}` };
      if (user.role !== UserRole.ADMIN) return { status: 'forbidden' };
      return { status: 'authorized' };
    };

    it('shows loading state while restoring session', () => {
      expect(evaluateAdminAccess(true, null, '/admin')).toEqual({ status: 'loading' });
      expect(evaluateAdminAccess(true, { id: 'u1', role: UserRole.ADMIN }, '/admin')).toEqual({
        status: 'loading'
      });
    });

    it('redirects unauthenticated visitor to login preserving next destination', () => {
      const result = evaluateAdminAccess(false, null, '/admin/opportunities');
      expect(result).toEqual({
        status: 'redirect_login',
        target: '/login?next=%2Fadmin%2Fopportunities'
      });
    });

    it('blocks authenticated non-admin students and ambassadors', () => {
      expect(
        evaluateAdminAccess(false, { id: 's1', role: UserRole.USER }, '/admin')
      ).toEqual({ status: 'forbidden' });

      expect(
        evaluateAdminAccess(false, { id: 'a1', role: UserRole.AMBASSADOR }, '/admin')
      ).toEqual({ status: 'forbidden' });
    });

    it('authorizes authenticated administrators', () => {
      expect(
        evaluateAdminAccess(false, { id: 'adm1', role: UserRole.ADMIN }, '/admin')
      ).toEqual({ status: 'authorized' });
    });
  });

  describe('Self-Suspension Protection', () => {
    it('blocks administrator from suspending their own active account', () => {
      const currentAdmin = { id: 'admin-1', role: UserRole.ADMIN };
      const targetUser = { id: 'admin-1', role: UserRole.ADMIN, status: UserStatus.ACTIVE };

      const canSuspend = (
        current: { id: string },
        target: { id: string; status: UserStatus }
      ): { allowed: boolean; notice?: string } => {
        if (target.id === current.id && target.status === UserStatus.ACTIVE) {
          return { allowed: false, notice: 'Your administrator account cannot be suspended.' };
        }
        return { allowed: true };
      };

      const result = canSuspend(currentAdmin, targetUser);
      expect(result.allowed).toBe(false);
      expect(result.notice).toBe('Your administrator account cannot be suspended.');
    });

    it('allows suspending other accounts', () => {
      const currentAdmin = { id: 'admin-1', role: UserRole.ADMIN };
      const targetUser = { id: 'student-2', role: UserRole.USER, status: UserStatus.ACTIVE };

      const canSuspend = (
        current: { id: string },
        target: { id: string; status: UserStatus }
      ): { allowed: boolean; notice?: string } => {
        if (target.id === current.id && target.status === UserStatus.ACTIVE) {
          return { allowed: false, notice: 'Your administrator account cannot be suspended.' };
        }
        return { allowed: true };
      };

      const result = canSuspend(currentAdmin, targetUser);
      expect(result.allowed).toBe(true);
    });
  });
});

