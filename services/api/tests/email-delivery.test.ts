const mockSendMail = jest.fn().mockResolvedValue({ messageId: 'test-message-id' });
const mockCreateTransport = jest.fn();

jest.mock('nodemailer', () => ({
  __esModule: true,
  default: { createTransport: mockCreateTransport }
}));
jest.mock('../src/config/env', () => {
  const actual = jest.requireActual('../src/config/env');
  return {
    ...actual,
    env: {
      ...actual.env,
      email: {
        deliveryEnabled: true,
        host: 'smtp.example.test',
        port: 465,
        secure: true,
        user: 'mailer@example.test',
        password: 'test-only-password',
        from: 'NxtOpp <mailer@example.test>',
        webAppUrl: 'https://nxtopp.example.test'
      }
    }
  };
});

import { getEmailDeliveryProvider } from '../src/modules/auth/email-delivery';

describe('SMTP email delivery', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCreateTransport.mockImplementation(() => ({ sendMail: mockSendMail }));
    mockSendMail.mockResolvedValue({ messageId: 'test-message-id' });
  });

  it('sends OTP verification and password reset messages through SMTP', async () => {
    const provider = getEmailDeliveryProvider();
    await provider.sendOtp({
      recipient: 'student@example.test',
      purpose: 'EMAIL_VERIFICATION',
      code: '123456',
      expiresAt: new Date('2026-10-14T12:00:00Z')
    });
    await provider.sendOtp({
      recipient: 'student@example.test',
      purpose: 'PASSWORD_RESET',
      code: '654321',
      expiresAt: new Date('2026-10-14T12:00:00Z')
    });

    expect(mockSendMail).toHaveBeenCalledTimes(2);
    expect(mockSendMail.mock.calls[0][0]).toMatchObject({
      to: 'student@example.test',
      subject: 'Verify your NxtOpp email'
    });
    expect(mockSendMail.mock.calls[1][0]).toMatchObject({
      to: 'student@example.test',
      subject: 'Reset your NxtOpp password'
    });
  });

  it('sends staff invitations with a safe, expiring one-time link', async () => {
    const provider = getEmailDeliveryProvider();
    await provider.sendStaffInvitation({
      recipient: 'staff@example.test',
      inviterName: '<Admin>',
      invitationLink: 'https://nxtopp.example.test/auth/invitation?token=one-time-test',
      expiresAt: new Date('2026-10-21T12:00:00Z')
    });

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    expect(mockSendMail.mock.calls[0][0]).toMatchObject({
      to: 'staff@example.test',
      subject: 'You are invited to NxtOpp Admin'
    });
    expect(mockSendMail.mock.calls[0][0].text).toContain('https://nxtopp.example.test/auth/invitation?token=one-time-test');
    expect(mockSendMail.mock.calls[0][0].html).toContain('&lt;Admin&gt;');
  });

  it('does not initialize SMTP when email delivery is disabled', async () => {
    const { env } = jest.requireMock('../src/config/env');
    env.email.deliveryEnabled = false;
    const provider = getEmailDeliveryProvider();

    await expect(provider.sendOtp({
      recipient: 'student@example.test',
      purpose: 'PASSWORD_RESET',
      code: '123456',
      expiresAt: new Date()
    })).rejects.toMatchObject({ code: 'EMAIL_DELIVERY_NOT_CONFIGURED' });
    expect(mockCreateTransport).not.toHaveBeenCalled();
    env.email.deliveryEnabled = true;
  });
});
