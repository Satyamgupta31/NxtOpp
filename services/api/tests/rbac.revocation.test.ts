import { RbacService } from '../src/modules/rbac/rbac.service';
import { prisma } from '../src/lib/prisma';
import { UserRole, UserStatus, AppPermission } from '@nxtopp/shared';

jest.mock('../src/lib/prisma', () => ({ prisma: { user: { findUnique: jest.fn() } } }));

describe('RBAC permission revocation boundaries', () => {
  beforeEach(() => jest.clearAllMocks());

  it('does not restore default admin permissions when all role assignments are removed', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: 'staff-1',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      isSuperAdmin: false,
      roleAssignments: [],
      directPermissions: []
    });

    const effective = await RbacService.getEffectivePermissions('staff-1');

    expect(effective.isSuperAdmin).toBe(false);
    expect(effective.permissions.size).toBe(0);
    expect(RbacService.hasPermission(effective, AppPermission.USERS_VIEW)).toBe(false);
  });

  it('does not restore default admin permissions when the only assigned role is disabled', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: 'staff-2',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      isSuperAdmin: false,
      roleAssignments: [{
        role: { id: 'role-1', name: 'CUSTOM_REVIEWER', displayName: 'Reviewer', isSystem: false, isActive: false, permissions: [] }
      }],
      directPermissions: []
    });

    const effective = await RbacService.getEffectivePermissions('staff-2');

    expect(effective.roles).toEqual([]);
    expect(effective.permissions.size).toBe(0);
    expect(RbacService.hasPermission(effective, AppPermission.USERS_VIEW)).toBe(false);
  });
});

