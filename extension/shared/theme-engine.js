window.VZ = window.VZ || {};

// Shared theme engine.
// Light and Dark are maintained as explicit token sets in css/theme.css.
// Every additional theme is one entry in THEME_DEFINITIONS below: a compact
// semantic palette that buildTokens() expands into the full --zh-* token set.
// Adding a new theme only requires adding an entry here.
window.VZ.theme = (function () {
  "use strict";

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
        primary: "#60a5fa",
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

  // Pick a mid-tone track that stays visible against every surface and
  // against the control thumb, so switches remain legible in every theme.
  function pickControlTrack(surfaceColor, foregroundColor, backgrounds, thumbColor) {
    const passes = (color) =>
      contrastRatio(color, thumbColor) >= 3 &&
      backgrounds.every((bg) => contrastRatio(color, bg) >= 3);
    let best = null;
    let bestScore = -1;
    for (let i = 0; i <= 100; i++) {
      const color = mix(surfaceColor, foregroundColor, i / 100);
      if (!passes(color)) continue;
      const score = Math.min(
        contrastRatio(color, thumbColor),
        ...backgrounds.map((bg) => contrastRatio(color, bg)),
      );
      if (score > bestScore) {
        best = color;
        bestScore = score;
      }
    }
    return best || mix(surfaceColor, foregroundColor, 0.3);
  }

  // The active/checked color must contrast with both the thumb/checkmark and
  // the surrounding surfaces. If the palette primary is too light (common in
  // dark pastel themes), nudge it just enough to keep 3:1 non-text contrast.
  function pickControlActive(baseColor, backgrounds, foregroundColor, minRatio = 3) {
    const base = normalizeHex(baseColor) || baseColor;
    const passes = (color) =>
      contrastRatio(color, foregroundColor) >= minRatio &&
      backgrounds.every((bg) => contrastRatio(color, bg) >= minRatio);
    if (passes(base)) return base;
    let best = null;
    let bestDistance = Infinity;
    for (const target of ["#000000", "#ffffff"]) {
      for (let i = 1; i <= 100; i++) {
        const candidate = mix(base, target, i / 100);
        if (!passes(candidate)) continue;
        const distance = colorDistance(base, candidate);
        if (distance < bestDistance) {
          best = candidate;
          bestDistance = distance;
        }
        break;
      }
    }
    return best || base;
  }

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
    const primaryHoverBackground = ensureContrast(
      p.primaryHoverBackground
        ? normalizeHex(p.primaryHoverBackground)
        : mix(primary, isDark ? "#ffffff" : "#000000", 0.16),
      primaryForeground,
      4.5,
    );
    const linkHover = p.linkHover
      ? normalizeHex(p.linkHover)
      : primaryBright;

    const infoRaw = p.info ? normalizeHex(p.info) : primaryBright;
    const info = ensureOnBackgrounds(infoRaw, textBackgrounds, 3);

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
    const roseSoft = p.roseSoft || withAlpha(roseRaw, isDark ? 0.2 : 0.1);
    const roseBackgrounds = [
      ...textBackgrounds,
      ...textBackgrounds.map((bg) => blendOver(roseSoft, bg)),
    ];
    const rose = ensureOnBackgrounds(roseRaw, roseBackgrounds, 4.5);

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
    // HSK level is shown by its text, not by separate level colors.
    const hskBackground = withAlpha(primary, isDark ? 0.15 : 0.1);
    const hskForeground = ensureContrast(
      primaryHoverText,
      blendOver(hskBackground, rawBg),
      4.5,
    );

    const reportButtonBackground =
      p.reportButtonBackground ||
      (isDark ? mix(surface, foreground, 0.08) : surface);
    let reportButtonHoverBackground =
      p.reportButtonHoverBackground ||
      (isDark ? mix(surface, foreground, 0.18) : mix(surface, foreground, 0.06));
    if (
      enforce &&
      contrastRatio(foregroundSoft, reportButtonHoverBackground) + 1e-9 < 4.5
    ) {
      for (let i = 1; i <= 100; i++) {
        const candidate = mix(reportButtonHoverBackground, surface, i / 100);
        if (contrastRatio(foregroundSoft, candidate) + 1e-9 >= 4.5) {
          reportButtonHoverBackground = candidate;
          break;
        }
      }
    }

    const copyFeedbackBackground =
      p.copyFeedbackBackground ||
      (isDark ? mix(rawBg, successRaw, 0.35) : mix(rawBg, successRaw, 0.18));
    const copyFeedbackColor = ensureOnBackgrounds(
      p.copyFeedbackColor || successRaw,
      [
        ...textBackgrounds,
        ...textBackgrounds.map((bg) => blendOver(copyFeedbackBackground, bg)),
      ],
      4.5,
    );

    // Shared state tokens for switches, toggles and checkboxes.
    const controlThumb = p.controlThumb
      ? normalizeHex(p.controlThumb)
      : "#ffffff";
    const controlBackground = p.controlBackground
      ? normalizeHex(p.controlBackground)
      : "#ffffff";
    const controlTrack = p.controlTrack
      ? normalizeHex(p.controlTrack)
      : pickControlTrack(surface, foreground, textBackgrounds, controlThumb);
    const controlActive = p.controlActive
      ? normalizeHex(p.controlActive)
      : pickControlActive(primary, textBackgrounds, controlThumb, 3.1);
    const controlActiveForeground = p.controlActiveForeground
      ? normalizeHex(p.controlActiveForeground)
      : controlThumb;
    const controlBorder = p.controlBorder
      ? normalizeHex(p.controlBorder)
      : controlTrack;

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
      "control-track": controlTrack,
      "control-active": controlActive,
      "control-active-foreground": controlActiveForeground,
      "control-thumb": controlThumb,
      "control-background": controlBackground,
      "control-border": controlBorder,
      "report-input-background":
        p.reportInputBackground || (isDark ? canvas : surface),
      "report-footer-background":
        p.reportFooterBackground ||
        (isDark ? canvas : mix(surface, foreground, 0.03)),
      "report-button-background": reportButtonBackground,
      "report-button-hover-background": reportButtonHoverBackground,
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
      "copy-feedback-background": copyFeedbackBackground,
      "danger-soft":
        p.dangerSoft ||
        (isDark ? withAlpha(dangerRaw, 0.14) : mix(rawBg, dangerRaw, 0.08)),
      "danger-hover-background":
        p.dangerHoverBackground || withAlpha(dangerRaw, 0.08),
      "danger-confirm-background":
        p.dangerConfirmBackground || withAlpha(dangerRaw, 0.12),
      "rose-soft": roseSoft,
      "primary-soft":
        p.primarySoft || withAlpha(primary, isDark ? 0.15 : 0.1),
      "primary-tint": p.primaryTint || withAlpha(primary, 0.1),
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
      "success-title": successTitle,
      "success-icon-color": successIconColor,
      "success-bright": successBright,
      "copy-feedback-color": copyFeedbackColor,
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
      "report-input-border": reportInputBorder,
      "report-button-border": reportButtonBorder,
      "danger-border":
        p.dangerBorder ||
        (isDark ? withAlpha(dangerRaw, 0.3) : mix(rawBg, dangerRaw, 0.2)),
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
      "primary-hover-background": primaryHoverBackground,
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
      "stroke-color": p.strokeColor || (isDark ? primaryBright : "#000000"),

      /* Loading */
      "spinner-track":
        isDark ? withAlpha(foreground, 0.16) : withAlpha(muted, 0.25),

      /* Shadows */
      ...shadows,
      "focus-shadow": `0 0 0 2px ${withAlpha(primary, 0.22)}`,
      "field-focus-shadow": `0 0 0 2px ${withAlpha(primary, 0.15)}`,
      "card-selected-shadow": `0 4px 12px ${withAlpha(
        isDark ? primaryBright : primary,
        0.15,
      )}`,
      "status-dot-shadow": `0 0 0 3px ${withAlpha(statusSuccessRaw, 0.14)}`,
      "report-input-focus-shadow": `0 0 0 2px ${withAlpha(primary, 0.2)}`,
      "highlight-shadow": `0 0 4px ${withAlpha(highlight, 0.2)}`,

      /* HSK badge (single shared style) */
      "hsk-foreground": hskForeground,
      "hsk-background": hskBackground,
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
