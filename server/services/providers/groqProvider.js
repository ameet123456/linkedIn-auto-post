const axios = require("axios");

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

/**
 * Calls Groq's OpenAI-compatible chat completions endpoint with a single
 * user-role prompt and asks for a JSON object response. Thin transport
 * layer only — parsing/validation of the structured post happens in the
 * gateway so both providers are normalized in one place.
 */
async function callGroq({ apiKey, model, promptText, timeoutMs = 30000, temperature = 0.9 }) {
  if (!apiKey) {
    const err = new Error("Groq credential not configured");
    err.code = "NO_CREDENTIAL";
    throw err;
  }

  try {
    const response = await axios.post(
      GROQ_ENDPOINT,
      {
  model,
  messages: [{ role: "user", content: promptText }],
  temperature,
  frequency_penalty: 0.4,
  presence_penalty: 0.3,
  response_format: { type: "json_object" },
},
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        timeout: timeoutMs,
      }
    );

    return response.data?.choices?.[0]?.message?.content || "";
  } catch (err) {
    const status = err.response?.status;
    // Groq surfaces rate-limit retry hints via a Retry-After header (seconds).
    const retryAfterHeader = err.response?.headers?.["retry-after"];
    const retryDelayMs =
      status === 429 && retryAfterHeader && !Number.isNaN(Number(retryAfterHeader))
        ? Number(retryAfterHeader) * 1000
        : null;

    const classified = new Error(err.response?.data?.error?.message || err.message || "Groq request failed");
    classified.provider = "groq";
    classified.status = status || null;
    classified.isTimeout = err.code === "ECONNABORTED" || err.code === "ETIMEDOUT";
    classified.isNetwork = !err.response && !classified.isTimeout;
    classified.retryDelayMs = retryDelayMs;
    throw classified;
  }
}

module.exports = { callGroq };
