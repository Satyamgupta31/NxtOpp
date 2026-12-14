import { RbacService } from '../src/modules/rbac/rbac.service';
import { prisma } from '../src/lib/prisma';
import { logAuditEvent } from '../src/lib/audit';
import { AppPermission, UserRole, UserStatus } from '@nxtopp/shared';

jest.mock('../src/lib/prisma', () => ({
  prisma: {
    user: { findUnique: jest.fn() },
    role: { findMany: jest.fn() }
  }
}));
jest.mock('../src/lib/audit', () => ({ logAuditEvent: jest.fn() }));

describe('RBAC delegation boundaries', () => {
  const actorId = 'limited-admin';
  const targetId = 'target-staff';
  const roleId = 'restricted-role';

  function actorRecord() {
    return {
      id: actorId,
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      isSuperAdmin: false,
      roleAssignments: [],
      directPermissions: []
    };
  }

  function targetRecord() {
    return { id: targetId, role: UserRole.USER, isSuperAdmin: false, roleAssignments: [] };
  }

  beforeEach(() => jest.clearAllMocks());

  it('blocks assigning a role with permissions the actor does not have', async () => {
    (prisma.user.findUnique as jest.Mock)
      .mockResolvedValueOnce(actorRecord())
      .mockResolvedValueOnce(actorRecord())
      .mockResolvedValueOnce(targetRecord());
    (prisma.role.findMany as jest.Mock).mockResolvedValue([{
      id: roleId,
      name: 'PRIVILEGED_ROLE',
      permissions: [{ permissionId: AppPermission.ROLES_PERMISSIONS_DELETE }]
    }]);

    await expect(RbacService.assignRolesToUser(actorId, targetId, { roleIds: [roleId] }))
      .rejects.toMatchObject({ statusCode: 403, code: 'PRIVILEGE_ESCALATION_DENIED' });

    expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
      actorId,
      action: 'PRIVILEGE_ESCALATION_BLOCKED',
      entityId: targetId
    }));
  });

  it('blocks inviting staff with a role containing permissions the inviter does not have', async () => {
    (prisma.user.findUnique as jest.Mock)
      .mockResolvedValueOnce(actorRecord())
      .mockResolvedValueOnce(actorRecord());
    (prisma.role.findMany as jest.Mock).mockResolvedValue([{
      id: roleId,
      name: 'PRIVILEGED_ROLE',
      permissions: [{ permissionId: AppPermission.ROLES_PERMISSIONS_DELETE }]
    }]);

    await expect(RbacService.createStaffInvitation(actorId, {
      email: 'invitee@example.test',
      roleIds: [roleId]
    })).rejects.toMatchObject({ statusCode: 403, code: 'PRIVILEGE_ESCALATION_DENIED' });

    expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
      actorId,
      action: 'PRIVILEGE_ESCALATION_BLOCKED',
      entityType: 'StaffInvitation'
    }));
  });
});

