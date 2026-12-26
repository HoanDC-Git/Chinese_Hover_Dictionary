window.VZ = window.VZ || {};
window.VZ.ui = window.VZ.ui || {};

window.VZ.ui.report = (function() {
  const getCfg = () => window.VZ.config.get();
  const applyTheme = (el, cfg = getCfg()) => {
    if (el && window.VZ.theme) {
      window.VZ.theme.applyToElement(el, cfg.theme);
    }
  };

  let modalOverlay = null;
  let reportWord = "";
  let previousFocus = null;
  let lastFocusedOutside = null;
  let previousBodyOverflow = "";

  // Remember the last focused element that is not part of our own popups, so
  // closing the report can restore focus to the page even when it was opened
  // by clicking a button inside the hover popup.
  document.addEventListener(
    "focusin",
    (e) => {
      const target = e.target;
      if (
        target instanceof Element &&
        !target.closest(
          ".zh-hover-popup, .zh-report-overlay, .zh-stroke-popup, .zh-decomposition-panel, .zh-guide-panel",
        )
      ) {
        lastFocusedOutside = target;
      }
    },
    true,
  );

  function createReportModal() {
    if (document.getElementById("zh-report-overlay")) return;

    const overlay = document.createElement("div");
    overlay.id = "zh-report-overlay";
    overlay.className = "zh-report-overlay zh-theme-" + getCfg().theme + " zh-size-" + getCfg().fontSize;
    applyTheme(overlay);
    overlay.innerHTML = `
      <div class="zh-report-modal" role="dialog" aria-modal="true" aria-labelledby="zh-report-title">
        <div id="zh-report-form-view">
          <div class="zh-report-header">
            <span id="zh-report-title">Báo cáo lỗi từ vựng</span>
            <button type="button" class="zh-report-close-btn" title="Đóng" aria-label="Đóng">&times;</button>
          </div>
          <div class="zh-report-body">
            <p>Phản hồi của bạn giúp chúng tôi cải thiện từ điển. Vui lòng cho biết vấn đề của từ: <strong id="zh-report-word-display"></strong></p>
            <div class="zh-report-options">
              <label><input type="checkbox" value="Sai nghĩa"> Sai nghĩa</label>
              <div class="zh-report-textarea-container" id="container-Sai nghĩa">
                <div class="zh-report-textarea-wrapper">
                  <textarea class="zh-report-textarea" data-for="Sai nghĩa" placeholder="Ví dụ: Nghĩa của từ này nên là..."></textarea>
                </div>
              </div>

              <label><input type="checkbox" value="Lỗi âm thanh"> Lỗi âm thanh</label>
              <div class="zh-report-textarea-container" id="container-Lỗi âm thanh">
                <div class="zh-report-textarea-wrapper">
                  <textarea class="zh-report-textarea" data-for="Lỗi âm thanh" placeholder="Ví dụ: Giọng đọc bị méo tiếng..."></textarea>
                </div>
              </div>

              <label><input type="checkbox" value="Không có hoạt ảnh nét bút"> Không có hoạt ảnh nét bút</label>
              <div class="zh-report-textarea-container" id="container-Không có hoạt ảnh nét bút">
                <div class="zh-report-textarea-wrapper">
                  <textarea class="zh-report-textarea" data-for="Không có hoạt ảnh nét bút" placeholder="Nhập thêm chi tiết nếu cần..."></textarea>
                </div>
              </div>

              <label><input type="checkbox" value="Chiết tự sai"> Chiết tự sai</label>
              <div class="zh-report-textarea-container" id="container-Chiết tự sai">
                <div class="zh-report-textarea-wrapper">
                  <textarea class="zh-report-textarea" data-for="Chiết tự sai" placeholder="Ví dụ: Chữ này nên được chiết tự thành..."></textarea>
                </div>
              </div>

              <label><input type="checkbox" value="Khác"> Khác</label>
              <div class="zh-report-textarea-container" id="container-Khác">
                <div class="zh-report-textarea-wrapper">
                  <textarea class="zh-report-textarea" data-for="Khác" placeholder="Mô tả chi tiết vấn đề bạn gặp phải..."></textarea>
                </div>
              </div>
            </div>
            <div id="zh-report-status" class="zh-report-status" role="status" aria-live="polite"></div>
          </div>
          <div class="zh-report-footer">
            <button type="button" id="zh-report-cancel" class="zh-report-btn">Hủy</button>
            <button type="button" id="zh-report-submit" class="zh-report-btn zh-report-submit-btn" disabled>Gửi báo cáo</button>
          </div>
        </div>
        <div id="zh-report-loading-view" class="zh-report-loading-view" role="status" aria-live="polite" style="display: none;">
          <div class="zh-spinner zh-report-spinner" aria-hidden="true"></div>
          <h2 class="zh-report-loading-title">Đang gửi báo cáo...</h2>
          <p class="zh-report-loading-text">Vui lòng chờ trong giây lát.</p>
        </div>
        <div id="zh-report-success-view" class="zh-report-success-view" role="status" aria-live="polite" style="display: none;">
          <div class="zh-report-success-top">
            <div class="zh-report-success-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="32" height="32"><path fill="currentColor" d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
            </div>
            <h2 class="zh-report-success-title">Đã gửi báo cáo thành công!</h2>
            <p class="zh-report-success-text">Cảm ơn sự đóng góp của bạn!</p>
          </div>
          <div class="zh-report-success-bottom">
            <button type="button" id="zh-report-success-close" class="zh-report-success-btn">Đóng</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    modalOverlay = overlay;

    const closeBtn = overlay.querySelector(".zh-report-close-btn");
    const cancelBtn = overlay.querySelector("#zh-report-cancel");
    const successCloseBtn = overlay.querySelector("#zh-report-success-close");
    const submitBtn = overlay.querySelector("#zh-report-submit");
    const checkboxes = overlay.querySelectorAll("input[type='checkbox']");

    closeBtn.addEventListener("click", hideReportModal);
    cancelBtn.addEventListener("click", hideReportModal);
    successCloseBtn.addEventListener("click", hideReportModal);

    function checkEnableSubmit() {
      const anyChecked = Array.from(checkboxes).some((cb) => cb.checked);
      submitBtn.disabled = !anyChecked;
    }

    checkboxes.forEach((cb) => {
      cb.addEventListener("change", (e) => {
        checkEnableSubmit();
        const container = overlay.querySelector(
          `.zh-report-textarea-container[id="container-${e.target.value}"]`,
        );
        if (container) {
          if (e.target.checked) {
            container.classList.add("expanded");
            setTimeout(() => {
              const textarea = container.querySelector(".zh-report-textarea");
              if (textarea) textarea.focus();
            }, 150);
          } else {
            container.classList.remove("expanded");
          }
        }
      });
    });

    submitBtn.addEventListener("click", async () => {
      const selectedIssues = [];
      checkboxes.forEach((cb) => {
        if (cb.checked) {
          const text = overlay
            .querySelector(`.zh-report-textarea[data-for="${cb.value}"]`)
            .value.trim();
          selectedIssues.push(`- ${cb.value}: ${text || "Không có chi tiết"}`);
        }
      });

      if (selectedIssues.length === 0) {
        const status = document.getElementById("zh-report-status");
        status.textContent = "Vui lòng chọn ít nhất một vấn đề.";
        status.className = "zh-report-status zh-status-error";
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "Đang gửi...";
      showView("loading");

      try {
        const message = `Báo cáo lỗi cho từ: ${reportWord}\n\nChi tiết:\n${selectedIssues.join("\n")}`;
        const response = await fetch("https://formspree.io/f/mjgdbdkj", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message,
            source: "Chinese Hover Dictionary (Word Report)",
          }),
        });

        if (!response.ok) throw new Error("Gửi thất bại");

        showView("success");
        setTimeout(() => {
          const successBtn = document.getElementById("zh-report-success-close");
          if (successBtn) successBtn.focus();
        }, 0);
      } catch (error) {
        showView("form");
        const status = document.getElementById("zh-report-status");
        status.textContent = "Gặp lỗi khi gửi, hãy thử lại sau.";
        status.className = "zh-report-status zh-status-error";
        submitBtn.disabled = false;
        submitBtn.textContent = "Gửi báo cáo";
      }
    });

    // Close on outside click
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) hideReportModal();
    });

    // Escape closes the dialog; Tab is trapped inside the modal.
    overlay.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        hideReportModal();
        return;
      }
      if (e.key !== "Tab") return;
      const modal = overlay.querySelector(".zh-report-modal");
      if (!modal) return;
      const focusables = Array.from(
        modal.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && (document.activeElement === first || !overlay.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  }

  function showView(view) {
    if (!modalOverlay) return;
    const formView = modalOverlay.querySelector("#zh-report-form-view");
    const loadingView = modalOverlay.querySelector("#zh-report-loading-view");
    const successView = modalOverlay.querySelector("#zh-report-success-view");
    formView.style.display = view === "form" ? "flex" : "none";
    loadingView.style.display = view === "loading" ? "flex" : "none";
    successView.style.display = view === "success" ? "flex" : "none";
  }

  function show(word) {
    createReportModal();
    reportWord = word;
    const overlay = modalOverlay || document.getElementById("zh-report-overlay");
    if (!overlay) return;

    // Hide hover/stroke popups before opening the dialog so they can never
    // overlap or intercept clicks on the form.
    if (window.VZ?.ui?.hoverPopup?.hidePopup) window.VZ.ui.hoverPopup.hidePopup();
    if (window.VZ?.ui?.stroke?.hide) window.VZ.ui.stroke.hide();

    overlay.className = `zh-report-overlay zh-theme-${getCfg().theme} zh-size-${getCfg().fontSize}`;
    applyTheme(overlay);
    document.getElementById("zh-report-word-display").textContent = word;

    // Reset form
    showView("form");
    overlay
      .querySelectorAll("input[type='checkbox']")
      .forEach((cb) => (cb.checked = false));
    overlay
      .querySelectorAll(".zh-report-textarea-container")
      .forEach((c) => c.classList.remove("expanded"));
    overlay
      .querySelectorAll(".zh-report-textarea")
      .forEach((ta) => (ta.value = ""));
    const submitBtn = document.getElementById("zh-report-submit");
    submitBtn.disabled = true;
    submitBtn.textContent = "Gửi báo cáo";
    const status = document.getElementById("zh-report-status");
    status.textContent = "";
    status.className = "zh-report-status";

    // Remember focus so it can be restored after closing. If the trigger was
    // a button inside our popup (or just <body>), fall back to the last
    // focused page element.
    const active = document.activeElement;
    const isOwnUi = active && active.closest &&
      (active.closest(".zh-hover-popup, .zh-stroke-popup, .zh-decomposition-panel, .zh-guide-panel") ||
        active === document.body ||
        active === document.documentElement);
    if (active && active !== document.body && active !== document.documentElement && !isOwnUi) {
      previousFocus = active;
    } else if (lastFocusedOutside && document.contains(lastFocusedOutside)) {
      previousFocus = lastFocusedOutside;
    } else {
      previousFocus = null;
    }
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    overlay.classList.add("zh-visible");
    setTimeout(() => {
      const firstCheckbox = overlay.querySelector(".zh-report-options input[type='checkbox']");
      const closeBtn = overlay.querySelector(".zh-report-close-btn");
      (firstCheckbox || closeBtn)?.focus();
    }, 0);
  }

  function hideReportModal() {
    const overlay = modalOverlay || document.getElementById("zh-report-overlay");
    if (overlay) overlay.classList.remove("zh-visible");
    document.body.style.overflow = previousBodyOverflow || "";
    if (previousFocus && document.contains(previousFocus) && typeof previousFocus.focus === "function") {
      const el = previousFocus;
      previousFocus = null;
      try { el.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    }
  }

  window.VZ.config.subscribe((cfg, changedKeys) => {
    if (!changedKeys.includes("appearance")) return;
    const overlay = modalOverlay || document.getElementById("zh-report-overlay");
    if (!overlay) return;
    const visible = overlay.classList.contains("zh-visible");
    overlay.className = `zh-report-overlay zh-theme-${cfg.theme} zh-size-${cfg.fontSize}`;
    if (visible) overlay.classList.add("zh-visible");
    applyTheme(overlay, cfg);
  });

  return {
    show
  };
})();
