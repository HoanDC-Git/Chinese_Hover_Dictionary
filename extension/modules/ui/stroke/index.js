window.VZ = window.VZ || {};
window.VZ.ui = window.VZ.ui || {};

window.VZ.ui.stroke = (function() {
  const getCfg = () => window.VZ.config.get();
  const t = (key, vars) => (window.VZ.i18n ? window.VZ.i18n.t(key, vars) : key);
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

  let strokePopupElement = null;
  let hanziWriterInstance = null;
  let strokeHideTimer = null;
  let strokeHoverTimer = null;
  let strokeStateTimer = null;
  let strokeShowSeq = 0;
  let lastChar = "";
  let lastAnchor = null;
  let lastState = "idle";
  let lastStateChar = "";

  function setStrokeState(state, char = "") {
    lastState = state;
    lastStateChar = char;
    if (!strokePopupElement) return;
    const stateEl = strokePopupElement.querySelector("#zh-stroke-state");
    if (!stateEl) return;

    if (state === "ready" || state === "idle") {
      stateEl.hidden = true;
      stateEl.innerHTML = "";
      return;
    }

    stateEl.hidden = false;
    if (state === "loading") {
      stateEl.innerHTML = `
        <div class="zh-decomp-spinner"></div>
        <div class="zh-stroke-state-text">${escapeHtml(t("stroke.loading"))}</div>
      `;
      return;
    }

    const noDataText = char
      ? t("stroke.noDataFor", { char })
      : t("stroke.noData");
    stateEl.innerHTML = `
      <div class="zh-no-stroke">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9"></circle>
          <path d="M12 8h.01M11.5 11.5H12V16h.5"></path>
        </svg>
        <span>${escapeHtml(noDataText)}</span>
      </div>
    `;
  }

// Create and show stroke order popup
function show(char, anchorEl) {
  lastChar = char;
  lastAnchor = anchorEl;
  if (!strokePopupElement) {
    strokePopupElement = document.createElement("div");
    strokePopupElement.className = `zh-stroke-popup zh-theme-${getCfg().theme} zh-size-${getCfg().fontSize}`;
    applyTheme(strokePopupElement);
    strokePopupElement.innerHTML = `
      <div class="zh-stroke-target" id="zh-stroke-target"></div>
      <div class="zh-stroke-state" id="zh-stroke-state" hidden></div>
    `;
    document.body.appendChild(strokePopupElement);

    strokePopupElement.addEventListener("mouseenter", () => {
      if (strokeHideTimer) {
        clearTimeout(strokeHideTimer);
        strokeHideTimer = null;
      }
    });
    strokePopupElement.addEventListener("mouseleave", () => {
      if (!strokeHideTimer) {
        strokeHideTimer = setTimeout(VZ.ui.stroke.hide, 200);
      }
    });
  }

  strokePopupElement.className = `zh-stroke-popup zh-theme-${getCfg().theme} zh-size-${getCfg().fontSize}`;
  applyTheme(strokePopupElement);

  if (strokeStateTimer) {
    clearTimeout(strokeStateTimer);
    strokeStateTimer = null;
  }

  const strokeTarget = strokePopupElement.querySelector("#zh-stroke-target");
  const seq = ++strokeShowSeq;
  const failStroke = () => {
    if (seq !== strokeShowSeq) return;
    if (strokeStateTimer) {
      clearTimeout(strokeStateTimer);
      strokeStateTimer = null;
    }
    setStrokeState("error", char);
  };

  setStrokeState("loading", char);

  if (typeof HanziWriter === "undefined") {
    console.error("HanziWriter library is not loaded.");
    failStroke();
    return;
  }

  strokeTarget.innerHTML = "";

  const rect = anchorEl.getBoundingClientRect();
  const popupWidth = strokePopupElement.offsetWidth || 140;
  const popupHeight = strokePopupElement.offsetHeight || 140;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const edge = 10;
  const gap = 8;
  let vLeft;
  let vTop;

  const hoverPopup = anchorEl.closest ? anchorEl.closest(".zh-hover-popup") : null;
  if (hoverPopup) {
    // The stroke preview is opened from a character inside the hover popup,
    // so placing it under the character would cover the popup itself. Put it
    // beside the hover popup instead, falling back to above/below when the
    // viewport is too narrow.
    const pr = hoverPopup.getBoundingClientRect();
    vTop = Math.min(Math.max(rect.top - 12, pr.top), vh - popupHeight - edge);
    if (pr.right + gap + popupWidth <= vw - edge) {
      vLeft = pr.right + gap;
    } else if (pr.left - gap - popupWidth >= edge) {
      vLeft = pr.left - gap - popupWidth;
    } else if (pr.top - gap - popupHeight >= edge) {
      vLeft = pr.left;
      vTop = pr.top - gap - popupHeight;
    } else {
      vLeft = pr.left;
      vTop = pr.bottom + gap;
    }
  } else {
    vLeft = rect.left - 60 + rect.width / 2;
    vTop = rect.bottom + gap;
  }

  // Keep stroke popup within viewport (use the rendered size so CSS
  // breakpoints or user zoom can change it without breaking positioning).
  vLeft = Math.min(Math.max(vLeft, edge), Math.max(edge, vw - popupWidth - edge));
  vTop = Math.min(Math.max(vTop, edge), Math.max(edge, vh - popupHeight - edge));
  const left = vLeft + window.scrollX;
  const top = vTop + window.scrollY;

  strokePopupElement.style.top = `${top}px`;
  strokePopupElement.style.left = `${left}px`;
  strokePopupElement.classList.add("zh-visible");

  const strokeStyle = getComputedStyle(strokePopupElement);
  const strokeColor = strokeStyle.getPropertyValue("--zh-stroke-color").trim();
  const outlineColor = strokeStyle.getPropertyValue("--zh-stroke-outline").trim();
  const targetSize = getCfg().fontSize === "small" ? 100 : getCfg().fontSize === "large" ? 144 : 120;
  strokeTarget.style.width = `${targetSize}px`;
  strokeTarget.style.height = `${targetSize}px`;

  try {
    strokeStateTimer = setTimeout(failStroke, 8000);
    hanziWriterInstance = HanziWriter.create(strokeTarget, char, {
      width: targetSize,
      height: targetSize,
      padding: 5,
      strokeColor: strokeColor,
      radicalColor: strokeColor,
      outlineColor: outlineColor,
      strokeAnimationSpeed: parseFloat(getCfg().strokeSpeed) || 1,
      delayBetweenStrokes: 150,
      delayBetweenLoops: 500,
      showOutline: true,
      onLoadCharDataSuccess: () => {
        if (seq !== strokeShowSeq) return;
        if (strokeStateTimer) {
          clearTimeout(strokeStateTimer);
          strokeStateTimer = null;
        }
        setStrokeState("ready");
      },
      onLoadCharDataError: failStroke,
    });

    hanziWriterInstance.loopCharacterAnimation();
  } catch (err) {
    console.log("Could not load HanziWriter for character:", char);
    failStroke();
  }
}

function hide() {
  strokeShowSeq++;
  if (strokeStateTimer) {
    clearTimeout(strokeStateTimer);
    strokeStateTimer = null;
  }
  if (strokePopupElement) {
    strokePopupElement.classList.remove("zh-visible");
  }
  if (
    hanziWriterInstance &&
    typeof hanziWriterInstance.cancelAnimation === "function"
  ) {
    hanziWriterInstance.cancelAnimation();
  }
}

  // Re-render size/theme and reposition while visible when settings change.
  if (window.VZ.config && typeof window.VZ.config.subscribe === "function") {
    window.VZ.config.subscribe((cfg, changedKeys) => {
      if (changedKeys.includes("language") && strokePopupElement) {
        if (
          strokePopupElement.classList.contains("zh-visible") &&
          lastState !== "ready" &&
          lastState !== "idle"
        ) {
          setStrokeState(lastState, lastStateChar);
        }
      }
      if (!changedKeys.includes("appearance")) return;
      if (!strokePopupElement) return;
      if (
        strokePopupElement.classList.contains("zh-visible") &&
        lastChar &&
        lastAnchor &&
        document.contains(lastAnchor)
      ) {
        show(lastChar, lastAnchor);
        return;
      }
      const visible = strokePopupElement.classList.contains("zh-visible");
      strokePopupElement.className = "zh-stroke-popup zh-theme-" + cfg.theme + " zh-size-" + cfg.fontSize;
      if (visible) strokePopupElement.classList.add("zh-visible");
      applyTheme(strokePopupElement, cfg);
    });
  }

  return {
    show,
    hide,
    get strokeHideTimer() { return strokeHideTimer; },
    set strokeHideTimer(v) { strokeHideTimer = v; },
    get strokeHoverTimer() { return strokeHoverTimer; },
    set strokeHoverTimer(v) { strokeHoverTimer = v; }
  };
})();
