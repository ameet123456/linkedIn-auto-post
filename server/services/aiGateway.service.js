/**
 * AI Gateway — the single place in the application that knows Gemini and
 * Groq exist. Everything else (the public demo, manual "Compose from a
 * prompt", and the automated news pipeline) calls into this module and
 * gets back one normalized shape; it never touches a provider SDK/API
 * directly or has to reason about keys, cooldowns, or retries.
 *
 *   caller -> generatePost({ topic })
 *               -> validate input (non-retryable ValidationError)
 *               -> try Gemini Key 1  (skip if cooling down)
 *               -> try Gemini Key 2  (skip if cooling down)
 *               -> try Groq          (skip if cooling down)
 *               -> normalize -> validate structure -> return
 *
 * All three credentials are tracked independently in
 * aiProviderState.service.js, so one exhausted Gemini key does not take
 * the other key — or Groq — down with it.
 */

const gemini = require("./providers/geminiProvider");
const groq = require("./providers/groqProvider");
const providerState = require("./aiProviderState.service");
const logger = require('../utils/logger');

const GEMINI_KEY_1 = process.env.GEMINI_API_KEY_1 || process.env.GEMINI_API_KEY || "";
const GEMINI_KEY_2 = process.env.GEMINI_API_KEY_2 || "";
const GROQ_API_KEY = process.env.GROQ_API_KEY || "";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GROQ_MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

const DEFAULT_COOLDOWN_MS = 15 * 60 * 1000;
const SHORT_COOLDOWN_MS = 30 * 1000; // for transient 5xx/timeout, not a hard quota signal

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
    this.retryable = false;
  }
}

class ProviderUnavailableError extends Error {
  constructor(message) {
    super(message);
    this.name = "ProviderUnavailableError";
    this.retryable = false;
  }
}

/** Credentials this gateway knows about, in fallback order. Each entry is only used when healthy. */
function buildCredentialChain() {
  const chain = [];
  if (GEMINI_KEY_1) {
    chain.push({ id: "gemini_key_1", provider: "gemini", apiKey: GEMINI_KEY_1, model: GEMINI_MODEL });
  }
  if (GEMINI_KEY_2) {
    chain.push({ id: "gemini_key_2", provider: "gemini", apiKey: GEMINI_KEY_2, model: GEMINI_MODEL });
  }
  if (GROQ_API_KEY) {
    chain.push({ id: "groq", provider: "groq", apiKey: GROQ_API_KEY, model: GROQ_MODEL });
  }
  return chain;
}

/**
 * Is this error worth falling back to the next credential for, or is it a
 * problem with our own request that every provider would also reject?
 * (empty/invalid prompts are caught before this point and never reach here)
 */
function classifyProviderError(err) {
  if (err.status === 429) return { retryable: true, cooldownMs: err.retryDelayMs || DEFAULT_COOLDOWN_MS };
  if (err.isTimeout) return { retryable: true, cooldownMs: SHORT_COOLDOWN_MS };
  if (err.isNetwork) return { retryable: true, cooldownMs: SHORT_COOLDOWN_MS };
  if (typeof err.status === "number" && err.status >= 500) return { retryable: true, cooldownMs: SHORT_COOLDOWN_MS };
  if (err.code === "NO_CREDENTIAL") return { retryable: true, cooldownMs: null }; // just skip, no cooldown needed
  // 400/401/403/404 etc. from the provider — our request or credential is
  // wrong, not a capacity problem. Still move to the next credential (it
  // may be configured correctly), but don't treat it as a quota signal.
  return { retryable: true, cooldownMs: SHORT_COOLDOWN_MS };
}

