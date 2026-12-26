window.VZ = window.VZ || {};
window.VZ.utils = window.VZ.utils || {};

window.VZ.utils.text = (function() {
  const HAN_RE = /\p{Script=Han}/u;

  function isHan(char) {
    return typeof char === "string" && char.length > 0 && HAN_RE.test(char);
  }

  function formatPinyin(pinyin) {
    if (!pinyin) return "";
    return pinyin;
  }

  // Dictionary may contain legacy HSK 7/8/9 values. Show them as the unified
  // HSK 7-9 band used by HSK 3.0.
  function normalizeHskLevel(level) {
    if (level === null || typeof level === "undefined") return "";
    const raw = String(level).trim();
    if (!raw) return "";
    if (raw === "7" || raw === "8" || raw === "9") return "7-9";
    return raw;
  }

  return { formatPinyin, isHan, normalizeHskLevel };
})();
