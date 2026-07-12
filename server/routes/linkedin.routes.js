const express = require('express');
const router = express.Router();
const linkedinController = require('../controllers/linkedin.controller');
const { requireAuth } = require('../middleware/auth.middleware');

router.get('/connect', requireAuth, linkedinController.connect);
router.get('/callback', linkedinController.callback); // hit by LinkedIn's redirect, not by our SPA
router.post('/disconnect', requireAuth, linkedinController.disconnect);

module.exports = router;
