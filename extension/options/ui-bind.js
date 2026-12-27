// Show status toast notification
let toastTimer = null;
function showToast(message, isError = false) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message || "Đã lưu cài đặt!";
  toast.classList.toggle("toast-error", !!isError);
  toast.classList.add("visible");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("visible");
  }, isError ? 3000 : 1600);
}

const KEY_LABELS = {
  keyUp: "Di chuyển lên",
  keyDown: "Di chuyển xuống",
  keyLeft: "Di chuyển sang trái",
  keyRight: "Di chuyển sang phải",
  keyCopy: "Sao chép chữ Hán",
  keySpeak1: "Thẻ 1",
  keySpeak2: "Thẻ 2",
  keySpeak3: "Thẻ 3",
  keySpeak4: "Thẻ 4",
  keyToggleActive: "Bật / tắt tiện ích",
};

function updateGuideKeys(data) {
  document.querySelectorAll("[data-guide-key]").forEach((kbd) => {
    const keyName = kbd.getAttribute("data-guide-key");
    const value =
      (data && data[keyName]) || DEFAULT_SETTINGS[keyName] || "";
    if (value) kbd.textContent = formatKeyDisplay(value);
  });
}

// Format the modifier key display text
function formatModifierDisplay(val) {
  if (isMac) {
    const macMap = {
      shift: "SHIFT ⇧",
      alt: "OPTION ⌥",
      control: "CONTROL ⌃",
      meta: "CMD ⌘",
    };
    return macMap[val] || val.toUpperCase();
  }
  const map = {
    shift: "SHIFT",
    alt: "ALT",
    control: "CTRL",
    meta: "WIN",
  };
  return map[val] || val.toUpperCase();
}
// Function to update disabled/dimmed states of key rows
function updateUIRowsState() {
  const nudgeEnabled =
    document.getElementById("enableNudge")?.checked !== false;
  const quickEnabled =
    document.getElementById("enableQuickActions")?.checked !== false;

  // Nudge keys: keyUp, keyDown, keyLeft, keyRight
  ["keyUp", "keyDown", "keyLeft", "keyRight"].forEach((id) => {
    const input = document.getElementById(id);
    if (input) {
      input.disabled = !nudgeEnabled;
      const row = input.closest(".key-row");
      if (row) {
        if (nudgeEnabled) {
          row.classList.remove("disabled");
        } else {
          row.classList.add("disabled");
        }
      }
    }
  });

  // Quick action keys: keyCopy, keySpeak1..4
  ["keyCopy", "keySpeak1", "keySpeak2", "keySpeak3", "keySpeak4"].forEach(
    (id) => {
      const input = document.getElementById(id);
      if (input) {
        input.disabled = !quickEnabled;
        const row = input.closest(".key-row");
        if (row) {
          if (quickEnabled) {
            row.classList.remove("disabled");
          } else {
            row.classList.add("disabled");
          }
        }
      }
    },
  );
}

// Format the key string to display neatly in uppercase
function formatKeyDisplay(keyStr) {
  if (keyStr.startsWith("arrow")) {
    return keyStr.replace("arrow", "↓ ").toUpperCase();
  }
  return keyStr.toUpperCase();
}

