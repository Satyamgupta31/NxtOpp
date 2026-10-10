import { AppError } from '../../middleware/error';
import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../../config/env';

export type OtpEmailMessage = {
  recipient: string;
  purpose: 'EMAIL_VERIFICATION' | 'PASSWORD_RESET';
  code: string;
  expiresAt: Date;
};

export interface EmailDeliveryProvider {
  sendOtp(message: OtpEmailMessage): Promise<void>;
}

class SmtpEmailDeliveryProvider implements EmailDeliveryProvider {
  private readonly transporter: Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: env.email.host,
      port: env.email.port,
      secure: env.email.secure,
      auth: { user: env.email.user, pass: env.email.password }
    });
  }

  async sendOtp(message: OtpEmailMessage): Promise<void> {
    const subject = message.purpose === 'EMAIL_VERIFICATION' ? 'Verify your NxtOpp email' : 'Reset your NxtOpp password';
    await this.transporter.sendMail({
      from: env.email.from,
      to: message.recipient,
      subject,
      text: `Your NxtOpp verification code is ${message.code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
      html: `<p>Your NxtOpp verification code is:</p><p style="font-size:24px;font-weight:700;letter-spacing:4px">${message.code}</p><p>This code expires in 10 minutes.</p>`
    });
  }
}

export class UnconfiguredEmailDeliveryProvider implements EmailDeliveryProvider {
  async sendOtp(_message: OtpEmailMessage): Promise<void> {
    throw new AppError(503, 'EMAIL_DELIVERY_NOT_CONFIGURED', 'Email delivery is not configured.');
  }
}

export function getEmailDeliveryProvider(): EmailDeliveryProvider {
  if (!env.email.user || !env.email.password || !env.email.from) {
    return new UnconfiguredEmailDeliveryProvider();
  }
  return new SmtpEmailDeliveryProvider();
}
