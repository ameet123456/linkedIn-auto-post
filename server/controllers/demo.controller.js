const aiGateway = require('../services/aiGateway.service');
const logger = require('../utils/logger');

const DEMO_MAX_PROMPT_LENGTH = Number(process.env.DEMO_MAX_PROMPT_LENGTH) || 500;

/**
 * POST /api/demo/generate
 * Public, unauthenticated. JSON body: { topic }
 *
 * Generates ONE example post through the AI Gateway and returns it
 * directly to the caller — nothing here touches MongoDB, LinkedIn, the AI
 * automation queue, or push notifications. There is no Post/Draft/
 * ScheduledPost document, no anonymous user, and no association with any
 * real account. The result exists only in this response.
 *
 * Provider identity (Gemini/Groq, model name, key id) is intentionally
 * never included in the response — only the finished post content.
 */
async function generateDemo(req, res) {
  const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';

  if (!topic) {
    return res.status(400).json({ success: false, message: 'Enter a topic to generate an example post.' });
  }
  if (topic.length > DEMO_MAX_PROMPT_LENGTH) {
    return res.status(400).json({
      success: false,
      message: `Keep your topic under ${DEMO_MAX_PROMPT_LENGTH} characters.`,
    });
  }

  try {
    const structuredPost = await aiGateway.generatePost({ topic });

    // Strip everything except what the visitor should see — explicitly
    // never forward `_meta` (provider/model) or any other internal field.
    res.json({
      success: true,
      post: {
        hook: structuredPost.hook,
        body: structuredPost.body,
        cta: structuredPost.cta,
        hashtags: structuredPost.hashtags,
      },
    });
  } catch (err) {
    logger.error('demo generateDemo error:', err.message);

    if (err instanceof aiGateway.ValidationError) {
      return res.status(400).json({ success: false, message: err.message });
    }
    if (err instanceof aiGateway.ProviderUnavailableError) {
      return res.status(503).json({ success: false, message: 'Demo limit reached. Create an account to continue.' });
    }
    // Never forward raw provider errors/stack traces to an anonymous caller.
    res.status(502).json({ success: false, message: 'Could not generate an example right now. Please try again.' });
  }
}

module.exports = { generateDemo };
