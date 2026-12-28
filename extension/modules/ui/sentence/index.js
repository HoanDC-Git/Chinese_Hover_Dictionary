window.VZ = window.VZ || {};
window.VZ.ui = window.VZ.ui || {};

window.VZ.ui.sentence = (function() {
  const getCfg = () => window.VZ.config.get();
  const i18n = () => window.VZ.i18n;
  const t = (key, vars) => (i18n() ? i18n().t(key, vars) : key);
  const getPreferredLang = () =>
    i18n() ? i18n().normalizeLang(getCfg().preferredLang) : "vi";
  const getTargetLang = () => {
    const cfg = getCfg();
    const raw =
      typeof cfg.sentenceTargetLang !== "undefined"
        ? cfg.sentenceTargetLang
        : cfg.preferredLang;
    return i18n() ? i18n().normalizeLang(raw) : raw === "en" ? "en" : "vi";
  };
  const getShowPinyin = () => getCfg().showPinyinInSentence === true;
  const applyTheme = (el, cfg = getCfg()) => {
    if (el && window.VZ.theme) {
      window.VZ.theme.applyToElement(el, cfg.theme);
    }
  };
  const syncPopupElement = (el, baseClass, cfg) => {
    if (!el) return;
    const visible = el.classList.contains("zh-visible");
    el.className = `${baseClass} zh-theme-${cfg.theme} zh-size-${cfg.fontSize}`;
    if (visible) el.classList.add("zh-visible");
    applyTheme(el, cfg);
  };

  let selectionIcon = null;
  let sentencePopup = null;
  let sentenceModalOverlay = null;
  let currentSelection = "";
  let currentRange = null;
  let cachedTranslations = { vi: null, en: null, pinyin: null };
  let translationRequestId = 0;
  let lastErrorLong = null;

function createSelectionIcon() {
  if (selectionIcon) return;

  selectionIcon = document.createElement("button");
  selectionIcon.type = "button";
  const iconCfg = getCfg();
  selectionIcon.className = `zh-selection-icon zh-theme-${iconCfg.theme} zh-size-${iconCfg.fontSize}`;
  applyTheme(selectionIcon, iconCfg);
  selectionIcon.title = t("sentence.selectionTitle");
  selectionIcon.setAttribute("aria-label", t("sentence.selectionTitle"));
  selectionIcon.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z"/></svg>`;
  document.body.appendChild(selectionIcon);

  selectionIcon.addEventListener("mousedown", (e) => {
    e.preventDefault();
    e.stopPropagation();
  });

  selectionIcon.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    openSentencePopup();
  });
}

function createSentencePopup() {
  if (sentencePopup) return;
  sentencePopup = document.createElement("div");
  sentencePopup.className = "zh-sentence-popup";
  document.body.appendChild(sentencePopup);
}

function createSentenceModal() {
  if (sentenceModalOverlay) return;
  sentenceModalOverlay = document.createElement("div");
  sentenceModalOverlay.className = `zh-report-overlay zh-theme-${getCfg().theme} zh-size-${getCfg().fontSize}`;
  applyTheme(sentenceModalOverlay);
  sentenceModalOverlay.innerHTML = `
    <div class="zh-report-modal zh-sentence-report-modal" style="display: flex; flex-direction: column;">
      <div class="zh-report-header">
        <span data-i18n="sentence.modalTitle"></span>
        <button type="button" class="zh-report-close-btn" id="zh-sentence-modal-close" data-i18n-title="common.close" data-i18n-aria-label="common.close">&times;</button>
      </div>
      <div class="zh-report-body" style="overflow-y: hidden; flex: 1; display: flex; flex-direction: column;">
        <div id="zh-sentence-modal-content" style="flex: 1; display: flex; flex-direction: column; min-height: 0;">${t("sentence.loading")}</div>
      </div>
    </div>
  `;
  if (i18n()) i18n().apply(sentenceModalOverlay);
  document.body.appendChild(sentenceModalOverlay);

  const closeBtn = sentenceModalOverlay.querySelector("#zh-sentence-modal-close");
  closeBtn.addEventListener("click", hideSentenceModal);

  sentenceModalOverlay.addEventListener("click", (e) => {
    if (e.target === sentenceModalOverlay) hideSentenceModal();
  });
}

function hideSentenceModal() {
  if (sentenceModalOverlay) {
    sentenceModalOverlay.classList.remove("zh-visible");
    chrome.runtime.sendMessage({ action: "stop_audio" });
  }
}

function handleMouseUpSelection(e) {
  if (typeof getCfg().active === 'undefined' || !getCfg().active || typeof getCfg().enableSelectionTranslate === 'undefined' || !getCfg().enableSelectionTranslate) return;
  
  // If clicked inside popup, ignore
  if (e.target.closest(".zh-sentence-popup") || e.target.closest(".zh-selection-icon") || e.target.closest(".zh-report-overlay") || e.target.closest(".zh-hover-popup")) return;

  // Always hide stroke popup when clicking outside
  if (typeof VZ.ui.stroke.hide === "function") VZ.ui.stroke.hide();

  const selection = window.getSelection();
  const text = selection.toString().trim();

  // If text is valid Chinese (at least 1 Chinese character) and reasonable length
  if (text.length > 0 && Array.from(text).some((ch) => VZ.utils.text.isHan(ch)) && text.length <= 1000) {
    currentSelection = text;
    currentRange = selection.getRangeAt(0);
    
    createSelectionIcon();
    // Position near the mouse cursor
    selectionIcon.style.left = `${e.clientX + window.scrollX + 8}px`;
    selectionIcon.style.top = `${e.clientY + window.scrollY + 8}px`;
    selectionIcon.classList.add("zh-visible");
    
    if (sentencePopup) sentencePopup.classList.remove("zh-visible");
    hideSentenceModal();
  } else {
    hideSelectionIcon();
  }
}

