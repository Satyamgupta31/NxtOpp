import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

function requireJwtSecret(name: 'JWT_ACCESS_SECRET' | 'JWT_REFRESH_SECRET', environment: NodeJS.ProcessEnv): string {
  const value = environment[name];

  if (!value) {
    throw new Error(`${name} must be configured.`);
  }

  if (value.length < 32) {
    throw new Error(`${name} must be at least 32 characters long.`);
  }

  return value;
}

export function getConfig(environment: NodeJS.ProcessEnv = process.env) {
  const accessSecret = requireJwtSecret('JWT_ACCESS_SECRET', environment);
  const refreshSecret = requireJwtSecret('JWT_REFRESH_SECRET', environment);

  if (accessSecret === refreshSecret) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different.');
  }

  return {
    port: parseInt(environment.PORT || '4000', 10),
    nodeEnv: environment.NODE_ENV || 'development',
    jwt: {
      accessSecret,
      refreshSecret,
      accessExpiresIn: environment.JWT_ACCESS_EXPIRES_IN || '15m',
      refreshExpiresIn: environment.JWT_REFRESH_EXPIRES_IN || '7d'
    },
    corsOrigin: environment.CORS_ORIGIN || '*',
    email: {
      host: environment.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(environment.SMTP_PORT || '465', 10),
      secure: (environment.SMTP_SECURE || 'true') === 'true',
      user: environment.SMTP_USER || '',
      password: environment.SMTP_PASS || '',
      from: environment.EMAIL_FROM || environment.SMTP_USER || ''
    },
    oauth: {
      stateSecret: environment.OAUTH_STATE_SECRET || '',
      googleClientId: environment.GOOGLE_CLIENT_ID || '',
      googleWebClientId: environment.GOOGLE_WEB_CLIENT_ID || '',
      googleAndroidClientId: environment.GOOGLE_ANDROID_CLIENT_ID || '',
      googleIosClientId: environment.GOOGLE_IOS_CLIENT_ID || '',
      googleClientSecret: environment.GOOGLE_CLIENT_SECRET || '',
      googleRedirectUri: environment.GOOGLE_REDIRECT_URI || '',
      orcidClientId: environment.ORCID_CLIENT_ID || '',
      orcidClientSecret: environment.ORCID_CLIENT_SECRET || '',
      orcidRedirectUri: environment.ORCID_REDIRECT_URI || '',
      orcidApiBaseUrl: environment.ORCID_API_BASE_URL || 'https://pub.orcid.org',
      orcidAuthorizeUrl: environment.ORCID_AUTHORIZE_URL || 'https://orcid.org/oauth/authorize',
      orcidTokenUrl: environment.ORCID_TOKEN_URL || 'https://orcid.org/oauth/token'
    }
  };
}

export const config = getConfig();

export const env = config;
