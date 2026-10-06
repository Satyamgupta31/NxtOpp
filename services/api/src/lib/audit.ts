import { prisma } from './prisma';
import { AuditAction } from '@nxtopp/shared';

export interface RecordAuditParams {
  actorId?: string | null;
  action: AuditAction | string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, any>;
}

export async function logAuditEvent(params: RecordAuditParams) {
  try {
    return await prisma.auditLog.create({
      data: {
        actorId: params.actorId || null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        metadata: params.metadata ? JSON.stringify(params.metadata) : null
      }
    });
  } catch (error) {
    console.error('⚠️ Failed to record audit log:', error);
    return null;
  }
}