function hideSelectionIcon() {
  if (selectionIcon) selectionIcon.classList.remove("zh-visible");
}

function showTranslationError(isLongText) {
  lastErrorLong = isLongText;
  const target = isLongText
    ? sentenceModalOverlay?.querySelector("#zh-sentence-modal-content")
    : sentencePopup;
  if (!target) return;

  target.innerHTML = `
    <div class="zh-sentence-error-state" role="alert">
      <div class="zh-sentence-error-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="9"></circle>
          <path d="M12 7.5v5"></path>
          <path d="M12 16.5h.01"></path>
        </svg>
      </div>
      <div class="zh-sentence-error-title">${t("sentence.errorTitle")}</div>
      <div class="zh-sentence-error-desc">${t("sentence.errorDesc")}</div>
      <button type="button" class="zh-sentence-retry-btn">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 11a8 8 0 1 0-2.34 6.34"></path>
          <path d="M20 4v7h-7"></path>
        </svg>
        ${t("common.retry")}
      </button>
    </div>
  `;

  const retryBtn = target.querySelector(".zh-sentence-retry-btn");
  if (retryBtn) {
    retryBtn.addEventListener("click", () => {
      retryBtn.disabled = true;
      openSentencePopup();
    });
  }
}

document.addEventListener("mousedown", (e) => {
  if (sentencePopup && sentencePopup.classList.contains("zh-visible")) {
    // If click is outside the popup and not on the icon, close popup
    if (!e.target.closest(".zh-sentence-popup") && !e.target.closest(".zh-selection-icon")) {
      sentencePopup.classList.remove("zh-visible");
    }
  }
});

