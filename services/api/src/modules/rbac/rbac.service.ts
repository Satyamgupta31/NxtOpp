import { prisma } from '../../lib/prisma';
import { Prisma } from '@prisma/client';
import { logAuditEvent } from '../../lib/audit';
import { AppError } from '../../middleware/error';
import {
  AppPermission,
  ALL_APP_PERMISSIONS,
  SYSTEM_ROLE_NAMES,
  isValidPermission,
  AuditAction,
  UserStatus,
  UserRole,
  RoleDto,
  EffectivePermissionsDto,
  StaffInvitationDto,
  StaffMemberDto,
  CreateRoleInput,
  UpdateRoleInput,
  InviteStaffInput,
  AssignStaffRolesInput,
  GrantUserPermissionInput,
  AcceptInvitationInput
} from '@nxtopp/shared';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { SessionService } from '../auth/session.service';
import { env } from '../../config/env';
import { getEmailDeliveryProvider, isEmailDeliveryConfigured } from '../auth/email-delivery';

export interface EffectivePermissionsResult {
  userId: string;
  isSuperAdmin: boolean;
  roles: { id: string; name: string; displayName: string; isSystem: boolean }[];
  permissions: Set<string>;
  directPermissions: { permissionId: string; reason?: string | null; grantedAt: string }[];
}

export class RbacService {
  /**
   * Serialize mutations that can remove a usable super-admin. Updating the
   * system role row is a database write lock (not a process-local mutex), so
   * it also coordinates API workers sharing the same SQLite database.
   * Call inside the transaction before counting administrators.
   */
  static async acquireSuperAdminMutationLock(tx: Prisma.TransactionClient): Promise<void> {
    const gate = await tx.role.findFirst({ where: { name: SYSTEM_ROLE_NAMES.SUPER_ADMIN } });
    if (!gate) throw new AppError(503, 'SUPER_ADMIN_GUARD_UNAVAILABLE', 'Super-admin protection is unavailable.');

    const nextUpdatedAt = new Date(Math.max(Date.now(), gate.updatedAt.getTime() + 1));
    const acquired = await tx.role.updateMany({
      where: { id: gate.id, updatedAt: gate.updatedAt },
      data: { updatedAt: nextUpdatedAt }
    });
    if (acquired.count !== 1) {
      throw new AppError(409, 'SUPER_ADMIN_MUTATION_CONFLICT', 'Super-admin assignments changed concurrently. Retry the request.');
    }
  }

