window.VZ = window.VZ || {};
window.VZ.ui = window.VZ.ui || {};

window.VZ.ui.guide = (function() {
  const getCfg = () => window.VZ.config.get();
  const t = (key, vars) => (window.VZ.i18n ? window.VZ.i18n.t(key, vars) : key);
  const applyTheme = (el, cfg = getCfg()) => {
    if (el && window.VZ.theme) {
      window.VZ.theme.applyToElement(el, cfg.theme);
    }
  };

  let guideElement = null;
  let guideHideTimer = null;
  let watchMouseForGuide = false;
  function show() { showGuidePanel(); }
  function hide() { hideGuidePanel(); }
  function renderContent() { renderGuidePanelContent(); }
function syncGuideClasses() {
  if (!guideElement) return;
  const cfg = getCfg();
  const visible = guideElement.classList.contains("zh-visible");
  guideElement.className = `zh-guide-panel zh-theme-${cfg.theme} zh-size-${cfg.fontSize}`;
  if (visible) guideElement.classList.add("zh-visible");
  applyTheme(guideElement, cfg);
}

// Render the guide panel content dynamically using the current getCfg().active key bindings
function renderGuidePanelContent() {
  if (!guideElement) return;
  syncGuideClasses();

  const upKey = getCfg().keys.up.toUpperCase();
  const downKey = getCfg().keys.down.toUpperCase();
  const leftKey = getCfg().keys.left.toUpperCase();
  const rightKey = getCfg().keys.right.toUpperCase();
  const copyKey = getCfg().keys.copy.toUpperCase();
  const speak1 = getCfg().keys.speak1.toUpperCase();
  const speak2 = getCfg().keys.speak2.toUpperCase();
  const speak3 = getCfg().keys.speak3.toUpperCase();
  const speak4 = getCfg().keys.speak4.toUpperCase();
  const isMac = navigator.userAgent.toLowerCase().includes("mac");
  const toggleActiveKey = getCfg().keys.toggleActive.toUpperCase();
  const toggleActiveText =
    getCfg().toggleActiveModifier === "alt"
      ? `${isMac ? "OPTION ⌥" : "ALT"} + ${toggleActiveKey}`
      : toggleActiveKey;

  let nudgeHtml = "";
  if (getCfg().enableNudge) {
    nudgeHtml = `
      <div class="zh-guide-shortcut">
        <div class="zh-guide-key-group">
          <span class="zh-guide-key">${upKey}</span>
          <span class="zh-guide-key">${leftKey}</span>
          <span class="zh-guide-key">${downKey}</span>
          <span class="zh-guide-key">${rightKey}</span>
        </div>
        <span>${t("guide.movePopup")}</span>
      </div>
    `;
  }

  let copyHtml = "";
  let speakHtml = "";
  if (getCfg().enableQuickActions) {
    copyHtml = `
      <div class="zh-guide-shortcut">
        <span class="zh-guide-key">${copyKey}</span>
        <span>${t("guide.copyText")}</span>
      </div>
    `;
    speakHtml = `
      <div class="zh-guide-shortcut">
        <div class="zh-guide-key-group">
          <span class="zh-guide-key">${speak1}</span>
          <span class="zh-guide-key">${speak2}</span>
          <span class="zh-guide-key">${speak3}</span>
          <span class="zh-guide-key">${speak4}</span>
        </div>
        <span>${t("guide.pronounce")}</span>
      </div>
    `;
  }
  const optionsKeyText = isMac ? "Option ⌥ + W" : "Alt + W";
  const settingsHint = t("guide.settingsHint", { keys: optionsKeyText });

  guideElement.innerHTML = `
    <div class="zh-guide-title">${t("guide.title")}</div>
    <div class="zh-guide-section">
      <div style="display: flex; align-items: flex-start; gap: 8px; margin-bottom: 8px;">
        <svg xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="currentColor" style="flex-shrink: 0; margin-top: 2px; color: var(--zh-info);"><path d="M440-280h80v-240h-80v240Zm68.5-331.5Q520-623 520-640t-11.5-28.5Q497-680 480-680t-28.5 11.5Q440-657 440-640t11.5 28.5Q463-600 480-600t28.5-11.5ZM480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Z"/></svg>
        <div><b>${t("guide.howToLabel")}</b> ${t("guide.howToText")}</div>
      </div>
    <div class="zh-guide-shortcut">
      <span>${t("guide.hoverStroke")}</span>
    </div>
    <div class="zh-guide-shortcut">
      <span>${t("guide.clickDecomp")}</span>
    </div>
      ${copyHtml}
      <div class="zh-guide-shortcut">
        <span class="zh-guide-key">${toggleActiveText}</span>
        <span>${t("guide.toggleActive")}</span>
      </div>
      ${speakHtml}
      ${nudgeHtml}
      <div class="zh-guide-hint">
        ${settingsHint}
      </div>
    </div>
  `;
}

// Create and show guide panel on the left
function createGuidePanel() {
  if (!guideElement) {
    guideElement = document.createElement("div");
    guideElement.className = `zh-guide-panel zh-theme-${getCfg().theme} zh-size-${getCfg().fontSize}`;
    applyTheme(guideElement);
    document.body.appendChild(guideElement);

    // Keep guide open on hover
    guideElement.addEventListener("mouseenter", () => {
      if (guideHideTimer) {
        clearTimeout(guideHideTimer);
        guideHideTimer = null;
      }
    });

    // Hide guide 0.75s after leaving it
    guideElement.addEventListener("mouseleave", () => {
      if (!guideHideTimer) {
        guideHideTimer = setTimeout(hideGuidePanel, 750);
      }
    });
  }

  // Render content with current keybindings
  renderGuidePanelContent();
}

function showGuidePanel() {
  createGuidePanel();
  guideElement.classList.add("zh-visible");
  watchMouseForGuide = true; // Wait for mouse to move into viewport to hide it

  if (guideHideTimer) {
    clearTimeout(guideHideTimer);
    guideHideTimer = null;
  }
}

function hideGuidePanel() {
  if (guideElement) {
    guideElement.classList.remove("zh-visible");
  }
  if (guideHideTimer) {
    clearTimeout(guideHideTimer);
    guideHideTimer = null;
  }
}

  return {
    show,
    hide,
    renderContent,
    get watchMouseForGuide() { return watchMouseForGuide; },
    set watchMouseForGuide(v) { watchMouseForGuide = v; },
    get guideHideTimer() { return guideHideTimer; },
    set guideHideTimer(v) { guideHideTimer = v; }
  };
})();
