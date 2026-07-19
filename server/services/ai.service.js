const axios = require('axios');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const GEMINI_ENDPOINT = (model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

function buildPrompt(count) {
  return `You are a content sourcing assistant for an education-focused LinkedIn page.

Use Google Search to find up to ${count} recent, real, verifiable education-related news stories, articles, or reports (EdTech, higher education, teaching, learning research, education policy, etc.) published within the last 7 days.

For each story, write a short, professional, ready-to-publish LinkedIn post (max 700 characters, plain text, no markdown) summarizing the story and why it matters to an education audience.

Return ONLY a raw JSON array (no markdown code fences, no commentary before or after) with up to ${count} objects, each shaped exactly like:
{
  "headline": string,
  "source": string,
  "url": string,
  "publishedDate": string,
  "linkedinPost": string,
  "hashtags": string[],
  "imagePrompt": string
}

Every "url" must be a real, working URL to the original source you found via search. If you cannot find ${count} qualifying stories, return fewer — never invent stories or URLs.`;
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
        generationConfig: { temperature: 0.4 },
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
