/* 由守护进程传入本机 wallpaper.webp 地址。没有地址就保持 --cl-wallpaper: none，不写死远程或 data URI。 */
window.__cl_set_workbench_bg = function (url) {
  try {
    const href = typeof url === "string" ? url : url && (url.url || url.href || "");
    if (!href) return;
    const s = String(href).trim();
    const local =
      /^https?:\/\/127\.0\.0\.1(?::\d+)?\//i.test(s) ||
      /^https?:\/\/localhost(?::\d+)?\//i.test(s) ||
      /^https?:\/\/\[::1\](?::\d+)?\//i.test(s) ||
      /^\.\.?\//.test(s) ||
      /^\//.test(s) ||
      /^file:/i.test(s);
    if (!local) {
      console.warn("[closure-skin] workbench background ignored: not a local url");
      return;
    }
    const safe = s.replace(/["\\]/g, "");
    document.documentElement.style.setProperty("--cl-wallpaper", 'url("' + safe + '")');
  } catch (err) {
    console.warn("[closure-skin] workbench background skipped:", err && err.message);
  }
};
