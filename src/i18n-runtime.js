/* 只翻界面文案。代码、终端、用户输入和用户消息一律不碰；对不上就留原文。 */
window.__cl_run_i18n = function () {
  const DICT = window.__cl_i18n_dict || {};
  const SKIP = new Set([
    "SCRIPT", "STYLE", "TEXTAREA", "INPUT", "SELECT", "CODE", "PRE", "KBD", "SAMP"
  ]);

  function skipNode(el) {
    if (!el || el.nodeType !== 1) return true;
    if (SKIP.has(el.tagName)) return true;
    if (el.isContentEditable) return true;
    if (el.closest && el.closest("textarea, input, [contenteditable='true'], .monaco-editor, .monaco-mouse-cursor-text, .view-lines, .terminal, .xterm, code, pre")) {
      return true;
    }
    // 用户自己写的对话气泡（尽量保守：带这些标记的区域不翻）
    if (el.closest && el.closest("[data-user-message], [data-message-author='user'], [data-role='user']")) {
      return true;
    }
    if (el.closest && el.closest("[data-cl-pet], [data-ag-no-i18n]")) {
      return true;
    }
    return false;
  }

  function translate(text) {
    if (typeof text !== "string") return text;
    const t = text.trim();
    if (!t || !DICT[t]) return text;
    if (text !== t) {
      return text.replace(t, DICT[t]);
    }
    return DICT[t];
  }

  function walk(root) {
    if (!root) return;
    const nodes = root.querySelectorAll ? [root, ...root.querySelectorAll("*")] : [root];
    for (const el of nodes) {
      if (el.nodeType !== 1 || skipNode(el)) continue;
      for (const child of el.childNodes) {
        if (child.nodeType === 3) {
          const next = translate(child.nodeValue);
          if (next !== child.nodeValue) child.nodeValue = next;
        }
      }
      for (const attr of ["placeholder", "aria-label", "title", "alt"]) {
        if (!el.hasAttribute(attr)) continue;
        const cur = el.getAttribute(attr);
        const next = translate(cur);
        if (next !== cur) el.setAttribute(attr, next);
      }
    }
  }

  try {
    walk(document.body);
    const mo = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === "childList") {
          m.addedNodes.forEach((n) => {
            if (n.nodeType === 1 && !skipNode(n)) walk(n);
            else if (n.nodeType === 3 && n.parentElement && !skipNode(n.parentElement)) {
              const next = translate(n.nodeValue);
              if (next !== n.nodeValue) n.nodeValue = next;
            }
          });
        } else if (m.type === "characterData" && m.target && m.target.parentElement && !skipNode(m.target.parentElement)) {
          const next = translate(m.target.nodeValue);
          if (next !== m.target.nodeValue) m.target.nodeValue = next;
        }
      }
    });
    mo.observe(document.documentElement, { subtree: true, childList: true, characterData: true });
    window.__cl_i18n_observer = mo;
  } catch (err) {
    // 某一条或整次扫描失败时不让页面挂掉
    console.warn("[closure-skin] i18n skipped:", err && err.message);
  }
};
