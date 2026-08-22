const jwt = require('jsonwebtoken');
const authService = require('../services/auth.service');
const emailService = require('../services/email.service');
const logger = require('../utils/logger');

/**
 * Cookie configuration decision (deployment topology: client is a static
 * SPA on one origin — e.g. Vercel — and the API is a separate origin —
 * e.g. Render — confirmed via client/vercel.json + VITE_API_URL being a
 * full external URL, not a same-origin path). That makes this a genuinely
 * cross-site deployment, not just cross-port localhost:
 *
 * - sameSite: 'none' in production — REQUIRED for the browser to attach
 *   the cookie on cross-site XHR/fetch at all (SameSite=Lax is NOT sent on
 *   cross-site subresource requests, only top-level navigations, so Lax
 *   would silently break auth in production). 'none' requires `secure`.
 * - sameSite: 'lax' + secure:false in development — localhost:5173 and
 *   localhost:5000 are same-site (same registrable domain, different
 *   ports), so Lax works locally without needing HTTPS.
 *
 * CSRF DECISION: SameSite=None in production removes SameSite's built-in
 * CSRF protection, so this relies on strict CORS instead — index.js sets
 * `cors({ origin: CLIENT_URL, credentials: true })` (a single allow-listed
 * origin, never a wildcard). Every state-changing endpoint here is JSON
 * (axios sends `Content-Type: application/json`), which forces the browser
 * to CORS-preflight cross-origin requests; a request from any origin other
 * than CLIENT_URL fails that preflight and is never sent with credentials
 * at all. A plain HTML form (the classic CSRF vector) cannot submit a
 * JSON-content-typed request, so it can't reach these endpoints either.
 * This is the standard, sufficient mitigation for a cookie+JSON API with a
 * single allow-listed origin; a separate CSRF-token scheme was judged
 * unnecessary complexity on top of it for this deployment.
 */
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days — matches JWT_EXPIRES_IN default; see auth.service.js generateToken
};

async function register(req, res) {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const existing = await authService.findUserByEmail(email.toLowerCase().trim());
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const user = await authService.createUser({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
    });

    const token = authService.generateToken(user);
    res.cookie('token', token, COOKIE_OPTIONS);

    // Fire-and-forget: a slow/failed email provider should never block or
    // fail the registration response itself. The user can always trigger
    // POST /api/auth/resend-verification later if this silently fails.
    authService
      .issueEmailVerificationToken(user.id)
      .then((rawToken) => emailService.sendVerificationEmail(user, rawToken))
      .catch((err) => logger.error({ err: err.message, userId: user.id }, 'Failed to send verification email'));

    // The JWT itself is never returned in the response body — the browser
    // only gets it via the HttpOnly cookie above, so frontend JavaScript
    // has no way to read it (mitigates token theft via XSS).
    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      user: authService.toPublicUser(user),
    });
  } catch (err) {
    logger.error('Register error:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong while creating your account.' });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const user = await authService.findUserByEmail(email.toLowerCase().trim());
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const valid = await authService.verifyPassword(password, user.password);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const token = authService.generateToken(user);
    res.cookie('token', token, COOKIE_OPTIONS);

    return res.json({
      success: true,
      message: 'Logged in successfully.',
      user: authService.toPublicUser(user),
    });
  } catch (err) {
    logger.error('Login error:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong while logging in.' });
  }
}

/**
 * Logout bumps the user's token_version (see requireAuth / generateToken),
 * so the current token — and any other token issued before now, e.g. on
 * another device — actually stops working server-side, not just locally
 * once the cookie is cleared. Deliberately soft: a missing/invalid/expired
 * token still results in a normal "logged out" response; there is nothing
 * to invalidate server-side in that case, so we just clear the cookie.
 */
async function logout(req, res) {
  try {
    const bearer = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.split(' ')[1]
      : null;
    const token = req.cookies?.token || bearer;

    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      await authService.invalidateAllSessions(decoded.id);
    }
  } catch (err) {
    // Token was already invalid/expired — nothing to invalidate, fall
    // through to clearing the cookie below.
  }

  // clearCookie must be called with the same attributes (minus maxAge) the
  // cookie was set with, or some browsers won't match/clear it.
  res.clearCookie('token', { ...COOKIE_OPTIONS, maxAge: undefined });
  return res.json({ success: true, message: 'Logged out successfully.' });
}

