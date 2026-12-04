import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

const FONT_DIR = path.join(root, "fonts");
const REQUIRED_FONTS = [
  "proportional.woff2",
  "monospaced.woff2",
  "orbitron-900.woff2",
];

function dataUri(filePath) {
  const buf = fs.readFileSync(filePath);
  return `data:font/woff2;base64,${buf.toString("base64")}`;
}

function embedFonts(css) {
  return css.replace(/url\(\s*(['"]?)fonts\/([^'")\s]+)\1\s*\)/g, (_, _q, name) => {
    const fp = path.join(FONT_DIR, name);
    if (!fs.existsSync(fp)) {
      throw new Error(`typography.css 引用了缺失的字体: fonts/${name}`);
    }
    return `url("${dataUri(fp)}")`;
  });
}

for (const name of REQUIRED_FONTS) {
  const fp = path.join(FONT_DIR, name);
  if (!fs.existsSync(fp)) {
    throw new Error(`缺少必须打进注入通道的字体: fonts/${name}`);
  }
}
if (!fs.existsSync(path.join(FONT_DIR, "LICENSE-FONT"))) {
  throw new Error("缺少 fonts/LICENSE-FONT（OFL 1.1）");
}

const typographySrc = fs.existsSync(path.join(root, "user/typography.css"))
  ? read("user/typography.css")
  : "";
const typography = typographySrc
  ? `/* OFL 1.1: Fusion Pixel (TakWolf) + Orbitron (Matt McInerney). See fonts/LICENSE-FONT. Embedded as data URIs. */\n${embedFonts(typographySrc)}`
  : "";

if (typographySrc && /url\(\s*(['"]?)fonts\//.test(typography)) {
  throw new Error("还有未内联的 fonts/ 相对路径");
}

const dict = JSON.parse(read("vendor/i18n/zh-CN.json"));
const payload = {
  tokens: read("src/tokens.css"),
  theme: read("src/theme.css"),
  typography,
  dict,
  i18n: read("src/i18n-runtime.js"),
  petCss: read("src/pet.css"),
  pet: read("src/pet.js"),
  wallpaperCss: read("src/wallpaper.css"),
  wallpaper: read("src/wallpaper.js"),
  boot: read("src/boot.js"),
};

const bundle = `/* generated; do not edit */
window.__cl_tokens_css = ${JSON.stringify(payload.tokens)};
window.__cl_theme_css = ${JSON.stringify(payload.theme)};
window.__cl_typography_css = ${JSON.stringify(payload.typography)};
window.__cl_i18n_dict = ${JSON.stringify(payload.dict)};
window.__cl_pet_css = ${JSON.stringify(payload.petCss)};
window.__cl_wallpaper_css = ${JSON.stringify(payload.wallpaperCss)};
${payload.i18n}
${payload.pet}
${payload.wallpaper}
${payload.boot}
`;

const outDir = path.join(root, "dist-bundle");
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, "inject.js");
fs.writeFileSync(out, bundle);
console.log("wrote", out, "bytes", Buffer.byteLength(bundle));


const previewDir = path.join(root, "preview");
fs.mkdirSync(previewDir, { recursive: true });
const previewHtml = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Closure skin preview — not Antigravity</title>
<style>
  html, body { margin: 0; height: 100%; background: #0a0b16; color: #ece7f7; }
  body { display: grid; grid-template-rows: 32px 1fr 22px; min-height: 100vh; }
  .row { display: grid; grid-template-columns: 48px 240px minmax(0, 1fr) 320px; min-height: 0; }
  #workbench\\.parts\\.titlebar { display: flex; align-items: center; gap: 14px; padding: 0 12px; white-space: nowrap; overflow: hidden; }
  #workbench\\.parts\\.titlebar .nav span { margin-right: 12px; }
  #workbench\\.parts\\.activitybar { display: flex; flex-direction: column; align-items: center; gap: 16px; padding: 10px 4px; }
  #workbench\\.parts\\.sidebar { padding: 10px 12px; overflow: auto; }
  .editor-wrap { min-width: 0; padding: 8px; display: flex; flex-direction: column; }
  .monaco-editor { flex: 1; padding: 12px; overflow: auto; }
  .chat { padding: 10px 12px; overflow: auto; }
  .bubble { margin: 8px 0; padding: 8px 10px; background: var(--cl-card); border: 1px solid color-mix(in srgb, var(--cl-violet) 30%, transparent); }
  #workbench\\.parts\\.statusbar { display: flex; align-items: center; gap: 12px; padding: 0 10px; }
  .file { padding: 2px 0; color: var(--cl-muted); }
  .hint { position: fixed; right: 12px; bottom: 28px; color: var(--cl-muted); opacity: 0.75; pointer-events: none; }
</style>
</head>
<body>
  <div id="workbench.parts.titlebar" class="titlebar">
    <span class="cl-latin-wordmark">CLOSURE</span>
    <span class="nav"><span>File</span><span>Edit</span><span>View</span><span>Terminal</span></span>
  </div>
  <div class="row">
    <div id="workbench.parts.activitybar" class="activitybar">
      <span>Search</span>
      <span>Extensions</span>
      <span>Accounts</span>
    </div>
    <div id="workbench.parts.sidebar" class="sidebar">
      <div>File Explorer</div>
      <div class="file">src/boot.js</div>
      <div class="file">src/theme.css</div>
      <div>Open Folder</div>
      <div>Settings</div>
    </div>
    <div class="editor-wrap">
      <div class="monaco-editor">
        <pre><code>function saveFile() {
  // File / Save in the editor must stay English
  return "Save";
}</code></pre>
      </div>
    </div>
    <div class="chat" data-chat-panel>
      <div>New Conversation</div>
      <div class="bubble">Proceed</div>
      <div class="bubble">Cancel</div>
      <div class="bubble" data-user-message>用户原句：Save this File, do not translate me.</div>
    </div>
  </div>
  <div id="workbench.parts.statusbar" class="statusbar">
    <span>Command Palette</span>
    <span>Copy</span>
    <span>Open IDE</span>
  </div>
  <div class="hint">本地预览，不是实机 Antigravity</div>
  <script>
__INJECT__
  </script>
  <script>
    // 预览示例，只供排版，不是实机额度。视频走本地文件，不打进 inject.js。
    if (window.clPetQuota) {
      window.clPetQuota({ gemini: "示例 12%", claude: "示例 40%", gpt: "示例 8%" });
    }
    if (window.__cl_set_pet_media) {
      window.__cl_set_pet_media({ idle: "../assets/video/idle.webm" });
    }
    if (window.__cl_set_workbench_bg) {
      window.__cl_set_workbench_bg("../assets/bg/wallpaper.webp");
    }
  </script>
</body>
</html>
`;
const previewPath = path.join(previewDir, "workbench.html");
fs.writeFileSync(previewPath, previewHtml.replace("__INJECT__", bundle));
console.log("wrote", previewPath, "bytes", fs.statSync(previewPath).size);