function buildStructuredPostPrompt(topic) {
  return `You are ghostwriting a LinkedIn post for one real person, in first person. It should read like a thoughtful individual talking to their network, not like an organization, a news summary, or a lesson.

Topic or notes from the person:
"""
${topic}
"""

VOICE
- Write as "I" (or "we" if the topic implies a team).
- Plain, everyday words. Short sentences. Slightly informal is fine.
- Start from a specific moment, problem, or observation, not a general statement.
- Share a reaction or something that stood out. Do not explain or teach the subject.
- Choose a tone that fits the topic: Curious, Reflective, Opinionated, Plain-spoken, Story-first, or Question-first. Avoid a lecturing tone.

ACCURACY
- Use only what is in the topic/notes. Do not invent events, numbers, names, results, or URLs.
- Do not claim personal experiences that the notes do not mention. If there are none, react to the idea itself ("what strikes me is...") instead of making up a story.

AVOID
- Openers like "In today's world", "Let's dive in", "Excited to share", "Here's why".
- Words like game-changer, landscape, ecosystem, crucial, transform, empower, underscores, paves the way, journey, unlock, leverage.
- Bullet points, numbered lists, markdown, emojis, repeating the topic as a title.

FORMAT (return as three separate parts)
- "hook": 1-2 short sentences that start in the middle of a thought.
- "body": 2-3 short paragraphs separated by a blank line.
- "cta": one honest closing question or thought, not a generic "What do you think?".
- "tone": one word describing the voice you used.
- "hashtags": 3-5 relevant ones, no "#".
- Total length 500-900 characters.

Return ONLY valid JSON, no code fences, in exactly this shape:

{
  "tone": string,
  "hook": string,
  "body": string,
  "cta": string,
  "hashtags": string[]
}`;
}

