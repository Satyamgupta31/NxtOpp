import { prisma } from './prisma';
import { NotificationType } from '@nxtopp/shared';

export async function createNotification(
  params: {
    userId: string;
    type: NotificationType | string;
    title: string;
    message: string;
    link?: string;
  },
  txClient?: any
): Promise<void> {
  const client = txClient || prisma;
  try {
    await client.notification.create({
      data: {
        userId: params.userId,
        type: params.type,
        title: params.title,
        message: params.message,
        link: params.link || null
      }
    });
  } catch (error) {
    console.error('Failed to create notification:', error);
  }
}

