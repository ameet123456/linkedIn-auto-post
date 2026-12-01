const axios = require("axios");

const GEMINI_ENDPOINT = (model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

/** Extracts Gemini's own RetryInfo.retryDelay (e.g. "31s") when a 429 includes one. */
function extractRetryDelayMs(err) {
  const details = err?.response?.data?.error?.details;
  if (Array.isArray(details)) {
    const retryInfo = details.find((d) => d["@type"]?.includes("RetryInfo"));
    const raw = retryInfo?.retryDelay;
    const seconds = raw ? parseFloat(raw) : NaN;
    if (!Number.isNaN(seconds) && seconds > 0) return seconds * 1000;
  }
  return null;
}

/**
 * Calls Gemini generateContent with a single user-role prompt.
 * `tools` lets the news/search pipeline pass [{ google_search: {} }];
 * the demo/manual single-post path calls this with no tools.
 * Returns the raw text output — parsing/validation happens in the gateway,
 * not here, so this adapter stays a thin transport layer.
 */
async function callGemini({ apiKey, model, promptText, tools, timeoutMs = 60000, temperature = 0.9 }) {
  if (!apiKey) {
    const err = new Error("Gemini credential not configured");
    err.code = "NO_CREDENTIAL";
    throw err;
  }

  try {
    const response = await axios.post(
      GEMINI_ENDPOINT(model),
      {
        contents: [{ role: "user", parts: [{ text: promptText }] }],
        ...(tools ? { tools } : {}),
        generationConfig: { temperature, topP: 0.95 },
      },
      { params: { key: apiKey }, timeout: timeoutMs }
    );

    const parts = response.data?.candidates?.[0]?.content?.parts || [];
    return parts.map((p) => p.text || "").join("\n");
  } catch (err) {
    // Never let raw provider errors escape this adapter with the key attached —
    // axios error objects can include the request config (with the API key in
    // `params`), so we strip that before rethrowing a classified error.
    const status = err.response?.status;
    const retryDelayMs = status === 429 ? extractRetryDelayMs(err) : null;
    const classified = new Error(err.response?.data?.error?.message || err.message || "Gemini request failed");
    classified.provider = "gemini";
    classified.status = status || null;
    classified.isTimeout = err.code === "ECONNABORTED" || err.code === "ETIMEDOUT";
    classified.isNetwork = !err.response && !classified.isTimeout;
    classified.retryDelayMs = retryDelayMs;
    throw classified;
  }
}

module.exports = { callGemini };
