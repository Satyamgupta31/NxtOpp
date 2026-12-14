import { AppError } from '../../middleware/error';
import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../../config/env';

export type OtpEmailMessage = {
  recipient: string;
  purpose: 'EMAIL_VERIFICATION' | 'PASSWORD_RESET';
  code: string;
  expiresAt: Date;
};

export type StaffInvitationEmailMessage = {
  recipient: string;
  inviterName: string;
  invitationLink: string;
  expiresAt: Date;
};

export type AnnouncementEmailMessage = {
  recipient: string;
  recipientName?: string;
  title: string;
  message: string;
  link?: string | null;
  senderName?: string;
};

export type EmailDeliveryResult = {
  recipient: string;
  delivered: boolean;
  messageId?: string;
  error?: string;
};

export type BatchEmailDeliveryResult = {
  deliveredCount: number;
  failedCount: number;
  results: EmailDeliveryResult[];
};

export interface EmailDeliveryProvider {
  sendOtp(message: OtpEmailMessage): Promise<void>;
  sendStaffInvitation(message: StaffInvitationEmailMessage): Promise<void>;
  sendAnnouncement(message: AnnouncementEmailMessage): Promise<EmailDeliveryResult>;
  sendBatchAnnouncements(messages: AnnouncementEmailMessage[]): Promise<BatchEmailDeliveryResult>;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>\"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;'
  })[character]!);
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmailAddress(email: string): boolean {
  if (!email || typeof email !== 'string') return false;
  return EMAIL_REGEX.test(email.trim());
}

let customTestTransporter: Transporter | null = null;

export function setEmailDeliveryTransportForTesting(transporter: any | null): void {
  customTestTransporter = transporter;
}

