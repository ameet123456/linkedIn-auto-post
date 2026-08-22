const express = require('express');
const router = express.Router();
const automationController = require('../controllers/automation.controller');
const { requireAuth } = require('../middleware/auth.middleware');

// Every route here is authenticated + implicitly user-scoped (all
// automation.service.js functions take req.user.id from the verified JWT,
// never a userId from the request body/params) — see automation.service.js.
router.get('/', requireAuth, automationController.getAutomation);
router.put('/settings', requireAuth, automationController.updateSettings);
router.post('/enable', requireAuth, automationController.enable);
router.post('/pause', requireAuth, automationController.pause);
router.post('/resume', requireAuth, automationController.resume);
router.post('/disable', requireAuth, automationController.disable);
router.get('/queue', requireAuth, automationController.getQueue);

module.exports = router;
