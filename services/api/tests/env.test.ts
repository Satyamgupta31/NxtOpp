import { getConfig } from '../src/config/env';

const validEnvironment: NodeJS.ProcessEnv = {
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32)
};

describe('API environment configuration', () => {
  it('requires a configured access-token secret', () => {
    expect(() => getConfig({ ...validEnvironment, JWT_ACCESS_SECRET: undefined })).toThrow(
      'JWT_ACCESS_SECRET must be configured.'
    );
  });

  it('requires a configured refresh-token secret', () => {
    expect(() => getConfig({ ...validEnvironment, JWT_REFRESH_SECRET: undefined })).toThrow(
      'JWT_REFRESH_SECRET must be configured.'
    );
  });

  it('rejects JWT secrets shorter than 32 characters', () => {
    expect(() => getConfig({ ...validEnvironment, JWT_ACCESS_SECRET: 'short-secret' })).toThrow(
      'JWT_ACCESS_SECRET must be at least 32 characters long.'
    );
  });

  it('requires distinct access and refresh secrets', () => {
    expect(() =>
      getConfig({
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        JWT_REFRESH_SECRET: 'a'.repeat(32)
      })
    ).toThrow('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different.');
  });
});
