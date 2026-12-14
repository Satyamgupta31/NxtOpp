import { prisma } from '../../lib/prisma';
import { AppError } from '../../middleware/error';
import {
  AuditAction,
  NotificationType,
  UserRole,
  UserStatus,
  PreviewAnnouncementInput,
  SendAnnouncementInput,
  AnnouncementPreviewDto,
  AnnouncementDeliveryResultDto,
  AnnouncementHistoryItemDto
} from '@nxtopp/shared';
import {
  getEmailDeliveryProvider,
  isEmailDeliveryConfigured,
  renderAnnouncementHtml,
  renderAnnouncementText
} from '../auth/email-delivery';
import { env } from '../../config/env';
import crypto from 'crypto';

const activeIdempotencyLocks = new Set<string>();

export class AnnouncementsService {
  private static resolveAudienceWhere(targetAudience: string, targetUserIds?: string[]) {
    const baseWhere: any = { status: UserStatus.ACTIVE };

    switch (targetAudience) {
      case 'STUDENTS':
        baseWhere.role = UserRole.USER;
        break;
      case 'AMBASSADORS':
        baseWhere.role = UserRole.AMBASSADOR;
        break;
      case 'ADMINS':
        baseWhere.role = { in: [UserRole.ADMIN, UserRole.SUPER_ADMIN] };
        break;
      case 'CUSTOM':
        baseWhere.id = { in: targetUserIds || [] };
        break;
      case 'ALL':
      default:
        // All active users
        break;
    }

    return baseWhere;
  }

