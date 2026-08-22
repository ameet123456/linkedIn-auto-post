const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { authLimiter } = require('../middleware/rateLimit.middleware');

router.post('/register', authLimiter, authController.register);
router.post('/login', authLimiter, authController.login);
router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.me);

// Password reset — both endpoints are rate-limited since they're
// unauthenticated and each triggers (or attempts to trigger) an email send.
router.post('/forgot-password', authLimiter, authController.forgotPassword);
router.post('/reset-password', authLimiter, authController.resetPassword);

// Email verification — GET because it's a link clicked from an email
// client, not an app-initiated fetch/axios call (see verifyEmail's redirect
// behavior in the controller).
router.get('/verify-email', authController.verifyEmail);
router.post('/resend-verification', authLimiter, requireAuth, authController.resendVerification);

router.patch('/change-password', requireAuth, authController.changePassword);

module.exports = router;
