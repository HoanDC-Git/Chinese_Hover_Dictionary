window.VZ = window.VZ || {};
window.VZ.services = window.VZ.services || {};

window.VZ.services.dictionary = (function () {
  const IDC_ARITY = {
    '⿰': 2, '⿱': 2, '⿴': 2, '⿵': 2, '⿶': 2, '⿷': 2, '⿸': 2, '⿹': 2, '⿺': 2, '⿻': 2,
    '⿼': 2, '⿽': 2,
    '⿲': 3, '⿳': 3,
    '⿾': 1, '⿿': 1
  };

  const REQUEST_TIMEOUT_MS = 3000;
  const MAX_ATTEMPTS = 2;

  function requestNodeData(char) {
    return new Promise((resolve) => {
      let settled = false;
      let timer = null;

      const finish = (value) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        resolve(value);
      };

      timer = setTimeout(() => {
        console.warn(`Decomposition request timed out for "${char}".`);
        finish({ __error: true });
      }, REQUEST_TIMEOUT_MS);

      try {
        chrome.runtime.sendMessage(
          { action: "getDecomposition", character: char },
          (response) => {
            // Read lastError even after a timeout so Chrome does not log an
            // unchecked runtime error when the worker is restarting.
            const runtimeError = chrome.runtime.lastError;
            if (runtimeError) {
              console.warn(
                `Decomposition request failed for "${char}":`,
                runtimeError.message,
              );
              finish({ __error: true });
              return;
            }
            finish(response || { __error: true });
          },
        );
      } catch (err) {
        console.warn(`Could not send decomposition request for "${char}":`, err);
        finish({ __error: true });
      }
    });
  }

  async function fetchNodeData(char) {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const data = await requestNodeData(char);
      if (data && data.ok !== false && !data.__error) {
        return data;
      }
      if (attempt < MAX_ATTEMPTS - 1) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }
    return { __error: true };
  }

  const MAX_DEPTH = 10;

  function normalizeLang(lang) {
    return lang === "en" ? "en" : "vi";
  }

  function getLocalizedRows(vi, en, lang) {
    if (window.VZ && window.VZ.i18n) {
      return window.VZ.i18n.getMeaningRows(vi, en, lang);
    }
    const preferred = normalizeLang(lang);
    const rows = [
      { lang: "vi", text: typeof vi === "string" ? vi.trim() : "" },
      { lang: "en", text: typeof en === "string" ? en.trim() : "" },
    ].filter((row) => row.text);
    rows.sort((a, b) => (a.lang === preferred ? -1 : b.lang === preferred ? 1 : 0));
    return rows.map((row, index) => ({
      ...row,
      primary: index === 0,
      secondary: index > 0,
    }));
  }

  function tInLang(key, lang) {
    if (window.VZ && window.VZ.i18n) {
      return window.VZ.i18n.t(key, null, normalizeLang(lang));
    }
    return key;
  }

  // Returns the label/meaning pair for one language. The current dataset
  // stores radical meanings as "Label: Meaning" in meaning_vi; English data
  // added later can either keep that format or provide label_en separately.
  function extractNodeText(details, radical, lang) {
    let label = "";
    let meaning = "";
    if (details) {
      meaning = String(
        details[`definition_${lang}`] || details[`meaning_${lang}`] || "",
      ).trim();
    }
    if (radical) {
      const raw = String(
        radical[`meaning_${lang}`] || radical[`definition_${lang}`] || "",
      ).trim();
      const explicitLabel = String(
        radical[`label_${lang}`] || radical[`name_${lang}`] || "",
      ).trim();
      if (raw || explicitLabel) {
        const parts = raw ? raw.split(/[:：]/) : [];
        if (explicitLabel) {
          label = explicitLabel;
        } else if (radical.type === "radical" && parts.length > 0) {
          label = parts[0].trim();
        }
        let radicalMeaning = "";
        if (parts.length > 1) {
          radicalMeaning = parts.slice(1).join(":").trim();
        } else if (explicitLabel && raw) {
          radicalMeaning = raw;
        }
        if (!meaning && radicalMeaning) {
          meaning = radicalMeaning;
        }
      }
    }
    return { label, meaning };
  }

  function buildLocalizedFields(details, radical, lang) {
    const viNode = extractNodeText(details, radical, "vi");
    const enNode = extractNodeText(details, radical, "en");
    const labelRows = getLocalizedRows(viNode.label, enNode.label, lang);
    const meaningRows = getLocalizedRows(viNode.meaning, enNode.meaning, lang);

    const hintVi = String(
      details && (details.hint_vi || details.etymology_vi)
        ? details.hint_vi || details.etymology_vi
        : "",
    ).trim();
    // Older entries used "hint" for the English memory tip.
    const hintEn = String(
      details &&
        (details.hint_en || details.etymology_en || details.hint)
        ? details.hint_en || details.etymology_en || details.hint
        : "",
    ).trim();
    const hintRows = getLocalizedRows(hintVi, hintEn, lang);

    return {
      label: labelRows[0] ? labelRows[0].text : "",
      labelSecondary: labelRows[1] ? labelRows[1].text : "",
      labelLang: labelRows[0] ? labelRows[0].lang : lang,
      meaning: meaningRows[0] ? meaningRows[0].text : "",
      meaningSecondary: meaningRows[1] ? meaningRows[1].text : "",
      meaningLang: meaningRows[0] ? meaningRows[0].lang : lang,
      etymology: hintRows[0] ? hintRows[0].text : "",
      etymologySecondary: hintRows[1] ? hintRows[1].text : "",
      etymologyLang: hintRows[0] ? hintRows[0].lang : lang,
    };
  }

  function applyPostfixRadicalOverride(node, side, lang) {
    const keyBase = side === "left" ? "radical.fu" : "radical.yi";
    const labelRows = getLocalizedRows(
      tInLang(`${keyBase}.label`, "vi"),
      tInLang(`${keyBase}.label`, "en"),
      lang,
    );
    const meaningRows = getLocalizedRows(
      tInLang(`${keyBase}.meaning`, "vi"),
      tInLang(`${keyBase}.meaning`, "en"),
      lang,
    );
    node.label = labelRows[0] ? labelRows[0].text : "";
    node.labelSecondary = labelRows[1] ? labelRows[1].text : "";
    node.labelLang = labelRows[0] ? labelRows[0].lang : lang;
    node.meaning = meaningRows[0] ? meaningRows[0].text : "";
    node.meaningSecondary = meaningRows[1] ? meaningRows[1].text : "";
    node.meaningLang = meaningRows[0] ? meaningRows[0].lang : lang;
    node.pinyin = side === "left" ? "fù" : "yì";
  }

  async function buildTree(char, depth = 0, lang = "vi") {
    lang = normalizeLang(lang);
    if (depth > MAX_DEPTH) {
      return { char, isLeaf: true };
    }

    const data = await fetchNodeData(char);
    if (!data || data.__error) {
      return { char, isLeaf: true, missing: true, loadFailed: true };
    }
    if (!data.details && !data.radical && !data.special) {
      return { char, isLeaf: true, missing: true };
    }

    const isSpecial = !!data.special;
    let decompositionStr = null;
    let pinyin = '';

    if (data.details) {
      decompositionStr = data.details.decomposition;
      pinyin = data.details.pinyin || '';
    } else if (data.special) {
      decompositionStr = data.special.decomposition;
    }
    if (data.radical) {
      pinyin = data.radical.pinyin || pinyin;
    }

    const localized = buildLocalizedFields(data.details || null, data.radical || null, lang);

    if (!decompositionStr) {
      return {
        char,
        pinyin,
        ...localized,
        type: data.radical?.type,
        isSpecial,
        isLeaf: true,
        children: [],
      };
    }

    const operator = decompositionStr[0];
    const children = [];

    if (IDC_ARITY[operator]) {
      const chars = Array.from(decompositionStr);
      for (let i = 1; i < chars.length; i++) {
        const childNode = await buildTree(chars[i], depth + 1, lang);
        if (childNode) {
          // Fix 阝 (bộ ấp / bộ phụ) based on position
          if (childNode.char === '阝') {
            const isLeft = (i === 1);
            const isRight = (operator === '⿰' && i === 2) || (operator === '⿲' && i === 3);
            if (isLeft) applyPostfixRadicalOverride(childNode, "left", lang);
            else if (isRight) applyPostfixRadicalOverride(childNode, "right", lang);
          }
          children.push(childNode);
        }
      }

      return {
        char,
        pinyin,
        ...localized,
        type: data.radical?.type,
        isSpecial,
        isLeaf: false,
        operatorNode: { operator, children },
      };
    } else {
      return {
        char,
        pinyin,
        ...localized,
        isSpecial,
        isLeaf: true,
        children: [],
      };
    }
  }

  return {
    buildTree
  };
})();
