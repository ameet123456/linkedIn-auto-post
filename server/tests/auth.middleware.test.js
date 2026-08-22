process.env.JWT_SECRET = 'test-jwt-secret-that-is-long-enough-1234567890';

const jwt = require('jsonwebtoken');

// Mock the User model before requiring the middleware under test, so no
// real MongoDB connection is needed. `.select('token_version').lean()` is
// chained in the middleware, so the mock needs to support that chain.
jest.mock('../models/User', () => ({
  findById: jest.fn(),
}));

const User = require('../models/User');
const { requireAuth } = require('../middleware/auth.middleware');

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

function mockUserLookup(userDoc) {
  User.findById.mockReturnValue({
    select: jest.fn().mockReturnValue({
      lean: jest.fn().mockResolvedValue(userDoc),
    }),
  });
}

describe('requireAuth middleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('rejects requests with no token', async () => {
    const req = { headers: {}, cookies: {} };
    const res = mockRes();
    const next = jest.fn();

    await requireAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('rejects an invalid/malformed token', async () => {
    const req = { headers: {}, cookies: { token: 'not-a-real-jwt' } };
    const res = mockRes();
    const next = jest.fn();

    await requireAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('accepts a valid token whose token_version matches the DB', async () => {
    const token = jwt.sign({ id: 'user123', email: 'a@b.com', token_version: 2 }, process.env.JWT_SECRET);
    mockUserLookup({ token_version: 2 });

    const req = { headers: {}, cookies: { token } };
    const res = mockRes();
    const next = jest.fn();

    await requireAuth(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.user).toMatchObject({ id: 'user123', token_version: 2 });
  });

  test('rejects a valid token whose token_version is stale (logged out elsewhere)', async () => {
    const token = jwt.sign({ id: 'user123', email: 'a@b.com', token_version: 1 }, process.env.JWT_SECRET);
    mockUserLookup({ token_version: 2 }); // DB has since moved on (logout/password change)

    const req = { headers: {}, cookies: { token } };
    const res = mockRes();
    const next = jest.fn();

    await requireAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('rejects a valid token for a user that no longer exists', async () => {
    const token = jwt.sign({ id: 'deleted-user', email: 'a@b.com', token_version: 0 }, process.env.JWT_SECRET);
    mockUserLookup(null);

    const req = { headers: {}, cookies: { token } };
    const res = mockRes();
    const next = jest.fn();

    await requireAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('accepts a Bearer token when no cookie is present', async () => {
    const token = jwt.sign({ id: 'user456', email: 'c@d.com', token_version: 0 }, process.env.JWT_SECRET);
    mockUserLookup({ token_version: 0 });

    const req = { headers: { authorization: `Bearer ${token}` }, cookies: {} };
    const res = mockRes();
    const next = jest.fn();

    await requireAuth(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.user.id).toBe('user456');
  });
});
