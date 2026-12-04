/* 注入顺序：先挂样式并改 DOM，汉化再跑一遍。纯 CSS 先后无所谓。 */
(function () {
  if (window.__cl_closure_skin_booted) return;
  window.__cl_closure_skin_booted = true;

  function addStyle(id, css) {
    if (document.getElementById(id)) return;
    const el = document.createElement("style");
    el.id = id;
    el.textContent = css;
    (document.head || document.documentElement).appendChild(el);
  }

  try {
    if (window.__cl_tokens_css) addStyle("cl-closure-tokens", window.__cl_tokens_css);
    if (window.__cl_theme_css) addStyle("cl-closure-theme", window.__cl_theme_css);
    if (window.__cl_typography_css) addStyle("cl-closure-typography", window.__cl_typography_css);
    if (window.__cl_wallpaper_css) addStyle("cl-closure-wallpaper", window.__cl_wallpaper_css);
    document.documentElement.classList.add("cl-closure-skin");
  } catch (err) {
    console.warn("[closure-skin] theme inject skipped:", err && err.message);
  }

  // 给实机对话面板根打上 data-chat-panel，扫线只打这一层。预览页若已手写则不重复打。
  function closestPanelRoot(el) {
    if (!el || !el.closest) return null;
    return el.closest("#workbench\\.parts\\.auxiliarybar, #workbench\\.parts\\.sidebar, [id^='workbench.parts.'], .monaco-workbench .part, .part");
  }

  function markChatPanel() {
    try {
      if (typeof document.querySelector !== "function") return false;
      if (document.querySelector("[data-chat-panel]")) return true;
      const input = document.querySelector('[id="antigravity.agentSidePanelInputBox"]');
      const aux = document.getElementById("workbench.parts.auxiliarybar")
        || document.querySelector(".monaco-workbench .part.auxiliarybar");
      const standaloneRoot = (document.body && document.body.classList && document.body.classList.contains("theme-standalone"))
        ? (document.querySelector("#root > div") || document.getElementById("root"))
        : null;
      const root = (input && closestPanelRoot(input)) || aux || standaloneRoot || null;
      if (!root) return false;
      root.setAttribute("data-chat-panel", "");
      return true;
    } catch (err) {
      console.warn("[closure-skin] chat panel mark skipped:", err && err.message);
      return false;
    }
  }

  function startPet() {
    try {
      if (typeof window.__cl_start_pet === "function") window.__cl_start_pet();
    } catch (err) {
      console.warn("[closure-skin] pet skipped:", err && err.message);
    }
  }

  function watchChatPanel() {
    if (markChatPanel()) {
      startPet();
      return;
    }
    if (typeof MutationObserver !== "function") return;
    const mo = new MutationObserver(() => {
      if (markChatPanel()) {
        startPet();
        mo.disconnect();
      }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }

  try {
    if (document.body) watchChatPanel();
    else document.addEventListener("DOMContentLoaded", watchChatPanel, { once: true });
  } catch (err) {
    console.warn("[closure-skin] chat panel watch skipped:", err && err.message);
  }

  function runI18n() {
    try {
      if (typeof window.__cl_run_i18n === "function") window.__cl_run_i18n();
    } catch (err) {
      console.warn("[closure-skin] i18n inject skipped:", err && err.message);
    }
  }

  if (document.body) runI18n();
  else document.addEventListener("DOMContentLoaded", runI18n, { once: true });
  startPet();
})();
