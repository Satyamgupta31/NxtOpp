import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { AppPermission, EffectivePermissionsDto, UserRole } from '@nxtopp/shared';
import { ApiClient } from './api';
import { useAuth } from './auth-context';

export interface PermissionsContextType {
  permissions: Set<string>;
  permissionsList: string[];
  roles: { id: string; name: string; displayName: string; isSystem: boolean }[];
  isSuperAdmin: boolean;
  isLoading: boolean;
  error: string | null;
  hasPermission: (permission: AppPermission | string) => boolean;
  hasAnyPermission: (...permissions: (AppPermission | string)[]) => boolean;
  hasAllPermissions: (...permissions: (AppPermission | string)[]) => boolean;
  canModerateReports: boolean;
  canManageUsers: boolean;
  canManageRoles: boolean;
  canInviteStaff: boolean;
  canModerateOpportunities: boolean;
  refreshPermissions: () => Promise<void>;
}

const PermissionsContext = createContext<PermissionsContextType | undefined>(undefined);

export const PermissionsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, role } = useAuth();
  const [permissions, setPermissions] = useState<Set<string>>(new Set());
  const [permissionsList, setPermissionsList] = useState<string[]>([]);
  const [roles, setRoles] = useState<{ id: string; name: string; displayName: string; isSystem: boolean }[]>([]);
  const [isSuperAdmin, setIsSuperAdmin] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPermissions = useCallback(async () => {
    // Only fetch permissions for authenticated staff/admin users
    if (!user || (role !== UserRole.ADMIN && role !== UserRole.SUPER_ADMIN)) {
      setPermissions(new Set());
      setPermissionsList([]);
      setRoles([]);
      setIsSuperAdmin(false);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      const res = await ApiClient.getMyPermissions();

      if (res.success && res.data) {
        const data: EffectivePermissionsDto = res.data;
        const permSet = new Set(data.permissions);
        setPermissions(permSet);
        setPermissionsList(data.permissions);
        setRoles(data.roles || []);
        setIsSuperAdmin(Boolean(data.isSuperAdmin));
      } else {
        setPermissions(new Set());
        setPermissionsList([]);
        setRoles([]);
        setIsSuperAdmin(false);
        setError(res.error?.message || 'Failed to resolve permissions');
      }
    } catch (err: any) {
      setPermissions(new Set());
      setPermissionsList([]);
      setRoles([]);
      setIsSuperAdmin(false);
      setError(err?.message || 'Failed to resolve permissions');
    } finally {
      setIsLoading(false);
    }
  }, [user, role]);

  useEffect(() => {
    fetchPermissions();
  }, [fetchPermissions]);

  const hasPermission = useCallback(
    (permission: AppPermission | string): boolean => {
      if (isSuperAdmin) return true;
      return permissions.has(String(permission));
    },
    [isSuperAdmin, permissions]
  );

  const hasAnyPermission = useCallback(
    (...requiredPermissions: (AppPermission | string)[]): boolean => {
      if (isSuperAdmin) return true;
      return requiredPermissions.some((p) => permissions.has(String(p)));
    },
    [isSuperAdmin, permissions]
  );

  const hasAllPermissions = useCallback(
    (...requiredPermissions: (AppPermission | string)[]): boolean => {
      if (isSuperAdmin) return true;
      return requiredPermissions.every((p) => permissions.has(String(p)));
    },
    [isSuperAdmin, permissions]
  );

  const canModerateReports = useMemo(
    () => hasAnyPermission(AppPermission.REPORTS_REVIEW, AppPermission.REPORTS_RESOLVE),
    [hasAnyPermission]
  );

  const canManageUsers = useMemo(
    () => hasAnyPermission(AppPermission.USERS_EDIT, AppPermission.USERS_SUSPEND),
    [hasAnyPermission]
  );

  const canManageRoles = useMemo(
    () => hasAnyPermission(AppPermission.ROLES_PERMISSIONS_CREATE, AppPermission.ROLES_PERMISSIONS_EDIT),
    [hasAnyPermission]
  );

  const canInviteStaff = useMemo(
    () => hasPermission(AppPermission.STAFF_MANAGEMENT_INVITE),
    [hasPermission]
  );

  const canModerateOpportunities = useMemo(
    () => hasAnyPermission(AppPermission.OPPORTUNITIES_APPROVE, AppPermission.OPPORTUNITIES_REJECT, AppPermission.OPPORTUNITIES_SUSPEND),
    [hasAnyPermission]
  );

  return (
    <PermissionsContext.Provider
      value={{
        permissions,
        permissionsList,
        roles,
        isSuperAdmin,
        isLoading,
        error,
        hasPermission,
        hasAnyPermission,
        hasAllPermissions,
        canModerateReports,
        canManageUsers,
        canManageRoles,
        canInviteStaff,
        canModerateOpportunities,
        refreshPermissions: fetchPermissions
      }}
    >
      {children}
    </PermissionsContext.Provider>
  );
};

export const usePermissions = (): PermissionsContextType => {
  const context = useContext(PermissionsContext);
  if (!context) {
    throw new Error('usePermissions must be used within a PermissionsProvider');
  }
  return context;
};

