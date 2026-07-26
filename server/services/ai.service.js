const axios = require('axios');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const GEMINI_ENDPOINT = (model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

function buildPrompt(count) {
  return `
You are an expert LinkedIn content strategist for an education-focused organization.

TASK

Use Google Search to find up to ${count} recent, real, verifiable education-related news articles published within the LAST 7 DAYS.

Only use trustworthy sources such as:

- UNESCO
- OECD
- World Bank
- Harvard University
- MIT
- Stanford
- Times Higher Education
- Inside Higher Ed
- EdSurge
- Government education websites
- Official university websites
- Reputable news organizations

DO NOT use:

- Opinion blogs
- Promotional articles
- Sponsored content
- AI-generated websites
- Duplicate stories
- Press releases with little informational value
- Low-quality sources

-----------------------------------------------------

For EACH article return EXACTLY this JSON object:

{
  "headline": string,
  "source": string,
  "url": string,
  "publishedDate": string,
  "linkedinPost": string,
  "hashtags": string[],
  "imagePrompt": string
}

-----------------------------------------------------

linkedinPost Rules

Write a complete LinkedIn post that:

- Is between 400 and 700 characters.
- Is written in natural, professional English.
- Uses plain text only.
- Uses NO markdown.
- Uses NO emojis.
- Uses NO bullet symbols.
- Starts with a strong engaging hook.
- Clearly explains the news.
- Explains WHY the news matters.
- Ends with a thoughtful question or discussion starter.
- Sounds like a human LinkedIn creator.
- Never copies sentences from the article.
- Never invents facts.
- Never repeats the headline.
- Never says "According to..."
- Never mentions the source name.
- NEVER includes hashtags.
- NEVER includes URLs.

IMPORTANT:

Vary the writing style across posts.

Some posts should be:

- Educational
- Thought-provoking
- Data-driven
- Storytelling
- Industry insight
- Future trends
- Question-first

Avoid making every post follow the same structure.

-----------------------------------------------------

hashtags Rules

Return EXACTLY 4 relevant hashtags.

Example:

[
"EdTech",
"HigherEducation",
"ArtificialIntelligence",
"Learning"
]

Rules:

- Do NOT include "#".
- Do NOT repeat hashtags.
- Use PascalCase where appropriate.
- Keep them concise.

-----------------------------------------------------

imagePrompt Rules

Generate a short prompt describing a professional LinkedIn cover image.

Example:

"Modern classroom using artificial intelligence, teacher and students collaborating, clean flat illustration, corporate blue and white colors"

-----------------------------------------------------

IMPORTANT

Return ONLY valid JSON.

Do NOT wrap the JSON inside markdown.

Do NOT return explanations.

Do NOT return comments.

Do NOT return code fences.

Do NOT invent URLs.

If fewer than ${count} qualifying articles exist, return fewer objects.
`;
}

function extractJsonArray(text) {
  if (!text) return [];
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?/i, '').replace(/```\s*$/i, '').trim();
  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start === -1 || end === -1 || end < start) return [];
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('ai.service: failed to parse Gemini JSON output:', err.message);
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
    responseMimeType: "application/json"
}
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
