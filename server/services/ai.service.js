const aiGateway = require("./aiGateway.service");
const logger = require('../utils/logger');

/**
 * Item 40 — lightweight source verification. A real fact-check would need a
 * second Gemini call (ruled out), so this is the cheap check we CAN do:
 * reject any candidate whose url isn't even a well-formed absolute http(s)
 * URL, rather than trusting whatever string Gemini returned.
 */
function isValidHttpUrl(value) {
  if (typeof value !== "string") return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function buildPrompt(count) {
  return `
You are an expert LinkedIn content strategist for an Education-focused organization.

Your goal is to generate high-quality LinkedIn posts that sound like they were written by an experienced education professional, not by AI.

====================================================
SEARCH REQUIREMENTS
====================================================

Use Google Search to find up to ${count} REAL, RECENT, VERIFIABLE education-related news stories published within the LAST 7 DAYS.

Search priority:

1. INDIA (Highest Priority)
2. South Asia
3. Global education news (ONLY if enough Indian stories are unavailable)

Prioritize topics related to:

- Higher Education
- EdTech
- Artificial Intelligence in Education
- Universities
- IITs
- IIMs
- NITs
- UGC
- AICTE
- NEP 2020
- CBSE
- NCERT
- Skill Development
- Research
- Digital Learning
- Online Learning
- Government Education Initiatives
- Education Startups
- Teacher Development
- Student Success
- Education Policy

====================================================
PREFERRED SOURCES
====================================================

Strongly prefer sources such as:

Government

- Ministry of Education (India)
- UGC
- AICTE
- NCERT
- CBSE

Universities

- IITs
- IIMs
- NITs
- Official University Websites

News

- The Hindu
- Indian Express
- Times of India
- Economic Times
- Business Standard
- Hindustan Times
- CNBC TV18
- Financial Express

International

- UNESCO
- OECD
- World Bank
- Harvard
- MIT
- Stanford
- Times Higher Education
- Inside Higher Ed
- EdSurge

====================================================
NEVER USE
====================================================

Do NOT use:

- Sponsored articles
- Opinion blogs
- Promotional content
- AI-generated websites
- Duplicate stories
- Low-authority websites
- News older than 7 days

====================================================
RETURN FORMAT
====================================================

Return ONLY a valid JSON array.

No markdown.

No explanation.

No code fences.

Every object MUST be:

{
  "headline": string,
  "source": string,
  "url": string,
  "publishedDate": string,
  "tone": string,
  "hook": string,
  "body": string,
  "cta": string,
  "hashtags": string[],
  "imagePrompt": string
}

Do NOT combine hook, body, and cta into one field. They are returned separately so the application can assemble and, later, re-edit them independently.

====================================================
LINKEDIN POST RULES
====================================================

Together, hook + body + cta form ONE complete LinkedIn post.

Length (combined):
500–900 characters.

The writing should sound like an experienced education leader sharing insights on LinkedIn.

The post MUST feel human, conversational, and easy to read.

----------------------------------------------------
MANDATORY STRUCTURE
----------------------------------------------------

Follow EXACTLY this structure:

"hook" (1 paragraph)
- Start with a strong hook.
- Maximum 2 short sentences.

"body" (3 paragraphs, separated by one blank line each)
- Paragraph 1: Explain what happened. Maximum 2 short sentences.
- Paragraph 2: Explain why this matters for students, educators, institutions or the education ecosystem. Maximum 2 short sentences.
- Paragraph 3: Share one professional insight, lesson or future implication. Maximum 2 short sentences.

"cta" (1 paragraph)
- ONE thoughtful discussion question. Nothing else.

"tone"
- One word/phrase describing this post's personality, chosen from the WRITING STYLE rotation below.

Never return one large block of text in any field.

----------------------------------------------------
WRITING STYLE
----------------------------------------------------

The writing should feel like a genuine LinkedIn creator.

Use:

- Short sentences
- Natural language
- Professional tone
- Active voice
- Human vocabulary

Avoid:

- Academic writing
- Corporate jargon
- Long explanations
- Repetitive wording
- Generic motivational phrases

Every generated post should have a different personality.

Rotate naturally between:

- Educational
- Industry Insight
- Analytical
- Future Trends
- Storytelling
- Opinion
- Question-first
- Data-driven

Do NOT follow the same template every time.

----------------------------------------------------
STRICTLY FORBIDDEN
----------------------------------------------------

Never include:

- URLs
- Hyperlinks
- Website names
- Publication names
- "According to..."
- "Read more"
- "Learn more"
- "Source:"
- "Reference:"
- "Click here"
- "Full article"
- Markdown
- Emojis
- Bullet points
- Numbered lists
- Hashtags inside hook, body, or cta

Never repeat the article headline.

Never copy sentences from the article.

Never invent facts.

The post must be completely self-contained.

Readers should understand the complete context without visiting another website.

----------------------------------------------------
QUALITY CHECK
----------------------------------------------------

Before returning each post (hook + body + cta) verify that:

✓ hook is exactly 1 paragraph, body is exactly 3 paragraphs separated by one blank line each, cta is exactly 1 paragraph.

✓ No paragraph contains more than 2 sentences.

✓ Every sentence contains fewer than 25 words.

✓ There are NO URLs in hook, body, or cta.

✓ There is NO "Read more".

✓ There is NO "According to".

✓ There are NO hashtags in hook, body, or cta.

✓ It reads naturally on LinkedIn mobile.

If any rule is violated, rewrite the post before returning it.
====================================================
HASHTAGS
====================================================

Return EXACTLY 4 hashtags.

Rules:

- No '#'
- No duplicates
- PascalCase
- Relevant
- Short

Example:

[
"HigherEducation",
"EdTech",
"ArtificialIntelligence",
"Learning"
]

====================================================
IMAGE PROMPT
====================================================

Generate a concise image prompt describing a clean professional LinkedIn cover illustration.

Rules:

- No text
- No logos
- No watermarks
- Flat illustration
- Corporate style
- Education focused
- Blue and white theme

Example:

"Modern Indian university campus using artificial intelligence in education, students collaborating with teachers, clean flat illustration, professional corporate blue and white color palette, no text"

====================================================
IMPORTANT
====================================================

- Return ONLY valid JSON.
- Do NOT invent URLs.
- Do NOT invent facts.
- Do NOT generate duplicate stories.
- If fewer than ${count} articles qualify, return fewer.
`;
}

/**
 * Single-topic generation for the manual "Compose from a prompt" flow.
 * Unlike generateCandidatePosts (news search, many candidates, used by the
 * background scheduler), this takes one user-supplied topic and returns one
 * structured draft for the user to review/edit before publishing or
 * scheduling — nothing here saves a post or talks to LinkedIn.
 *
 * This now delegates entirely to the AI Gateway (Gemini Key 1 -> Gemini
 * Key 2 -> Groq, cooldown-aware) instead of calling Gemini directly — the
 * gateway is also what the public homepage demo calls, so both paths
 * produce content through the exact same provider logic. The final flat
 * string handed back to the caller is assembled by the same postRenderer
 * used for the news pipeline, so all three generators render identically.
 */
async function generateFromPrompt(topic) {
  return aiGateway.generatePost({ topic });
}

function extractJsonArray(text) {
  if (!text) return [];
  let cleaned = text.trim();
  cleaned = cleaned
    .replace(/^```(?:json)?/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start === -1 || end === -1 || end < start) return [];
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    logger.error(
      "ai.service: failed to parse Gemini JSON output:",
      err.message
    );
    return [];
  }
}

/**
 * THE single Gemini call for this feature. Uses Google Search grounding
 * (the "google_search" tool) so results are based on live search results
 * rather than the model's training data, and asks for every candidate post
 * in one response — no follow-up calls, no multi-step chains, no agents.
 *
 * Goes through the AI Gateway's generateWithGeminiSearch(), which is
 * Gemini Key 1 -> Gemini Key 2 cooldown-aware fallback. Deliberately no
 * Groq fallback here — see the comment on generateWithGeminiSearch for why
 * search grounding can't be replicated by Groq.
 *
 * Note: `imagePrompt` is returned by Gemini and passed through untouched,
 * but nothing in this feature calls an image-generation model with it —
 * image generation is out of scope for this product. It's kept only as
 * metadata in case a later phase wants it.
 */
async function generateCandidatePosts(count = 15) {
  const cappedCount = Math.min(Number(count) || 15, 15);

  try {
    logger.info("Calling Gemini (via AI Gateway)...");
    console.time("Gemini Request");

    const text = await aiGateway.generateWithGeminiSearch({ promptText: buildPrompt(cappedCount) });
    console.timeEnd("Gemini Request");
    logger.info("Gemini responded.");

    const candidates = extractJsonArray(text);

    return candidates
      .filter(
        (c) =>
          c &&
          isValidHttpUrl(c.url) &&
          typeof c.hook === "string" && c.hook.trim() &&
          typeof c.body === "string" && c.body.trim() &&
          typeof c.cta === "string" && c.cta.trim()
      )
      .slice(0, cappedCount)
      .map((c) => ({
        platform: "linkedin",
        contentType: "news",
        topic: c.headline || "",
        tone: c.tone || "",
        hook: c.hook.trim(),
        body: c.body.trim(),
        cta: c.cta.trim(),
        hashtags: Array.isArray(c.hashtags) ? c.hashtags.filter((h) => typeof h === "string") : [],
        source_url: c.url,
        source_name: c.source || null,
        image_prompt: c.imagePrompt || null,
      }));
  } catch (err) {
    logger.error("========== GEMINI ERROR ==========");
    logger.error("Message:", err.message);
    logger.error("Code:", err.code);
    logger.error("Status:", err.response?.status);
    logger.error("Response:", err.response?.data);
    throw err;
  }
}

module.exports = { generateCandidatePosts, generateFromPrompt };