  static async previewAnnouncement(
    adminId: string,
    input: PreviewAnnouncementInput
  ): Promise<AnnouncementPreviewDto> {
    const admin = await prisma.user.findUnique({
      where: { id: adminId },
      select: { id: true, name: true, email: true }
    });

    if (!admin) {
      throw new AppError(404, 'ADMIN_NOT_FOUND', 'Administrator user not found.');
    }

    const where = this.resolveAudienceWhere(input.targetAudience, input.targetUserIds);

    const [recipientCount, sampleUsers] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        take: 10,
        select: { id: true, name: true, email: true, role: true },
        orderBy: { createdAt: 'desc' }
      })
    ]);

    const emailDeliveryAvailable = isEmailDeliveryConfigured();
    const fromAddress = env.email.from || env.email.user || 'NxtOpp <notifications@nxtopp.org>';

    const html = renderAnnouncementHtml({
      title: input.title,
      message: input.message,
      link: input.link,
      senderName: admin.name
    });

    const text = renderAnnouncementText({
      title: input.title,
      message: input.message,
      link: input.link,
      senderName: admin.name
    });

    return {
      targetAudience: input.targetAudience,
      recipientCount,
      sampleRecipients: sampleUsers,
      inAppPreview: {
        title: input.title,
        message: input.message,
        link: input.link || null
      },
      emailPreview: {
        subject: `[NxtOpp Announcement] ${input.title}`,
        from: fromAddress,
        html,
        text
      },
      emailDeliveryAvailable
    };
  }

  static async sendAnnouncement(
    adminId: string,
    input: SendAnnouncementInput
  ): Promise<AnnouncementDeliveryResultDto> {
    const admin = await prisma.user.findUnique({
      where: { id: adminId },
      select: { id: true, name: true, email: true }
    });

    if (!admin) {
      throw new AppError(404, 'ADMIN_NOT_FOUND', 'Administrator user not found.');
    }

    // 1. Idempotency Check to prevent duplicate sends
    const idempotencyKey = input.idempotencyKey?.trim();
    if (idempotencyKey) {
      if (activeIdempotencyLocks.has(idempotencyKey)) {
        throw new AppError(409, 'DUPLICATE_SUBMISSION_IN_PROGRESS', 'An announcement submission with this key is currently being processed.');
      }

      // Check if already processed in AuditLog
      const pastLog = await prisma.auditLog.findFirst({
        where: {
          entityType: 'Announcement',
          action: AuditAction.ADMIN_SENT_ANNOUNCEMENT
        },
        orderBy: { createdAt: 'desc' }
      });

      if (pastLog && pastLog.metadata) {
        try {
          const parsedMeta = typeof pastLog.metadata === 'string' ? JSON.parse(pastLog.metadata) : pastLog.metadata;
          if (parsedMeta.idempotencyKey === idempotencyKey) {
            return {
              announcementId: pastLog.entityId,
              title: parsedMeta.title || input.title,
              targetAudience: parsedMeta.targetAudience || input.targetAudience,
              recipientCount: parsedMeta.recipientCount || 0,
              inApp: parsedMeta.inApp || { persisted: true, count: 0 },
              email: parsedMeta.email || { configured: false, status: 'SKIPPED', deliveredCount: 0, failedCount: 0, provider: 'NONE' }
            };
          }
        } catch {
          // Ignore metadata parse error and continue
        }
      }

      activeIdempotencyLocks.add(idempotencyKey);
    }

    try {
      // 2. Fetch Active Recipients
      const where = this.resolveAudienceWhere(input.targetAudience, input.targetUserIds);
      const recipients = await prisma.user.findMany({
        where,
        select: { id: true, name: true, email: true }
      });

      if (recipients.length === 0) {
        throw new AppError(400, 'NO_RECIPIENTS_FOUND', 'No active recipients found for the selected audience.');
      }

      const announcementId = crypto.randomUUID();
      const shouldSendInApp = input.sendInApp !== false;
      const shouldSendEmail = input.sendEmail !== false;

      // 3. Channel 1: In-App Notifications Persistence
      let inAppCount = 0;
      if (shouldSendInApp) {
        await prisma.notification.createMany({
          data: recipients.map((r) => ({
            userId: r.id,
            type: NotificationType.SYSTEM_ANNOUNCEMENT,
            title: input.title.trim(),
            message: input.message.trim(),
            link: input.link?.trim() || null
          }))
        });
        inAppCount = recipients.length;
      }

      // 4. Channel 2: Real Email Delivery
      let emailDelivery: AnnouncementDeliveryResultDto['email'];

      if (!shouldSendEmail) {
        emailDelivery = {
          configured: isEmailDeliveryConfigured(),
          status: 'SKIPPED',
          deliveredCount: 0,
          failedCount: 0,
          provider: 'NONE',
          message: 'Email delivery was deselected by the administrator.'
        };
      } else if (!isEmailDeliveryConfigured()) {
        // Honest reporting when email delivery is not configured
        emailDelivery = {
          configured: false,
          status: 'DISABLED',
          deliveredCount: 0,
          failedCount: recipients.length,
          provider: 'NONE',
          message: 'Email delivery is not configured or disabled in environment. Recipients received in-app notifications only.',
          errors: recipients.map((r) => ({
            recipient: r.email,
            error: 'Email delivery is not configured or disabled in environment.'
          }))
        };
      } else {
        // Email delivery is configured: execute real/mock SMTP delivery
        const provider = getEmailDeliveryProvider();
        const emailMessages = recipients.map((r) => ({
          recipient: r.email,
          recipientName: r.name,
          title: input.title.trim(),
          message: input.message.trim(),
          link: input.link?.trim() || null,
          senderName: admin.name
        }));

        const batchResult = await provider.sendBatchAnnouncements(emailMessages);

        let emailStatus: AnnouncementDeliveryResultDto['email']['status'];
        if (batchResult.failedCount === 0) {
          emailStatus = 'DELIVERED';
        } else if (batchResult.deliveredCount === 0) {
          emailStatus = 'FAILED';
        } else {
          emailStatus = 'PARTIAL';
        }

        const deliveryErrors = batchResult.results
          .filter((res) => !res.delivered)
          .map((res) => ({ recipient: res.recipient, error: res.error || 'SMTP delivery rejected' }));

        emailDelivery = {
          configured: true,
          status: emailStatus,
          deliveredCount: batchResult.deliveredCount,
          failedCount: batchResult.failedCount,
          provider: 'SMTP',
          errors: deliveryErrors
        };
      }

      // 5. Audit Logging with Comprehensive Metrics
      const auditMetadata = {
        title: input.title.trim(),
        targetAudience: input.targetAudience,
        recipientCount: recipients.length,
        inApp: {
          persisted: shouldSendInApp,
          count: inAppCount
        },
        email: emailDelivery,
        idempotencyKey: idempotencyKey || null,
        sentAt: new Date().toISOString()
      };

      await prisma.auditLog.create({
        data: {
          actorId: adminId,
          action: AuditAction.ADMIN_SENT_ANNOUNCEMENT,
          entityType: 'Announcement',
          entityId: announcementId,
          metadata: JSON.stringify(auditMetadata)
        }
      });

      return {
        announcementId,
        title: input.title.trim(),
        targetAudience: input.targetAudience,
        recipientCount: recipients.length,
        inApp: {
          persisted: shouldSendInApp,
          count: inAppCount
        },
        email: emailDelivery
      };
    } finally {
      if (idempotencyKey) {
        activeIdempotencyLocks.delete(idempotencyKey);
      }
    }
  }

  static async getAnnouncementsHistory(
    page: number = 1,
    limit: number = 20
  ): Promise<{ history: AnnouncementHistoryItemDto[]; meta: { page: number; limit: number; total: number; totalPages: number } }> {
    const pageNum = Math.max(1, page);
    const limitNum = Math.min(100, Math.max(1, limit));
    const skip = (pageNum - 1) * limitNum;

    const where = {
      entityType: 'Announcement',
      action: AuditAction.ADMIN_SENT_ANNOUNCEMENT
    };

    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          actor: { select: { id: true, name: true, email: true } }
        }
      })
    ]);

    const history: AnnouncementHistoryItemDto[] = logs.map((log) => {
      let meta: any = {};
      try {
        meta = log.metadata ? (typeof log.metadata === 'string' ? JSON.parse(log.metadata) : log.metadata) : {};
      } catch {
        meta = {};
      }

      return {
        id: log.id,
        announcementId: log.entityId,
        title: meta.title || 'Platform Announcement',
        targetAudience: meta.targetAudience || 'ALL',
        sender: log.actor ? { id: log.actor.id, name: log.actor.name, email: log.actor.email } : null,
        createdAt: log.createdAt.toISOString(),
        inAppCount: meta.inApp?.count || 0,
        emailStatus: meta.email?.status || 'SKIPPED',
        emailDeliveredCount: meta.email?.deliveredCount || 0,
        emailFailedCount: meta.email?.failedCount || 0
      };
    });

    return {
      history,
      meta: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum)
      }
    };
  }

  static async getAnnouncementDetails(announcementId: string): Promise<any> {
    const log = await prisma.auditLog.findFirst({
      where: {
        entityType: 'Announcement',
        entityId: announcementId,
        action: AuditAction.ADMIN_SENT_ANNOUNCEMENT
      },
      include: {
        actor: { select: { id: true, name: true, email: true, role: true } }
      }
    });

    if (!log) {
      throw new AppError(404, 'ANNOUNCEMENT_NOT_FOUND', 'Announcement not found.');
    }

    let meta: any = {};
    try {
      meta = log.metadata ? (typeof log.metadata === 'string' ? JSON.parse(log.metadata) : log.metadata) : {};
    } catch {
      meta = {};
    }

    return {
      id: log.id,
      announcementId: log.entityId,
      actor: log.actor,
      title: meta.title,
      targetAudience: meta.targetAudience,
      createdAt: log.createdAt.toISOString(),
      inApp: meta.inApp,
      email: meta.email
    };
  }
}