  /**
   * Resolve current effective permissions for a user.
   * Default-deny: if account suspended or invalid, returns empty permission set.
   * Super-admin receives all catalog permissions.
   * Disabled roles are strictly ignored.
   */
  static async getEffectivePermissions(userId: string): Promise<EffectivePermissionsResult> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        status: true,
        isSuperAdmin: true,
        roleAssignments: {
          include: {
            role: {
              include: {
                permissions: true
              }
            }
          }
        },
        directPermissions: true
      }
    });

    if (!user || user.status === UserStatus.SUSPENDED) {
      return {
        userId,
        isSuperAdmin: false,
        roles: [],
        permissions: new Set(),
        directPermissions: []
      };
    }

    // Determine if user has active SUPER_ADMIN role assignment or isSuperAdmin flag
    const hasSuperAdminRole = user.roleAssignments.some(
      (ra) => ra.role.isActive && ra.role.name === SYSTEM_ROLE_NAMES.SUPER_ADMIN
    );
    const isSuperAdmin = user.isSuperAdmin || hasSuperAdminRole;

    if (isSuperAdmin) {
      return {
        userId: user.id,
        isSuperAdmin: true,
        roles: user.roleAssignments
          .filter((ra) => ra.role.isActive)
          .map((ra) => ({
            id: ra.role.id,
            name: ra.role.name,
            displayName: ra.role.displayName,
            isSystem: ra.role.isSystem
          })),
        permissions: new Set(ALL_APP_PERMISSIONS),
        directPermissions: user.directPermissions.map((dp) => ({
          permissionId: dp.permissionId,
          reason: dp.reason,
          grantedAt: dp.createdAt.toISOString()
        }))
      };
    }

    const permissions = new Set<string>();
    const activeRoles: { id: string; name: string; displayName: string; isSystem: boolean }[] = [];

    // 1. Permissions derived from active roles
    for (const assignment of user.roleAssignments) {
      if (assignment.role.isActive) {
        activeRoles.push({
          id: assignment.role.id,
          name: assignment.role.name,
          displayName: assignment.role.displayName,
          isSystem: assignment.role.isSystem
        });

        for (const rp of assignment.role.permissions) {
          permissions.add(rp.permissionId);
        }
      }
    }

    // 2. Direct user-level permission grants
    for (const dp of user.directPermissions) {
      permissions.add(dp.permissionId);
    }

    return {
      userId: user.id,
      isSuperAdmin: false,
      roles: activeRoles,
      permissions,
      directPermissions: user.directPermissions.map((dp) => ({
        permissionId: dp.permissionId,
        reason: dp.reason,
        grantedAt: dp.createdAt.toISOString()
      }))
    };
  }

  /**
   * Check if a user possesses a specific permission.
   */
  static hasPermission(
    effective: EffectivePermissionsResult,
    requiredPermission: AppPermission | string
  ): boolean {
    if (effective.isSuperAdmin) return true;
    return effective.permissions.has(requiredPermission);
  }

  /**
   * Retrieve all roles with their assigned permissions and assigned user count.
   */
  static async getRoles(): Promise<RoleDto[]> {
    const roles = await prisma.role.findMany({
      include: {
        permissions: true,
        _count: {
          select: { userAssignments: true }
        }
      },
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }]
    });

    return roles.map((r) => ({
      id: r.id,
      name: r.name,
      displayName: r.displayName,
      description: r.description,
      isSystem: r.isSystem,
      isActive: r.isActive,
      permissions: r.permissions.map((p) => p.permissionId),
      userCount: r._count.userAssignments,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString()
    }));
  }

  /**
   * Retrieve single role details.
   */
  static async getRoleById(roleId: string): Promise<RoleDto> {
    const role = await prisma.role.findUnique({
      where: { id: roleId },
      include: {
        permissions: true,
        _count: {
          select: { userAssignments: true }
        }
      }
    });

    if (!role) {
      throw new AppError(404, 'ROLE_NOT_FOUND', 'Role not found');
    }

    return {
      id: role.id,
      name: role.name,
      displayName: role.displayName,
      description: role.description,
      isSystem: role.isSystem,
      isActive: role.isActive,
      permissions: role.permissions.map((p) => p.permissionId),
      userCount: role._count.userAssignments,
      createdAt: role.createdAt.toISOString(),
      updatedAt: role.updatedAt.toISOString()
    };
  }

  /**
   * Create a new custom role with granular permissions.
   */
  static async createRole(adminId: string, input: CreateRoleInput): Promise<RoleDto> {
    const normalizedName = input.name.trim().toUpperCase();

    // Check unique name
    const existing = await prisma.role.findUnique({ where: { name: normalizedName } });
    if (existing) {
      throw new AppError(409, 'ROLE_EXISTS', `A role with name "${normalizedName}" already exists`);
    }

    // Validate permission IDs
    const invalidPerms = input.permissions.filter((p) => !isValidPermission(p));
    if (invalidPerms.length > 0) {
      throw new AppError(
        400,
        'INVALID_PERMISSIONS',
        `The following permissions do not exist in the catalog: ${invalidPerms.join(', ')}`
      );
    }

    const uniquePermissions = Array.from(new Set(input.permissions));

    // Privilege escalation check: non-super-admins cannot delegate permissions they do not hold
    const actingEffective = await RbacService.getEffectivePermissions(adminId);
    if (!actingEffective.isSuperAdmin) {
      const forbiddenPerms = uniquePermissions.filter((p) => !actingEffective.permissions.has(p));
      if (forbiddenPerms.length > 0) {
        await logAuditEvent({
          actorId: adminId,
          action: AuditAction.PRIVILEGE_ESCALATION_BLOCKED,
          entityType: 'Role',
          entityId: normalizedName,
          metadata: { attemptedPermissions: forbiddenPerms }
        });
        throw new AppError(
          403,
          'PRIVILEGE_ESCALATION_DENIED',
          `You cannot delegate permissions you do not possess: ${forbiddenPerms.join(', ')}`
        );
      }
    }

    return prisma.$transaction(async (tx) => {
      const role = await tx.role.create({
        data: {
          name: normalizedName,
          displayName: input.displayName.trim(),
          description: input.description?.trim() || null,
          isSystem: false,
          isActive: true
        }
      });

      if (uniquePermissions.length > 0) {
        await tx.rolePermission.createMany({
          data: uniquePermissions.map((permissionId) => ({
            roleId: role.id,
            permissionId
          }))
        });
      }

      await logAuditEvent(
        {
          actorId: adminId,
          action: AuditAction.RBAC_ROLE_CREATED,
          entityType: 'Role',
          entityId: role.id,
          metadata: { name: role.name, permissions: uniquePermissions }
        },
        tx
      );

      return {
        id: role.id,
        name: role.name,
        displayName: role.displayName,
        description: role.description,
        isSystem: role.isSystem,
        isActive: role.isActive,
        permissions: uniquePermissions,
        userCount: 0,
        createdAt: role.createdAt.toISOString(),
        updatedAt: role.updatedAt.toISOString()
      };
    });
  }

  /**
   * Update an existing role.
   */
  static async updateRole(adminId: string, roleId: string, input: UpdateRoleInput): Promise<RoleDto> {
    const role = await prisma.role.findUnique({
      where: { id: roleId },
      include: { permissions: true }
    });

    if (!role) {
      throw new AppError(404, 'ROLE_NOT_FOUND', 'Role not found');
    }

    // System role protection
    if (role.isSystem && input.isActive === false) {
      throw new AppError(
        400,
        'CANNOT_DEACTIVATE_SYSTEM_ROLE',
        `System role "${role.name}" cannot be deactivated.`
      );
    }

    const actingEffective = await RbacService.getEffectivePermissions(adminId);

    if (input.permissions) {
      const invalidPerms = input.permissions.filter((p) => !isValidPermission(p));
      if (invalidPerms.length > 0) {
        throw new AppError(
          400,
          'INVALID_PERMISSIONS',
          `The following permissions do not exist in the catalog: ${invalidPerms.join(', ')}`
        );
      }

      // Privilege escalation check: non-super-admins cannot delegate permissions they do not possess
      if (!actingEffective.isSuperAdmin) {
        const forbiddenPerms = input.permissions.filter((p) => !actingEffective.permissions.has(p));
        if (forbiddenPerms.length > 0) {
          await logAuditEvent({
            actorId: adminId,
            action: AuditAction.PRIVILEGE_ESCALATION_BLOCKED,
            entityType: 'Role',
            entityId: roleId,
            metadata: { attemptedPermissions: forbiddenPerms }
          });
          throw new AppError(
            403,
            'PRIVILEGE_ESCALATION_DENIED',
            `You cannot delegate permissions you do not possess: ${forbiddenPerms.join(', ')}`
          );
        }
      }
    }

    return prisma.$transaction(async (tx) => {
      const updated = await tx.role.update({
        where: { id: roleId },
        data: {
          ...(input.displayName ? { displayName: input.displayName.trim() } : {}),
          ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {})
        }
      });

      if (input.permissions) {
        // If system SUPER_ADMIN, retain all permissions
        const permsToSet =
          role.name === SYSTEM_ROLE_NAMES.SUPER_ADMIN ? ALL_APP_PERMISSIONS : input.permissions;
        const uniquePerms = Array.from(new Set(permsToSet));

        await tx.rolePermission.deleteMany({ where: { roleId } });
        if (uniquePerms.length > 0) {
          await tx.rolePermission.createMany({
            data: uniquePerms.map((p) => ({ roleId, permissionId: p }))
          });
        }
      }

      const freshPermissions = await tx.rolePermission.findMany({
        where: { roleId },
        select: { permissionId: true }
      });

      await logAuditEvent(
        {
          actorId: adminId,
          action: AuditAction.RBAC_ROLE_UPDATED,
          entityType: 'Role',
          entityId: roleId,
          metadata: {
            roleName: role.name,
            updatedFields: Object.keys(input),
            permissionsCount: freshPermissions.length
          }
        },
        tx
      );

      const userCount = await tx.userRoleAssignment.count({ where: { roleId } });

      return {
        id: updated.id,
        name: updated.name,
        displayName: updated.displayName,
        description: updated.description,
        isSystem: updated.isSystem,
        isActive: updated.isActive,
        permissions: freshPermissions.map((p) => p.permissionId),
        userCount,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString()
      };
    });
  }

  /**
   * Delete a custom role (system roles and roles with active assignments cannot be deleted).
   */
  static async deleteRole(adminId: string, roleId: string): Promise<{ success: boolean; id: string }> {
    const role = await prisma.role.findUnique({
      where: { id: roleId },
      include: {
        _count: { select: { userAssignments: true } }
      }
    });

    if (!role) {
      throw new AppError(404, 'ROLE_NOT_FOUND', 'Role not found');
    }

    if (role.isSystem) {
      throw new AppError(400, 'CANNOT_DELETE_SYSTEM_ROLE', 'System roles cannot be deleted.');
    }

    if (role._count.userAssignments > 0) {
      throw new AppError(
        400,
        'ROLE_IN_USE',
        `Cannot delete role because it is currently assigned to ${role._count.userAssignments} staff member(s). Reassign them first.`
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.role.delete({ where: { id: roleId } });

      await logAuditEvent(
        {
          actorId: adminId,
          action: AuditAction.RBAC_ROLE_DELETED,
          entityType: 'Role',
          entityId: roleId,
          metadata: { name: role.name, displayName: role.displayName }
        },
        tx
      );
    });

    return { success: true, id: roleId };
  }

  /**
   * Assign or replace roles for a staff member.
   * Protects the last usable super-admin from demotion.
   * Prevents self-privilege escalation by non-super-admins.
   */
  static async assignRolesToUser(
    actingAdminId: string,
    targetUserId: string,
    input: AssignStaffRolesInput
  ): Promise<any> {
    const actingAdmin = await prisma.user.findUnique({
      where: { id: actingAdminId },
      include: { roleAssignments: { include: { role: true } } }
    });
    if (!actingAdmin) throw new AppError(404, 'USER_NOT_FOUND', 'Acting administrator not found');

    const actingIsSuperAdmin =
      actingAdmin.isSuperAdmin ||
      actingAdmin.roleAssignments.some(
        (ra) => ra.role.isActive && ra.role.name === SYSTEM_ROLE_NAMES.SUPER_ADMIN
      );
    const actingEffective = await RbacService.getEffectivePermissions(actingAdminId);

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      include: {
        roleAssignments: { include: { role: true } }
      }
    });
    if (!targetUser) throw new AppError(404, 'USER_NOT_FOUND', 'Target user not found');

    // Fetch the target roles
    const targetRoles = await prisma.role.findMany({
      where: { id: { in: input.roleIds } },
      include: { permissions: true }
    });

    if (targetRoles.length !== input.roleIds.length) {
      throw new AppError(400, 'INVALID_ROLE_IDS', 'One or more specified role IDs do not exist');
    }

    if (!actingEffective.isSuperAdmin) {
      const delegatedPermissions = Array.from(new Set(
        targetRoles.flatMap((role) => role.permissions.map((permission) => permission.permissionId))
      ));
      const forbiddenPermissions = delegatedPermissions.filter(
        (permissionId) => !actingEffective.permissions.has(permissionId)
      );
      if (forbiddenPermissions.length > 0) {
        await logAuditEvent({
          actorId: actingAdminId,
          action: AuditAction.PRIVILEGE_ESCALATION_BLOCKED,
          entityType: 'User',
          entityId: targetUserId,
          metadata: { attemptedRoles: targetRoles.map((role) => role.name), forbiddenPermissions }
        });
        throw new AppError(
          403,
          'PRIVILEGE_ESCALATION_DENIED',
          `You cannot assign roles containing permissions you do not possess: ${forbiddenPermissions.join(', ')}`
        );
      }
    }

    const assigningSuperAdmin = targetRoles.some((r) => r.name === SYSTEM_ROLE_NAMES.SUPER_ADMIN);
    // Privilege escalation check: non-super-admins cannot grant SUPER_ADMIN
    if (assigningSuperAdmin && !actingIsSuperAdmin) {
      await logAuditEvent({
        actorId: actingAdminId,
        action: AuditAction.PRIVILEGE_ESCALATION_BLOCKED,
        entityType: 'User',
        entityId: targetUserId,
        metadata: { attemptedRole: SYSTEM_ROLE_NAMES.SUPER_ADMIN }
      });
      throw new AppError(
        403,
        'PRIVILEGE_ESCALATION_DENIED',
        'Only an active super-administrator can grant the SUPER_ADMIN role.'
      );
    }

    try {
      return await prisma.$transaction(async (tx) => {
      if (!assigningSuperAdmin) {
        await RbacService.acquireSuperAdminMutationLock(tx);
        const freshTarget = await tx.user.findUnique({ where: { id: targetUserId }, include: { roleAssignments: { include: { role: true } } } });
        if (!freshTarget) throw new AppError(404, 'USER_NOT_FOUND', 'Target user not found');
        const isSuperAdmin = Boolean(freshTarget.isSuperAdmin) || freshTarget.roleAssignments.some(
          (ra) => ra.role.isActive && ra.role.name === SYSTEM_ROLE_NAMES.SUPER_ADMIN
        );
        if (isSuperAdmin) {
          const activeCount = await tx.user.count({ where: {
            status: UserStatus.ACTIVE,
            OR: [
              { isSuperAdmin: true },
              { roleAssignments: { some: { role: { name: SYSTEM_ROLE_NAMES.SUPER_ADMIN, isActive: true } } } }
            ]
          } });
          if (activeCount <= 1) throw new AppError(400, 'LAST_SUPER_ADMIN_PROTECTED', 'Cannot remove the SUPER_ADMIN role from the last active super-administrator.');
        }
      }
      // Clear existing role assignments
      await tx.userRoleAssignment.deleteMany({ where: { userId: targetUserId } });

      // Insert new assignments
      if (input.roleIds.length > 0) {
        await tx.userRoleAssignment.createMany({
          data: input.roleIds.map((roleId) => ({
            userId: targetUserId,
            roleId,
            assignedById: actingAdminId
          }))
        });
      }

      // Update user isSuperAdmin flag and primary role enum
      const newIsSuperAdmin = assigningSuperAdmin;
      let newPrimaryRole = targetUser.role;
      if (assigningSuperAdmin) {
        newPrimaryRole = UserRole.ADMIN;
      } else if (targetRoles.some((r) => r.name === SYSTEM_ROLE_NAMES.ADMIN)) {
        newPrimaryRole = UserRole.ADMIN;
      } else if (targetRoles.some((r) => r.name === SYSTEM_ROLE_NAMES.AMBASSADOR)) {
        newPrimaryRole = UserRole.AMBASSADOR;
      } else if (targetRoles.length === 0) {
        newPrimaryRole = UserRole.USER;
      }

      await tx.user.update({
        where: { id: targetUserId },
        data: {
          isSuperAdmin: newIsSuperAdmin,
          role: newPrimaryRole
        }
      });

      await logAuditEvent(
        {
          actorId: actingAdminId,
          action: AuditAction.RBAC_ROLE_ASSIGNED,
          entityType: 'User',
          entityId: targetUserId,
          metadata: {
            assignedRoleNames: targetRoles.map((r) => r.name),
            isSuperAdmin: newIsSuperAdmin
          }
        },
        tx
      );

      return {
        userId: targetUserId,
        roles: targetRoles.map((r) => ({ id: r.id, name: r.name, displayName: r.displayName })),
        isSuperAdmin: newIsSuperAdmin
      };
      });
    } catch (error) {
      if (error instanceof AppError && ['LAST_SUPER_ADMIN_PROTECTED', 'SUPER_ADMIN_MUTATION_CONFLICT'].includes(error.code)) {
        await logAuditEvent({
          actorId: actingAdminId,
          action: AuditAction.SUPER_ADMIN_PROTECTION_TRIGGERED,
          entityType: 'User',
          entityId: targetUserId,
          metadata: { reason: error.code === 'LAST_SUPER_ADMIN_PROTECTED'
            ? 'Blocked demoting the last usable super-admin'
            : 'Blocked concurrent super-admin mutation; retry required' }
        });
      }
      throw error;
    }
  }

  /**
   * Grant a direct permission override to an individual user.
   */
  static async grantDirectPermission(
    actingAdminId: string,
    targetUserId: string,
    input: GrantUserPermissionInput
  ): Promise<any> {
    if (!isValidPermission(input.permissionId)) {
      throw new AppError(400, 'INVALID_PERMISSION', `Permission "${input.permissionId}" is not in the catalog.`);
    }

    const targetUser = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!targetUser) throw new AppError(404, 'USER_NOT_FOUND', 'Target user not found');

    // Privilege escalation check: non-super-admins cannot grant permissions they do not possess
    const actingEffective = await RbacService.getEffectivePermissions(actingAdminId);
    if (!actingEffective.isSuperAdmin && !actingEffective.permissions.has(input.permissionId)) {
      await logAuditEvent({
        actorId: actingAdminId,
        action: AuditAction.PRIVILEGE_ESCALATION_BLOCKED,
        entityType: 'User',
        entityId: targetUserId,
        metadata: { attemptedPermission: input.permissionId }
      });
      throw new AppError(
        403,
        'PRIVILEGE_ESCALATION_DENIED',
        `You cannot grant permission "${input.permissionId}" because you do not possess it yourself.`
      );
    }

    const grant = await prisma.userPermissionGrant.upsert({
      where: {
        userId_permissionId: {
          userId: targetUserId,
          permissionId: input.permissionId
        }
      },
      update: {
        reason: input.reason?.trim() || null,
        grantedById: actingAdminId
      },
      create: {
        userId: targetUserId,
        permissionId: input.permissionId,
        grantedById: actingAdminId,
        reason: input.reason?.trim() || null
      }
    });

    await logAuditEvent({
      actorId: actingAdminId,
      action: AuditAction.RBAC_PERMISSION_GRANTED,
      entityType: 'User',
      entityId: targetUserId,
      metadata: { permissionId: input.permissionId, reason: input.reason }
    });

    return grant;
  }

  /**
   * Revoke a direct user permission override.
   */
  static async revokeDirectPermission(
    actingAdminId: string,
    targetUserId: string,
    permissionId: string
  ): Promise<any> {
    const existing = await prisma.userPermissionGrant.findUnique({
      where: {
        userId_permissionId: {
          userId: targetUserId,
          permissionId
        }
      }
    });

    if (!existing) {
      throw new AppError(404, 'GRANT_NOT_FOUND', 'Direct permission grant not found');
    }

    await prisma.userPermissionGrant.delete({
      where: {
        userId_permissionId: {
          userId: targetUserId,
          permissionId
        }
      }
    });

    await logAuditEvent({
      actorId: actingAdminId,
      action: AuditAction.RBAC_PERMISSION_REVOKED,
      entityType: 'User',
      entityId: targetUserId,
      metadata: { permissionId }
    });

    return { success: true, permissionId };
  }

  /**
   * Create a staff invitation with one or more assigned roles.
   * Stores a cryptographically secure hash of the token.
   */
  static async createStaffInvitation(
    actingAdminId: string,
    input: InviteStaffInput
  ): Promise<{ invitation: StaffInvitationDto; token?: string; deliveryStatus: string }> {
    const email = input.email.trim().toLowerCase();

    const actingAdmin = await prisma.user.findUnique({
      where: { id: actingAdminId },
      include: { roleAssignments: { include: { role: true } } }
    });
    if (!actingAdmin) throw new AppError(404, 'USER_NOT_FOUND', 'Acting administrator not found');

    const actingIsSuperAdmin =
      actingAdmin.isSuperAdmin ||
      actingAdmin.roleAssignments.some(
        (ra) => ra.role.isActive && ra.role.name === SYSTEM_ROLE_NAMES.SUPER_ADMIN
      );

    // Validate roles exist
    const roles = await prisma.role.findMany({
      where: { id: { in: input.roleIds }, isActive: true },
      include: { permissions: true }
    });
    if (roles.length !== input.roleIds.length) {
      throw new AppError(400, 'INVALID_ROLE_IDS', 'One or more specified role IDs are invalid or inactive.');
    }

    // Privilege escalation check: cannot invite with SUPER_ADMIN unless inviter is SUPER_ADMIN
    if (roles.some((r) => r.name === SYSTEM_ROLE_NAMES.SUPER_ADMIN) && !actingIsSuperAdmin) {
      await logAuditEvent({
        actorId: actingAdminId,
        action: AuditAction.PRIVILEGE_ESCALATION_BLOCKED,
        entityType: 'StaffInvitation',
        entityId: email,
        metadata: { reason: 'Attempted to invite user with SUPER_ADMIN role without super-admin privileges' }
      });
      throw new AppError(
        403,
        'PRIVILEGE_ESCALATION_DENIED',
        'Only a super-administrator can invite staff with the SUPER_ADMIN role.'
      );
    }

    if (!actingIsSuperAdmin) {
      const actingEffective = await RbacService.getEffectivePermissions(actingAdminId);
      const delegatedPermissions = Array.from(new Set(
        roles.flatMap((role) => role.permissions.map((permission) => permission.permissionId))
      ));
      const forbiddenPermissions = delegatedPermissions.filter(
        (permissionId) => !actingEffective.permissions.has(permissionId)
      );
      if (forbiddenPermissions.length > 0) {
        await logAuditEvent({
          actorId: actingAdminId,
          action: AuditAction.PRIVILEGE_ESCALATION_BLOCKED,
          entityType: 'StaffInvitation',
          entityId: email,
          metadata: { attemptedRoles: roles.map((role) => role.name), forbiddenPermissions }
        });
        throw new AppError(
          403,
          'PRIVILEGE_ESCALATION_DENIED',
          `You cannot invite staff with roles containing permissions you do not possess: ${forbiddenPermissions.join(', ')}`
        );
      }
    }

    // Generate cryptographically secure token & hash
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const invitation = await prisma.$transaction(async (tx) => {
      // Invalidate existing pending invitations for this email
      await tx.staffInvitation.updateMany({
        where: { email, status: 'PENDING' },
        data: { status: 'REVOKED', revokedAt: new Date(), revokedById: actingAdminId }
      });

      const inv = await tx.staffInvitation.create({
        data: {
          email,
          tokenHash,
          invitedById: actingAdminId,
          status: 'PENDING',
          expiresAt,
          roles: {
            create: input.roleIds.map((roleId) => ({ roleId }))
          }
        },
        include: {
          invitedBy: { select: { id: true, name: true, email: true } },
          roles: { include: { role: true } }
        }
      });

      await logAuditEvent(
        {
          actorId: actingAdminId,
          action: AuditAction.STAFF_INVITATION_CREATED,
          entityType: 'StaffInvitation',
          entityId: inv.id,
          metadata: {
            email,
            roles: roles.map((r) => r.name),
            expiresAt: expiresAt.toISOString()
          }
        },
        tx
      );

      return inv;
    });

    const invitationLink = `${env.email.webAppUrl}/auth/invitation?token=${encodeURIComponent(rawToken)}`;
    let deliveryStatus: string;
    let responseToken: string | undefined;
    if (!isEmailDeliveryConfigured()) {
      deliveryStatus = 'NO_EMAIL_PROVIDER_CONFIGURED';
      responseToken = rawToken;
    } else {
      try {
        await getEmailDeliveryProvider().sendStaffInvitation({
          recipient: email,
          inviterName: actingAdmin.name,
          invitationLink,
          expiresAt
        });
        deliveryStatus = 'SENT';
      } catch {
        // The invitation remains valid and the authorized inviter can still
        // deliver its one-time link manually if SMTP is temporarily unavailable.
        deliveryStatus = 'EMAIL_DELIVERY_FAILED';
        responseToken = rawToken;
      }
    }

    return {
      invitation: {
        id: invitation.id,
        email: invitation.email,
        status: invitation.status as any,
        expiresAt: invitation.expiresAt.toISOString(),
        acceptedAt: invitation.acceptedAt ? invitation.acceptedAt.toISOString() : null,
        revokedAt: invitation.revokedAt ? invitation.revokedAt.toISOString() : null,
        invitedBy: invitation.invitedBy,
        roles: invitation.roles.map((r) => ({
          id: r.role.id,
          name: r.role.name,
          displayName: r.role.displayName
        })),
        createdAt: invitation.createdAt.toISOString(),
        updatedAt: invitation.updatedAt.toISOString()
      },
      // Only expose the token to the authorized inviter when they need the
      // manual fallback; successful email delivery keeps it out of the API response.
      ...(responseToken ? { token: responseToken } : {}),
      deliveryStatus
    };
  }

  /**
   * Verify an invitation token for prospective staff (public endpoint).
   */
  static async verifyInvitationToken(token: string): Promise<any> {
    if (!token || token.length < 16) {
      throw new AppError(400, 'INVALID_TOKEN', 'Invitation token is invalid.');
    }

    const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');
    const invitation = await prisma.staffInvitation.findUnique({
      where: { tokenHash },
      include: {
        roles: { include: { role: true } },
        invitedBy: { select: { name: true } }
      }
    });

    if (!invitation) {
      throw new AppError(404, 'INVITATION_NOT_FOUND', 'This invitation does not exist or has expired.');
    }

    if (invitation.status === 'REVOKED') {
      throw new AppError(410, 'INVITATION_REVOKED', 'This invitation has been revoked by an administrator.');
    }

    if (invitation.status === 'ACCEPTED') {
      throw new AppError(410, 'INVITATION_ALREADY_USED', 'This invitation has already been accepted.');
    }

    if (invitation.expiresAt <= new Date()) {
      throw new AppError(410, 'INVITATION_EXPIRED', 'This invitation link has expired.');
    }

    // Mask email for privacy (e.g., a***v@domain.com)
    const [local, domain] = invitation.email.split('@');
    const maskedEmail = `${local.charAt(0)}***${local.charAt(local.length - 1)}@${domain}`;

    return {
      valid: true,
      email: maskedEmail,
      inviterName: invitation.invitedBy.name,
      roles: invitation.roles.map((r) => ({
        name: r.role.name,
        displayName: r.role.displayName
      })),
      expiresAt: invitation.expiresAt.toISOString()
    };
  }

  /**
   * Accept staff invitation and activate user account with assigned roles.
   */
  static async acceptStaffInvitation(input: AcceptInvitationInput): Promise<any> {
    const tokenHash = crypto.createHash('sha256').update(input.token.trim()).digest('hex');
    const now = new Date();
    const txResult = await prisma.$transaction(async (tx) => {
      const invitation = await tx.staffInvitation.findUnique({
        where: { tokenHash },
        include: {
          roles: { include: { role: true } }
        }
      });

      if (!invitation) {
        throw new AppError(404, 'INVITATION_NOT_FOUND', 'This invitation does not exist.');
      }

      if (invitation.status === 'REVOKED') {
        throw new AppError(400, 'INVITATION_REVOKED', 'This invitation has been revoked by an administrator.');
      }

      if (invitation.status === 'ACCEPTED') {
        throw new AppError(400, 'INVITATION_ALREADY_ACCEPTED', 'This invitation has already been accepted.');
      }

      if (invitation.expiresAt <= now) {
        throw new AppError(400, 'INVITATION_EXPIRED', 'This invitation link has expired.');
      }

      const passwordHash = await bcrypt.hash(input.password, 10);
      const isSuperAdmin = invitation.roles.some((r) => r.role.name === SYSTEM_ROLE_NAMES.SUPER_ADMIN);

      // Check if user already exists with this exact email
      let user = await tx.user.findUnique({ where: { email: invitation.email } });

      if (user) {
        // Upgrade existing user account
        user = await tx.user.update({
          where: { id: user.id },
          data: {
            name: input.name.trim(),
            passwordHash,
            emailVerifiedAt: now,
            status: UserStatus.ACTIVE,
            isSuperAdmin: isSuperAdmin || user.isSuperAdmin,
            role: UserRole.ADMIN
          }
        });
      } else {
        // Create new staff account
        user = await tx.user.create({
          data: {
            name: input.name.trim(),
            email: invitation.email,
            passwordHash,
            emailVerifiedAt: now,
            status: UserStatus.ACTIVE,
            isSuperAdmin,
            role: UserRole.ADMIN,
            profile: {
              create: {
                skills: '[]',
                interests: '[]',
                careerInterests: '[]'
              }
            }
          }
        });
      }

      // Assign the invitation's roles
      for (const ir of invitation.roles) {
        await tx.userRoleAssignment.upsert({
          where: {
            userId_roleId: {
              userId: user.id,
              roleId: ir.roleId
            }
          },
          update: { assignedById: invitation.invitedById },
          create: {
            userId: user.id,
            roleId: ir.roleId,
            assignedById: invitation.invitedById
          }
        });
      }

      // Mark invitation as accepted
      await tx.staffInvitation.update({
        where: { id: invitation.id },
        data: {
          status: 'ACCEPTED',
          acceptedAt: now,
          acceptedUserId: user.id
        }
      });

      await logAuditEvent(
        {
          actorId: user.id,
          action: AuditAction.STAFF_INVITATION_ACCEPTED,
          entityType: 'User',
          entityId: user.id,
          metadata: {
            email: invitation.email,
            assignedRoles: invitation.roles.map((r) => r.role.name)
          }
        },
        tx
      );

      return {
        user,
        isSuperAdmin
      };
    });

    // Create session for immediate authentication outside transaction to avoid SQLite deadlock
    const session = await SessionService.create({
      userId: txResult.user.id,
      email: txResult.user.email,
      role: txResult.user.role as UserRole
    });

    return {
      user: {
        id: txResult.user.id,
        name: txResult.user.name,
        email: txResult.user.email,
        role: txResult.user.role,
        status: txResult.user.status,
        isSuperAdmin: txResult.isSuperAdmin
      },
      accessToken: session.accessToken,
      refreshToken: session.refreshToken
    };
  }

  /**
   * Revoke an active staff invitation.
   */
  static async revokeStaffInvitation(actingAdminId: string, invitationId: string): Promise<any> {
    const invitation = await prisma.staffInvitation.findUnique({ where: { id: invitationId } });
    if (!invitation) throw new AppError(404, 'INVITATION_NOT_FOUND', 'Invitation not found');

    if (invitation.status !== 'PENDING') {
      throw new AppError(400, 'CANNOT_REVOKE', `Invitation is already ${invitation.status}.`);
    }

    const updated = await prisma.staffInvitation.update({
      where: { id: invitationId },
      data: {
        status: 'REVOKED',
        revokedAt: new Date(),
        revokedById: actingAdminId
      }
    });

    await logAuditEvent({
      actorId: actingAdminId,
      action: AuditAction.STAFF_INVITATION_REVOKED,
      entityType: 'StaffInvitation',
      entityId: invitationId,
      metadata: { email: invitation.email }
    });

    return updated;
  }

  /**
   * List staff invitations for administration.
   */
  static async getStaffInvitations(): Promise<StaffInvitationDto[]> {
    const invitations = await prisma.staffInvitation.findMany({
      include: {
        invitedBy: { select: { id: true, name: true, email: true } },
        roles: { include: { role: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    return invitations.map((inv) => ({
      id: inv.id,
      email: inv.email,
      status: inv.status as any,
      expiresAt: inv.expiresAt.toISOString(),
      acceptedAt: inv.acceptedAt ? inv.acceptedAt.toISOString() : null,
      revokedAt: inv.revokedAt ? inv.revokedAt.toISOString() : null,
      invitedBy: inv.invitedBy,
      roles: inv.roles.map((r) => ({
        id: r.role.id,
        name: r.role.name,
        displayName: r.role.displayName
      })),
      createdAt: inv.createdAt.toISOString(),
      updatedAt: inv.updatedAt.toISOString()
    }));
  }

  /**
   * List staff members with their role assignments and direct permissions count.
   */
  static async getStaffMembers(): Promise<StaffMemberDto[]> {
    const staffUsers = await prisma.user.findMany({
      where: {
        OR: [
          { isSuperAdmin: true },
          { role: UserRole.SUPER_ADMIN },
          { role: UserRole.ADMIN },
          { roleAssignments: { some: {} } },
          { directPermissions: { some: {} } }
        ]
      },
      include: {
        roleAssignments: {
          include: {
            role: true
          }
        },
        _count: {
          select: { directPermissions: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return staffUsers.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      status: u.status as any,
      isSuperAdmin: u.isSuperAdmin,
      roles: u.roleAssignments.map((ra) => ({
        id: ra.role.id,
        name: ra.role.name,
        displayName: ra.role.displayName
      })),
      directPermissionsCount: u._count.directPermissions,
      createdAt: u.createdAt.toISOString()
    }));
  }

  /**
   * Retrieve full profile and permissions breakdown for an individual staff member.
   */
  static async getStaffMemberById(userId: string): Promise<any> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        roleAssignments: {
          include: {
            role: {
              include: {
                permissions: true
              }
            }
          }
        },
        directPermissions: true
      }
    });

    if (!user) {
      throw new AppError(404, 'STAFF_NOT_FOUND', 'Staff member not found');
    }

    const effective = await this.getEffectivePermissions(userId);

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      status: user.status,
      isSuperAdmin: user.isSuperAdmin,
      roles: user.roleAssignments.map((ra) => ({
        id: ra.role.id,
        name: ra.role.name,
        displayName: ra.role.displayName,
        isSystem: ra.role.isSystem,
        isActive: ra.role.isActive,
        permissions: ra.role.permissions.map((p) => p.permissionId)
      })),
      directPermissions: user.directPermissions.map((dp) => ({
        id: dp.id,
        permissionId: dp.permissionId,
        reason: dp.reason,
        createdAt: dp.createdAt.toISOString()
      })),
      effectivePermissions: Array.from(effective.permissions),
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString()
    };
  }
}

