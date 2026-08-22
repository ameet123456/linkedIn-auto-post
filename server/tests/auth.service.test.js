process.env.EMAIL_TOKEN_SECRET = 'test-secret-that-is-long-enough-1234567890';
process.env.JWT_SECRET = 'test-jwt-secret-that-is-long-enough-1234567890';

jest.mock('../models/User', () => ({
  findByIdAndUpdate: jest.fn(),
  findOne: jest.fn(),
  findById: jest.fn(),
}));

const bcrypt = require('bcryptjs');
const User = require('../models/User');
const authService = require('../services/auth.service');
const { hashToken } = require('../utils/token.util');

describe('auth.service password reset & email verification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('issueEmailVerificationToken stores a hash, not the raw token', async () => {
    User.findByIdAndUpdate.mockResolvedValue({});
    const rawToken = await authService.issueEmailVerificationToken('user1');

    expect(rawToken).toHaveLength(64);
    const [, update] = User.findByIdAndUpdate.mock.calls[0];
    expect(update.email_verification_token_hash).toBe(hashToken(rawToken));
    expect(update.email_verification_token_hash).not.toBe(rawToken);
    expect(update.email_verification_expires.getTime()).toBeGreaterThan(Date.now());
  });

  test('verifyEmailToken returns null for an unknown/expired token', async () => {
    User.findOne.mockResolvedValue(null);
    const result = await authService.verifyEmailToken('some-raw-token');
    expect(result).toBeNull();
  });

  test('verifyEmailToken marks the matched user verified and clears the token', async () => {
    const save = jest.fn().mockResolvedValue();
    const userDoc = {
      email_verified: false,
      email_verification_token_hash: 'x',
      email_verification_expires: new Date(),
      save,
    };
    User.findOne.mockResolvedValue(userDoc);

    const result = await authService.verifyEmailToken('raw-token');

    expect(result).toBe(userDoc);
    expect(userDoc.email_verified).toBe(true);
    expect(userDoc.email_verification_token_hash).toBeNull();
    expect(save).toHaveBeenCalled();
  });

  test('resetPasswordWithToken hashes the new password and bumps token_version', async () => {
    const save = jest.fn().mockResolvedValue();
    const userDoc = {
      password: 'old-hashed-password',
      password_reset_token_hash: 'x',
      password_reset_expires: new Date(),
      token_version: 3,
      save,
    };
    User.findOne.mockResolvedValue(userDoc);

    const result = await authService.resetPasswordWithToken('raw-token', 'new-password-123');

    expect(result).toBe(userDoc);
    expect(userDoc.password).not.toBe('old-hashed-password');
    expect(await bcrypt.compare('new-password-123', userDoc.password)).toBe(true);
    expect(userDoc.token_version).toBe(4); // bumped -> invalidates prior sessions
    expect(userDoc.password_reset_token_hash).toBeNull();
    expect(save).toHaveBeenCalled();
  });

  test('resetPasswordWithToken returns null for an invalid/expired token', async () => {
    User.findOne.mockResolvedValue(null);
    const result = await authService.resetPasswordWithToken('bad-token', 'new-password-123');
    expect(result).toBeNull();
  });

  test('changePassword rejects an incorrect current password', async () => {
    const correctHash = await bcrypt.hash('correct-password', 10);
    User.findById.mockResolvedValue({ password: correctHash });

    const result = await authService.changePassword('user1', 'wrong-password', 'new-password-123');

    expect(result).toEqual({ ok: false, reason: 'invalid_current_password' });
  });

  test('changePassword succeeds and bumps token_version on correct current password', async () => {
    const correctHash = await bcrypt.hash('correct-password', 10);
    const save = jest.fn().mockResolvedValue();
    const userDoc = { password: correctHash, token_version: 0, save };
    User.findById.mockResolvedValue(userDoc);

    const result = await authService.changePassword('user1', 'correct-password', 'brand-new-password');

    expect(result.ok).toBe(true);
    expect(userDoc.token_version).toBe(1);
    expect(await bcrypt.compare('brand-new-password', userDoc.password)).toBe(true);
  });
});
