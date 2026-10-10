import { OAuth2Client } from 'google-auth-library';
import { OAuthService } from '../src/modules/auth/oauth.service';
import { AppError } from '../src/middleware/error';

jest.mock('../src/config/env', () => ({
  env: {
    oauth: {
      googleWebClientId: 'web-client.apps.googleusercontent.com',
      googleAndroidClientId: 'android-client.apps.googleusercontent.com',
      googleIosClientId: 'ios-client.apps.googleusercontent.com'
    }
  }
}));

jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn()
}));

const verifyIdToken = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  (OAuth2Client as unknown as jest.Mock).mockImplementation(() => ({ verifyIdToken }));
});

describe('Google ID-token verification', () => {
  it('accepts a signed token with a configured audience and verified email', async () => {
    verifyIdToken.mockResolvedValueOnce({
      getPayload: () => ({
        sub: 'google-subject-1',
        iss: 'https://accounts.google.com',
        exp: Math.floor(Date.now() / 1000) + 3600,
        email: 'student@example.com',
        email_verified: true,
        name: 'Student'
      })
    });

    await expect(OAuthService.verifyGoogleIdToken('opaque-test-token')).resolves.toEqual({
      provider: 'GOOGLE',
      issuer: 'https://accounts.google.com',
      subject: 'google-subject-1',
      email: 'student@example.com',
      name: 'Student'
    });
    expect(verifyIdToken).toHaveBeenCalledWith({
      idToken: 'opaque-test-token',
      audience: expect.arrayContaining([
        'web-client.apps.googleusercontent.com',
        'android-client.apps.googleusercontent.com',
        'ios-client.apps.googleusercontent.com'
      ])
    });
  });

  it('rejects invalid signature or audience errors from Google', async () => {
    verifyIdToken.mockRejectedValueOnce(new Error('Invalid audience'));
    await expect(OAuthService.verifyGoogleIdToken('bad-token')).rejects.toMatchObject({
      statusCode: 401,
      code: 'GOOGLE_IDENTITY_INVALID'
    } satisfies Partial<AppError>);
  });

  it('rejects expired, wrong-issuer, and unverified-email payloads', async () => {
    for (const payload of [
      { sub: 's', iss: 'https://accounts.google.com', exp: 1, email: 'a@example.com', email_verified: true },
      { sub: 's', iss: 'https://issuer.invalid', exp: Math.floor(Date.now() / 1000) + 3600, email: 'a@example.com', email_verified: true },
      { sub: 's', iss: 'https://accounts.google.com', exp: Math.floor(Date.now() / 1000) + 3600, email: 'a@example.com', email_verified: false }
    ]) {
      verifyIdToken.mockResolvedValueOnce({ getPayload: () => payload });
      await expect(OAuthService.verifyGoogleIdToken('token')).rejects.toBeInstanceOf(AppError);
    }
  });
});
