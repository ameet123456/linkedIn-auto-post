const express = require('express');
const router = express.Router();
const postController = require('../controllers/post.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { handleSingleImageUpload } = require('../middleware/upload.middleware');
const { generateLimiter } = require('../middleware/rateLimit.middleware');

router.get('/', requireAuth, postController.getPosts);
router.post('/generate', requireAuth, generateLimiter, postController.generateDraft);
router.post('/publish', requireAuth, handleSingleImageUpload, postController.publishNow);
router.post('/schedule', requireAuth, handleSingleImageUpload, postController.schedule);
router.post('/save-draft', requireAuth, handleSingleImageUpload, postController.saveDraft);

router.get('/:id', requireAuth, postController.getPostById);
router.put('/:id', requireAuth, handleSingleImageUpload, postController.updatePost);
router.delete('/:id', requireAuth, postController.remove);

router.post('/:id/publish', requireAuth, postController.publishExisting);
router.post('/:id/cancel', requireAuth, postController.cancel);
router.post('/:id/approve', requireAuth, postController.approve);
router.post('/:id/retry', requireAuth, postController.retry);

module.exports = router;
