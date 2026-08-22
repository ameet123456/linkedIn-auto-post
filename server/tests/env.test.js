describe('config/env validateEnv', () => {
  const REQUIRED = {
    JWT_SECRET: 'a'.repeat(40),
    MONGODB_URI: 'mongodb://localhost:27017/test',
    ENCRYPTION_KEY: 'b'.repeat(64),
    EMAIL_TOKEN_SECRET: 'c'.repeat(40),
  };

  let originalEnv;
  let exitSpy;

  beforeEach(() => {
    originalEnv = { ...process.env };
    jest.resetModules();
    exitSpy = jest.spyOn(process, 'exit').mockImplementation((code) => {
      throw new Error(`process.exit(${code})`);
    });
  });

  afterEach(() => {
    process.env = originalEnv;
    exitSpy.mockRestore();
  });

  test('passes with all required vars set to valid values', () => {
    Object.assign(process.env, REQUIRED);
    const { validateEnv } = require('../config/env');
    expect(() => validateEnv()).not.toThrow();
    expect(exitSpy).not.toHaveBeenCalled();
  });

  test('exits when JWT_SECRET is missing', () => {
    Object.assign(process.env, REQUIRED, { JWT_SECRET: '' });
    const { validateEnv } = require('../config/env');
    expect(() => validateEnv()).toThrow('process.exit(1)');
  });

  test('exits when JWT_SECRET is left as the placeholder value', () => {
    Object.assign(process.env, REQUIRED, { JWT_SECRET: 'replace-with-a-long-random-value' });
    const { validateEnv } = require('../config/env');
    expect(() => validateEnv()).toThrow('process.exit(1)');
  });

  test('exits when ENCRYPTION_KEY is not 64 hex characters', () => {
    Object.assign(process.env, REQUIRED, { ENCRYPTION_KEY: 'not-hex-and-too-short' });
    const { validateEnv } = require('../config/env');
    expect(() => validateEnv()).toThrow('process.exit(1)');
  });

  test('does not exit for missing RECOMMENDED vars, only warns', () => {
    Object.assign(process.env, REQUIRED);
    delete process.env.LINKEDIN_CLIENT_ID;
    delete process.env.VAPID_PUBLIC_KEY;
    const { validateEnv } = require('../config/env');
    expect(() => validateEnv()).not.toThrow();
    expect(exitSpy).not.toHaveBeenCalled();
  });
});
