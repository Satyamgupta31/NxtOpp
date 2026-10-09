import { AppError } from '../../middleware/error';

export type OtpEmailMessage = {
  recipient: string;
  purpose: 'EMAIL_VERIFICATION' | 'PASSWORD_RESET';
  code: string;
  expiresAt: Date;
};

export interface EmailDeliveryProvider {
  sendOtp(message: OtpEmailMessage): Promise<void>;
}

/** Delivery is deliberately unavailable until a provider and secret contract are approved. */
export class UnconfiguredEmailDeliveryProvider implements EmailDeliveryProvider {
  async sendOtp(_message: OtpEmailMessage): Promise<void> {
    throw new AppError(503, 'EMAIL_DELIVERY_NOT_CONFIGURED', 'Email delivery is not configured.');
  }
}

export function getEmailDeliveryProvider(): EmailDeliveryProvider {
  return new UnconfiguredEmailDeliveryProvider();
}
