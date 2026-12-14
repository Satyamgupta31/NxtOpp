import { AdminService } from '../src/modules/admin/admin.service';
import { prisma } from '../src/lib/prisma';
import { logAuditEvent } from '../src/lib/audit';
import { SessionService } from '../src/modules/auth/session.service';
import { UserStatus } from '@nxtopp/shared';

jest.mock('../src/lib/prisma', () => {
  const user = { findUnique: jest.fn(), count: jest.fn(), update: jest.fn() };
  const role = { findFirst: jest.fn(), updateMany: jest.fn() };
  return { prisma: { user, role, $transaction: jest.fn(async (callback: any) => callback({ user, role })) } };
});
jest.mock('../src/lib/audit', () => ({ logAuditEvent: jest.fn() }));
jest.mock('../src/modules/auth/session.service', () => ({ SessionService: { revokeAll: jest.fn() } }));

describe('AdminService user status security', () => {
  beforeEach(() => jest.clearAllMocks());

  it('rejects self-suspension without mutation/revocation and records the denied attempt', async () => {
    await expect(AdminService.updateUserStatus('admin-1', 'admin-1', UserStatus.SUSPENDED))
      .rejects.toMatchObject({ statusCode: 400, code: 'SELF_SUSPENSION_FORBIDDEN' });

    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(SessionService.revokeAll).not.toHaveBeenCalled();
    expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
      actorId: 'admin-1',
      action: 'PERMISSION_DENIED',
      entityType: 'User',
      entityId: 'admin-1',
      metadata: expect.objectContaining({ attemptedAction: 'SUSPEND_USER', reason: 'SELF_SUSPENSION_BLOCKED' })
    }));
  });

  it('still suspends another user and revokes that target session', async () => {
    (prisma.role.findFirst as jest.Mock).mockResolvedValue({ id: 'role-super', updatedAt: new Date(0) });
    (prisma.role.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: 'user-2', email: 'user2@example.com', isSuperAdmin: false,
      roleAssignments: []
    });
    (prisma.user.count as jest.Mock).mockResolvedValue(2);
    (prisma.user.update as jest.Mock).mockResolvedValue({ id: 'user-2', status: UserStatus.SUSPENDED });
    (prisma.$transaction as jest.Mock).mockImplementation(async (callback: any) => callback({
      user: prisma.user,
      role: prisma.role
    }));

    await expect(AdminService.updateUserStatus('admin-1', 'user-2', UserStatus.SUSPENDED))
      .resolves.toMatchObject({ id: 'user-2', status: UserStatus.SUSPENDED });

    expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'user-2' }, data: { status: UserStatus.SUSPENDED } });
    expect(SessionService.revokeAll).toHaveBeenCalledWith('user-2');
    expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
      actorId: 'admin-1', entityId: 'user-2', metadata: expect.objectContaining({ newStatus: UserStatus.SUSPENDED })
    }));
  });
});

