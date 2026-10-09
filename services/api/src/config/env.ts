import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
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
    corsOrigin: environment.CORS_ORIGIN || '*'
  };
}

export const config = getConfig();

export const env = config;