function extractJsonObject(text) {
  if (!text) return null;
  let cleaned = String(text).trim().replace(/^```(?:json)?/i, "").replace(/```\s*$/i, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

/** Rejects malformed model output before it can reach postRenderer/publishing. */
function validateStructuredPost(parsed) {
  if (!parsed || typeof parsed !== "object") return "AI response was not a valid object.";
  if (typeof parsed.hook !== "string" || !parsed.hook.trim()) return "AI response is missing a hook.";
  if (typeof parsed.body !== "string" || !parsed.body.trim()) return "AI response is missing a body.";
  if (typeof parsed.cta !== "string" || !parsed.cta.trim()) return "AI response is missing a CTA.";
  if (parsed.hashtags !== undefined && !Array.isArray(parsed.hashtags)) return "AI response hashtags must be an array.";
  if (parsed.hook.length > 600 || parsed.body.length > 3000 || parsed.cta.length > 400) {
    return "AI response exceeded expected length.";
  }
  return null;
}

function normalize(parsed, { provider, model, topic }) {
  const hashtags = Array.isArray(parsed.hashtags)
    ? parsed.hashtags.filter((h) => typeof h === "string")
    : [];

  return {
    platform: "linkedin",
    contentType: "topic",
    topic,
    tone: parsed.tone || "",
    hook: String(parsed.hook).trim(),
    body: String(parsed.body).trim(),
    cta: String(parsed.cta).trim(),
    hashtags,
    source_url: null,
    source_name: null,
    image_prompt: null,
    // Server-side/log metadata only — controllers must never send this to
    // an anonymous demo caller and should strip it before responding.
    _meta: { provider, model },
  };
}

function validateTopic(topic) {
  const trimmed = String(topic || "").trim();
  if (!trimmed) throw new ValidationError("A topic/prompt is required.");
  if (trimmed.length > 500) throw new ValidationError("Prompt is too long. Please keep it under 500 characters.");
  return trimmed;
}

/**
 * Main gateway entrypoint: one structured LinkedIn post for one topic.
 * Used by the public demo, the authenticated manual-prompt flow, and can
 * be reused anywhere else a single on-demand post is needed.
 */
async function generatePost({ topic }) {
  const trimmedTopic = validateTopic(topic);
  const promptText = buildStructuredPostPrompt(trimmedTopic);

  const chain = buildCredentialChain();
  if (!chain.length) {
    throw new ProviderUnavailableError("No AI provider is configured.");
  }

  let lastError = null;

  for (const credential of chain) {
    if (!providerState.isHealthy(credential.id)) continue;

    try {
      const rawText =
        credential.provider === "gemini"
          ? await gemini.callGemini({ apiKey: credential.apiKey, model: credential.model, promptText })
          : await groq.callGroq({ apiKey: credential.apiKey, model: credential.model, promptText });

      const parsed = extractJsonObject(rawText);
      const validationError = validateStructuredPost(parsed);
      if (validationError) {
        // Malformed structured output is treated like a transient failure —
        // worth trying the next credential, but with only a short cooldown
        // since it's not necessarily a quota/health problem.
        providerState.markCooldown(credential.id, { cooldownMs: SHORT_COOLDOWN_MS, error: validationError });
        lastError = new Error(validationError);
        continue;
      }

      providerState.markHealthy(credential.id);
      return normalize(parsed, { provider: credential.provider, model: credential.model, topic: trimmedTopic });
    } catch (err) {
      const { cooldownMs } = classifyProviderError(err);
      if (cooldownMs) providerState.markCooldown(credential.id, { cooldownMs, error: err.message });
      logger.error(`AI Gateway: "${credential.id}" (${credential.provider}) failed — ${err.message}`);
      lastError = err;
      // always continue to the next credential in the chain — never retry
      // the same credential immediately.
    }
  }

  logger.error(
    "AI Gateway: all configured providers unavailable.",
    lastError ? lastError.message : "(no credential was healthy enough to attempt)"
  );
  throw new ProviderUnavailableError("AI is temporarily unavailable. Please try again shortly.");
}

/**
 * Search-grounded generation for the automated news pipeline
 * (aiQueue.service.js). This is deliberately Gemini-only: Google Search
 * grounding (`tools: [{ google_search: {} }]`) is a Gemini-specific
 * capability with no Groq equivalent, so falling back to Groq here would
 * mean silently fabricating "news" instead of citing real search results
 * — worse than failing the cycle. Key 1 -> Key 2 cooldown-aware fallback
 * still applies; there is simply no third (Groq) hop for this call.
 */
async function generateWithGeminiSearch({ promptText, timeoutMs = 180000 }) {
  const chain = [
    GEMINI_KEY_1 && { id: "gemini_key_1", apiKey: GEMINI_KEY_1, model: GEMINI_MODEL },
    GEMINI_KEY_2 && { id: "gemini_key_2", apiKey: GEMINI_KEY_2, model: GEMINI_MODEL },
  ].filter(Boolean);

  if (!chain.length) throw new ProviderUnavailableError("Gemini is not configured.");

  let lastError = null;
  for (const credential of chain) {
    if (!providerState.isHealthy(credential.id)) continue;
    try {
      const rawText = await gemini.callGemini({
        apiKey: credential.apiKey,
        model: credential.model,
        promptText,
        tools: [{ google_search: {} }],
        timeoutMs,
      });
      providerState.markHealthy(credential.id);
      return rawText;
    } catch (err) {
      const { cooldownMs } = classifyProviderError(err);
      if (cooldownMs) providerState.markCooldown(credential.id, { cooldownMs, error: err.message });
      lastError = err;
    }
  }

  throw lastError || new ProviderUnavailableError("Gemini is temporarily unavailable.");
}

/** True if at least one Gemini credential is currently healthy (not cooling down). */
function isGeminiSearchAvailable() {
  const ids = [GEMINI_KEY_1 && "gemini_key_1", GEMINI_KEY_2 && "gemini_key_2"].filter(Boolean);
  if (!ids.length) return false;
  return ids.some((id) => providerState.isHealthy(id));
}

module.exports = {
  generatePost,
  generateWithGeminiSearch,
  isGeminiSearchAvailable,
  ValidationError,
  ProviderUnavailableError,
  // exposed for server-side diagnostics only (e.g. a future internal/admin
  // route) — never wire this into a client-facing response.
  getProviderSnapshot: providerState.snapshot,
};
