import { prisma } from '../../lib/prisma';
import {
  SYSTEM_ROLE_NAMES,
  DEFAULT_ROLE_PERMISSIONS,
  ALL_APP_PERMISSIONS,
  AuditAction,
  UserRole
} from '@nxtopp/shared';
import { logAuditEvent } from '../../lib/audit';

export class RbacBootstrapService {
  /**
   * Initializes built-in system roles, default permissions, and backfills existing administrators.
   * Safe and idempotent to call on server startup or during test initialization.
   */
  static async ensureBootstrap(): Promise<void> {
    try {
      // 1. Ensure Built-in System Roles exist
      const systemRoles = [
        {
          name: SYSTEM_ROLE_NAMES.SUPER_ADMIN,
          displayName: 'Super Administrator',
          description: 'Full unconstrained platform governance, staff invitations, and security access control.',
          permissions: ALL_APP_PERMISSIONS
        },
        {
          name: SYSTEM_ROLE_NAMES.ADMIN,
          displayName: 'Platform Administrator',
          description: 'Standard management across opportunities, moderation reports, ambassadors, and users.',
          permissions: DEFAULT_ROLE_PERMISSIONS[SYSTEM_ROLE_NAMES.ADMIN] || []
        },
        {
          name: SYSTEM_ROLE_NAMES.MODERATOR,
          displayName: 'Content Moderator',
          description: 'Triage and resolve reports; review and curate user-submitted opportunities.',
          permissions: DEFAULT_ROLE_PERMISSIONS[SYSTEM_ROLE_NAMES.MODERATOR] || []
        },
        {
          name: SYSTEM_ROLE_NAMES.AMBASSADOR,
          displayName: 'Campus Ambassador',
          description: 'Campus lead with peer verification privileges for discovery submissions.',
          permissions: DEFAULT_ROLE_PERMISSIONS[SYSTEM_ROLE_NAMES.AMBASSADOR] || []
        }
      ];

      for (const def of systemRoles) {
        let role = await prisma.role.findUnique({ where: { name: def.name } });

        if (!role) {
          role = await prisma.role.create({
            data: {
              name: def.name,
              displayName: def.displayName,
              description: def.description,
              isSystem: true,
              isActive: true
            }
          });
        }

        // Ensure permissions are synced
        const existingPermissions = await prisma.rolePermission.findMany({
          where: { roleId: role.id },
          select: { permissionId: true }
        });
        const existingPermSet = new Set(existingPermissions.map((p) => p.permissionId));
        const missing = def.permissions.filter((p) => !existingPermSet.has(p));

        if (missing.length > 0) {
          await prisma.rolePermission.createMany({
            data: missing.map((permissionId) => ({
              roleId: role!.id,
              permissionId
            }))
          });
        }
      }

      // 2. Ensure at least one active Super Administrator exists
      const superAdminRole = await prisma.role.findUnique({
        where: { name: SYSTEM_ROLE_NAMES.SUPER_ADMIN }
      });
      const adminRole = await prisma.role.findUnique({
        where: { name: SYSTEM_ROLE_NAMES.ADMIN }
      });

      if (superAdminRole && adminRole) {
        const existingSuperAdmin = await prisma.user.findFirst({
          where: {
            OR: [
              { isSuperAdmin: true },
              {
                roleAssignments: {
                  some: { roleId: superAdminRole.id }
                }
              }
            ]
          }
        });

        if (!existingSuperAdmin) {
          // Find primary admin or first admin user
          const candidate =
            (await prisma.user.findUnique({ where: { email: 'admin@nxtopp.org' } })) ||
            (await prisma.user.findFirst({ where: { role: UserRole.ADMIN }, orderBy: { createdAt: 'asc' } }));

          if (candidate) {
            await prisma.user.update({
              where: { id: candidate.id },
              data: { isSuperAdmin: true }
            });

            await prisma.userRoleAssignment.upsert({
              where: {
                userId_roleId: {
                  userId: candidate.id,
                  roleId: superAdminRole.id
                }
              },
              update: {},
              create: {
                userId: candidate.id,
                roleId: superAdminRole.id
              }
            });

            await prisma.userRoleAssignment.upsert({
              where: {
                userId_roleId: {
                  userId: candidate.id,
                  roleId: adminRole.id
                }
              },
              update: {},
              create: {
                userId: candidate.id,
                roleId: adminRole.id
              }
            });

            await logAuditEvent({
              actorId: candidate.id,
              action: AuditAction.SYSTEM_INITIALIZED,
              entityType: 'User',
              entityId: candidate.id,
              metadata: { bootstrappedSuperAdmin: candidate.email }
            });
          }
        }
      }

      // 3. Backfill existing administrators with the ADMIN role
      if (adminRole) {
        const unassignedAdmins = await prisma.user.findMany({
          where: {
            role: UserRole.ADMIN,
            roleAssignments: { none: {} }
          }
        });

        for (const unassigned of unassignedAdmins) {
          await prisma.userRoleAssignment.create({
            data: {
              userId: unassigned.id,
              roleId: adminRole.id
            }
          });
        }
      }

      // 4. Backfill existing ambassadors with the AMBASSADOR role
      const ambassadorRole = await prisma.role.findUnique({
        where: { name: SYSTEM_ROLE_NAMES.AMBASSADOR }
      });
      if (ambassadorRole) {
        const unassignedAmbassadors = await prisma.user.findMany({
          where: {
            role: UserRole.AMBASSADOR,
            roleAssignments: { none: {} }
          }
        });

        for (const unassigned of unassignedAmbassadors) {
          await prisma.userRoleAssignment.create({
            data: {
              userId: unassigned.id,
              roleId: ambassadorRole.id
            }
          });
        }
      }
    } catch (error) {
      console.error('⚠️ RBAC bootstrap warning:', error);
    }
  }
}

