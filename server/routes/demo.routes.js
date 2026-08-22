const express = require('express');
const router = express.Router();
const demoController = require('../controllers/demo.controller');
const { demoLimiter, demoDailyLimiter } = require('../middleware/rateLimit.middleware');

/**
 * Defense-in-depth body-size guard for this specific route. The global
 * express.json() body-size limit (index.js, 20kb) already applies to every
 * /api route including this one, but a topic is at most a few hundred
 * characters — this rejects anything unreasonably large before it reaches
 * the AI Gateway, independent of the app-wide limit.
 */
function rejectOversizedBody(req, res, next) {
  const size = Buffer.byteLength(JSON.stringify(req.body || {}));
  if (size > 2000) {
    return res.status(413).json({ success: false, message: 'Request too large.' });
  }
  next();
}

// Public — intentionally no requireAuth. Rate limited per-IP (demoLimiter)
// and by a shared global daily ceiling (demoDailyLimiter) so this can
// never become an unlimited anonymous AI proxy.
router.post('/generate', demoLimiter, demoDailyLimiter, rejectOversizedBody, demoController.generateDemo);

module.exports = router;
