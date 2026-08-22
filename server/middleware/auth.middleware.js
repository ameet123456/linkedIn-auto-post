const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Verifies the JWT sent either as an httpOnly cookie ("token") or as a
 * Bearer token in the Authorization header, and attaches { id, email } to
 * req.user.
 *
 * Also enforces token_version: a JWT's embedded token_version must match
 * the user's current token_version in the database, or the token is
 * rejected even though its signature is still valid. This is what makes
 * "log out everywhere" and password-change/reset actually invalidate
 * every previously-issued token for that user, which a purely stateless
 * JWT scheme cannot do on its own (see services/auth.service.js
 * generateToken and models/User.js token_version).
 *
 * This costs one extra indexed lookup per authenticated request. That's a
 * deliberate trade-off: for an app whose entire security model already
 * revolves around a single Mongo user document, a `.select` on an indexed
 * _id is cheap relative to the correctness this buys.
 */
async function requireAuth(req, res, next) {
  try {
    const bearer = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.split(' ')[1]
      : null;
    const token = req.cookies?.token || bearer;

    if (!token) {
      return res.status(401).json({ success: false, message: 'Not authenticated. Please log in.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id).select('token_version').lean();
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid or expired session. Please log in again.' });
    }

    const tokenVersion = decoded.token_version || 0;
    if (tokenVersion !== (user.token_version || 0)) {
      return res.status(401).json({
        success: false,
        message: 'Your session is no longer valid. Please log in again.',
      });
    }

    req.user = decoded; // { id, email, token_version }
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired session. Please log in again.' });
  }
}

module.exports = { requireAuth };
