process.env.EMAIL_TOKEN_SECRET = 'test-secret-that-is-long-enough-1234567890';

const { generateRawToken, hashToken, createTokenPair } = require('../utils/token.util');

describe('token.util', () => {
  test('generateRawToken produces sufficiently long, unique values', () => {
    const a = generateRawToken();
    const b = generateRawToken();
    expect(a).toHaveLength(64); // 32 bytes as hex
    expect(a).not.toBe(b);
  });

  test('hashToken is deterministic for the same input', () => {
    const raw = 'fixed-raw-token-value';
    expect(hashToken(raw)).toBe(hashToken(raw));
  });

  test('hashToken produces different hashes for different inputs', () => {
    expect(hashToken('token-a')).not.toBe(hashToken('token-b'));
  });

  test('hashToken throws without EMAIL_TOKEN_SECRET configured', () => {
    const original = process.env.EMAIL_TOKEN_SECRET;
    delete process.env.EMAIL_TOKEN_SECRET;
    expect(() => hashToken('x')).toThrow(/EMAIL_TOKEN_SECRET/);
    process.env.EMAIL_TOKEN_SECRET = original;
  });

  test('createTokenPair returns a matching raw/hash pair and a future expiry', () => {
    const { rawToken, tokenHash, expiresAt } = createTokenPair(60);
    expect(hashToken(rawToken)).toBe(tokenHash);
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
  });
});
