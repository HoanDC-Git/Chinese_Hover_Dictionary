window.VZ = window.VZ || {};

// Shared theme engine.
// Light and Dark remain defined in css/theme.css so their exact palette is
// preserved. Every additional theme is one entry in THEME_DEFINITIONS below:
// a compact semantic palette that buildTokens() expands into the full --zh-*
// token set. Adding a new theme only requires adding an entry here.
window.VZ.theme = (function () {
  "use strict";

  const HSK_TOKENS = {
    light: {
      "hsk-1": "#0369a1",
      "hsk-1-bg": "#e0f2fe",
      "hsk-2": "#15803d",
      "hsk-2-bg": "#dcfce7",
      "hsk-3": "#a16207",
      "hsk-3-bg": "#fef9c3",
      "hsk-4": "#b91c1c",
      "hsk-4-bg": "#fee2e2",
      "hsk-5": "#6b21a8",
      "hsk-5-bg": "#f3e8ff",
      "hsk-6": "#86198f",
      "hsk-6-bg": "#fae8ff",
      "hsk-7": "#4338ca",
      "hsk-7-bg": "#e0e7ff",
    },
    dark: {
      "hsk-1": "#38bdf8",
      "hsk-1-bg": "rgba(3, 105, 161, 0.25)",
      "hsk-2": "#4ade80",
      "hsk-2-bg": "rgba(21, 128, 61, 0.25)",
      "hsk-3": "#facc15",
      "hsk-3-bg": "rgba(161, 98, 7, 0.25)",
      "hsk-4": "#f87171",
      "hsk-4-bg": "rgba(185, 28, 28, 0.25)",
      "hsk-5": "#c084fc",
      "hsk-5-bg": "rgba(107, 33, 168, 0.25)",
      "hsk-6": "#e879f9",
      "hsk-6-bg": "rgba(134, 25, 143, 0.25)",
      "hsk-7": "#818cf8",
      "hsk-7-bg": "rgba(67, 56, 202, 0.25)",
    },
  };

  // ---------- Color utilities ----------

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function parseColor(input) {
    if (typeof input !== "string") return null;
    const value = input.trim().toLowerCase();
    if (!value) return null;

    let match = /^#([0-9a-f]{3})$/.exec(value);
    if (match) {
      const h = match[1];
      return {
        r: parseInt(h[0] + h[0], 16),
        g: parseInt(h[1] + h[1], 16),
        b: parseInt(h[2] + h[2], 16),
        a: 1,
      };
    }

    match = /^#([0-9a-f]{6})$/.exec(value);
    if (match) {
      const h = match[1];
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
        a: 1,
      };
    }

    match = /^#([0-9a-f]{8})$/.exec(value);
    if (match) {
      const h = match[1];
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
        a: parseInt(h.slice(6, 8), 16) / 255,
      };
    }

    match = /^rgba?\(\s*([0-9.]+)[\s,]+([0-9.]+)[\s,]+([0-9.]+)(?:[\s,/]+([0-9.]+%?))?\s*\)$/.exec(value);
    if (match) {
      let alpha = 1;
      if (match[4] !== undefined) {
        alpha = match[4].endsWith("%")
          ? parseFloat(match[4]) / 100
          : parseFloat(match[4]);
      }
      return {
        r: clamp(parseFloat(match[1]), 0, 255),
        g: clamp(parseFloat(match[2]), 0, 255),
        b: clamp(parseFloat(match[3]), 0, 255),
        a: clamp(alpha, 0, 1),
      };
    }

    return null;
  }

  function channelToHex(value) {
    return clamp(Math.round(value), 0, 255).toString(16).padStart(2, "0");
  }

  function rgbToHex(r, g, b) {
    return `#${channelToHex(r)}${channelToHex(g)}${channelToHex(b)}`;
  }

  function normalizeHex(input) {
    const color = parseColor(input);
    if (!color) return null;
    return rgbToHex(color.r, color.g, color.b);
  }

  function formatAlpha(alpha) {
    return String(Math.round(clamp(alpha, 0, 1) * 1000) / 1000);
  }

  function withAlpha(input, alpha) {
    const color = parseColor(input);
    if (!color) return input;
    if (alpha >= 1) return rgbToHex(color.r, color.g, color.b);
    return `rgba(${Math.round(color.r)}, ${Math.round(color.g)}, ${Math.round(color.b)}, ${formatAlpha(alpha)})`;
  }

  // Flatten a possibly translucent foreground color over an opaque background.
  function blendOver(foreground, background) {
    const fg = parseColor(foreground);
    const bg = parseColor(background);
    if (!fg || !bg) return normalizeHex(foreground) || background;
    const alpha = fg.a;
    return rgbToHex(
      fg.r * alpha + bg.r * (1 - alpha),
      fg.g * alpha + bg.g * (1 - alpha),
      fg.b * alpha + bg.b * (1 - alpha),
    );
  }

  // Mix colorA toward colorB. t = 0 returns colorA, t = 1 returns colorB.
  function mix(colorA, colorB, t) {
    const a = parseColor(colorA);
    const b = parseColor(colorB);
    if (!a || !b) return normalizeHex(colorA) || colorA;
    return rgbToHex(
      a.r + (b.r - a.r) * t,
      a.g + (b.g - a.g) * t,
      a.b + (b.b - a.b) * t,
    );
  }

  function relativeLuminance(input) {
    const color = parseColor(input);
    if (!color) return 0;
    const toLinear = (channel) => {
      const c = channel / 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return (
      0.2126 * toLinear(color.r) +
      0.7152 * toLinear(color.g) +
      0.0722 * toLinear(color.b)
    );
  }

  function contrastRatio(colorA, colorB) {
    const a = normalizeHex(colorA);
    const b = normalizeHex(colorB);
    if (!a || !b) return 1;
    const l1 = relativeLuminance(a);
    const l2 = relativeLuminance(b);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  function colorDistance(colorA, colorB) {
    const a = parseColor(colorA);
    const b = parseColor(colorB);
    if (!a || !b) return Infinity;
    return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
  }

  function chooseTextColor(backgroundColor) {
    const bg = normalizeHex(backgroundColor);
    if (!bg) return "#ffffff";
    const light = "#ffffff";
    const dark = "#0f172a";
    return contrastRatio(light, bg) >= contrastRatio(dark, bg) ? light : dark;
  }

  // Return the closest color (mixing toward black or white) that reaches the
  // target contrast ratio against `otherColor`. Returns null when it already
  // passes or no adjustment is possible.
  function findPassingAdjustment(color, otherColor, minRatio) {
    const base = normalizeHex(color);
    const other = normalizeHex(otherColor);
    if (!base || !other) return null;
    if (contrastRatio(base, other) + 1e-9 >= minRatio) {
      return { color: base, distance: 0, ratio: contrastRatio(base, other) };
    }

    let best = null;
    for (const target of ["#000000", "#ffffff"]) {
      if (contrastRatio(target, other) < minRatio) continue;
      let low = 0;
      let high = 1;
      for (let i = 0; i < 20; i++) {
        const mid = (low + high) / 2;
        const candidate = mix(base, target, mid);
        if (contrastRatio(candidate, other) >= minRatio) high = mid;
        else low = mid;
      }
      const candidate = mix(base, target, high);
      const ratio = contrastRatio(candidate, other);
      if (ratio + 1e-9 < minRatio) continue;
      const distance = colorDistance(base, candidate);
      if (!best || distance < best.distance) {
        best = { color: candidate, distance, ratio };
      }
    }
    return best;
  }

  function ensureContrast(color, backgroundColor, minRatio) {
    const base = normalizeHex(color) || color;
    const adjustment = findPassingAdjustment(base, backgroundColor, minRatio);
    return adjustment ? adjustment.color : base;
  }

  function ensureOnBackgrounds(color, backgrounds, minRatio) {
    const base = normalizeHex(color) || color;
    const parsed = Array.from(new Set(backgrounds.filter(Boolean)));
    if (!parsed.length) return base;
    if (parsed.every((bg) => contrastRatio(base, bg) + 1e-9 >= minRatio)) {
      return base;
    }

    let best = null;
    for (const target of ["#000000", "#ffffff"]) {
      if (!parsed.every((bg) => contrastRatio(target, bg) >= minRatio)) {
        continue;
      }
      let low = 0;
      let high = 1;
      for (let i = 0; i < 20; i++) {
        const mid = (low + high) / 2;
        const candidate = mix(base, target, mid);
        if (parsed.every((bg) => contrastRatio(candidate, bg) >= minRatio)) {
          high = mid;
        } else {
          low = mid;
        }
      }
      const candidate = mix(base, target, high);
      if (!parsed.every((bg) => contrastRatio(candidate, bg) + 1e-9 >= minRatio)) {
        continue;
      }
      const distance = colorDistance(base, candidate);
      if (!best || distance < best.distance) {
        best = { color: candidate, distance };
      }
    }
    return best ? best.color : base;
  }

  function suggestNearestPassingPair(colorA, colorB, minRatio) {
    const a = normalizeHex(colorA);
    const b = normalizeHex(colorB);
    if (!a || !b) return null;
    const target = minRatio + 0.01;
    const adjustA = findPassingAdjustment(a, b, target);
    const adjustB = findPassingAdjustment(b, a, target);

    let best = null;
    if (adjustA) {
      best = {
        role: "a",
        color: adjustA.color,
        ratio: adjustA.ratio,
        distance: adjustA.distance,
      };
    }
    if (adjustB && (!best || adjustB.distance < best.distance - 1e-9)) {
      best = {
        role: "b",
        color: adjustB.color,
        ratio: adjustB.ratio,
        distance: adjustB.distance,
      };
    }
    if (!best) return null;
    if (best.ratio + 1e-9 < minRatio) return null;
    return { role: best.role, color: best.color, ratio: best.ratio };
  }

  // ---------- Theme registry ----------

  // Four priority themes (plus Light and Dark) are kept here on purpose so
  // the picker stays simple. Add a new theme by adding one entry below.
  const THEME_DEFINITIONS = [
    {
      id: "light",
      label: "Sáng",
      kind: "light",
      group: "builtin",
      contrast: {
        primary: "#2563eb",
        foreground: "#0f172a",
        background: "#ffffff",
      },
    },
    {
      id: "dark",
      label: "Tối",
      kind: "dark",
      group: "builtin",
      contrast: {
        primary: "#3b82f6",
        foreground: "#f1f5f9",
        background: "#1b1b1d",
      },
    },
    {
      id: "catppuccin-mocha",
      label: "Catppuccin Mocha",
      kind: "dark",
      group: "builtin",
      palette: {
        canvas: "#11111b",
        surface: "#1e1e2e",
        background: "#1e1e2e",
        foreground: "#cdd6f4",
        foregroundStrong: "#cdd6f4",
        foregroundSecondary: "#bac2de",
        foregroundSoft: "#a6adc8",
        muted: "#a6adc8",
        border: "#313244",
        borderSoft: "#45475a",
        inputBorder: "#45475a",
        borderHover: "#585b70",
        primary: "#89b4fa",
        pinyin: "#f5c2e7",
        success: "#a6e3a1",
        warning: "#f9e2af",
        danger: "#f38ba8",
        info: "#94e2d5",
        rose: "#f5c2e7",
        hsk: {
          "hsk-1": "#89dceb",
          "hsk-1-bg": "rgba(137, 220, 235, 0.16)",
          "hsk-2": "#a6e3a1",
          "hsk-2-bg": "rgba(166, 227, 161, 0.16)",
          "hsk-3": "#f9e2af",
          "hsk-3-bg": "rgba(249, 226, 175, 0.16)",
          "hsk-4": "#f38ba8",
          "hsk-4-bg": "rgba(243, 139, 168, 0.16)",
          "hsk-5": "#cba6f7",
          "hsk-5-bg": "rgba(203, 166, 247, 0.16)",
          "hsk-6": "#f5c2e7",
          "hsk-6-bg": "rgba(245, 194, 231, 0.16)",
          "hsk-7": "#b4befe",
          "hsk-7-bg": "rgba(180, 190, 254, 0.16)",
        },
      },
    },
    {
      id: "dracula",
      label: "Dracula",
      kind: "dark",
      group: "builtin",
      palette: {
        canvas: "#21222c",
        surface: "#282a36",
        background: "#282a36",
        foreground: "#f8f8f2",
        foregroundStrong: "#f8f8f2",
        foregroundSecondary: "#d8d9e0",
        foregroundSoft: "#b9bcc8",
        muted: "#9ba0bc",
        border: "#44475a",
        borderSoft: "#44475a",
        inputBorder: "#44475a",
        borderHover: "#6272a4",
        primary: "#bd93f9",
        pinyin: "#ff79c6",
        success: "#50fa7b",
        warning: "#f1fa8c",
        danger: "#ff5555",
        info: "#8be9fd",
        rose: "#ff79c6",
        hsk: {
          "hsk-1": "#8be9fd",
          "hsk-1-bg": "rgba(139, 233, 253, 0.15)",
          "hsk-2": "#50fa7b",
          "hsk-2-bg": "rgba(80, 250, 123, 0.15)",
          "hsk-3": "#f1fa8c",
          "hsk-3-bg": "rgba(241, 250, 140, 0.15)",
          "hsk-4": "#ff5555",
          "hsk-4-bg": "rgba(255, 85, 85, 0.18)",
          "hsk-5": "#bd93f9",
          "hsk-5-bg": "rgba(189, 147, 249, 0.16)",
          "hsk-6": "#ff79c6",
          "hsk-6-bg": "rgba(255, 121, 198, 0.16)",
          "hsk-7": "#ffb86c",
          "hsk-7-bg": "rgba(255, 184, 108, 0.16)",
        },
      },
    },
    {
      id: "gruvbox-dark",
      label: "Gruvbox Dark",
      kind: "dark",
      group: "builtin",
      palette: {
        canvas: "#1d2021",
        surface: "#282828",
        background: "#282828",
        foreground: "#ebdbb2",
        foregroundStrong: "#fbf1c7",
        foregroundSecondary: "#d5c4a1",
        foregroundSoft: "#bdae93",
        muted: "#a89984",
        border: "#3c3836",
        borderSoft: "#504945",
        inputBorder: "#504945",
        borderHover: "#665c54",
        primary: "#fabd2f",
        pinyin: "#fb4934",
        success: "#b8bb26",
        warning: "#fabd2f",
        danger: "#fb4934",
        info: "#83a598",
        rose: "#d3869b",
        hsk: {
          "hsk-1": "#83a598",
          "hsk-1-bg": "rgba(131, 165, 152, 0.18)",
          "hsk-2": "#b8bb26",
          "hsk-2-bg": "rgba(184, 187, 38, 0.16)",
          "hsk-3": "#fabd2f",
          "hsk-3-bg": "rgba(250, 189, 47, 0.16)",
          "hsk-4": "#fb4934",
          "hsk-4-bg": "rgba(251, 73, 52, 0.16)",
          "hsk-5": "#d3869b",
          "hsk-5-bg": "rgba(211, 134, 155, 0.18)",
          "hsk-6": "#fe8019",
          "hsk-6-bg": "rgba(254, 128, 25, 0.16)",
          "hsk-7": "#8ec07c",
          "hsk-7-bg": "rgba(142, 192, 124, 0.16)",
        },
      },
    },
    {
      id: "tokyo-night-night",
      label: "Tokyo Night",
      kind: "dark",
      group: "builtin",
      palette: {
        canvas: "#16161e",
        surface: "#1f2335",
        background: "#1a1b26",
        foreground: "#c0caf5",
        foregroundStrong: "#c0caf5",
        foregroundSecondary: "#a9b1d6",
        foregroundSoft: "#9aa5ce",
        muted: "#8992b8",
        border: "#292e42",
        borderSoft: "#3b4261",
        inputBorder: "#2f354d",
        borderHover: "#414868",
        primary: "#7aa2f7",
        pinyin: "#f7768e",
        success: "#9ece6a",
        warning: "#e0af68",
        danger: "#f7768e",
        info: "#7dcfff",
        rose: "#bb9af7",
        hsk: {
          "hsk-1": "#7aa2f7",
          "hsk-1-bg": "rgba(122, 162, 247, 0.16)",
          "hsk-2": "#9ece6a",
          "hsk-2-bg": "rgba(158, 206, 106, 0.16)",
          "hsk-3": "#e0af68",
          "hsk-3-bg": "rgba(224, 175, 104, 0.16)",
          "hsk-4": "#f7768e",
          "hsk-4-bg": "rgba(247, 118, 142, 0.16)",
          "hsk-5": "#bb9af7",
          "hsk-5-bg": "rgba(187, 154, 247, 0.16)",
          "hsk-6": "#ff9e64",
          "hsk-6-bg": "rgba(255, 158, 100, 0.16)",
          "hsk-7": "#7dcfff",
          "hsk-7-bg": "rgba(125, 207, 255, 0.16)",
        },
      },
    },
  ];

  const THEME_MAP = {};
  THEME_DEFINITIONS.forEach((theme) => {
    THEME_MAP[theme.id] = theme;
  });

  // ---------- Token materialization ----------

  const SHADOW_TOKENS = {
    light: {
      "popup-shadow":
        "0 10px 30px -5px rgba(0, 0, 0, 0.15), 0 6px 12px -4px rgba(0, 0, 0, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.6)",
      "sentence-shadow": "0 8px 24px rgba(0, 0, 0, 0.15)",
      "panel-shadow": "0 18px 40px -34px rgba(15, 23, 42, 0.55)",
      "toast-shadow": "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
      "copied-toast-shadow": "0 10px 15px -3px rgba(0, 0, 0, 0.2)",
      "mockup-shadow":
        "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
      "support-card-shadow": "0 4px 12px rgba(0, 0, 0, 0.05)",
      "guide-shadow":
        "0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 10px 10px -5px rgba(0, 0, 0, 0.2)",
      "stroke-shadow":
        "0 10px 25px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
      "stroke-preview-shadow": "0 4px 12px rgba(0, 0, 0, 0.05)",
      "selection-shadow": "0 4px 12px rgba(0, 0, 0, 0.3)",
      "report-modal-shadow":
        "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
      "decomp-shadow": "-4px 0 24px rgba(0, 0, 0, 0.1)",
      "node-shadow": "0 4px 12px rgba(0, 0, 0, 0.05)",
      "node-hover-shadow": "0 8px 16px rgba(0, 0, 0, 0.08)",
      "tooltip-shadow": "0 4px 12px rgba(0, 0, 0, 0.15)",
      "switch-thumb-shadow": "0 2px 4px rgba(0, 0, 0, 0.2)",
      "toggle-inset-shadow": "inset 0 1px 3px rgba(0, 0, 0, 0.2)",
      "slider-knob-shadow": "0 1px 2px rgba(0, 0, 0, 0.3)",
      "sentence-box-inset-shadow": "inset 0 1px 2px rgba(0, 0, 0, 0.02)",
      "lang-toggle-shadow": "0 1px 2px rgba(0, 0, 0, 0.1)",
    },
    dark: {
      "popup-shadow":
        "0 10px 30px -5px rgba(0, 0, 0, 0.5), 0 6px 12px -4px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.1)",
      "sentence-shadow": "0 8px 24px rgba(0, 0, 0, 0.3)",
      "panel-shadow": "0 18px 40px -34px rgba(0, 0, 0, 0.9)",
      "toast-shadow": "0 10px 15px -3px rgba(0, 0, 0, 0.4)",
      "copied-toast-shadow": "0 10px 15px -3px rgba(0, 0, 0, 0.2)",
      "mockup-shadow":
        "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
      "support-card-shadow": "0 4px 12px rgba(0, 0, 0, 0.05)",
      "guide-shadow":
        "0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 10px 10px -5px rgba(0, 0, 0, 0.2)",
      "stroke-shadow": "0 10px 30px -5px rgba(0, 0, 0, 0.5)",
      "stroke-preview-shadow": "0 10px 30px -5px rgba(0, 0, 0, 0.5)",
      "selection-shadow": "0 4px 12px rgba(0, 0, 0, 0.3)",
      "report-modal-shadow": "0 20px 25px -5px rgba(0, 0, 0, 0.5)",
      "decomp-shadow": "-10px 0 30px rgba(0, 0, 0, 0.5)",
      "node-shadow": "0 4px 12px rgba(0, 0, 0, 0.05)",
      "node-hover-shadow": "0 8px 16px rgba(0, 0, 0, 0.3)",
      "tooltip-shadow": "0 4px 12px rgba(0, 0, 0, 0.15)",
      "switch-thumb-shadow": "0 2px 4px rgba(0, 0, 0, 0.2)",
      "toggle-inset-shadow": "inset 0 1px 3px rgba(0, 0, 0, 0.2)",
      "slider-knob-shadow": "0 1px 2px rgba(0, 0, 0, 0.3)",
      "sentence-box-inset-shadow": "inset 0 1px 2px rgba(0, 0, 0, 0.02)",
      "lang-toggle-shadow": "0 1px 2px rgba(0, 0, 0, 0.1)",
    },
  };

  const SPINNER_SHADOW =
    "0 -18px 0 0 rgba(220, 38, 38, 1), 13px -13px 0 0 rgba(220, 38, 38, 0.8), 18px 0 0 0 rgba(220, 38, 38, 0.6), 13px 13px 0 0 rgba(220, 38, 38, 0.4), 0 18px 0 0 rgba(220, 38, 38, 0.2), -13px 13px 0 0 rgba(220, 38, 38, 0.1), -18px 0 0 0 rgba(220, 38, 38, 0.1), -13px -13px 0 0 rgba(220, 38, 38, 0.1)";

  function buildTokens(palette, kind) {
    const p = palette || {};
    const isDark = kind === "dark";

    const rawBg =
      normalizeHex(p.background) || (isDark ? "#1b1b1d" : "#ffffff");
    const rawFg =
      normalizeHex(p.foreground) || (isDark ? "#f1f5f9" : "#0f172a");
    const surface =
      normalizeHex(p.surface) ||
      (isDark ? mix(rawBg, rawFg, 0.08) : rawBg);
    const canvas =
      normalizeHex(p.canvas) ||
      (isDark ? mix(rawBg, "#000000", 0.18) : mix(rawBg, rawFg, 0.06));

    const textBackgrounds = Array.from(new Set([rawBg, surface, canvas]));
    const enforce = p.enforceTextContrast !== false;
    const ensureText = (color, minimum = 4.5) =>
      enforce ? ensureOnBackgrounds(color, textBackgrounds, minimum) : color;

    const foreground = ensureText(rawFg, 4.5);
    const foregroundStrong = ensureText(p.foregroundStrong || foreground, 4.5);
    const foregroundSecondary = ensureText(
      p.foregroundSecondary || mix(foreground, rawBg, 0.18),
      4.5,
    );
    const foregroundSoft = ensureText(
      p.foregroundSoft || mix(foreground, rawBg, 0.32),
      4.5,
    );
    const muted = ensureText(p.muted || mix(foreground, rawBg, 0.38), 4.5);
    const mutedOptions = ensureText(
      p.mutedOptions || p.muted || mix(foreground, rawBg, 0.4),
      4.5,
    );
    const mutedSubtle = ensureText(
      p.mutedSubtle || mix(foreground, rawBg, 0.52),
      4.5,
    );
    const placeholder = ensureText(
      p.placeholder || p.mutedSubtle || mix(foreground, rawBg, 0.52),
      4.5,
    );

    const rawPrimary = normalizeHex(p.primary) || "#2563eb";
    // Standard themes are tuned so primary reads clearly on every surface.
    const primary = ensureOnBackgrounds(rawPrimary, textBackgrounds, 4.5);
    const primaryForeground = p.primaryForeground
      ? normalizeHex(p.primaryForeground)
      : chooseTextColor(primary);
    const primaryHoverRaw =
      p.primaryHover || mix(primary, isDark ? "#ffffff" : "#000000", 0.16);
    const primaryHoverText = enforce
      ? ensureContrast(primaryHoverRaw, rawBg, 4.5)
      : primaryHoverRaw;
    const primaryBright = p.primaryBright
      ? normalizeHex(p.primaryBright)
      : primary;
    const linkHover = p.linkHover
      ? normalizeHex(p.linkHover)
      : primaryBright;

    const infoRaw = p.info ? normalizeHex(p.info) : primaryBright;
    const info = ensureOnBackgrounds(infoRaw, textBackgrounds, 3);
    const reportSubmitBackground = ensureContrast(
      mix(infoRaw, "#000000", 0.25),
      "#ffffff",
      4.5,
    );
    const reportSubmitHover = mix(reportSubmitBackground, "#000000", 0.16);

    const successRaw =
      normalizeHex(p.success) || (isDark ? "#22c55e" : "#15803d");
    const success = ensureOnBackgrounds(successRaw, textBackgrounds, 4.5);
    const successTitle = ensureOnBackgrounds(
      p.successTitle || successRaw,
      textBackgrounds,
      4.5,
    );
    const successIconColor = ensureOnBackgrounds(
      p.successIconColor || successRaw,
      textBackgrounds,
      3,
    );
    const successBright = ensureOnBackgrounds(
      p.successBright || successRaw,
      [rawBg],
      3,
    );
    const successSolid = ensureContrast(successRaw, primaryForeground, 3);
    const successButtonBackground = ensureContrast(
      successRaw,
      primaryForeground,
      3,
    );

    const dangerRaw =
      normalizeHex(p.danger) || (isDark ? "#f87171" : "#dc2626");
    const danger = ensureOnBackgrounds(dangerRaw, textBackgrounds, 4.5);
    const dangerStrong = ensureOnBackgrounds(
      p.dangerStrong || dangerRaw,
      textBackgrounds,
      4.5,
    );
    const reportLoadingTitle = ensureOnBackgrounds(
      p.reportLoadingTitle || dangerRaw,
      [rawBg],
      4.5,
    );

    const warningRaw =
      normalizeHex(p.warning) || (isDark ? "#fbbf24" : "#b45309");
    const warning = ensureOnBackgrounds(warningRaw, textBackgrounds, 4.5);
    const warningFlat = ensureOnBackgrounds(
      p.warningFlat || warningRaw,
      textBackgrounds,
      4.5,
    );

    const pinyinRaw =
      normalizeHex(p.pinyin) || (isDark ? "#fb7185" : "#be123c");
    const pinyin = ensureOnBackgrounds(pinyinRaw, textBackgrounds, 4.5);

    const roseRaw = normalizeHex(p.rose) || pinyinRaw || dangerRaw;
    const rose = ensureOnBackgrounds(roseRaw, textBackgrounds, 4.5);

    const statusSuccessRaw =
      normalizeHex(p.statusSuccess) || successRaw;
    const statusSuccess = ensureOnBackgrounds(
      statusSuccessRaw,
      textBackgrounds,
      4.5,
    );

    const toastErrorBackground = ensureContrast(
      p.toastErrorBackground || dangerRaw,
      primaryForeground,
      4.5,
    );

    const backgroundAlpha =
      typeof p.backgroundAlpha === "number"
        ? p.backgroundAlpha
        : isDark
          ? 0.96
          : 0.95;
    const popupBackground =
      p.popupBackground || withAlpha(rawBg, backgroundAlpha);

    const border =
      p.border || (isDark ? withAlpha(foreground, 0.1) : mix(rawBg, foreground, 0.12));
    const borderSoft =
      p.borderSoft ||
      (isDark ? withAlpha(foreground, 0.12) : withAlpha(foreground, 0.1));
    const borderSolid = p.borderSolid || mix(rawBg, foreground, 0.12);
    const borderHover = p.borderHover || mix(foreground, rawBg, 0.5);
    const borderSubtle = p.borderSubtle || withAlpha(foreground, 0.1);
    const divider = p.divider || withAlpha(isDark ? "#ffffff" : "#000000", 0.08);
    const dividerDashed =
      p.dividerDashed ||
      (isDark ? withAlpha(foreground, 0.1) : withAlpha(muted, 0.28));
    const keyBorder =
      p.keyBorder ||
      (isDark ? withAlpha("#000000", 0.3) : withAlpha(foreground, 0.18));
    const inputBorder =
      p.inputBorder ||
      (isDark ? withAlpha(foreground, 0.15) : mix(rawBg, foreground, 0.22));
    const sentenceBorder =
      p.sentenceBorder ||
      (isDark ? withAlpha(foreground, 0.12) : mix(rawBg, foreground, 0.1));
    const sentenceHeaderBorder =
      p.sentenceHeaderBorder || (isDark ? borderSolid : sentenceBorder);
    const sentenceBoxBorder = p.sentenceBoxBorder || sentenceBorder;
    const decompHeaderBorder =
      p.decompHeaderBorder ||
      (isDark
        ? withAlpha(borderSolid, 0.8)
        : withAlpha(border, 0.8));
    const checkboxBorder = p.checkboxBorder || mix(foreground, rawBg, 0.45);
    const reportInputBorder = p.reportInputBorder || inputBorder;
    const reportButtonBorder =
      p.reportButtonBorder ||
      (isDark ? mix(foreground, rawBg, 0.25) : inputBorder);

    const highlight = normalizeHex(p.highlight) || successRaw;
    const tooltipBackground =
      p.tooltipBackground ||
      (isDark ? mix(foreground, "#ffffff", 0.05) : mix(foreground, "#000000", 0.1));
    const tooltipForeground =
      p.tooltipForeground || (isDark ? canvas : "#f8fafc");

    const shadows = SHADOW_TOKENS[isDark ? "dark" : "light"];
    const hsk = Object.assign(
      {},
      HSK_TOKENS[isDark ? "dark" : "light"],
      p.hsk || {},
    );
    // Keep every HSK badge readable on its own tinted background.
    Object.keys(hsk).forEach((key) => {
      if (key.endsWith("-bg")) return;
      const bgKey = `${key}-bg`;
      if (!hsk[bgKey]) return;
      hsk[key] = ensureContrast(
        hsk[key],
        blendOver(hsk[bgKey], rawBg),
        4.5,
      );
    });

    const tokens = {
      /* Core surfaces */
      canvas,
      surface,
      background: popupBackground,
      "popup-solid": p.popupSolid || rawBg,
      "stroke-background":
        p.strokeBackground || (isDark ? rawBg : withAlpha(rawBg, 0.98)),
      "decomp-background":
        p.decompBackground || withAlpha(rawBg, isDark ? 0.96 : 0.95),
      "decomp-header-background":
        p.decompHeaderBackground ||
        (isDark ? withAlpha(foreground, 0.05) : withAlpha(surface, 0.5)),
      "tree-node-background":
        p.treeNodeBackground ||
        (isDark ? withAlpha(foreground, 0.05) : surface),
      "etymology-background":
        p.etymologyBackground ||
        (isDark ? withAlpha(foreground, 0.05) : withAlpha(surface, 0.6)),
      "stroke-preview-background":
        p.strokePreviewBackground ||
        (isDark ? rawBg : withAlpha(surface, 0.8)),
      "surface-muted":
        p.surfaceMuted ||
        (isDark ? withAlpha(foreground, 0.06) : mix(surface, foreground, 0.03)),
      "surface-hover":
        p.surfaceHover ||
        (isDark ? mix(surface, foreground, 0.08) : mix(surface, foreground, 0.03)),
      "input-background": p.inputBackground || (isDark ? canvas : surface),
      "chip-background":
        p.chipBackground ||
        (isDark ? withAlpha(foreground, 0.1) : mix(surface, foreground, 0.06)),
      "pos-background":
        p.posBackground ||
        (isDark
          ? withAlpha(foreground, 0.1)
          : withAlpha(mix(surface, foreground, 0.06), 0.95)),
      "key-background":
        p.keyBackground ||
        (isDark ? withAlpha(foreground, 0.2) : mix(surface, foreground, 0.06)),
      "audio-controls-background":
        p.audioControlsBackground ||
        (isDark ? rawBg : mix(surface, foreground, 0.06)),
      "lang-toggle-background":
        p.langToggleBackground ||
        (isDark ? mix(rawBg, "#000000", 0.3) : mix(surface, foreground, 0.12)),
      "lang-toggle-active-background":
        p.langToggleActiveBackground || (isDark ? primary : surface),
      "lang-toggle-active-foreground":
        p.langToggleActiveForeground || (isDark ? primaryForeground : foreground),
      "toggle-off-background":
        p.toggleOffBackground ||
        (isDark ? mix(foreground, rawBg, 0.35) : mix(surface, foreground, 0.22)),
      "toggle-on-background": p.toggleOnBackground || primary,
      "switch-track":
        p.switchTrack ||
        (isDark ? mix(surface, foreground, 0.2) : mix(surface, foreground, 0.22)),
      "switch-track-options":
        p.switchTrackOptions ||
        (isDark ? withAlpha(foreground, 0.15) : mix(surface, foreground, 0.22)),
      "switch-active": p.switchActive || (isDark ? primaryBright : primary),
      "switch-active-options":
        p.switchActiveOptions || (isDark ? withAlpha(foreground, 0.15) : primary),
      "control-thumb": p.controlThumb || "#ffffff",
      "checkbox-background": p.checkboxBackground || "#ffffff",
      "report-input-background":
        p.reportInputBackground || (isDark ? canvas : surface),
      "report-footer-background":
        p.reportFooterBackground ||
        (isDark ? canvas : mix(surface, foreground, 0.03)),
      "report-button-background":
        p.reportButtonBackground ||
        (isDark ? mix(surface, foreground, 0.08) : surface),
      "report-button-hover-background":
        p.reportButtonHoverBackground ||
        (isDark ? mix(surface, foreground, 0.18) : mix(surface, foreground, 0.06)),
      "report-loading-background": p.reportLoadingBackground || rawBg,
      "report-success-background":
        p.reportSuccessBackground ||
        `radial-gradient(circle at 50% 28%, ${withAlpha(successRaw, isDark ? 0.18 : 0.22)} 0, ${
          isDark ? rawBg : mix(rawBg, successRaw, 0.08)
        } 42%, ${rawBg} 100%)`,
      "success-surface":
        p.successSurface ||
        (isDark ? withAlpha(successRaw, 0.15) : mix(rawBg, successRaw, 0.1)),
      "success-icon-background":
        p.successIconBackground ||
        (isDark ? withAlpha(successRaw, 0.15) : mix(rawBg, successRaw, 0.18)),
      "success-loading-background":
        p.successLoadingBackground ||
        (isDark
          ? withAlpha(successRaw, 0.15)
          : withAlpha(mix(rawBg, successRaw, 0.18), 0.95)),
      "tooltip-background": tooltipBackground,
      "qr-background": "#ffffff",
      overlay: "rgba(0, 0, 0, 0.5)",
      "tip-background":
        p.tipBackground || withAlpha(primary, isDark ? 0.08 : 0.05),
      "copy-feedback-background":
        p.copyFeedbackBackground ||
        (isDark ? mix(rawBg, successRaw, 0.35) : mix(rawBg, successRaw, 0.18)),
      "danger-soft":
        p.dangerSoft ||
        (isDark ? withAlpha(dangerRaw, 0.14) : mix(rawBg, dangerRaw, 0.08)),
      "danger-hover-background":
        p.dangerHoverBackground || withAlpha(dangerRaw, 0.08),
      "danger-confirm-background":
        p.dangerConfirmBackground || withAlpha(dangerRaw, 0.12),
      "rose-soft":
        p.roseSoft || withAlpha(roseRaw, isDark ? 0.2 : 0.1),
      "primary-soft":
        p.primarySoft || withAlpha(primary, isDark ? 0.15 : 0.1),
      "primary-tint": p.primaryTint || withAlpha(primary, 0.1),
      "retry-background":
        p.retryBackground || withAlpha(primary, isDark ? 0.15 : 0.08),
      "retry-background-hover":
        p.retryBackgroundHover || withAlpha(primary, isDark ? 0.24 : 0.14),
      "warning-soft": p.warningSoft || withAlpha(warningRaw, 0.05),

      /* Text */
      foreground,
      "hover-popup-foreground":
        p.hoverPopupForeground ? normalizeHex(p.hoverPopupForeground) : foreground,
      "foreground-strong": foregroundStrong,
      "foreground-secondary": foregroundSecondary,
      "foreground-soft": foregroundSoft,
      heading: ensureText(p.heading || foreground, 4.5),
      body: ensureText(
        p.body ||
          (isDark ? mix(foreground, rawBg, 0.18) : mix(foreground, rawBg, 0.08)),
        4.5,
      ),
      muted,
      "muted-options": mutedOptions,
      "muted-subtle": mutedSubtle,
      placeholder,
      "sentence-base": ensureText(p.sentenceBase || foreground, 4.5),
      "sentence-foreground": ensureText(
        p.sentenceForeground || foregroundStrong,
        4.5,
      ),
      "sentence-secondary": ensureText(
        p.sentenceSecondary || foregroundSecondary,
        4.5,
      ),
      "sentence-muted": ensureText(p.sentenceMuted || muted, 4.5),
      "key-foreground": p.keyForeground
        ? normalizeHex(p.keyForeground)
        : isDark
          ? "#ffffff"
          : foreground,
      "guide-label": ensureText(p.guideLabel || foregroundSoft, 4.5),
      "etymology-title": ensureText(
        p.etymologyTitle || foregroundStrong,
        4.5,
      ),
      "state-title": ensureText(
        p.stateTitle || foregroundSecondary,
        4.5,
      ),
      "tooltip-foreground": tooltipForeground,
      "report-loading-title": reportLoadingTitle,
      "report-loading-text": ensureText(
        p.reportLoadingText || foregroundSoft,
        4.5,
      ),
      "report-close-foreground": ensureText(
        p.reportCloseForeground || muted,
        4.5,
      ),
      "report-submit-foreground": "#ffffff",
      "success-title": successTitle,
      "success-icon-color": successIconColor,
      "success-bright": successBright,
      "copy-feedback-color": ensureOnBackgrounds(
        p.copyFeedbackColor || successRaw,
        [rawBg],
        4.5,
      ),
      "danger-strong": dangerStrong,
      rose,
      "primary-hover-text": primaryHoverText,
      "primary-bright": primaryBright,
      "link-hover": linkHover,
      info,
      "warning-flat": warningFlat,

      /* Borders */
      border,
      "border-soft": borderSoft,
      "border-solid": borderSolid,
      "border-hover": borderHover,
      "border-subtle": borderSubtle,
      divider,
      "divider-dashed": dividerDashed,
      "key-border": keyBorder,
      "input-border": inputBorder,
      "sentence-border": sentenceBorder,
      "sentence-header-border": sentenceHeaderBorder,
      "sentence-box-border": sentenceBoxBorder,
      "decomp-header-border": decompHeaderBorder,
      "checkbox-border": checkboxBorder,
      "report-input-border": reportInputBorder,
      "report-button-border": reportButtonBorder,
      "report-submit-background": reportSubmitBackground,
      "report-submit-hover": reportSubmitHover,
      "danger-border":
        p.dangerBorder ||
        (isDark ? withAlpha(dangerRaw, 0.3) : mix(rawBg, dangerRaw, 0.2)),
      "retry-border":
        p.retryBorder ||
        withAlpha(primary, isDark ? 0.35 : 0.3),
      "retry-border-hover":
        p.retryBorderHover ||
        withAlpha(primary, isDark ? 0.55 : 0.5),
      "success-border":
        p.successBorder ||
        (isDark ? withAlpha(successRaw, 0.4) : mix(rawBg, successRaw, 0.3)),
      "warning-border":
        p.warningBorder ||
        (isDark ? withAlpha(warningRaw, 0.15) : withAlpha(warningRaw, 0.2)),
      "qr-border": p.qrBorder || withAlpha(warningRaw, 0.2),
      "tip-border":
        p.tipBorder ||
        withAlpha(primary, isDark ? 0.2 : 0.15),
      "tree-line":
        p.treeLine ||
        (isDark ? mix(foreground, rawBg, 0.28) : mix(foreground, rawBg, 0.25)),
      "stroke-outline": p.strokeOutline || "#dddddd",

      /* Core accents */
      primary,
      "primary-foreground": primaryForeground,
      pinyin,
      success,
      "success-solid": successSolid,
      "success-button-background": successButtonBackground,
      warning,
      danger,
      "status-success": statusSuccess,
      "toast-error-background": toastErrorBackground,

      /* Scrollbars, highlights, artwork */
      "scrollbar-thumb":
        p.scrollbarThumb ||
        (isDark ? withAlpha(foreground, 0.08) : withAlpha(muted, 0.15)),
      "scrollbar-thumb-hover":
        p.scrollbarThumbHover ||
        (isDark ? withAlpha(foreground, 0.2) : withAlpha(muted, 0.5)),
      "decomp-scrollbar-thumb":
        p.decompScrollbarThumb ||
        (isDark ? withAlpha(foreground, 0.15) : withAlpha(muted, 0.3)),
      "decomp-scrollbar-thumb-hover":
        p.decompScrollbarThumbHover ||
        (isDark ? withAlpha(foreground, 0.3) : withAlpha(muted, 0.6)),
      highlight,
      "highlight-soft": withAlpha(highlight, 0.15),
      "copy-btn-hover-background":
        p.copyBtnHoverBackground ||
        (isDark ? withAlpha(foreground, 0.1) : withAlpha(muted, 0.15)),
      "stroke-color": p.strokeColor || (isDark ? primaryBright : "#000000"),

      /* Spinners and retry actions */
      "decomp-spinner-track":
        isDark ? withAlpha(foreground, 0.16) : withAlpha(muted, 0.25),
      "sentence-spinner-track":
        isDark ? withAlpha(primaryBright, 0.25) : withAlpha(primary, 0.2),
      "retry-foreground":
        p.retryForeground ||
        (isDark
          ? ensureContrast(primaryBright, rawBg, 4.5)
          : ensureContrast(primary, rawBg, 4.5)),
      "decomp-accent": p.decompAccent || primaryBright,
      "decomp-accent-hover":
        p.decompAccentHover ||
        mix(primaryBright, isDark ? "#ffffff" : "#000000", 0.16),
      "decomp-action-foreground":
        p.decompActionForeground || chooseTextColor(primaryBright),
      "decomp-action-focus": p.decompActionFocus || primary,

      /* Shadows */
      ...shadows,
      "focus-shadow": `0 0 0 2px ${withAlpha(primary, 0.22)}`,
      "field-focus-shadow": `0 0 0 2px ${withAlpha(primary, 0.15)}`,
      "card-selected-shadow": `0 4px 12px ${withAlpha(
        isDark ? primaryBright : primary,
        0.15,
      )}`,
      "status-dot-shadow": `0 0 0 3px ${withAlpha(statusSuccessRaw, 0.14)}`,
      "report-input-focus-shadow": `0 0 0 2px ${withAlpha(info, 0.2)}`,
      "highlight-shadow": `0 0 4px ${withAlpha(highlight, 0.2)}`,
      "spinner-shadow": SPINNER_SHADOW,

      /* HSK badges */
      ...hsk,
    };

    if (p.overrides && typeof p.overrides === "object") {
      Object.keys(p.overrides).forEach((key) => {
        if (p.overrides[key] !== undefined && p.overrides[key] !== null) {
          tokens[key] = String(p.overrides[key]);
        }
      });
    }

    return tokens;
  }

  // ---------- Public theme helpers ----------

  function isThemeId(id) {
    return typeof id === "string" && Object.prototype.hasOwnProperty.call(THEME_MAP, id);
  }

  function normalizeThemeId(id) {
    return isThemeId(id) ? id : "light";
  }

  function getKind(themeId) {
    const id = normalizeThemeId(themeId);
    const def = THEME_MAP[id];
    return def ? def.kind : "light";
  }

  function isDark(themeId) {
    return getKind(themeId) === "dark";
  }

  const presetTokenCache = new Map();

  function getTokens(themeId) {
    const id = normalizeThemeId(themeId);
    if (id === "light" || id === "dark") return null;
    const def = THEME_MAP[id];
    if (!def || !def.palette) return null;
    if (presetTokenCache.has(id)) return presetTokenCache.get(id);
    const tokens = buildTokens(def.palette, def.kind);
    presetTokenCache.set(id, tokens);
    return tokens;
  }

  function getTheme(id) {
    const normalized = normalizeThemeId(id);
    const def = THEME_MAP[normalized];
    return def
      ? { id: def.id, label: def.label, kind: def.kind, group: def.group }
      : null;
  }

  function getThemes() {
    return THEME_DEFINITIONS.map((def) => ({
      id: def.id,
      label: def.label,
      kind: def.kind,
      group: def.group,
    }));
  }

  // ---------- Applying tokens to DOM elements ----------

  const appliedTokenKeys = new WeakMap();

  function clearInlineTokens(element) {
    if (!element) return;
    const previous = appliedTokenKeys.get(element);
    if (!previous) return;
    previous.forEach((key) => {
      element.style.removeProperty(`--zh-${key}`);
    });
    appliedTokenKeys.delete(element);
  }

  function applyInlineTokens(element, tokens) {
    if (!element || !tokens) return;
    clearInlineTokens(element);
    const keys = [];
    Object.keys(tokens).forEach((key) => {
      const value = tokens[key];
      if (value === undefined || value === null || value === "") return;
      element.style.setProperty(`--zh-${key}`, String(value));
      keys.push(key);
    });
    appliedTokenKeys.set(element, keys);
  }

  function applyToElement(element, themeId) {
    if (!element) return;
    const id = normalizeThemeId(themeId);
    if (id === "light" || id === "dark") {
      clearInlineTokens(element);
      element.setAttribute("data-theme-kind", id);
      return;
    }
    const tokens = getTokens(id);
    if (!tokens) {
      clearInlineTokens(element);
      element.setAttribute("data-theme-kind", "light");
      return;
    }
    applyInlineTokens(element, tokens);
    element.setAttribute("data-theme-kind", getKind(id));
  }

  function applyToDocument(themeId) {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    const id = normalizeThemeId(themeId);
    if (id === "light" || id === "dark") {
      clearInlineTokens(root);
      root.dataset.theme = id;
      root.dataset.themeKind = id;
      return;
    }
    const tokens = getTokens(id);
    if (!tokens) {
      clearInlineTokens(root);
      root.dataset.theme = "light";
      root.dataset.themeKind = "light";
      return;
    }
    applyInlineTokens(root, tokens);
    root.dataset.theme = id;
    root.dataset.themeKind = getKind(id);
  }

  function getThemeContrastColors(themeId) {
    const id = normalizeThemeId(themeId);
    const def = THEME_MAP[id];
    if (def && def.contrast) {
      return { ...def.contrast };
    }
    const tokens = getTokens(id);
    if (!tokens) return null;
    return {
      primary: tokens.primary,
      foreground: tokens.foreground,
      background: tokens["popup-solid"],
    };
  }

  function getContrastReport(themeId) {
    const colors = getThemeContrastColors(themeId);
    if (!colors) return null;
    const normal = contrastRatio(colors.foreground, colors.background);
    const ui = contrastRatio(colors.primary, colors.background);
    return {
      colors,
      normal: {
        ratio: normal,
        aa: 4.5,
        aaa: 7,
        passAA: normal >= 4.5,
        passAAA: normal >= 7,
        suggestion:
          normal < 4.5
            ? (() => {
                const s = suggestNearestPassingPair(
                  colors.foreground,
                  colors.background,
                  4.5,
                );
                if (!s) return null;
                return {
                  role: s.role === "a" ? "foreground" : "background",
                  color: s.color,
                  ratio: s.ratio,
                  label:
                    s.role === "a" ? "Màu chữ" : "Màu nền",
                };
              })()
            : null,
      },
      large: {
        ratio: normal,
        aa: 3,
        aaa: 4.5,
        passAA: normal >= 3,
        passAAA: normal >= 4.5,
        suggestion:
          normal < 3
            ? (() => {
                const s = suggestNearestPassingPair(
                  colors.foreground,
                  colors.background,
                  3,
                );
                if (!s) return null;
                return {
                  role: s.role === "a" ? "foreground" : "background",
                  color: s.color,
                  ratio: s.ratio,
                  label:
                    s.role === "a" ? "Màu chữ" : "Màu nền",
                };
              })()
            : null,
      },
      ui: {
        ratio: ui,
        aa: 3,
        aaa: null,
        passAA: ui >= 3,
        passAAA: null,
        suggestion:
          ui < 3
            ? (() => {
                const s = suggestNearestPassingPair(
                  colors.primary,
                  colors.background,
                  3,
                );
                if (!s) return null;
                return {
                  role: s.role === "a" ? "primary" : "background",
                  color: s.color,
                  ratio: s.ratio,
                  label:
                    s.role === "a" ? "Màu chủ đạo" : "Màu nền",
                };
              })()
            : null,
      },
    };
  }

  return {
    buildTokens,
    contrastRatio,
    normalizeHex,
    normalizeThemeId,
    isThemeId,
    getKind,
    isDark,
    getTokens,
    getTheme,
    getThemes,
    applyToElement,
    applyToDocument,
    clearInlineTokens,
    suggestNearestPassingPair,
    getContrastReport,
  };
})();