async function openSentencePopup() {
  const requestId = ++translationRequestId;
  const selectionText = currentSelection;
  const selectionRange = currentRange;
  lastErrorLong = null;

  if (selectionIcon) selectionIcon.classList.remove("zh-visible");
  
  // Send preload request to background (Edge TTS) only when popup is actually opened
  chrome.runtime.sendMessage({ action: "preloadTTS", text: selectionText });
  
  const isLongText = selectionText.length > 30;
  const loadingHtml = `<div class="zh-sentence-loading"><div class="zh-sentence-spinner"></div><div data-i18n="sentence.loading">${t("sentence.loading")}</div></div>`;

  if (isLongText) {
    createSentenceModal();
    if (sentencePopup) sentencePopup.classList.remove("zh-visible");
    sentenceModalOverlay.className = `zh-report-overlay zh-theme-${getCfg().theme} zh-size-${getCfg().fontSize}`;
    applyTheme(sentenceModalOverlay);
    if (i18n()) i18n().apply(sentenceModalOverlay);
    const contentDiv = sentenceModalOverlay.querySelector("#zh-sentence-modal-content");
    contentDiv.innerHTML = loadingHtml;
    sentenceModalOverlay.classList.add("zh-visible");
  } else {
    createSentencePopup();
    sentencePopup.className = `zh-sentence-popup zh-theme-${getCfg().theme} zh-size-${getCfg().fontSize}`;
    applyTheme(sentencePopup);
    sentencePopup.innerHTML = loadingHtml;
    const rect = selectionRange.getBoundingClientRect();
    let leftPos = rect.left + window.scrollX;
    const viewportLeft = window.scrollX + 10;
    const viewportRight = window.scrollX + window.innerWidth - 10;
    if (leftPos + 420 > viewportRight) leftPos = viewportRight - 420;
    sentencePopup.style.left = `${Math.max(viewportLeft, leftPos)}px`;
    sentencePopup.style.top = `${rect.bottom + window.scrollY + 10}px`;
    sentencePopup.classList.add("zh-visible");
  }
  
  try {
    const primaryLang = getTargetLang();
    
    // Reset cache; the other language is fetched lazily only when requested.
    cachedTranslations = { vi: null, en: null, pinyin: null };
    
    const primaryResult = await VZ.services.translator.translateSentence(selectionText, primaryLang);
    if (requestId !== translationRequestId) return;

    cachedTranslations[primaryLang] = primaryResult.translation;
    cachedTranslations.pinyin = primaryResult.pinyin;
    const pinyin = primaryResult.pinyin;
    
    const charSpans = Array.from(selectionText).map(char => {
      if (VZ.utils.text.isHan(char)) {
        return `<span class="${isLongText ? '' : 'zh-sentence-char'}" style="${isLongText ? '' : 'cursor: pointer;'}">${char}</span>`;
      }
      return `<span>${char}</span>`;
    }).join('');
    
    const boxBg = 'var(--zh-surface-muted)';
    const boxBorder = 'var(--zh-sentence-box-border)';
    const titleColor = 'var(--zh-sentence-muted)';
    const textColor = 'var(--zh-sentence-foreground)';
    const textMuted = 'var(--zh-sentence-secondary)';

    const copyIconSvg = `<svg class="zh-copy-icon" viewBox="0 -960 960 960" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M360-240q-33 0-56.5-23.5T280-320v-480q0-33 23.5-56.5T360-880h360q33 0 56.5 23.5T800-800v480q0 33-23.5 56.5T720-240H360Zm0-80h360v-480H360v480ZM200-80q-33 0-56.5-23.5T120-160v-520q0-17 11.5-28.5T160-720q17 0 28.5 11.5T200-680v520h400q17 0 28.5 11.5T640-120q0 17-11.5 28.5T600-80H200Zm160-240v-480 480Z"/></svg>`;
    const copyFeedbackSvg = `<svg class="zh-copy-feedback-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display: none;"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
    const audioIconPaths = {
      rewind5: "M520-320H410q-13 0-21.5-8.5T380-350q0-13 8.5-21.5T410-380h90v-40h-90q-13 0-21.5-8.5T380-450v-80q0-13 8.5-21.5T410-560h120q13 0 21.5 8.5T560-530q0 13-8.5 21.5T530-500h-90v40h90q13 0 21.5 8.5T560-430v70q0 17-11.5 28.5T520-320ZM339.5-108.5q-65.5-28.5-114-77t-77-114Q120-365 120-440q0-17 11.5-28.5T160-480q17 0 28.5 11.5T200-440q0 117 81.5 198.5T480-160q117 0 198.5-81.5T760-440q0-117-81.5-198.5T480-720h-6l34 34q12 12 11.5 28T508-630q-12 12-28.5 12.5T451-629L348-732q-12-12-12-28t12-28l103-103q12-12 28.5-11.5T508-890q11 12 11.5 28T508-834l-34 34h6q75 0 140.5 28.5t114 77q48.5 48.5 77 114T840-440q0 75-28.5 140.5t-77 114q-48.5 48.5-114 77T480-80q-75 0-140.5-28.5Z",
      pause: "M560-200v-560h160v560H560Zm-320 0v-560h160v560H240Z",
      play: "M320-273v-414q0-17 12-28.5t28-11.5q5 0 10.5 1.5T381-721l326 207q9 6 13.5 15t4.5 19q0 10-4.5 19T707-446L381-239q-5 3-10.5 4.5T360-233q-16 0-28-11.5T320-273Z",
      replay: "M339.5-108.5q-65.5-28.5-114-77t-77-114Q120-365 120-440q0-17 11.5-28.5T160-480q17 0 28.5 11.5T200-440q0 117 81.5 198.5T480-160q117 0 198.5-81.5T760-440q0-117-81.5-198.5T480-720h-6l34 34q12 12 11.5 28T508-630q-12 12-28.5 12.5T451-629L348-732q-12-12-12-28t12-28l103-103q12-12 28.5-11.5T508-890q11 12 11.5 28T508-834l-34 34h6q75 0 140.5 28.5t114 77q48.5 48.5 77 114T840-440q0 75-28.5 140.5t-77 114q-48.5 48.5-114 77T480-80q-75 0-140.5-28.5Z",
      forward5: "M339.5-108.5q-65.5-28.5-114-77t-77-114Q120-365 120-440t28.5-140.5q28.5-65.5 77-114t114-77Q405-800 480-800h6l-34-34q-12-12-11.5-28t11.5-28q12-12 28.5-12.5T509-891l103 103q12 12 12 28t-12 28L509-629q-12 12-28.5 11.5T452-630q-11-12-11.5-28t11.5-28l34-34h-6q-117 0-198.5 81.5T200-440q0 117 81.5 198.5T480-160q117 0 198.5-81.5T760-440q0-17 11.5-28.5T800-480q17 0 28.5 11.5T840-440q0 75-28.5 140.5t-77 114q-48.5 48.5-114 77T480-80q-75 0-140.5-28.5ZM520-320H410q-13 0-21.5-8.5T380-350q0-13 8.5-21.5T410-380h90v-40h-90q-13 0-21.5-8.5T380-450v-80q0-13 8.5-21.5T410-560h120q13 0 21.5 8.5T560-530q0 13-8.5 21.5T530-500h-90v40h90q13 0 21.5 8.5T560-430v70q0 17-11.5 28.5T520-320Z",
    };
    const audioIconSvg = (className, path, hidden = false) =>
      `<svg${className ? ` class="${className}"` : ""} viewBox="0 -960 960 960" width="20" height="20" fill="currentColor" aria-hidden="true"${hidden ? ' style="display:none"' : ""}><path d="${path}"/></svg>`;

    const copyBtnStyle = `background: none; border: none; cursor: pointer; padding: 4px; color: ${titleColor}; opacity: 1; transition: transform 0.2s, color 0.2s, background-color 0.2s; border-radius: 4px; display: flex; align-items: center; justify-content: center; margin-left: 4px;`;
    const copyButtonHtml = (value, labelKey, extra = "") => {
      const label = t(labelKey);
      return `<button type="button" class="zh-copy-btn" ${extra} data-copy="${String(value).replace(/"/g, "&quot;")}" data-copy-label="${label.replace(/"/g, "&quot;")}" data-copy-key="${labelKey}" title="${label.replace(/"/g, "&quot;")}" aria-label="${label.replace(/"/g, "&quot;")}" style="${copyBtnStyle} margin-left: auto;">${copyIconSvg}${copyFeedbackSvg}</button>`;
    };
    const headerStyle = `display: flex; justify-content: flex-start; align-items: center; margin-bottom: 6px; color: ${titleColor}; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; flex-shrink: 0; padding: 0 4px; gap: 12px; min-height: 28px;`;
    const boxWrapperStyle = `margin-bottom: 10px; display: flex; flex-direction: column;`;
    const boxContentStyle = `border: 1px solid ${boxBorder}; border-radius: 8px; padding: 8px; background: ${boxBg}; box-shadow: var(--zh-sentence-box-inset-shadow);`;
    const boxScrollStyle = isLongText ? `flex: 1; min-height: 0; overflow-y: auto;` : `max-height: 180px; overflow-y: auto;`;

    const actualFont = typeof getCfg().fontFamily !== 'undefined' ? getCfg().fontFamily : 'system';
    const fontStyles = {
      "system": "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'VZ Hanzi Ext', 'VZ Hanzi Rare', Arial, sans-serif",
      "fandolkailocal": "'FandolKaiLocal', 'VZ Hanzi Ext', 'VZ Hanzi Rare', 'FandolKai', 'Kaiti', serif",
      "serif": "'VZ Hanzi Ext', 'VZ Hanzi Rare', 'Noto Serif SC', 'Noto Serif TC', 'Songti SC', 'SimSun', serif"
    };
    const fontFamilyStyle = `font-family: ${fontStyles[actualFont] || fontStyles['system']};`;

    const buildBoxes = (fontSizeHanzi, fontSizePinyin, fontSizeTrans) => {
      const viewTargetLang = getTargetLang();
      const isPinyinVisible = isLongText ? getShowPinyin() : true;
      const loadingText = t("sentence.loading");
      const currentTranslation =
        cachedTranslations[viewTargetLang] || loadingText;
      const pinyinToggleLabel = isPinyinVisible
        ? t("sentence.hidePinyin")
        : t("sentence.showPinyin");
      return `
      <div class="zh-box-wrapper" id="zh-box-hanzi" style="${boxWrapperStyle} ${isLongText ? 'flex: 1; min-height: 0;' : ''}">
        <div class="zh-box-header" style="${headerStyle}">
          <span data-i18n="sentence.hanzi">${t("sentence.hanzi")}</span>
          <div class="zh-audio-slot${isLongText ? ' zh-audio-slot-long' : ''}">
            <button type="button" class="zh-sentence-tts" id="zhSentenceTTS" data-i18n-title="common.pronounce" data-i18n-aria-label="common.pronounce" title="${t("common.pronounce")}" aria-label="${t("common.pronounce")}" style="display: flex; align-items: center; justify-content: center; padding: 4px; border-radius: 6px; border: none; background: transparent; cursor: pointer; color: ${titleColor}; font-weight: 500; transition: all 0.2s ease;">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77zm-3 0L5 8H1v8h4l6 4.77V3.23zM16.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"/></svg>
            </button>
            ${isLongText ? `
            <div class="zh-audio-loader-container" id="zhAudioLoader" style="display: none; align-items: center; justify-content: center; width: 100%; height: 100%;">
               <div class="zh-audio-loader" style="color: ${titleColor};"></div>
            </div>
            <div class="zh-audio-controls" id="zhAudioControls" style="display: none; align-items: center; justify-content: center; gap: 12px; background: var(--zh-audio-controls-background); padding: 2px 10px; border-radius: 20px; width: 100%; height: 28px; box-sizing: border-box;">
              <button type="button" id="zhAudioRewind" class="zh-audio-control-btn" data-i18n-title="sentence.rewind" data-i18n-aria-label="sentence.rewind" title="${t("sentence.rewind")}" aria-label="${t("sentence.rewind")}">
                 ${audioIconSvg("", audioIconPaths.rewind5)}
              </button>
              <button type="button" id="zhAudioPlayPause" class="zh-audio-control-btn" title="${t("sentence.play")}" aria-label="${t("sentence.play")}">
                 ${audioIconSvg("zh-icon-pause", audioIconPaths.pause, true)}
                 ${audioIconSvg("zh-icon-play", audioIconPaths.play, true)}
                 ${audioIconSvg("zh-icon-replay", audioIconPaths.replay, true)}
              </button>
              <button type="button" id="zhAudioForward" class="zh-audio-control-btn" data-i18n-title="sentence.forward" data-i18n-aria-label="sentence.forward" title="${t("sentence.forward")}" aria-label="${t("sentence.forward")}">
                 ${audioIconSvg("", audioIconPaths.forward5)}
              </button>
            </div>
            ` : ''}
          </div>
          ${copyButtonHtml(selectionText, "sentence.copyHanzi")}
        </div>
        <div class="zh-custom-scrollbar" style="${boxContentStyle} ${boxScrollStyle}">
          <div class="zh-sentence-original" style="font-size: ${fontSizeHanzi}px; line-height: 1.6; color: ${textColor}; word-break: break-word; white-space: pre-wrap; ${fontFamilyStyle}">${charSpans}</div>
        </div>
      </div>
      
      <div class="zh-box-wrapper" id="zh-box-pinyin" style="${boxWrapperStyle} transition: flex 0.3s cubic-bezier(0.4, 0, 0.2, 1) ${isPinyinVisible ? '0s' : '0.3s'}, min-height 0.3s cubic-bezier(0.4, 0, 0.2, 1) ${isPinyinVisible ? '0s' : '0.3s'}; ${isLongText && isPinyinVisible ? 'flex: 1 1 0%; min-height: 0px;' : 'flex: 0 0 44px; min-height: 44px;'}">
        <div class="zh-box-header" style="${headerStyle}">
          <span data-i18n="sentence.pinyin">${t("sentence.pinyin")}</span>
          ${isLongText ? `
          <button type="button" id="zhPinyinToggle" class="zh-pinyin-toggle" role="switch" aria-checked="${isPinyinVisible ? 'true' : 'false'}" title="${pinyinToggleLabel}" aria-label="${pinyinToggleLabel}" style="width: 36px; height: 20px; background: ${isPinyinVisible ? 'var(--zh-control-active)' : 'var(--zh-control-track)'}; border-radius: 20px; position: relative; cursor: pointer; margin-left: 8px; transition: background 0.3s; display: flex; align-items: center; box-shadow: var(--zh-toggle-inset-shadow);">
            <span class="zh-slider-knob" style="width: 16px; height: 16px; background: var(--zh-control-thumb); border-radius: 50%; position: absolute; left: ${isPinyinVisible ? '18px' : '2px'}; transition: left 0.3s; box-shadow: var(--zh-slider-knob-shadow);"></span>
          </button>
          ` : ''}
          ${copyButtonHtml(pinyin || '', 'sentence.copyPinyin')}
        </div>
        <div class="zh-custom-scrollbar" style="${boxContentStyle} ${boxScrollStyle} transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1) ${isPinyinVisible ? '0.3s' : '0s'}; transform-origin: top; ${isPinyinVisible ? 'opacity: 1; max-height: 500px; margin-top: 0px; visibility: visible;' : 'opacity: 0; max-height: 0px; margin-top: 0px; padding-top: 0px; padding-bottom: 0px; visibility: hidden; border: none;'}">
          <div class="zh-sentence-pinyin" style="font-size: ${fontSizePinyin}px; line-height: 1.6; color: ${textMuted}; word-break: break-word; white-space: pre-wrap; font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">${pinyin || ""}</div>
        </div>
        <div class="zh-pinyin-separator" style="transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1) ${isPinyinVisible ? '0s' : '0.3s'}; opacity: ${!isPinyinVisible && isLongText ? '1' : '0'}; max-height: ${!isPinyinVisible && isLongText ? '2px' : '0px'}; height: 2px; width: 100%; background: ${boxBg}; border: 1px solid ${boxBorder}; border-radius: 2px; margin-top: ${!isPinyinVisible && isLongText ? '4px' : '0px'}; margin-bottom: 0px;"></div>
      </div>
      
      <div class="zh-box-wrapper" id="zh-box-trans" style="${boxWrapperStyle} ${isLongText ? 'flex: 1; min-height: 0;' : ''} margin-bottom: 0;">
        <div class="zh-box-header" style="${headerStyle}">
          <span data-i18n="sentence.meaning">${t("sentence.meaning")}</span>
          <div class="zh-lang-toggle" role="group" data-i18n-aria-label="sentence.translationLang" aria-label="${t("sentence.translationLang")}" style="display: flex; background: var(--zh-lang-toggle-background); border-radius: 4px; padding: 2px; cursor: pointer; margin-left: 12px;">
            <button type="button" class="zh-lang-btn" data-lang="vi" aria-pressed="${viewTargetLang === 'vi' ? 'true' : 'false'}" title="${t("sentence.translateToVi")}" aria-label="${t("sentence.translateToVi")}" style="padding: 2px 8px; border-radius: 2px; transition: all 0.2s; ${viewTargetLang === 'vi' ? `background: var(--zh-lang-toggle-active-background); color: var(--zh-lang-toggle-active-foreground); box-shadow: var(--zh-lang-toggle-shadow);` : `color: ${titleColor};`}">VI</button>
            <button type="button" class="zh-lang-btn" data-lang="en" aria-pressed="${viewTargetLang === 'en' ? 'true' : 'false'}" title="${t("sentence.translateToEn")}" aria-label="${t("sentence.translateToEn")}" style="padding: 2px 8px; border-radius: 2px; transition: all 0.2s; ${viewTargetLang === 'en' ? `background: var(--zh-lang-toggle-active-background); color: var(--zh-lang-toggle-active-foreground); box-shadow: var(--zh-lang-toggle-shadow);` : `color: ${titleColor};`}">EN</button>
          </div>
          ${copyButtonHtml(currentTranslation, 'sentence.copyTranslation', 'id="zh-trans-copy"')}
        </div>
        <div class="zh-custom-scrollbar" style="${boxContentStyle} ${boxScrollStyle}">
          <div id="zh-trans-text" class="zh-sentence-translation" style="font-size: ${fontSizeTrans}px; line-height: 1.6; color: ${textColor}; word-break: break-word; white-space: pre-wrap;">${currentTranslation}</div>
        </div>
      </div>
    `;
    };
    
    let baseSize = 22;
    if (typeof getCfg().fontSize !== 'undefined') {
      if (getCfg().fontSize === 'small') baseSize = 18;
      else if (getCfg().fontSize === 'large') baseSize = 26;
      else if (getCfg().fontSize === 'x-large') baseSize = 30;
    }
    
    let sizeHanzi, sizePinyin, sizeTrans;
    const len = selectionText.length;
    
      const attachBoxEvents = (container) => {
      if (i18n()) i18n().apply(container);
      const ttsBtn = container.querySelector("#zhSentenceTTS");
      const audioControls = container.querySelector("#zhAudioControls");
      const audioLoader = container.querySelector("#zhAudioLoader");
      const playPauseBtn = container.querySelector("#zhAudioPlayPause");
      const rewindBtn = container.querySelector("#zhAudioRewind");
      const forwardBtn = container.querySelector("#zhAudioForward");
      let currentViewLang = getTargetLang();

      let audioState = 'stopped';

      const updateAudioUI = () => {
        if (!playPauseBtn || !audioControls || !audioLoader) return;
        const iconPause = playPauseBtn.querySelector(".zh-icon-pause");
        const iconPlay = playPauseBtn.querySelector(".zh-icon-play");
        const iconReplay = playPauseBtn.querySelector(".zh-icon-replay");

        if (iconPause) iconPause.style.display = 'none';
        if (iconPlay) iconPlay.style.display = 'none';
        if (iconReplay) iconReplay.style.display = 'none';

        if (audioState === 'loading') {
          audioLoader.style.display = 'flex';
          audioControls.style.display = 'none';
        } else {
          audioLoader.style.display = 'none';
          if (audioState !== 'stopped') audioControls.style.display = 'flex';

          if (audioState === 'playing') {
            if (iconPause) iconPause.style.display = 'block';
            playPauseBtn.title = t("sentence.pause");
            playPauseBtn.setAttribute('aria-label', t("sentence.pause"));
          } else if (audioState === 'paused') {
            if (iconPlay) iconPlay.style.display = 'block';
            playPauseBtn.title = t("sentence.play");
            playPauseBtn.setAttribute('aria-label', t("sentence.play"));
          } else if (audioState === 'ended') {
            if (iconReplay) iconReplay.style.display = 'block';
            playPauseBtn.title = t("sentence.replay");
            playPauseBtn.setAttribute('aria-label', t("sentence.replay"));
          } else {
            playPauseBtn.title = t("sentence.play");
            playPauseBtn.setAttribute('aria-label', t("sentence.play"));
          }
        }
      };

      const messageListener = (msg) => {
        if (!document.body.contains(container)) {
          chrome.runtime.onMessage.removeListener(messageListener);
          return;
        }
        if (msg.action === "audio_started" && audioState === 'loading') {
          audioState = 'playing';
          updateAudioUI();
        }
      };
      chrome.runtime.onMessage.addListener(messageListener);

      if (ttsBtn) {
        ttsBtn.addEventListener("click", () => {
          if (isLongText && audioControls) {
            ttsBtn.style.display = 'none';
            audioState = 'loading';
            updateAudioUI();
          }
          chrome.runtime.sendMessage({ action: "speak", text: selectionText }).then(() => {
            if (isLongText && audioState !== 'stopped') {
              audioState = 'ended';
              updateAudioUI();
            }
          }).catch(err => {
            console.error("Audio playback error:", err);
            if (isLongText) {
              audioState = 'stopped';
              ttsBtn.style.display = 'flex';
              updateAudioUI();
            }
          });
        });
      }

      if (playPauseBtn) {
        playPauseBtn.addEventListener("click", () => {
          if (audioState === 'playing') {
            audioState = 'paused';
            chrome.runtime.sendMessage({ action: "pause_audio" });
          } else if (audioState === 'paused') {
            audioState = 'playing';
            chrome.runtime.sendMessage({ action: "resume_audio" });
          } else if (audioState === 'ended') {
            audioState = 'playing';
            chrome.runtime.sendMessage({ action: "speak", text: selectionText }).then(() => {
              if (audioState !== 'stopped') {
                audioState = 'ended';
                updateAudioUI();
              }
            });
          }
          updateAudioUI();
        });
      }

      if (rewindBtn) {
        rewindBtn.addEventListener("click", () => chrome.runtime.sendMessage({ action: "seek_audio", seconds: -5 }));
      }

      if (forwardBtn) {
        forwardBtn.addEventListener("click", () => chrome.runtime.sendMessage({ action: "seek_audio", seconds: 5 }));
      }

      let copyStatus = container.querySelector('.zh-copy-status');
      if (!copyStatus) {
        copyStatus = document.createElement('span');
        copyStatus.className = 'zh-sr-only zh-copy-status';
        copyStatus.setAttribute('role', 'status');
        copyStatus.setAttribute('aria-live', 'polite');
        container.appendChild(copyStatus);
      }

      const updateCopyButtonLabel = (btn) => {
        const key = btn.getAttribute('data-copy-key');
        const label = key ? t(key) : btn.getAttribute('data-copy-label') || t("common.copy");
        btn.setAttribute('data-copy-label', label);
        btn.setAttribute('title', label);
        btn.setAttribute('aria-label', label);
      };

      container.querySelectorAll(".zh-copy-btn").forEach(btn => {
        updateCopyButtonLabel(btn);
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          navigator.clipboard.writeText(btn.getAttribute("data-copy"));

          const copyIcon = btn.querySelector('.zh-copy-icon');
          const feedbackIcon = btn.querySelector('.zh-copy-feedback-icon');
          if (btn._copyTimer) clearTimeout(btn._copyTimer);
          btn.classList.add('zh-copied');
          if (copyIcon) copyIcon.style.display = 'none';
          if (feedbackIcon) feedbackIcon.style.display = 'block';
          btn.setAttribute('title', t("common.copied"));
          btn.setAttribute('aria-label', t("common.copied"));
          if (copyStatus) {
            copyStatus.textContent = '';
            setTimeout(() => { copyStatus.textContent = t("common.copied"); }, 20);
          }

          btn._copyTimer = setTimeout(() => {
            btn.classList.remove('zh-copied');
            if (copyIcon) copyIcon.style.display = 'block';
            if (feedbackIcon) feedbackIcon.style.display = 'none';
            updateCopyButtonLabel(btn);
            if (copyStatus) copyStatus.textContent = '';
          }, 1500);
        });
      });

      const viBtn = container.querySelector('.zh-lang-btn[data-lang="vi"]');
      const enBtn = container.querySelector('.zh-lang-btn[data-lang="en"]');
      const transText = container.querySelector('#zh-trans-text');
      const transCopy = container.querySelector('#zh-trans-copy');

      const updateTransUI = () => {
        if (viBtn && enBtn && transText && transCopy) {
          viBtn.style.cssText = `padding: 2px 8px; border-radius: 2px; transition: all 0.2s; ${currentViewLang === 'vi' ? `background: var(--zh-lang-toggle-active-background); color: var(--zh-lang-toggle-active-foreground); box-shadow: var(--zh-lang-toggle-shadow);` : `color: ${titleColor};`}`;
          enBtn.style.cssText = `padding: 2px 8px; border-radius: 2px; transition: all 0.2s; ${currentViewLang === 'en' ? `background: var(--zh-lang-toggle-active-background); color: var(--zh-lang-toggle-active-foreground); box-shadow: var(--zh-lang-toggle-shadow);` : `color: ${titleColor};`}`;
          viBtn.setAttribute('aria-pressed', currentViewLang === 'vi' ? 'true' : 'false');
          enBtn.setAttribute('aria-pressed', currentViewLang === 'en' ? 'true' : 'false');

          const trans = cachedTranslations[currentViewLang] || t("sentence.loading");
          transText.innerText = trans;
          transCopy.setAttribute('data-copy', trans);
        }
      };

      const selectLanguage = (lang) => {
        if (currentViewLang === lang) {
          updateTransUI();
          return;
        }
        currentViewLang = lang;
        chrome.storage.local.set({ sentenceTargetLang: lang });

        if (cachedTranslations[lang] != null) {
          updateTransUI();
          return;
        }

        // Fetch the alternate language on demand instead of firing both
        // VI and EN translations for every selection up front.
        updateTransUI();
        const currentRequestId = requestId;
        VZ.services.translator.translateSentence(selectionText, lang)
          .then((result) => {
            if (currentRequestId !== requestId || currentViewLang !== lang) return;
            cachedTranslations[lang] = result.translation;
            updateTransUI();
          })
          .catch((err) => {
            console.error("Translation failed for language:", lang, err);
            if (currentRequestId !== requestId || currentViewLang !== lang) return;
            cachedTranslations[lang] = t("sentence.translateError");
            updateTransUI();
          });
      };

      [viBtn, enBtn].forEach((btn) => {
        if (!btn) return;
        btn.addEventListener('click', () => {
          selectLanguage(btn.getAttribute('data-lang'));
        });
      });

      // Pinyin Toggle
      const pinyinToggle = container.querySelector('#zhPinyinToggle');
      const pinyinBox = container.querySelector('#zh-box-pinyin');
      const pinyinContent = pinyinBox ? pinyinBox.querySelector('.zh-custom-scrollbar') : null;
      const pinyinSeparator = pinyinBox ? pinyinBox.querySelector('.zh-pinyin-separator') : null;
      let pinyinVisible = getShowPinyin();
      if (pinyinToggle && pinyinBox && pinyinContent) {
        const updatePinyinLabels = () => {
          const label = pinyinVisible ? t("sentence.hidePinyin") : t("sentence.showPinyin");
          pinyinToggle.title = label;
          pinyinToggle.setAttribute('aria-label', label);
        };

        const updatePinyinVisibility = (visible) => {
          pinyinVisible = visible;
          const knob = pinyinToggle.querySelector('.zh-slider-knob');
          const headerHeight = pinyinBox.firstElementChild ? pinyinBox.firstElementChild.offsetHeight : 32;
          const collapsedHeight = headerHeight + 12; // 6px header margin + 4px separator mt + 2px separator height

          if (visible) {
            pinyinToggle.style.background = 'var(--zh-control-active)';
            pinyinToggle.setAttribute('aria-checked', 'true');
            knob.style.left = '18px';
            pinyinBox.style.transition = 'flex 0.3s cubic-bezier(0.4, 0, 0.2, 1) 0s, min-height 0.3s cubic-bezier(0.4, 0, 0.2, 1) 0s';
            pinyinBox.style.flex = isLongText ? '1 1 0%' : '';
            pinyinBox.style.minHeight = isLongText ? '0px' : '';
            pinyinContent.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1) 0.3s';
            pinyinContent.style.opacity = '1';
            pinyinContent.style.maxHeight = '500px';
            pinyinContent.style.marginTop = '0px';
            pinyinContent.style.paddingTop = '';
            pinyinContent.style.paddingBottom = '';
            pinyinContent.style.visibility = 'visible';
            pinyinContent.style.border = '';
            if (pinyinSeparator) {
              pinyinSeparator.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1) 0s';
              pinyinSeparator.style.opacity = '0';
              pinyinSeparator.style.maxHeight = '0px';
              pinyinSeparator.style.marginTop = '0px';
              pinyinSeparator.style.marginBottom = '0px';
            }
          } else {
            pinyinToggle.style.background = 'var(--zh-control-track)';
            pinyinToggle.setAttribute('aria-checked', 'false');
            knob.style.left = '2px';
            pinyinBox.style.transition = 'flex 0.3s cubic-bezier(0.4, 0, 0.2, 1) 0.3s, min-height 0.3s cubic-bezier(0.4, 0, 0.2, 1) 0.3s';
            pinyinBox.style.flex = isLongText ? `0 0 ${collapsedHeight}px` : 'none';
            pinyinBox.style.minHeight = isLongText ? `${collapsedHeight}px` : '';
            pinyinContent.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1) 0s';
            pinyinContent.style.opacity = '0';
            pinyinContent.style.maxHeight = '0px';
            pinyinContent.style.marginTop = '0px';
            pinyinContent.style.paddingTop = '0px';
            pinyinContent.style.paddingBottom = '0px';
            pinyinContent.style.visibility = 'hidden';
            pinyinContent.style.border = 'none';
            if (pinyinSeparator && isLongText) {
              pinyinSeparator.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1) 0.3s';
              pinyinSeparator.style.opacity = '1';
              pinyinSeparator.style.maxHeight = '2px';
              pinyinSeparator.style.marginTop = '4px';
              pinyinSeparator.style.marginBottom = '0px';
            }
          }
          updatePinyinLabels();
        };

        pinyinToggle.addEventListener('click', () => {
          const next = !pinyinVisible;
          chrome.storage.local.set({ showPinyinInSentence: next });
          updatePinyinVisibility(next);
        });
        updatePinyinLabels();
      }

      const applyContainerLanguage = () => {
        if (i18n()) i18n().apply(container);
        container.querySelectorAll(".zh-copy-btn").forEach((btn) => {
          if (!btn.classList.contains("zh-copied")) updateCopyButtonLabel(btn);
        });
        if (viBtn) {
          viBtn.title = t("sentence.translateToVi");
          viBtn.setAttribute('aria-label', t("sentence.translateToVi"));
        }
        if (enBtn) {
          enBtn.title = t("sentence.translateToEn");
          enBtn.setAttribute('aria-label', t("sentence.translateToEn"));
        }
        updateAudioUI();
        updateTransUI();
        if (pinyinToggle) {
          const pinyinLabel = pinyinVisible ? t("sentence.hidePinyin") : t("sentence.showPinyin");
          pinyinToggle.title = pinyinLabel;
          pinyinToggle.setAttribute('aria-label', pinyinLabel);
        }
      };

      container._zhApplyLanguage = applyContainerLanguage;
      container._zhSwitchLang = (lang) => {
        if (currentViewLang !== lang) selectLanguage(lang);
      };
      container._zhGetLang = () => currentViewLang;
      applyContainerLanguage();
    };

    if (isLongText) {
      // Logic cho Cửa sổ dài (Modal): Mốc 50 ký tự
      let decrease = 0;
      if (len > 50) {
        decrease = Math.min(6, Math.floor((len - 50) / 40));
      }
      sizeHanzi = Math.max(18, baseSize + 2 - decrease);
      sizePinyin = Math.max(14, baseSize - 2 - decrease);
      sizeTrans = Math.max(14, baseSize - 4 - decrease);
      
      if (actualFont === 'fandolkailocal') sizeHanzi += 2;
      
      const contentDiv = sentenceModalOverlay.querySelector("#zh-sentence-modal-content");
      contentDiv.innerHTML = buildBoxes(sizeHanzi, sizePinyin, sizeTrans);
      attachBoxEvents(contentDiv);
      const wantedLang = getTargetLang();
      if (contentDiv._zhGetLang && contentDiv._zhGetLang() !== wantedLang) {
        contentDiv._zhSwitchLang(wantedLang);
      }

    } else {
      // Logic cho Popup ngắn (từ 1 đến 30 ký tự): Mốc 10 ký tự
      let decrease = 0;
      if (len > 10) {
        decrease = Math.floor((len - 10) / 5);
      }
      sizeHanzi = Math.max(16, baseSize - 2 - decrease);
      sizePinyin = Math.max(14, baseSize - 5 - decrease);
      sizeTrans = Math.max(14, baseSize - 6 - decrease);
      
      if (actualFont === 'fandolkailocal') sizeHanzi += 2;
      
      sentencePopup.innerHTML = buildBoxes(sizeHanzi, sizePinyin, sizeTrans);
      
      requestAnimationFrame(() => {
        const popupRect = sentencePopup.getBoundingClientRect();
        const selectionRect = selectionRange.getBoundingClientRect();
        const viewportTop = window.scrollY + 10;
        const viewportBottom = window.scrollY + window.innerHeight - 10;
        const viewportLeft = window.scrollX + 10;
        const viewportRight = window.scrollX + window.innerWidth - 10;

        if (selectionRect.bottom + popupRect.height + 10 > window.innerHeight) {
          const above = selectionRect.top + window.scrollY - popupRect.height - 10;
          sentencePopup.style.top = `${Math.max(viewportTop, above)}px`;
        }
        if (parseFloat(sentencePopup.style.top) + popupRect.height > viewportBottom) {
          sentencePopup.style.top = `${Math.max(viewportTop, viewportBottom - popupRect.height)}px`;
        }
        if (parseFloat(sentencePopup.style.left) + popupRect.width > viewportRight) {
          sentencePopup.style.left = `${Math.max(viewportLeft, viewportRight - popupRect.width)}px`;
        }
      });
      
      attachBoxEvents(sentencePopup);
      const wantedLang = getTargetLang();
      if (sentencePopup._zhGetLang && sentencePopup._zhGetLang() !== wantedLang) {
        sentencePopup._zhSwitchLang(wantedLang);
      }
    }

  } catch (err) {
    if (requestId !== translationRequestId) return;

    console.error("Sentence translation failed:", err);
    showTranslationError(isLongText);
  }
}

  window.VZ.config.subscribe((cfg, changedKeys) => {
    if (changedKeys.includes("language")) {
      if (selectionIcon) {
        selectionIcon.title = t("sentence.selectionTitle");
        selectionIcon.setAttribute("aria-label", t("sentence.selectionTitle"));
      }
      if (sentenceModalOverlay) {
        if (i18n()) i18n().apply(sentenceModalOverlay);
        const modalContent = sentenceModalOverlay.querySelector("#zh-sentence-modal-content");
        if (modalContent && modalContent._zhApplyLanguage) {
          modalContent._zhApplyLanguage();
        }
      }
      if (sentencePopup) {
        if (i18n()) i18n().apply(sentencePopup);
        if (sentencePopup._zhApplyLanguage) sentencePopup._zhApplyLanguage();
      }
      const viewVisible =
        (sentencePopup && sentencePopup.classList.contains("zh-visible")) ||
        (sentenceModalOverlay && sentenceModalOverlay.classList.contains("zh-visible"));
      if (viewVisible && lastErrorLong !== null) {
        showTranslationError(lastErrorLong);
      }
    }
    if (changedKeys.includes("sentence")) {
      const target = getTargetLang();
      if (
        sentencePopup &&
        sentencePopup.classList.contains("zh-visible") &&
        sentencePopup._zhSwitchLang
      ) {
        sentencePopup._zhSwitchLang(target);
      }
      const modalContent = sentenceModalOverlay?.querySelector("#zh-sentence-modal-content");
      if (
        sentenceModalOverlay &&
        sentenceModalOverlay.classList.contains("zh-visible") &&
        modalContent &&
        modalContent._zhSwitchLang
      ) {
        modalContent._zhSwitchLang(target);
      }
    }
    if (!changedKeys.includes("appearance")) return;
    if (selectionIcon) syncPopupElement(selectionIcon, "zh-selection-icon", cfg);
    if (sentencePopup) syncPopupElement(sentencePopup, "zh-sentence-popup", cfg);
    if (sentenceModalOverlay) {
      syncPopupElement(sentenceModalOverlay, "zh-report-overlay", cfg);
    }
  });

  return {
    handleMouseUpSelection,
    hideSentenceModal,
    hideSelectionIcon
  };
})();
