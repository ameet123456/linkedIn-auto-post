process.env.ENCRYPTION_KEY = 'a'.repeat(64); // valid 32-byte hex key for tests

const { encrypt, decrypt } = require('../utils/crypto.util');

describe('crypto.util', () => {
  test('encrypts and decrypts back to the original value', () => {
    const original = 'a-linkedin-access-token-value-123';
    const encrypted = encrypt(original);

    expect(encrypted).not.toBe(original);
    expect(encrypted.split(':')).toHaveLength(3);
    expect(decrypt(encrypted)).toBe(original);
  });

  test('passes through null/undefined unchanged', () => {
    expect(encrypt(null)).toBeNull();
    expect(encrypt(undefined)).toBeNull();
    expect(decrypt(null)).toBeNull();
    expect(decrypt(undefined)).toBeNull();
  });

  test('produces a different ciphertext each time (random IV)', () => {
    const a = encrypt('same-value');
    const b = encrypt('same-value');
    expect(a).not.toBe(b);
    expect(decrypt(a)).toBe('same-value');
    expect(decrypt(b)).toBe('same-value');
  });

  test('throws on tampered ciphertext (auth tag mismatch)', () => {
    const encrypted = encrypt('secret-token');
    const [iv, tag, ciphertext] = encrypted.split(':');
    // Flip a character in the ciphertext to simulate tampering/corruption.
    const tamperedChar = ciphertext[0] === 'a' ? 'b' : 'a';
    const tampered = `${iv}:${tag}:${tamperedChar}${ciphertext.slice(1)}`;

    expect(() => decrypt(tampered)).toThrow();
  });

  test('throws a clear error when ENCRYPTION_KEY is missing/invalid', () => {
    const original = process.env.ENCRYPTION_KEY;
    process.env.ENCRYPTION_KEY = 'too-short';
    expect(() => encrypt('x')).toThrow(/ENCRYPTION_KEY/);
    process.env.ENCRYPTION_KEY = original;
  });
});
