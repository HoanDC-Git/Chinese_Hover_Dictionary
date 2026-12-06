window.VZ = window.VZ || {};
window.VZ.services = window.VZ.services || {};

window.VZ.services.translator = (function() {
  const REQUEST_TIMEOUT_MS = 6000;
  const RETRY_DELAYS_MS = [250, 500];

  // Google sometimes rate-limits one client while another still works. The
  // dict-chrome-ex client returns pronunciation data and is CORS-friendly;
  // clients5 is translation-only and used when the main endpoint is limited.
  const ENDPOINTS = [
    {
      name: "dict-chrome-ex",
      url: (text, targetLang) =>
        `https://translate.googleapis.com/translate_a/single?client=dict-chrome-ex&sl=zh-CN&tl=${targetLang}&dt=t&dt=rm&q=${encodeURIComponent(text)}`,
    },
    {
      name: "clients5",
      url: (text, targetLang) =>
        `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=zh-CN&tl=${targetLang}&q=${encodeURIComponent(text)}`,
    },
    {
      name: "at",
      url: (text, targetLang) =>
        `https://translate.googleapis.com/translate_a/single?client=at&sl=zh-CN&tl=${targetLang}&dt=t&dt=rm&q=${encodeURIComponent(text)}`,
    },
  ];

  function parseSingleResponse(json) {
    if (!json || !Array.isArray(json[0])) {
      throw new Error("Invalid Google Translate response.");
    }

    const translation = json[0]
      .map((item) => (Array.isArray(item) ? item[0] : null))
      .filter((item) => typeof item === "string")
      .join("");

    if (!translation.trim()) {
      throw new Error("Google Translate returned an empty translation.");
    }

    const pinyinItem = json[0].find(
      (item) => Array.isArray(item) && item[0] === null && typeof item[3] === "string",
    );

    return { translation, pinyin: pinyinItem ? pinyinItem[3] : "" };
  }

  function parseClients5Response(json) {
    if (
      !Array.isArray(json) ||
      !json.length ||
      !json.every((item) => typeof item === "string")
    ) {
      throw new Error("Invalid Google Translate fallback response.");
    }

    const translation = json.join(" ").trim();
    if (!translation) {
      throw new Error("Google Translate returned an empty translation.");
    }

    return { translation, pinyin: "" };
  }

  async function requestTranslation(text, targetLang, endpoint) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(endpoint.url(text, targetLang), {
        cache: "no-store",
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Translate request failed with HTTP ${response.status}.`);
      }

      const raw = await response.text();
      let json;
      try {
        json = JSON.parse(raw);
      } catch {
        throw new Error("Translate service returned a non-JSON response.");
      }

      return endpoint.name === "clients5"
        ? parseClients5Response(json)
        : parseSingleResponse(json);
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Fetch translation from Google Translate API with automatic fallback.
   * @param {string} text - Chinese text to translate
   * @param {string} targetLang - Target language code (vi, en)
   * @returns {Promise<{translation: string, pinyin: string}>}
   */
  async function translateSentence(text, targetLang = "vi") {
    let lastError = null;

    for (let attempt = 0; attempt < ENDPOINTS.length; attempt++) {
      const endpoint = ENDPOINTS[attempt];

      try {
        return await requestTranslation(text, targetLang, endpoint);
      } catch (err) {
        lastError = err;
        console.warn(
          `Translation attempt ${attempt + 1} (${endpoint.name}) failed:`,
          err && err.message ? err.message : err,
        );

        const delay = RETRY_DELAYS_MS[attempt];
        if (delay) {
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    console.error("Google Translate API error:", lastError);
    throw lastError || new Error("Translation service is unavailable.");
  }

  return { translateSentence };
})();