async function me(req, res) {
  try {
    const user = await authService.findUserById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    return res.json({ success: true, user: authService.toPublicUser(user) });
  } catch (err) {
    logger.error('me error:', err);
    return res.status(500).json({ success: false, message: 'Could not load your profile.' });
  }
}

/**
 * POST /api/auth/forgot-password
 * Always responds with the same generic message whether or not the email
 * exists, to avoid leaking which emails are registered (user enumeration).
 */
async function forgotPassword(req, res) {
  const GENERIC_MESSAGE = 'If an account exists for that email, a password reset link has been sent.';
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required.' });
    }

    const user = await authService.findUserByEmail(email.toLowerCase().trim());
    if (user) {
      const rawToken = await authService.issuePasswordResetToken(user.id);
      emailService
        .sendPasswordResetEmail(user, rawToken)
        .catch((err) => logger.error({ err: err.message, userId: user.id }, 'Failed to send password reset email'));
    }

    return res.json({ success: true, message: GENERIC_MESSAGE });
  } catch (err) {
    logger.error('Forgot-password error:', err);
    // Still return the generic message — don't reveal internal errors here either.
    return res.json({ success: true, message: GENERIC_MESSAGE });
  }
}

/**
 * POST /api/auth/reset-password
 * Body: { token, password }
 */
async function resetPassword(req, res) {
  try {
    const { token, password } = req.body;
    if (!token || !password) {
      return res.status(400).json({ success: false, message: 'Reset token and new password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const user = await authService.resetPasswordWithToken(token, password);
    if (!user) {
      return res.status(400).json({ success: false, message: 'This reset link is invalid or has expired.' });
    }

    // Every session (including the one that requested the reset, if any)
    // was just invalidated by resetPasswordWithToken — the user needs to
    // log in fresh, so no cookie is set here.
    return res.json({ success: true, message: 'Your password has been reset. Please log in.' });
  } catch (err) {
    logger.error('Reset-password error:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong while resetting your password.' });
  }
}

/**
 * GET /api/auth/verify-email?token=...
 * Hit directly by the link in the verification email, not by frontend
 * fetch/axios — redirects back into the app, same pattern as the LinkedIn
 * OAuth callback in linkedin.controller.js.
 */
async function verifyEmail(req, res) {
  const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
  const { token } = req.query;

  const user = token ? await authService.verifyEmailToken(token) : null;
  if (!user) {
    return res.redirect(`${CLIENT_URL}/login?email_verify_error=1`);
  }
  return res.redirect(`${CLIENT_URL}/dashboard?email_verified=1`);
}

/**
 * POST /api/auth/resend-verification
 * Requires auth — rate-limited at the route level (authLimiter) same as
 * register/login, since it also triggers an outbound email send.
 */
async function resendVerification(req, res) {
  try {
    const user = await authService.findUserById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    if (user.email_verified) {
      return res.json({ success: true, message: 'Your email is already verified.' });
    }

    const rawToken = await authService.issueEmailVerificationToken(user.id);
    await emailService.sendVerificationEmail(user, rawToken);

    return res.json({ success: true, message: 'Verification email sent.' });
  } catch (err) {
    logger.error('Resend-verification error:', err);
    return res.status(500).json({ success: false, message: 'Could not send verification email. Please try again.' });
  }
}

/**
 * PATCH /api/auth/change-password
 * Body: { currentPassword, newPassword }
 * Bumps token_version (logging out every OTHER session) but immediately
 * re-issues a fresh cookie for the current session so the user isn't
 * logged out by changing their own password.
 */
async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current and new password are required.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
    }

    const result = await authService.changePassword(req.user.id, currentPassword, newPassword);
    if (!result.ok) {
      if (result.reason === 'invalid_current_password') {
        return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
      }
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const token = authService.generateToken(result.user);
    res.cookie('token', token, COOKIE_OPTIONS);

    return res.json({ success: true, message: 'Password changed successfully.' });
  } catch (err) {
    logger.error('Change-password error:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong while changing your password.' });
  }
}

module.exports = {
  register,
  login,
  logout,
  me,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerification,
  changePassword,
};