function updateTtsRateLabel() {
  const input = document.getElementById("ttsRate");
  const output = document.getElementById("ttsRateValue");
  if (!input || !output) return;
  const value = normalizeTtsRate(input.value);
  output.textContent = formatTtsRate(value);

  const decrease = document.getElementById("ttsRateDecrease");
  const increase = document.getElementById("ttsRateIncrease");
  if (decrease) decrease.disabled = value <= 0.5;
  if (increase) increase.disabled = value >= 2;

  document.querySelectorAll(".rate-preset").forEach((btn) => {
    const preset = parseFloat(btn.getAttribute("data-rate"));
    const active = Math.abs(value - preset) < 0.001;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

// ---------- Preview controls (TTS sample & stroke animation) ----------

const TTS_PREVIEW_TEXT = "你好，我是越南人";
const STROKE_PREVIEW_CHAR = "学";

let ttsPreviewActive = false;
let ttsPreviewToken = 0;

let strokePreviewWriter = null;
let strokePreviewData = null;
let strokePreviewLoading = false;
let strokePreviewLoadFailed = false;
let strokePreviewRenderedSpeed = null;
let strokePreviewRenderedSize = null;

function setTtsPreviewUI(active, statusText = "") {
  const button = document.getElementById("ttsPreviewBtn");
  const status = document.getElementById("ttsPreviewStatus");
  if (button) {
    button.classList.toggle("playing", active);
    button.setAttribute(
      "aria-label",
      active
        ? "Dừng phát âm thanh mẫu"
        : "Nghe thử giọng và tốc độ hiện tại",
    );
  }
  if (status) status.textContent = statusText;
}

function resetTtsPreview() {
  const wasActive = ttsPreviewActive;
  ttsPreviewToken++;
  ttsPreviewActive = false;
  if (wasActive) {
    try {
      chrome.runtime.sendMessage({ action: "stop_audio" }, () => {
        void chrome.runtime.lastError;
      });
    } catch (err) {
      /* ignore */
    }
  }
  setTtsPreviewUI(false);
}

async function handleTtsPreviewClick() {
  const button = document.getElementById("ttsPreviewBtn");
  if (!button) return;

  if (ttsPreviewActive) {
    resetTtsPreview();
    return;
  }

  const token = ++ttsPreviewToken;
  ttsPreviewActive = true;
  setTtsPreviewUI(true, "Đang phát…");

  const voiceSelect = document.getElementById("ttsVoice");
  const rateInput = document.getElementById("ttsRate");
  const settings = {};
  if (voiceSelect) settings.ttsVoice = voiceSelect.value;
  if (rateInput) settings.ttsRate = String(normalizeTtsRate(rateInput.value));
  try {
    if (Object.keys(settings).length) {
      await chrome.storage.local.set(settings);
    }
  } catch (err) {
    /* ignore; background still uses the last saved settings */
  }
  if (token !== ttsPreviewToken || !ttsPreviewActive) return;

  const finish = (errorMessage) => {
    if (token !== ttsPreviewToken) return;
    ttsPreviewActive = false;
    setTtsPreviewUI(false, errorMessage || "");
    if (errorMessage) showToast(errorMessage, true);
  };

  try {
    chrome.runtime.sendMessage(
      { action: "speak", text: TTS_PREVIEW_TEXT },
      (response) => {
        const runtimeError = chrome.runtime.lastError;
        if (runtimeError || !response || response.error) {
          finish("Không phát được âm thanh. Hãy thử lại.");
        } else {
          finish();
        }
      },
    );
  } catch (err) {
    finish("Không phát được âm thanh. Hãy thử lại.");
  }
}

function prefersReducedMotion() {
  return !!(
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function getStrokePreviewSpeed() {
  const select = document.getElementById("strokeSpeed");
  const value = select ? parseFloat(select.value) : 1;
  return Number.isFinite(value) && value > 0 ? value : 1;
}

function formatStrokeSpeed(value) {
  return `x${Number(value).toFixed(1)}`;
}

function getStrokePreviewSizeInfo() {
  const select = document.getElementById("fontSize");
  const size = select ? select.value : "medium";
  if (size === "small") return { className: "small", px: 100 };
  if (size === "large") return { className: "large", px: 144 };
  return { className: "medium", px: 120 };
}

function getStrokePreviewColors() {
  const styles = getComputedStyle(document.documentElement);
  const stroke =
    styles.getPropertyValue("--zh-stroke-color").trim() || "#0f172a";
  const outline =
    styles.getPropertyValue("--zh-stroke-outline").trim() || "#cbd5e1";
  return { stroke, outline };
}

function updateStrokePreviewMeta(speed = getStrokePreviewSpeed()) {
  const target = document.getElementById("strokePreviewTarget");
  if (target) {
    target.setAttribute(
      "aria-label",
      `Hoạt ảnh mẫu chữ 学, tốc độ ${formatStrokeSpeed(speed)}`,
    );
  }
}

function updateStrokePreviewPopup(
  sizeClass = getStrokePreviewSizeInfo().className,
) {
  const popup = document.getElementById("strokePreviewPopup");
  if (!popup) return;
  popup.className = `zh-stroke-popup zh-preview-stroke zh-theme-${currentThemeId} zh-size-${sizeClass} zh-visible`;
  if (window.VZ && window.VZ.theme) {
    window.VZ.theme.applyToElement(popup, currentThemeId);
  }
}

function setStrokePreviewMessage(message, isError = false) {
  const target = document.getElementById("strokePreviewTarget");
  if (!target) return;
  target.innerHTML = "";
  const span = document.createElement("span");
  span.className = `stroke-preview-message${isError ? " error" : ""}`;
  span.textContent = message;
  target.appendChild(span);
}

function loadStrokePreviewData() {
  if (strokePreviewLoading || strokePreviewData) return;
  strokePreviewLoading = true;
  strokePreviewLoadFailed = false;
  setStrokePreviewMessage("Đang tải nét…");

  const loader =
    window.HanziWriter &&
    typeof window.HanziWriter.loadCharacterData === "function"
      ? window.HanziWriter.loadCharacterData(STROKE_PREVIEW_CHAR)
      : Promise.reject(new Error("HanziWriter unavailable"));

  loader
    .then((data) => {
      strokePreviewLoading = false;
      strokePreviewData = data;
      strokePreviewLoadFailed = false;
      strokePreviewRenderedSpeed = null;
      strokePreviewRenderedSize = null;
      renderStrokePreview();
    })
    .catch(() => {
      strokePreviewLoading = false;
      strokePreviewLoadFailed = true;
      strokePreviewRenderedSpeed = null;
      strokePreviewRenderedSize = null;
      setStrokePreviewMessage("Không tải được nét mẫu", true);
    });
}

function renderStrokePreview() {
  const target = document.getElementById("strokePreviewTarget");
  if (!target || !window.HanziWriter || !strokePreviewData) return;

  const speed = getStrokePreviewSpeed();
  const sizeInfo = getStrokePreviewSizeInfo();
  const reducedMotion = prefersReducedMotion();
  const colors = getStrokePreviewColors();
  updateStrokePreviewMeta(speed);
  updateStrokePreviewPopup(sizeInfo.className);

  if (
    strokePreviewWriter &&
    typeof strokePreviewWriter.pauseAnimation === "function"
  ) {
    try {
      strokePreviewWriter.pauseAnimation().catch(() => {});
    } catch (err) {
      /* ignore */
    }
  }

  target.innerHTML = "";
  strokePreviewRenderedSpeed = speed;
  strokePreviewRenderedSize = sizeInfo.px;

  try {
    strokePreviewWriter = window.HanziWriter.create(target, STROKE_PREVIEW_CHAR, {
      width: sizeInfo.px,
      height: sizeInfo.px,
      padding: 5,
      strokeColor: colors.stroke,
      radicalColor: colors.stroke,
      outlineColor: colors.outline,
      strokeAnimationSpeed: speed,
      delayBetweenStrokes: 150,
      delayBetweenLoops: 500,
      showOutline: true,
      charDataLoader: () => strokePreviewData,
    });

    if (!reducedMotion) {
      strokePreviewWriter.loopCharacterAnimation();
    }
  } catch (err) {
    strokePreviewLoadFailed = true;
    setStrokePreviewMessage("Không tải được nét mẫu", true);
  }
}

function syncStrokePreview() {
  const popup = document.getElementById("strokePreviewPopup");
  const target = document.getElementById("strokePreviewTarget");
  if (!popup || !target) return;
  const speed = getStrokePreviewSpeed();
  const sizeInfo = getStrokePreviewSizeInfo();
  updateStrokePreviewMeta(speed);
  updateStrokePreviewPopup(sizeInfo.className);

  if (!strokePreviewData) {
    if (!strokePreviewLoading && !strokePreviewLoadFailed) {
      loadStrokePreviewData();
    }
    return;
  }

  if (
    !strokePreviewWriter ||
    strokePreviewRenderedSpeed !== speed ||
    strokePreviewRenderedSize !== sizeInfo.px
  ) {
    renderStrokePreview();
  }
}

function applyStrokePreviewTheme() {
  updateStrokePreviewPopup();
  if (!strokePreviewWriter || !strokePreviewData) return;
  const colors = getStrokePreviewColors();
  try {
    strokePreviewWriter.updateColor("strokeColor", colors.stroke, {
      duration: 0,
    });
    strokePreviewWriter.updateColor("radicalColor", colors.stroke, {
      duration: 0,
    });
    strokePreviewWriter.updateColor("outlineColor", colors.outline, {
      duration: 0,
    });
  } catch (err) {
    /* ignore */
  }
}

function initPreviewControls() {
  const ttsButton = document.getElementById("ttsPreviewBtn");
  if (ttsButton && !ttsButton.dataset.previewBound) {
    ttsButton.dataset.previewBound = "true";
    ttsButton.addEventListener("click", handleTtsPreviewClick);
  }

  const motionQuery =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  if (motionQuery && typeof motionQuery.addEventListener === "function") {
    motionQuery.addEventListener("change", () => {
      if (strokePreviewData) renderStrokePreview();
    });
  }

  syncStrokePreview();
}

// Bind events on elements
function bindEvents() {
  // Bind Enable Nudge switch change
  const nudgeCheckbox = document.getElementById("enableNudge");
  if (nudgeCheckbox) {
    nudgeCheckbox.addEventListener("change", async () => {
      await chrome.storage.local.set({ enableNudge: nudgeCheckbox.checked });
      updateUIRowsState();
      showToast();
    });
  }

  // Bind Enable Quick Actions switch change
  const quickCheckbox = document.getElementById("enableQuickActions");
  if (quickCheckbox) {
    quickCheckbox.addEventListener("change", async () => {
      await chrome.storage.local.set({
        enableQuickActions: quickCheckbox.checked,
      });
      updateUIRowsState();
      showToast();
    });
  }

  // Bind Selection Translate switch change
  const selectionCheckbox = document.getElementById("enableSelectionTranslate");
  if (selectionCheckbox) {
    selectionCheckbox.addEventListener("change", async () => {
      await chrome.storage.local.set({
        enableSelectionTranslate: selectionCheckbox.checked,
      });
      showToast();
    });
  }

  // Bind speech rate slider, stepper buttons and presets
  const rateInput = document.getElementById("ttsRate");
  if (rateInput) {
    const setRate = (value) => {
      rateInput.value = String(normalizeTtsRate(value));
      updateTtsRateLabel();
    };
    const saveRate = async () => {
      const value = normalizeTtsRate(rateInput.value);
      rateInput.value = String(value);
      updateTtsRateLabel();
      await chrome.storage.local.set({ ttsRate: String(value) });
      resetTtsPreview();
      showToast();
    };
    rateInput.addEventListener("input", updateTtsRateLabel);
    rateInput.addEventListener("change", saveRate);

    const decrease = document.getElementById("ttsRateDecrease");
    if (decrease) {
      decrease.addEventListener("click", () => {
        setRate(parseFloat(rateInput.value) - 0.05);
        saveRate();
      });
    }
    const increase = document.getElementById("ttsRateIncrease");
    if (increase) {
      increase.addEventListener("click", () => {
        setRate(parseFloat(rateInput.value) + 0.05);
        saveRate();
      });
    }
    document.querySelectorAll(".rate-preset").forEach((btn) => {
      btn.addEventListener("click", () => {
        setRate(btn.getAttribute("data-rate"));
        saveRate();
      });
    });
  }

  // Bind key capture events on regular key inputs
  keys.forEach((k) => {
    const input = document.getElementById(k);
    if (!input) return;

    input.addEventListener("keydown", async (e) => {
      e.preventDefault();
      const key = e.key.toLowerCase();

      // Ignore alone modifier key presses
      if (
        [
          "alt",
          "control",
          "shift",
          "meta",
          "capslock",
          "tab",
          "escape",
          "enter",
        ].includes(key)
      ) {
        return;
      }

      // Filter valid alphanumeric keys or arrow keys
      const isValidKey =
        /^[a-z0-9]$/.test(key) ||
        ["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key);

      if (isValidKey) {
        const stored = await chrome.storage.local.get(keys);
        const current = { ...DEFAULT_SETTINGS };
        keys.forEach((keyName) => {
          if (stored[keyName]) current[keyName] = stored[keyName];
        });

        const conflict = keys.find(
          (other) => other !== k && current[other] === key,
        );
        if (conflict) {
          showToast(
            `Phím ${formatKeyDisplay(key)} đã được dùng cho "${KEY_LABELS[conflict] || conflict}". Hãy chọn phím khác.`,
            true,
          );
          input.blur();
          return;
        }

        const update = {};
        update[k] = key;
        await chrome.storage.local.set(update);

        input.value = formatKeyDisplay(key);
        updateGuideKeys({ ...current, [k]: key });
        input.blur();
        showToast();
      }
    });

    input.addEventListener("focus", () => {
      input.value = "...";
    });

    input.addEventListener("blur", async () => {
      const data = await chrome.storage.local.get(k);
      const value = data[k] || DEFAULT_SETTINGS[k];
      input.value = formatKeyDisplay(value);
    });
  });

  // Bind toggleActiveModifier input events
  const toggleActiveModInput = document.getElementById("toggleActiveModifier");
  if (toggleActiveModInput) {
    toggleActiveModInput.addEventListener("focus", () => {
      toggleActiveModInput.value = "...";
    });

    toggleActiveModInput.addEventListener("keydown", async (e) => {
      e.preventDefault();
      const key = e.key;
      // Capture Alt key
      if (key === "Alt") {
        await chrome.storage.local.set({ toggleActiveModifier: "alt" });
        toggleActiveModInput.value = isMac ? "OPTION ⌥ +" : "ALT +";
        toggleActiveModInput.blur();
        showToast();
      }
    });

    toggleActiveModInput.addEventListener("blur", async () => {
      // If still "...", user blurred without pressing Alt, so treat it as single key mode
      if (toggleActiveModInput.value === "...") {
        await chrome.storage.local.set({ toggleActiveModifier: "none" });
        toggleActiveModInput.value = "KHÔNG";
        showToast();
      } else {
        const data = await chrome.storage.local.get("toggleActiveModifier");
        const value =
          data["toggleActiveModifier"] || DEFAULT_SETTINGS.toggleActiveModifier;
        toggleActiveModInput.value =
          value === "alt" ? (isMac ? "OPTION ⌥ +" : "ALT +") : "KHÔNG";
      }
    });
  }

  // Bind change events to select dropdowns
  dropdowns.forEach((d) => {
    const select = document.getElementById(d);
    if (select) {
      select.addEventListener("change", async () => {
        const update = {};
        update[d] = select.value;
        await chrome.storage.local.set(update);
        if (d === "ttsVoice") resetTtsPreview();
        if (d === "strokeSpeed") syncStrokePreview();
        showToast();
      });
    }
  });

  // Bind Restore Defaults button event (two-step, no blocking confirm dialog)
  const btnRestore = document.getElementById("btnRestore");
  if (btnRestore) {
    const restoreOriginalHtml = btnRestore.innerHTML;
    let restoreArmed = false;
    let restoreTimer = null;

    const resetRestoreButton = () => {
      restoreArmed = false;
      if (restoreTimer) clearTimeout(restoreTimer);
      restoreTimer = null;
      btnRestore.classList.remove("confirming");
      btnRestore.innerHTML = restoreOriginalHtml;
    };

    btnRestore.addEventListener("click", async () => {
      if (!restoreArmed) {
        restoreArmed = true;
        btnRestore.classList.add("confirming");
        btnRestore.textContent = "Nhấn lần nữa để khôi phục cài đặt";
        restoreTimer = setTimeout(resetRestoreButton, 4000);
        return;
      }

      resetRestoreButton();
      // Reset real setting keys.
      await chrome.storage.local.set(DEFAULT_SETTINGS);
      await chrome.storage.local.remove(["keySpeak", "keyStroke"]);
      resetTtsPreview();
      await loadSettings();
      showToast("Đã khôi phục cài đặt mặc định");
    });
  }

  // --- Feedback Form Handling ---
  const btnSubmitFeedback = document.getElementById("btnSubmitFeedback");
  const feedbackText = document.getElementById("feedbackText");
  const feedbackStatus = document.getElementById("feedbackStatus");

  if (btnSubmitFeedback && feedbackText) {
    btnSubmitFeedback.addEventListener("click", async () => {
      const text = feedbackText.value.trim();
      if (!text) {
        feedbackText.focus();
        return;
      }

      btnSubmitFeedback.disabled = true;
      btnSubmitFeedback.textContent = "Đang gửi...";
      feedbackStatus.textContent = "";

      try {
        const FORMSPREE_URL = "https://formspree.io/f/mjgdbdkj";
        const response = await fetch(FORMSPREE_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            source: "Chinese Hover Dictionary",
          }),
        });
        if (!response.ok) throw new Error("Gửi thất bại");

        feedbackStatus.textContent = "Gửi thành công! Cảm ơn bạn.";
        feedbackStatus.className = "feedback-status status-success";
        feedbackText.value = "";
      } catch (error) {
        feedbackStatus.textContent = "Gặp lỗi khi gửi, hãy thử lại sau.";
        feedbackStatus.className = "feedback-status status-error";
        } finally {
          btnSubmitFeedback.disabled = false;
          btnSubmitFeedback.textContent = "Gửi phản hồi";
          setTimeout(() => {
            feedbackStatus.textContent = "";
          }, 5000);
        }
      });
    }

  // --- Theme Picker and Mockup Live Updates ---
  initThemeControls();
  initPreviewControls();
}

// ---------- Theme system UI ----------

function readCachedTheme() {
  let theme = window.VZ.theme.normalizeThemeId(
    document.documentElement.dataset.theme || "light",
  );
  try {
    const storedTheme = localStorage.getItem("vz-options-theme");
    if (storedTheme && window.VZ.theme.isThemeId(storedTheme)) {
      theme = storedTheme;
    }
  } catch (err) {
    /* ignore */
  }
  return theme;
}

let currentThemeId = readCachedTheme();
let themeControlsBound = false;

function saveThemeCache() {
  try {
    localStorage.setItem("vz-options-theme", currentThemeId);
  } catch (err) {
    /* ignore */
  }
}

function persistThemeSettings(toastMessage) {
  saveThemeCache();
  chrome.storage.local.set({ theme: currentThemeId }, () => {
    if (toastMessage) {
      showToast(typeof toastMessage === "string" ? toastMessage : undefined);
    }
  });
}

function createThemeCard(theme) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "theme-card";
  card.dataset.theme = theme.id;
  card.setAttribute("aria-pressed", "false");

  const mini = document.createElement("span");
  mini.className = `theme-mini zh-theme-${theme.id}`;
  mini.setAttribute("aria-hidden", "true");
  mini.innerHTML = `
    <span class="theme-mini-word">学习</span>
    <span class="theme-mini-pinyin">xuéxí</span>
    <span class="theme-mini-row">
      <span class="theme-mini-pill">vi</span>
      <span class="theme-mini-bar"></span>
    </span>
  `;
  window.VZ.theme.applyToElement(mini, theme.id);

  const isDefaultTheme = theme.id === (DEFAULT_SETTINGS.theme || "light");
  if (isDefaultTheme) card.dataset.default = "true";

  const labelRow = document.createElement("span");
  labelRow.className = "theme-label-row";

  const label = document.createElement("span");
  label.className = "theme-label";
  label.textContent = theme.label;
  labelRow.appendChild(label);

  if (isDefaultTheme) {
    const defaultTag = document.createElement("span");
    defaultTag.className = "theme-default-tag";
    defaultTag.textContent = "Mặc định";
    labelRow.appendChild(defaultTag);
  }

  card.append(mini, labelRow);
  card.addEventListener("click", () => selectTheme(theme.id));
  return card;
}

function ensureThemePickerRendered() {
  const container = document.getElementById("themePicker");
  if (!container || container.dataset.rendered === "true") return;
  container.dataset.rendered = "true";
  container.innerHTML = "";
  window.VZ.theme.getThemes().forEach((theme) => {
    container.appendChild(createThemeCard(theme));
  });
}

function selectTheme(themeId, options = {}) {
  applyThemeSettings(themeId, { persistLocalStorage: true });
  persistThemeSettings(options.message || true);
}

function syncThemeSelection() {
  document.querySelectorAll(".theme-card").forEach((card) => {
    const selected = card.getAttribute("data-theme") === currentThemeId;
    card.classList.toggle("selected", selected);
    card.setAttribute("aria-pressed", selected ? "true" : "false");
  });
}

function renderLargePreview() {
  const preview = document.getElementById("themePreview");
  if (!preview) return;
  const fontSelect = document.getElementById("fontFamily");
  const sizeSelect = document.getElementById("fontSize");
  const font = (fontSelect && fontSelect.value) || "system";
  const size = (sizeSelect && sizeSelect.value) || "medium";
  preview.className = `zh-hover-popup zh-preview-popup zh-theme-${currentThemeId} zh-font-${font} zh-size-${size} zh-visible`;
  window.VZ.theme.applyToElement(preview, currentThemeId);
}

function updatePreviewHint() {
  const hint = document.getElementById("themePreviewHint");
  if (!hint) return;
  const meta = window.VZ.theme.getTheme(currentThemeId);
  const label = meta ? meta.label : currentThemeId;
  const isDefaultTheme =
    currentThemeId === (DEFAULT_SETTINGS.theme || "light");
  hint.textContent = `Đang xem: ${label}${isDefaultTheme ? " (Mặc định)" : ""}`;
}

function applyThemeSettings(themeId, options = {}) {
  currentThemeId = window.VZ.theme.normalizeThemeId(themeId);

  ensureThemePickerRendered();
  if (options.persistLocalStorage !== false) saveThemeCache();

  window.VZ.theme.applyToDocument(currentThemeId);
  syncThemeSelection();
  renderLargePreview();
  updatePreviewHint();
  applyStrokePreviewTheme();
}

function initThemeControls() {
  ensureThemePickerRendered();

  const fontSelect = document.getElementById("fontFamily");
  const sizeSelect = document.getElementById("fontSize");
  if (fontSelect) fontSelect.addEventListener("change", updateMockups);
  if (sizeSelect) sizeSelect.addEventListener("change", updateMockups);

  renderLargePreview();
  syncThemeSelection();
  updatePreviewHint();

  if (themeControlsBound) return;
  themeControlsBound = true;
}

// Global update mockups function so main.js can call it after loading settings
function updateMockups() {
  renderLargePreview();
  syncStrokePreview();
}
