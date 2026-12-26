window.VZ = window.VZ || {};
window.VZ.utils = window.VZ.utils || {};

window.VZ.utils.dom = (function() {
  // Longest key in dictionary.json is 22 characters; keep the lookup window
  // in sync so multi-character entries longer than 5 chars are matched.
  const MAX_LOOKUP_LENGTH = 22;

  function getChineseTextAndMap(startNode, startOffset) {
    let substring = "";
    const charMap = [];
    
    const textVal = startNode.textContent;
    if (startOffset >= textVal.length || /\s/.test(textVal[startOffset])) {
      return { substring: "", charMap: [] };
    }
    
    let currentNode = startNode;
    let currentOffset = startOffset;
    
    while (currentNode && substring.length < MAX_LOOKUP_LENGTH) {
      const text = currentNode.textContent;
      let i = currentOffset;
      
      while (i < text.length && substring.length < MAX_LOOKUP_LENGTH) {
        const char = text[i];
        if (/\s/.test(char)) {
          i++;
        } else {
          substring += char;
          charMap.push({
            node: currentNode,
            offset: i
          });
          i++;
        }
      }
      
      if (substring.length >= MAX_LOOKUP_LENGTH) {
        break;
      }
      
      currentNode = getNextTextNode(currentNode);
      currentOffset = 0;
    }
    
    return { substring, charMap };
  }

  function getNextTextNode(node) {
    let current = node;
    while (current) {
      if (current.firstChild) {
        current = current.firstChild;
      } else if (current.nextSibling) {
        current = current.nextSibling;
      } else {
        let parent = current.parentNode;
        while (parent && !parent.nextSibling) {
          parent = parent.parentNode;
        }
        current = parent ? parent.nextSibling : null;
      }
      
      if (current && current.nodeType === Node.ELEMENT_NODE) {
        const tag = current.tagName;
        if (['DIV', 'P', 'BR', 'HR', 'TABLE', 'TR', 'TD', 'LI', 'OL', 'UL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'IFRAME', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER'].includes(tag)) {
          return null;
        }
      }
      
      if (current && current.nodeType === Node.TEXT_NODE) {
        if (current.textContent.length > 0) {
          return current;
        }
      }
    }
    return null;
  }

  // caretPositionFromPoint snaps to the nearest caret boundary, which is the
  // character *after* the pointer for the right half of a glyph. Resolve the
  // boundary back to the actual character rectangle under the pointer.
  function resolveCharOffsetAtPoint(textNode, offset, x, y) {
    const text = textNode.textContent || "";
    if (!text.length) return null;

    const candidates = [];
    if (offset > 0) candidates.push(offset - 1);
    if (offset < text.length) candidates.push(offset);
    if (!candidates.length) return null;

    let best = null;
    for (const idx of candidates) {
      let range;
      try {
        range = document.createRange();
        range.setStart(textNode, idx);
        range.setEnd(textNode, Math.min(idx + 1, text.length));
      } catch (err) {
        continue;
      }
      const rects = range.getClientRects();
      for (const rect of rects) {
        if (!(rect.width > 0) || !(rect.height > 0)) continue;
        const horizontallyInside = x >= rect.left - 0.5 && x <= rect.right + 0.5;
        const verticallyInside = y >= rect.top - 2 && y <= rect.bottom + 2;
        const dx = x < rect.left ? rect.left - x : x > rect.right ? x - rect.right : 0;
        const dy = y < rect.top ? rect.top - y : y > rect.bottom ? y - rect.bottom : 0;
        const centerDist = Math.abs(x - (rect.left + rect.right) / 2);
        const score =
          (horizontallyInside && verticallyInside ? 0 : 10000) +
          (dx + dy * 4) * 100 +
          centerDist * 0.01;
        if (!best || score < best.score) {
          best = { idx, score };
        }
      }
    }
    return best ? best.idx : null;
  }

  // Fallback for Shadow DOM trees where document.caretPositionFromPoint does
  // not return a text position. Walks the text nodes inside the concrete
  // event target and hit-tests their glyph rectangles.
  function hitTestTextInElement(element, x, y) {
    if (!element || element.nodeType !== Node.ELEMENT_NODE) return null;
    let walker;
    try {
      walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const parent = node.parentElement;
          if (!node.textContent.trim()) return NodeFilter.FILTER_REJECT;
          if (parent && ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'OPTION'].includes(parent.tagName)) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      });
    } catch (err) {
      return null;
    }

    let checked = 0;
    let node;
    while ((node = walker.nextNode()) && checked < 1500) {
      const text = node.textContent;
      for (let i = 0; i < text.length && checked < 1500; i++, checked++) {
        if (/\s/.test(text[i])) continue;
        let range;
        try {
          range = document.createRange();
          range.setStart(node, i);
          range.setEnd(node, i + 1);
        } catch (err) {
          continue;
        }
        const rects = range.getClientRects();
        for (const rect of rects) {
          if (
            rect.width > 0 &&
            rect.height > 0 &&
            x >= rect.left - 2 &&
            x <= rect.right + 2 &&
            y >= rect.top - 2 &&
            y <= rect.bottom + 2
          ) {
            return { node, offset: i };
          }
        }
      }
    }
    return null;
  }

  return {
    getChineseTextAndMap,
    getNextTextNode,
    resolveCharOffsetAtPoint,
    hitTestTextInElement,
    MAX_LOOKUP_LENGTH
  };
})();
