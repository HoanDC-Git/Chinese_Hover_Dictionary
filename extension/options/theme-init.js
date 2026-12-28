// Applies the saved options-page theme before first paint. The options theme
// follows the extension's own theme setting instead of the OS media query.
(function () {
  var theme = "light";
  try {
    var stored = localStorage.getItem("vz-options-theme");
    if (
      stored &&
      window.VZ &&
      window.VZ.theme &&
      window.VZ.theme.isThemeId(stored)
    ) {
      theme = stored;
    }
  } catch (err) {
    /* ignore */
  }

  if (window.VZ && window.VZ.theme) {
    window.VZ.theme.applyToDocument(theme);
  } else {
    document.documentElement.dataset.theme =
      theme === "dark" ? "dark" : "light";
  }

  // Apply the cached preferred language before first paint to avoid a flash
  // of Vietnamese when the user prefers English.
  var lang = "vi";
  try {
    var storedLang = localStorage.getItem("vz-options-lang");
    if (storedLang === "en") lang = "en";
  } catch (err) {
    /* ignore */
  }
  if (window.VZ && window.VZ.i18n) {
    window.VZ.i18n.setLang(lang);
  }
  document.documentElement.lang = lang;
})();