export function renderAnnouncementHtml(params: {
  title: string;
  message: string;
  link?: string | null;
  senderName?: string;
}): string {
  const escapedTitle = escapeHtml(params.title);
  const escapedMessage = escapeHtml(params.message);
  const webAppUrl = env.email.webAppUrl || 'http://localhost:3000';

  let buttonHtml = '';
  if (params.link) {
    let resolvedLink = params.link.trim();
    if (resolvedLink.startsWith('/')) {
      resolvedLink = `${webAppUrl}${resolvedLink}`;
    }
    const escapedLink = escapeHtml(resolvedLink);
    buttonHtml = `
      <div style="margin:28px 0 12px;">
        <a href="${escapedLink}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#1D4ED8;color:#ffffff;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;text-decoration:none;box-shadow:0 1px 2px rgba(0,0,0,0.05);">
          View Details &rarr;
        </a>
      </div>
    `;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapedTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.05);">
          <!-- Header -->
          <tr>
            <td style="background-color:#0B1F44;padding:26px 32px;text-align:left;">
              <h1 style="margin:0;font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">NxtOpp</h1>
              <p style="margin:4px 0 0;font-size:11px;font-weight:600;color:#94a3b8;letter-spacing:0.5px;text-transform:uppercase;">Opportunities & Discovery Platform</p>
            </td>
          </tr>
          <!-- Body Content -->
          <tr>
            <td style="padding:32px 32px 24px;">
              <h2 style="margin:0 0 16px;font-size:18px;font-weight:700;color:#0B1F44;line-height:1.4;">${escapedTitle}</h2>
              <div style="font-size:14px;line-height:1.6;color:#334155;white-space:pre-wrap;">${escapedMessage}</div>
              ${buttonHtml}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color:#f8fafc;padding:20px 32px;border-top:1px solid #f1f5f9;font-size:12px;color:#64748b;line-height:1.5;">
              <p style="margin:0 0 4px;font-weight:600;color:#475569;">NxtOpp Platform Announcement</p>
              <p style="margin:0;">This notification was sent by an authorized administrator on the NxtOpp platform. You can access all updates in your <a href="${webAppUrl}/profile" style="color:#1d4ed8;text-decoration:none;">account dashboard</a>.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function renderAnnouncementText(params: {
  title: string;
  message: string;
  link?: string | null;
  senderName?: string;
}): string {
  const webAppUrl = env.email.webAppUrl || 'http://localhost:3000';
  let resolvedLink = '';
  if (params.link) {
    resolvedLink = params.link.trim();
    if (resolvedLink.startsWith('/')) {
      resolvedLink = `${webAppUrl}${resolvedLink}`;
    }
  }

  return `NxtOpp Platform Announcement
============================

${params.title}

${params.message}

${resolvedLink ? `View details: ${resolvedLink}\n` : ''}
Sent by: ${params.senderName || 'NxtOpp Administration'}
--------------------------------------------------
Access your account dashboard: ${webAppUrl}
`;
}

class SmtpEmailDeliveryProvider implements EmailDeliveryProvider {
  private readonly transporter: Transporter;

  constructor(transporter?: Transporter) {
    this.transporter =
      transporter ||
      customTestTransporter ||
      nodemailer.createTransport({
        host: env.email.host,
        port: env.email.port,
        secure: env.email.secure,
        auth: { user: env.email.user, pass: env.email.password }
      });
  }

  async sendOtp(message: OtpEmailMessage): Promise<void> {
    if (!isValidEmailAddress(message.recipient)) {
      throw new AppError(400, 'INVALID_RECIPIENT_EMAIL', `Invalid email address: ${message.recipient}`);
    }
    const subject = message.purpose === 'EMAIL_VERIFICATION' ? 'Verify your NxtOpp email' : 'Reset your NxtOpp password';
    await this.transporter.sendMail({
      from: env.email.from,
      to: message.recipient,
      subject,
      text: `Your NxtOpp verification code is ${message.code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
      html: `<p>Your NxtOpp verification code is:</p><p style="font-size:24px;font-weight:700;letter-spacing:4px">${message.code}</p><p>This code expires in 10 minutes.</p>`
    });
  }

  async sendStaffInvitation(message: StaffInvitationEmailMessage): Promise<void> {
    if (!isValidEmailAddress(message.recipient)) {
      throw new AppError(400, 'INVALID_RECIPIENT_EMAIL', `Invalid email address: ${message.recipient}`);
    }
    const inviterName = escapeHtml(message.inviterName);
    const invitationLink = escapeHtml(message.invitationLink);
    const expiresAt = message.expiresAt.toLocaleString('en-US', { timeZone: 'UTC', timeZoneName: 'short' });

    const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>You are invited to NxtOpp Admin</title></head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.05);">
        <tr>
          <td style="background-color:#0B1F44;padding:26px 32px;">
            <h1 style="margin:0;font-size:22px;font-weight:800;color:#ffffff;">NxtOpp</h1>
            <p style="margin:4px 0 0;font-size:11px;font-weight:600;color:#94a3b8;letter-spacing:0.5px;text-transform:uppercase;">Staff & Administration</p>
          </td>
        </tr>
        <tr>
          <td style="padding:32px 32px 24px;">
            <h2 style="margin:0 0 16px;font-size:18px;font-weight:700;color:#0B1F44;">Staff Invitation</h2>
            <p style="font-size:14px;line-height:1.6;color:#334155;margin:0 0 20px;">
              <strong>${inviterName}</strong> has invited you to join the NxtOpp administrative team.
            </p>
            <div style="margin:24px 0;">
              <a href="${invitationLink}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#1D4ED8;color:#ffffff;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;text-decoration:none;">
                Accept Staff Invitation &rarr;
              </a>
            </div>
            <p style="font-size:12px;color:#64748b;margin:24px 0 0;">
              This one-time link expires <strong>${escapeHtml(expiresAt)}</strong>. If you were not expecting this invitation, you can safely ignore this email.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

    await this.transporter.sendMail({
      from: env.email.from,
      to: message.recipient,
      subject: 'You are invited to NxtOpp Admin',
      text: `${message.inviterName} invited you to join the NxtOpp staff team. Accept your invitation: ${message.invitationLink}\n\nThis one-time link expires ${expiresAt}. If you were not expecting this invitation, you can ignore this email.`,
      html
    });
  }

  async sendAnnouncement(message: AnnouncementEmailMessage): Promise<EmailDeliveryResult> {
    if (!isValidEmailAddress(message.recipient)) {
      return {
        recipient: message.recipient,
        delivered: false,
        error: `Invalid email address format: ${message.recipient}`
      };
    }

    try {
      const subject = `[NxtOpp Announcement] ${message.title}`;
      const html = renderAnnouncementHtml({
        title: message.title,
        message: message.message,
        link: message.link,
        senderName: message.senderName
      });
      const text = renderAnnouncementText({
        title: message.title,
        message: message.message,
        link: message.link,
        senderName: message.senderName
      });

      const info = await this.transporter.sendMail({
        from: env.email.from,
        to: message.recipient,
        subject,
        text,
        html
      });

      return {
        recipient: message.recipient,
        delivered: true,
        messageId: info?.messageId || 'delivered'
      };
    } catch (err: any) {
      return {
        recipient: message.recipient,
        delivered: false,
        error: err?.message || 'SMTP delivery failure'
      };
    }
  }

  async sendBatchAnnouncements(messages: AnnouncementEmailMessage[]): Promise<BatchEmailDeliveryResult> {
    const results: EmailDeliveryResult[] = [];
    let deliveredCount = 0;
    let failedCount = 0;

    for (const msg of messages) {
      const res = await this.sendAnnouncement(msg);
      results.push(res);
      if (res.delivered) {
        deliveredCount++;
      } else {
        failedCount++;
      }
    }

    return {
      deliveredCount,
      failedCount,
      results
    };
  }
}

export class UnconfiguredEmailDeliveryProvider implements EmailDeliveryProvider {
  async sendOtp(_message: OtpEmailMessage): Promise<void> {
    throw new AppError(503, 'EMAIL_DELIVERY_NOT_CONFIGURED', 'Email delivery is not configured.');
  }

  async sendStaffInvitation(_message: StaffInvitationEmailMessage): Promise<void> {
    throw new AppError(503, 'EMAIL_DELIVERY_NOT_CONFIGURED', 'Email delivery is not configured.');
  }

  async sendAnnouncement(message: AnnouncementEmailMessage): Promise<EmailDeliveryResult> {
    return {
      recipient: message.recipient,
      delivered: false,
      error: 'Email delivery is not configured or disabled in environment.'
    };
  }

  async sendBatchAnnouncements(messages: AnnouncementEmailMessage[]): Promise<BatchEmailDeliveryResult> {
    return {
      deliveredCount: 0,
      failedCount: messages.length,
      results: messages.map((m) => ({
        recipient: m.recipient,
        delivered: false,
        error: 'Email delivery is not configured or disabled in environment.'
      }))
    };
  }
}

export function isEmailDeliveryConfigured(): boolean {
  if (customTestTransporter) {
    return true;
  }
  return env.email.deliveryEnabled && Boolean(env.email.user && env.email.password && env.email.from);
}

export function getEmailDeliveryProvider(): EmailDeliveryProvider {
  if (customTestTransporter) {
    return new SmtpEmailDeliveryProvider(customTestTransporter);
  }
  if (!isEmailDeliveryConfigured()) {
    return new UnconfiguredEmailDeliveryProvider();
  }
  return new SmtpEmailDeliveryProvider();
}
