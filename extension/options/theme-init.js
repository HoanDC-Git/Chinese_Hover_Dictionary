// Applies the saved options-page theme before first paint. The options theme
// follows the extension's own theme setting instead of the OS media query.
(function () {
  var theme = "light";
  try {
    var stored = localStorage.getItem("vz-options-theme");
    if (stored === "dark" || stored === "light") theme = stored;
  } catch (err) {
    /* ignore */
  }
  document.documentElement.dataset.theme = theme;
})();
