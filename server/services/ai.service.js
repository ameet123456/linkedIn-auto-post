const axios = require("axios");

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GEMINI_ENDPOINT = (model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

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
  "linkedinPost": string,
  "hashtags": string[],
  "imagePrompt": string
}

====================================================
LINKEDIN POST RULES
====================================================

Write ONE complete LinkedIn post for each news article.

Length:
500–900 characters.

The writing should sound like an experienced education leader sharing insights on LinkedIn.

The post MUST feel human, conversational, and easy to read.

----------------------------------------------------
MANDATORY STRUCTURE
----------------------------------------------------

Follow EXACTLY this structure:

Paragraph 1
- Start with a strong hook.
- Maximum 2 short sentences.

(blank line)

Paragraph 2
- Explain what happened.
- Maximum 2 short sentences.

(blank line)

Paragraph 3
- Explain why this matters for students, educators, institutions or the education ecosystem.
- Maximum 2 short sentences.

(blank line)

Paragraph 4
- Share one professional insight, lesson or future implication.
- Maximum 2 short sentences.

(blank line)

Paragraph 5
- End with ONE thoughtful discussion question.

There MUST be exactly one blank line between every paragraph.

Never return one large block of text.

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
- Hashtags inside linkedinPost

Never repeat the article headline.

Never copy sentences from the article.

Never invent facts.

The post must be completely self-contained.

Readers should understand the complete context without visiting another website.

----------------------------------------------------
QUALITY CHECK
----------------------------------------------------

Before returning each linkedinPost verify that:

✓ It has exactly 5 paragraphs.

✓ Every paragraph is separated by one blank line.

✓ No paragraph contains more than 2 sentences.

✓ Every sentence contains fewer than 25 words.

✓ There are NO URLs.

✓ There is NO "Read more".

✓ There is NO "According to".

✓ There are NO hashtags.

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
    console.error(
      "ai.service: failed to parse Gemini JSON output:",
      err.message
    );
    return [];
  }
}

/**
 * THE single Gemini API call for this entire feature, per the PRD. Uses
 * Google Search grounding (the "google_search" tool) so results are based
 * on live search results rather than the model's training data, and asks
 * for every candidate post in one response — no follow-up calls, no
 * multi-step chains, no agents.
 *
 * Note: `imagePrompt` is returned by Gemini and passed through untouched,
 * but nothing in this feature calls an image-generation model with it —
 * doing so would require a second AI call, which the PRD's "exactly ONE
 * Gemini API call" rule rules out. It's kept only as metadata in case a
 * later phase wants it.
 */
async function generateCandidatePosts(count = 15) {
  if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not set.");
  }

  const cappedCount = Math.min(Number(count) || 15, 15);

  try {
    console.log("Calling Gemini...");
    console.time("Gemini Request");

    const response = await axios.post(
      GEMINI_ENDPOINT(GEMINI_MODEL),
      {
        contents: [
          {
            role: "user",
            parts: [{ text: buildPrompt(cappedCount) }],
          },
        ],
        tools: [{ google_search: {} }],
        generationConfig: {
          temperature: 0.7,
          topP: 0.9,
        },
      },
      {
        params: { key: GEMINI_API_KEY },
        timeout: 180000,
      }
    );

    console.timeEnd("Gemini Request");
    console.log("Gemini responded.");

    const parts = response.data?.candidates?.[0]?.content?.parts || [];
    const text = parts.map((p) => p.text || "").join("\n");

    // 👇 Debug: print the exact response from Gemini
    console.log("========== GEMINI RAW RESPONSE ==========");
    console.log(text);
    console.log("=========================================");

    const candidates = extractJsonArray(text);

    return candidates
      .filter(
        (c) =>
          c &&
          typeof c.url === "string" &&
          typeof c.linkedinPost === "string" &&
          c.linkedinPost.trim()
      )
      .slice(0, cappedCount);
  } catch (err) {
    console.error("========== GEMINI ERROR ==========");
    console.error("Message:", err.message);
    console.error("Code:", err.code);
    console.error("Status:", err.response?.status);
    console.error("Response:", err.response?.data);
    throw err;
  }
}

module.exports = { generateCandidatePosts };
