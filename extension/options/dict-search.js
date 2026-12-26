// Dictionary search, lookup history and favorites for the options page.
(function () {
  let currentTab = "results";
  let favorites = new Set();
  let debounceTimer = null;
  let searchToken = 0;
  let renderToken = 0;
  let lastSearch = { term: null, results: null, error: false };
  let els = {};

  function sendMessage(message) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(message, (response) => {
          if (chrome.runtime.lastError) {
            resolve({
              ok: false,
              error: chrome.runtime.lastError.message || "Lỗi kết nối",
            });
            return;
          }
          resolve(response || { ok: false, error: "Không có phản hồi" });
        });
      } catch (err) {
        resolve({
          ok: false,
          error: err && err.message ? err.message : String(err),
        });
      }
    });
  }

  function normalizeHsk(level) {
    if (level === null || typeof level === "undefined") return "";
    const raw = String(level).trim();
    if (!raw) return "";
    if (raw === "7" || raw === "8" || raw === "9") return "7-9";
    return raw;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === "string") node.textContent = text;
    return node;
  }

  async function getWordDetails(words) {
    if (!words || !words.length) return {};
    const response = await sendMessage({
      action: "getWordDetails",
      words,
    });
    if (response && response.ok && response.words) return response.words;
    return {};
  }

  async function loadFavorites() {
    const data = await chrome.storage.local.get({ favoriteWords: [] });
    favorites = new Set(
      Array.isArray(data.favoriteWords)
        ? data.favoriteWords.filter((w) => typeof w === "string")
        : [],
    );
  }

  async function loadHistory() {
    const data = await chrome.storage.local.get({ searchHistory: [] });
    return Array.isArray(data.searchHistory)
      ? data.searchHistory.filter((w) => typeof w === "string")
      : [];
  }

  function setMessage(message) {
    if (!els.results) return;
    els.results.replaceChildren(el("p", "dict-empty", message));
  }

  function updateFavButton(btn, word) {
    const active = favorites.has(word);
    btn.classList.toggle("active", active);
    btn.textContent = active ? "★" : "☆";
    btn.setAttribute("aria-pressed", active ? "true" : "false");
    btn.setAttribute(
      "aria-label",
      active
        ? `Bỏ "${word}" khỏi yêu thích`
        : `Thêm "${word}" vào yêu thích`,
    );
    btn.title = active ? "Bỏ khỏi yêu thích" : "Thêm vào yêu thích";
  }

  function syncFavoriteButtons(word) {
    if (!els.results) return;
    els.results.querySelectorAll(".dict-fav-btn").forEach((btn) => {
      if (!word || btn.dataset.word === word) updateFavButton(btn, btn.dataset.word);
    });
  }

  function toggleFavorite(word, btn) {
    if (!word) return;
    if (favorites.has(word)) {
      favorites.delete(word);
      if (btn) updateFavButton(btn, word);
      if (typeof showToast === "function") showToast("Đã bỏ khỏi yêu thích");
      if (currentTab === "favorites") {
        const card = btn && btn.closest(".dict-word-card");
        if (card) card.remove();
        if (els.results && !els.results.querySelector(".dict-word-card")) {
          setMessage("Chưa có từ yêu thích nào. Nhấn ☆ trên một kết quả để lưu.");
        }
      }
    } else {
      favorites.add(word);
      if (btn) updateFavButton(btn, word);
      if (typeof showToast === "function") showToast("Đã thêm vào yêu thích");
    }
    chrome.storage.local.set({ favoriteWords: Array.from(favorites) });
  }

  function buildCard(item) {
    const card = el("article", "dict-word-card");
    const head = el("div", "dict-word-head");
    const main = el("div", "dict-word-main");
    main.appendChild(el("div", "dict-word", item.word));
    head.appendChild(main);

    const favBtn = el("button", "dict-fav-btn");
    favBtn.type = "button";
    favBtn.dataset.word = item.word;
    updateFavButton(favBtn, item.word);
    favBtn.addEventListener("click", () => toggleFavorite(item.word, favBtn));
    head.appendChild(favBtn);
    card.appendChild(head);

    const defsEl = el("div", "dict-defs");
    const defs = Array.isArray(item.defs) ? item.defs : [];
    if (!defs.length) {
      defsEl.appendChild(el("div", "dict-def", "Không có định nghĩa."));
    }
    defs.forEach((def) => {
      if (!Array.isArray(def)) return;
      const [pinyin, pos, meaningVi, meaningEn, rawHsk] = def;
      const hsk = normalizeHsk(rawHsk);
      const defEl = el("div", "dict-def");
      const meta = el("div", "dict-def-meta");
      if (pinyin) meta.appendChild(el("span", "dict-def-pinyin", String(pinyin)));
      if (pos) meta.appendChild(el("span", "dict-pos", String(pos)));
      if (hsk) meta.appendChild(el("span", "dict-hsk", `HSK ${hsk}`));
      if (meta.childElementCount) defEl.appendChild(meta);

      if (meaningVi) {
        const row = el("div", "dict-meaning-row");
        row.appendChild(el("span", "dict-lang", "vi"));
        row.appendChild(el("span", "dict-meaning-text", String(meaningVi)));
        defEl.appendChild(row);
      }
      if (meaningEn) {
        const row = el("div", "dict-meaning-row");
        row.appendChild(el("span", "dict-lang", "en"));
        row.appendChild(el("span", "dict-meaning-text", String(meaningEn)));
        defEl.appendChild(row);
      }
      defsEl.appendChild(defEl);
    });
    card.appendChild(defsEl);
    return card;
  }

  function renderCards(items) {
    if (!els.results) return;
    const fragment = document.createDocumentFragment();
    items.forEach((item) => fragment.appendChild(buildCard(item)));
    els.results.replaceChildren(fragment);
  }

  async function runSearch(rawTerm) {
    const term = (rawTerm || "").trim();
    const token = ++searchToken;
    if (!term) {
      lastSearch = { term: "", results: [], error: false };
      if (currentTab === "results") {
        setMessage("Nhập chữ Hán hoặc pinyin để bắt đầu tra cứu.");
      }
      return;
    }

    if (currentTab === "results") setMessage("Đang tìm...");
    const response = await sendMessage({ action: "searchDictionary", query: term });
    if (token !== searchToken) return;

    if (!response || !response.ok) {
      lastSearch = { term, results: [], error: true };
      if (currentTab === "results") {
        setMessage("Không thể tìm kiếm lúc này. Vui lòng thử lại.");
      }
      return;
    }

    lastSearch = {
      term,
      results: Array.isArray(response.results) ? response.results : [],
      error: false,
    };
    if (currentTab === "results") renderSearchResults();
  }

  function renderSearchResults() {
    const term = (els.input?.value || "").trim();
    if (!term) {
      setMessage("Nhập chữ Hán hoặc pinyin để bắt đầu tra cứu.");
      return;
    }
    if (lastSearch.term !== term) {
      runSearch(term);
      return;
    }
    if (lastSearch.error) {
      setMessage("Không thể tìm kiếm lúc này. Vui lòng thử lại.");
      return;
    }
    if (!lastSearch.results.length) {
      setMessage(`Không tìm thấy kết quả cho "${term}".`);
      return;
    }
    renderCards(
      lastSearch.results.map((result) => ({
        word: result.word,
        defs: result.defs,
      })),
    );
  }

  async function renderWordList(tab) {
    const token = ++renderToken;
    if (!els.results) return;
    const words = tab === "history" ? await loadHistory() : Array.from(favorites);
    if (token !== renderToken || currentTab !== tab) return;

    if (!words.length) {
      setMessage(
        tab === "history"
          ? "Chưa có lịch sử tra từ. Hãy di chuột qua chữ Hán trên trang web để bắt đầu."
          : "Chưa có từ yêu thích nào. Nhấn ☆ trên một kết quả để lưu.",
      );
      return;
    }

    setMessage("Đang tải...");
    const definitions = await getWordDetails(words);
    if (token !== renderToken || currentTab !== tab) return;

    renderCards(words.map((word) => ({ word, defs: definitions[word] || [] })));
  }

  function renderActiveTab() {
    if (currentTab === "history") return renderWordList("history");
    if (currentTab === "favorites") return renderWordList("favorites");
    renderSearchResults();
  }

  function updateTabUI() {
    document.querySelectorAll(".dict-tab").forEach((tab) => {
      const selected = tab.getAttribute("data-dict-tab") === currentTab;
      tab.classList.toggle("selected", selected);
      tab.setAttribute("aria-selected", selected ? "true" : "false");
    });
  }

  function activateTab(tab, shouldRender = true) {
    currentTab = tab;
    updateTabUI();
    if (shouldRender) renderActiveTab();
  }

  function initDictSearch() {
    els.input = document.getElementById("dictSearchInput");
    els.clear = document.getElementById("dictSearchClear");
    els.results = document.getElementById("dictResults");
    if (!els.input || !els.results) return;

    syncFavoriteButtons();

    els.input.addEventListener("input", () => {
      const value = els.input.value;
      if (els.clear) els.clear.hidden = value.length === 0;
      if (currentTab !== "results") activateTab("results", false);
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => runSearch(value), 220);
    });

    els.input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        if (debounceTimer) clearTimeout(debounceTimer);
        runSearch(els.input.value);
      } else if (e.key === "Escape") {
        e.preventDefault();
        els.input.value = "";
        if (els.clear) els.clear.hidden = true;
        if (debounceTimer) clearTimeout(debounceTimer);
        runSearch("");
        els.input.focus();
      }
    });

    if (els.clear) {
      els.clear.addEventListener("click", () => {
        els.input.value = "";
        els.clear.hidden = true;
        if (debounceTimer) clearTimeout(debounceTimer);
        runSearch("");
        els.input.focus();
      });
    }

    document.querySelectorAll(".dict-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        const tabName = tab.getAttribute("data-dict-tab");
        if (tabName) activateTab(tabName);
      });
    });

    loadFavorites().then(() => {
      syncFavoriteButtons();
      if (currentTab === "favorites") renderActiveTab();
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      if (changes.favoriteWords) {
        const raw = Array.isArray(changes.favoriteWords.newValue)
          ? changes.favoriteWords.newValue
          : [];
        const incoming = new Set(raw);
        const same =
          incoming.size === favorites.size &&
          [...incoming].every((word) => favorites.has(word));
        if (!same) {
          favorites = incoming;
          syncFavoriteButtons();
          if (currentTab === "favorites") renderActiveTab();
        }
      }
      if (changes.searchHistory && currentTab === "history") {
        renderActiveTab();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDictSearch);
  } else {
    initDictSearch();
  }
})();
