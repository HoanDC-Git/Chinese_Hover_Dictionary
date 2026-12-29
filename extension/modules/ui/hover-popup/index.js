window.VZ = window.VZ || {};
window.VZ.ui = window.VZ.ui || {};

window.VZ.ui.hoverPopup = (function() {
  let popupElement = null;
  let hideTimer = null;
  let toastElement = null;
  let activeHighlights = [];
  
  const getCfg = () => window.VZ.config.get();
  const i18n = () => window.VZ.i18n;
  const t = (key, vars) => (i18n() ? i18n().t(key, vars) : key);
  const escapeHtml = (value) =>
    String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[ch]);
  const applyTheme = (el, cfg = getCfg()) => {
    if (el && window.VZ.theme) {
      window.VZ.theme.applyToElement(el, cfg.theme);
    }
  };
  const showReportModal = (w) => window.VZ.ui.report?.show(w);
  const showStrokePopup = (c, e) => window.VZ.ui.stroke?.show(c, e);
  const hideStrokePopup = () => window.VZ.ui.stroke?.hide();

  let currentLongestMatch = "";
  let lastLookup = null;
  let hoveredCharRects = [];
  let hoveredCharCenterX = 0;
  let hoveredCharCenterY = 0;
// Create popup and highlight overlay container elements
function createUIElements() {
  if (!popupElement) {
    popupElement = document.createElement("div");
    popupElement.className = `zh-hover-popup zh-theme-${getCfg().theme} zh-font-${getCfg().fontFamily} zh-size-${getCfg().fontSize}`;
    applyTheme(popupElement);
    document.body.appendChild(popupElement);

    // Keep popup open when mouse is over it
    popupElement.addEventListener("mouseenter", () => {
      if (hideTimer) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
    });

    // Start hide timer when mouse leaves popup, unless the user is selecting
    // text inside it (the card must stay open for copy/selection).
    popupElement.addEventListener("mouseleave", () => {
      if (!hideTimer && !isSelectionInsidePopup()) {
        hideTimer = setTimeout(hidePopup, 150); // 150ms delay
      }
    });

    // Event delegation for speaker and report button clicks inside popup
    popupElement.addEventListener("click", (e) => {
      const speaker = e.target.closest(".zh-hover-speaker");
      if (speaker) {
        const word = speaker.getAttribute("data-word");
        if (word) VZ.services.tts.speakWord(word, speaker);
        return;
      }

      const reportBtn = e.target.closest(".zh-hover-report-btn");
      if (reportBtn) {
        const word = reportBtn.getAttribute("data-word");
        if (word) {
          hidePopup();
          showReportModal(word);
        }
        return;
      }
    });

    // Event delegation for stroke order hover
    popupElement.addEventListener("mouseover", (e) => {
      const charSpan = e.target.closest(".zh-char");
      if (charSpan) {
        const char = charSpan.getAttribute("data-char");
        if (/[\u3007\u4e00-\u9fa5]/.test(char)) {
          if (VZ.ui.stroke.strokeHideTimer) {
            clearTimeout(VZ.ui.stroke.strokeHideTimer);
            VZ.ui.stroke.strokeHideTimer = null;
          }
          if (VZ.ui.stroke.strokeHoverTimer) clearTimeout(VZ.ui.stroke.strokeHoverTimer);
          VZ.ui.stroke.strokeHoverTimer = setTimeout(() => {
            showStrokePopup(char, charSpan);
          }, 500);
        }
      }
    });

    popupElement.addEventListener("mouseout", (e) => {
      const charSpan = e.target.closest(".zh-char");
      if (charSpan) {
        if (VZ.ui.stroke.strokeHoverTimer) {
          clearTimeout(VZ.ui.stroke.strokeHoverTimer);
          VZ.ui.stroke.strokeHoverTimer = null;
        }
        if (!VZ.ui.stroke.strokeHideTimer) {
          VZ.ui.stroke.strokeHideTimer = setTimeout(hideStrokePopup, 200);
        }
      }
    });
  }
}

// Update popup classes when settings change
function updatePopupClasses() {
  const cfg = getCfg();
  if (popupElement) {
    const isVisible = popupElement.classList.contains("zh-visible");
    popupElement.className = `zh-hover-popup zh-theme-${cfg.theme} zh-font-${cfg.fontFamily} zh-size-${cfg.fontSize}`;
    if (isVisible) {
      popupElement.classList.add("zh-visible");
    }
    applyTheme(popupElement, cfg);
  }
  activeHighlights.forEach((el) => applyTheme(el, cfg));
  if (toastElement) applyTheme(toastElement, cfg);
}

// Render lookup matches inside popup
function renderPopup(matches, definitions, originalMatches = {}) {
  const cfg = getCfg();
  const lang = i18n() ? i18n().normalizeLang(cfg.preferredLang) : "vi";
  lastLookup = { matches, definitions, originalMatches };
  const speakKeys = [cfg.keys.speak1, cfg.keys.speak2, cfg.keys.speak3, cfg.keys.speak4];
  let html = "";
  let wordIndex = 0;

  for (const word of matches) {
    const wordDefs = definitions[word];
    if (!wordDefs || !wordDefs.length) continue;

    const displayWord = originalMatches[word] || word;
    const displayChars = Array.from(displayWord);
    const simpChars = Array.from(word);
    const speakKeyHint = wordIndex < speakKeys.length && speakKeys[wordIndex]
      ? String(speakKeys[wordIndex]).toUpperCase()
      : "";
    const speakLabel = speakKeyHint
      ? t("common.pronounceShortcut", { key: speakKeyHint })
      : t("common.pronounce");
    const reportLabel = t("common.reportWord");

    let defsHtml = "";
    let lastPinyin = null;
    for (const def of wordDefs) {
      const [pinyin, pos, meaning_vi, meaning_en, rawHsk] = def;
      const formattedPinyin = VZ.utils.text.formatPinyin(pinyin || "");
      const hskLevel = VZ.utils.text.normalizeHskLevel(rawHsk);
      const posLayout = i18n()
        ? i18n().getPosMeaningGroups(pos, meaning_vi, meaning_en, lang)
        : {
            grouped: false,
            posLabels: pos ? [String(pos)] : [],
            meaningRows: [
              {
                lang: "vi",
                text: meaning_vi || "",
                primary: true,
                secondary: false,
              },
            ],
          };

      const showPinyin = formattedPinyin !== lastPinyin;
      lastPinyin = formattedPinyin;

      const renderMeaningRow = (row) => {
        const chipTitle = t(`lang.${row.lang}`);
        return `
          <div class="zh-hover-meaning-row ${row.primary ? "is-primary" : "is-secondary"}" data-lang="${row.lang}">
            <span class="zh-hover-lang-label" title="${escapeHtml(chipTitle)}">${row.lang.toUpperCase()}</span>
            <span class="zh-hover-meaning-text" lang="${row.lang}">${escapeHtml(row.text)}</span>
          </div>
        `;
      };

      const pinyinHtml = showPinyin
        ? `<span class="zh-hover-pinyin">${formattedPinyin}</span>`
        : "";
      const hskHtml = hskLevel
        ? `<span class="zh-hover-hsk">HSK ${hskLevel}</span>`
        : "";

      let defBodyHtml = "";
      if (posLayout.grouped) {
        const groupsHtml = posLayout.groups
          .map(
            (group) => `
              <div class="zh-hover-sense-group">
                <div class="zh-hover-sense-pos"><span class="zh-hover-pos">${escapeHtml(group.posLabel)}</span></div>
                <div class="zh-hover-sense-meanings">${group.rows
                  .map(renderMeaningRow)
                  .join("")}</div>
              </div>
            `,
          )
          .join("");
        defBodyHtml = `
          ${
            pinyinHtml || hskHtml
              ? `<div class="zh-hover-header-bottom">${pinyinHtml}${hskHtml}</div>`
              : ""
          }
          <div class="zh-hover-sense-groups">${groupsHtml}</div>
        `;
      } else {
        const posHtml = posLayout.posLabels.length
          ? `<div class="zh-hover-pos-list">${posLayout.posLabels
              .map(
                (label) =>
                  `<span class="zh-hover-pos">${escapeHtml(label)}</span>`,
              )
              .join("")}</div>`
          : "";
        const stacked = posLayout.posLabels.length >= 3;
        const headerHtml = stacked
          ? `
            <div class="zh-hover-header-bottom is-stacked">
              ${
                pinyinHtml || hskHtml
                  ? `<div class="zh-hover-meta-row">${pinyinHtml}${hskHtml}</div>`
                  : ""
              }
              ${posHtml}
            </div>
          `
          : `<div class="zh-hover-header-bottom">${pinyinHtml}${posHtml}${hskHtml}</div>`;
        defBodyHtml = `
          ${headerHtml}
          ${posLayout.meaningRows.map(renderMeaningRow).join("")}
        `;
      }

      defsHtml += `
        <div class="zh-hover-def zh-hover-meanings">
          ${defBodyHtml}
        </div>
      `;
    }

    html += `
      <div class="zh-hover-item">
        <div class="zh-hover-header">
          <div class="zh-hover-header-top">
            <span class="zh-hover-word">${displayChars
              .map(
                (char, i) =>
                  `<span class="zh-char${char === "仓" ? " zh-broken-char" : ""}" data-char="${char}" data-sim-char="${simpChars[i] || char}">${char}</span>`,
              )
              .join("")}</span>
            <div class="zh-hover-actions">
              ${
                cfg.enableQuickActions
                  ? `
              <button class="zh-hover-speaker" type="button" data-word="${displayWord}" title="${escapeHtml(speakLabel)}" aria-label="${escapeHtml(speakLabel)}">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77zm-3 0L5 8H1v8h4l6 4.77V3.23zM16.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"/></svg>
              </button>
              `
                  : ""
              }
              <button class="zh-hover-report-btn" type="button" data-word="${word}" title="${escapeHtml(reportLabel)}" aria-label="${escapeHtml(reportLabel)}">
                <svg xmlns="http://www.w3.org/2000/svg" height="18px" viewBox="0 -960 960 960" width="18px" fill="currentColor" aria-hidden="true"><path d="M480-280q17 0 28.5-11.5T520-320q0-17-11.5-28.5T480-360q-17 0-28.5 11.5T440-320q0 17 11.5 28.5T480-280Zm-40-160h80v-240h-80v240ZM330-120 120-330v-300l210-210h300l210 210v300L630-120H330Zm34-80h232l164-164v-232L596-760H364L200-596v232l164 164Zm116-280Z"/></svg>
              </button>
            </div>
          </div>
        </div>
        ${defsHtml}
      </div>
    `;
    wordIndex++;
  }

  popupElement.innerHTML = html;

  // The popup element is reused between words and is itself the scroll
  // container (max-height + overflow-y). Without this reset, a new lookup
  // keeps the previous word's scroll offset and can open halfway down its
  // meanings.
  popupElement.scrollTop = 0;
  popupElement.scrollLeft = 0;
}
// Hide popup and remove highlights
function hidePopup() {
  if (popupElement) {
    popupElement.classList.remove("zh-visible");
  }
  hideStrokePopup();
  clearHighlights();
  currentLongestMatch = "";
  hoveredCharRects = [];
  hoveredCharCenterX = 0;
  hoveredCharCenterY = 0;
}

// Highlight the matched text span (handles multiple client rects for wrapped text)
function highlightTextRange(charMap, length) {
  clearHighlights();
  if (!charMap || charMap.length === 0 || length === 0) return;

  try {
    // Collect all character rects individually to bypass Firefox Range bugs
    let allRects = [];
    for (let i = 0; i < length; i++) {
      if (i >= charMap.length) break;
      const charInfo = charMap[i];
      const range = document.createRange();
      range.setStart(charInfo.node, charInfo.offset);
      range.setEnd(charInfo.node, charInfo.offset + 1);

      const rects = range.getClientRects();
      for (const rect of rects) {
        if (rect.width > 0 && rect.height > 0) {
          allRects.push({
            left: rect.left,
            right: rect.right,
            top: rect.top,
            bottom: rect.bottom,
            width: rect.width,
            height: rect.height,
          });
        }
      }
    }

    if (allRects.length === 0) return;

    // Merge adjacent rects on the same line to form continuous highlight blocks
    let mergedRects = [];
    let currentRect = { ...allRects[0] };

    for (let i = 1; i < allRects.length; i++) {
      const rect = allRects[i];
      // If rect is on the same line (top and bottom within 5px) and horizontally adjacent
      if (
        Math.abs(rect.top - currentRect.top) < 5 &&
        Math.abs(rect.bottom - currentRect.bottom) < 5 &&
        rect.left <= currentRect.right + 5
      ) {
        // Merge
        currentRect.right = Math.max(currentRect.right, rect.right);
        currentRect.width = currentRect.right - currentRect.left;
        currentRect.top = Math.min(currentRect.top, rect.top);
        currentRect.bottom = Math.max(currentRect.bottom, rect.bottom);
        currentRect.height = currentRect.bottom - currentRect.top;
      } else {
        mergedRects.push(currentRect);
        currentRect = { ...rect };
      }
    }
    mergedRects.push(currentRect);

    // Render the merged highlight overlays
    for (const rect of mergedRects) {
      const el = document.createElement("div");
      el.className = "zh-highlight-overlay";
      applyTheme(el);
      // Using position: fixed, so we use viewport coordinates directly
      el.style.left = `${rect.left}px`;
      el.style.top = `${rect.top}px`;
      el.style.width = `${rect.width}px`;
      el.style.height = `${rect.height}px`;
      document.body.appendChild(el);
      activeHighlights.push(el);
    }
  } catch (err) {
    console.error("Failed to highlight text range:", err);
  }
}

// Clear all active highlight overlay elements
function clearHighlights() {
  for (const el of activeHighlights) {
    el.remove();
  }
  activeHighlights = [];
}
// Display toast notification
function showToast(text) {
  if (!toastElement) {
    toastElement = document.createElement("div");
    toastElement.className = "zh-copied-toast";
    document.body.appendChild(toastElement);
  }
  applyTheme(toastElement);
  toastElement.innerText = text;
  toastElement.classList.add("zh-visible");

  if (toastElement._timer) {
    clearTimeout(toastElement._timer);
  }
  toastElement._timer = setTimeout(() => {
    toastElement.classList.remove("zh-visible");
  }, 1500);
}

// True while the user has a non-collapsed selection wholly inside the card.
// Page selections are intentionally excluded so they still close the card.
function isSelectionInsidePopup(selection = window.getSelection()) {
  if (
    !popupElement ||
    !popupElement.classList.contains("zh-visible") ||
    !selection ||
    selection.isCollapsed ||
    selection.rangeCount === 0
  ) {
    return false;
  }
  const { anchorNode, focusNode } = selection;
  return !!(
    anchorNode &&
    focusNode &&
    popupElement.contains(anchorNode) &&
    popupElement.contains(focusNode)
  );
}

// Helper to start the delay timer to hide the popup
function startHideTimer(x, y) {
  if (isSelectionInsidePopup()) {
    clearHideTimer();
    return;
  }
  if (!hideTimer) {
    hideTimer = setTimeout(() => {
      hideTimer = null;
      if (isSelectionInsidePopup()) return;
      // Double check if mouse didn't enter the popup during the delay
      const elementUnderMouse = document.elementFromPoint(x, y);
      if (popupElement && popupElement.contains(elementUnderMouse)) {
        return;
      }
      hidePopup();
    }, 150); // 150ms transition buffer
  }
}

// Position popup near hovered character center and do boundary checks
function updatePopupPosition(targetX, targetY) {
  if (!popupElement) return;

  // Clear any height constraint left over from a previous small-viewport placement.
  // The size classes in common.css set max-height with !important, so the
  // dynamic cap must be applied with priority too.
  popupElement.style.removeProperty("max-height");
  popupElement.style.removeProperty("max-width");

  // Temporarily show popup to compute width/height
  popupElement.style.visibility = "hidden";
  popupElement.style.display = "flex";
  popupElement.classList.add("zh-visible");

  const measure = () => ({
    width: popupElement.offsetWidth || 300,
    height: popupElement.offsetHeight || 150
  });
  let { width: popupWidth, height: popupHeight } = measure();

  let left, top;

  if (hoveredCharRects && hoveredCharRects.length > 0) {
    const rect = hoveredCharRects[0];
    // With position: fixed, we use viewport coordinates directly
    const charTop = rect.top;
    const charBottom = rect.bottom;
    const charLeft = rect.left;
    const charRight = rect.right;

    const offset = 4; // Giữ nguyên khoảng cách cũ là 4px
    // Match the 10px viewport clamp below so the available height never gets
    // clipped back and the 4px gap to the character is preserved exactly.
    const verticalEdge = 10;

    // Check if popup fits below character bottom in the viewport
    const viewportBottom = window.innerHeight;
    const availableBelow = Math.max(0, viewportBottom - charBottom - offset - verticalEdge);
    const availableAbove = Math.max(0, charTop - offset - verticalEdge);
    let placement = "";
    let tailClass = "";

    if (popupHeight <= availableBelow) {
      placement = "below";
    } else if (popupHeight <= availableAbove) {
      placement = "above";
    } else {
      // Neither side fits fully (small viewport / tall popup). Shrink the
      // popup on the roomier side instead of clamping it on top of the
      // hovered character, so the character stays visible and readable.
      const placeBelow = availableBelow >= availableAbove;
      const available = placeBelow ? availableBelow : availableAbove;
      if (available >= 80) {
        popupElement.style.setProperty(
          "max-height",
          `${Math.floor(available)}px`,
          "important",
        );
        popupHeight = measure().height;
        placement = placeBelow ? "below" : "above";
      } else {
        placement = placeBelow ? "below" : "above";
      }
    }

    if (placement === "below") {
      // Normal: Top edge of popup is slightly below bottom edge of character
      top = charBottom + offset;
      tailClass = "zh-tail-top-";
    } else {
      // Near viewport bottom: Bottom edge of popup is slightly above top edge of character
      top = charTop - offset - popupHeight;
      tailClass = "zh-tail-bottom-";
    }

    // Position horizontally: prefer right, fallback to left if it overflows viewport right margin
    const viewportRight = charRight;
    if (viewportRight + 10 + popupWidth <= window.innerWidth) {
      // Place completely to the right of the character
      left = charRight - 8;
      tailClass += "left";
    } else {
      // Place completely to the left of the character
      left = charLeft - popupWidth + 8;
      tailClass += "right";
    }

    // Clean up old tail classes
    popupElement.classList.remove(
      "zh-tail-top-left",
      "zh-tail-top-right",
      "zh-tail-bottom-left",
      "zh-tail-bottom-right",
    );
    popupElement.classList.add(tailClass);
  } else {
    // Fallback to mouse coordinates if character rect is not available
    left = targetX + 15;
    top = targetY - popupHeight / 2;
    popupElement.classList.remove(
      "zh-tail-top-left",
      "zh-tail-top-right",
      "zh-tail-bottom-left",
      "zh-tail-bottom-right",
    );
  }

  // Prevent popup from extending beyond viewport left/right edges
  const minLeft = 10;
  const maxLeft = Math.max(minLeft, window.innerWidth - popupWidth - 10);

  if (left < minLeft) left = minLeft;
  if (left > maxLeft) left = maxLeft;

  // Prevent popup from extending beyond viewport top/bottom edges
  const minTop = 10;
  const maxTop = Math.max(minTop, window.innerHeight - popupHeight - 10);

  if (top < minTop) top = minTop;
  if (top > maxTop) top = maxTop;

  popupElement.style.display = "";
  popupElement.style.visibility = "";
  popupElement.style.left = `${left}px`;
  popupElement.style.top = `${top}px`;
  popupElement.classList.add("zh-visible");
}

  function clearHideTimer() {
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
  }

  function refreshLanguage() {
    if (!lastLookup || !popupElement) return;
    if (!popupElement.classList.contains("zh-visible")) return;
    renderPopup(lastLookup.matches, lastLookup.definitions, lastLookup.originalMatches);
  }

  if (window.VZ.config && typeof window.VZ.config.subscribe === "function") {
    window.VZ.config.subscribe((cfg, changedKeys) => {
      if (changedKeys.includes("language")) refreshLanguage();
    });
  }

  return {
    createUIElements,
    updatePopupClasses,
    renderPopup,
    hidePopup,
    highlightTextRange,
    clearHighlights,
    showToast,
    refreshLanguage,
    startHideTimer,
    clearHideTimer,
    isSelectionInside: isSelectionInsidePopup,
    updatePopupPosition,
    get popupElement() { return popupElement; },
    get currentLongestMatch() { return currentLongestMatch; },
    set currentLongestMatch(v) { currentLongestMatch = v; },
    get hoveredCharRects() { return hoveredCharRects; },
    set hoveredCharRects(v) { hoveredCharRects = v; },
    get hoveredCharCenterX() { return hoveredCharCenterX; },
    set hoveredCharCenterX(v) { hoveredCharCenterX = v; },
    get hoveredCharCenterY() { return hoveredCharCenterY; },
    set hoveredCharCenterY(v) { hoveredCharCenterY = v; }
  };
})();
