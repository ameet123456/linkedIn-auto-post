/**
 * Turns a user's AI Auto Post content strategy (selected categories +
 * custom topics) into concrete topic strings the AI Gateway can generate
 * from. Keeps the "what does 'Career' mean as a prompt" decision in one
 * place instead of scattering hardcoded strings through the scheduler.
 *
 * 'industry_news' is intentionally NOT expanded here — it's handled by
 * the existing Google-Search-grounded pipeline (ai.service.generateCandidatePosts)
 * since it needs real search results, not a topic prompt. Everything else
 * goes through aiGateway.generatePost({ topic }).
 */

const CATEGORY_TOPICS = {
  educational: 'A practical, educational LinkedIn post that teaches the audience something useful and actionable.',
  insights: 'An insights/opinion LinkedIn post sharing a perspective or observation relevant to the industry.',
  career: 'A LinkedIn post about career growth, professional development, or job/skills advice.',
  ai_technology: 'A LinkedIn post about AI and emerging technology and what it means for professionals.',
};

/**
 * Returns an ordered list of topic strings to draw from, round-robin, when
 * generating non-news posts for this user — one entry per selected
 * category (excluding industry_news) plus every custom topic verbatim.
 */
function buildTopicPool(automation) {
  const categoryTopics = (automation.contentTypes || [])
    .filter((c) => c !== 'industry_news')
    .map((c) => CATEGORY_TOPICS[c])
    .filter(Boolean);

  const customTopics = (automation.topics || []).filter(Boolean);

  return [...categoryTopics, ...customTopics];
}

function usesNewsStrategy(automation) {
  return (automation.contentTypes || []).includes('industry_news');
}

module.exports = { buildTopicPool, usesNewsStrategy, CATEGORY_TOPICS };
