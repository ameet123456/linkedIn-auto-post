/**
 * Turns a structured post { hook, body, cta, hashtags, ... } into the final
 * flat string that actually gets stored on Post.content and published.
 * This is the one seam where platform-specific rendering rules live —
 * today only LinkedIn exists, but a future platform (e.g. X, with its own
 * length/format rules) would add a sibling render function here instead of
 * every caller re-implementing string assembly.
 *
 * Also does the light defensive cleanup the old ad-hoc buildContent() used
 * to do (strip any stray hashtags/URLs the model slipped into the prose),
 * since the prompt asks Gemini not to include them but doesn't guarantee it.
 *
 * Per item 56 (already decided elsewhere in the product), this does NOT
 * auto-append a "Read more: <url>" line — source_url stays internal
 * metadata on the Post record, not part of the published text, unless a
 * user explicitly adds it themselves while editing.
 */
function stripStrayHashtagsAndUrls(text) {
  return String(text || "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/(?:^|\s)#\w+/g, (m) => (m.startsWith(" ") ? " " : ""))
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function renderLinkedInPost({ hook, body, cta, hashtags }) {
  const parts = [hook, body, cta]
    .map(stripStrayHashtagsAndUrls)
    .filter(Boolean);

  const cleanHashtags = Array.isArray(hashtags)
    ? [...new Set(hashtags.filter(Boolean).map((h) => String(h).replace(/^#/, "").trim()).filter(Boolean))]
        .slice(0, 6)
        .map((h) => `#${h}`)
    : [];

  if (cleanHashtags.length) parts.push(cleanHashtags.join(" "));

  return parts.join("\n\n").trim();
}

/** Dispatches to the right renderer for a structured post's platform. */
function renderPost(structuredPost) {
  switch (structuredPost.platform) {
    case "linkedin":
    default:
      return renderLinkedInPost(structuredPost);
  }
}

module.exports = { renderLinkedInPost, renderPost };
