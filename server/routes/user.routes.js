const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth.middleware');
const authService = require('../services/auth.service');

// GET /api/user/me — convenience alias, same as /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  const user = authService.findUserById(req.user.id);
  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found.' });
  }
  return res.json({ success: true, user: authService.toPublicUser(user) });
});

module.exports = router;
