import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { parseUsage } from "../src/quota-cli.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bundle = fs.readFileSync(path.join(root, "dist-bundle/inject.js"), "utf8");
const preview = fs.readFileSync(path.join(root, "preview/workbench.html"), "utf8");
const typographySrc = fs.readFileSync(path.join(root, "user/typography.css"), "utf8");

function fail(msg) {
  console.error("FAIL:", msg);
  process.exit(1);
}

if (!bundle.includes("data:font/woff2;base64,")) fail("inject.js missing font data URIs");
if ((bundle.match(/data:font\/woff2;base64,/g) || []).length !== 3) fail("expected 3 embedded fonts");
if (!bundle.includes("window.__cl_run_i18n")) fail("missing i18n runtime");
if (!bundle.includes("__cl_closure_skin_booted")) fail("missing boot");
if (typographySrc.includes('url("fonts/proportional.woff2")') === false) {
  fail("user/typography.css should keep relative font paths");
}

// typography payload in bundle should not use relative font urls in @font-face
const typoAssign = bundle.match(/window\.__cl_typography_css = ("(?:\\.|[^"\\])*");/);
if (!typoAssign) fail("cannot find typography payload");
const typo = JSON.parse(typoAssign[1]);
if (/src:\s*url\(\s*["']fonts\//.test(typo)) fail("typography payload still has relative font urls");
if (!typo.includes("--cl-fs-ui: 12px") || !typo.includes("--cl-lh-chrome: 16px") || !typo.includes("--cl-lh-chat: 20px")) {
  fail("typography rules missing from payload");
}

if (!preview.includes("id=\"workbench.parts.sidebar\"")) fail("preview missing sidebar");
if (!preview.includes("data:font/woff2;base64,")) fail("preview not self-contained");
if (!preview.includes("data-user-message")) fail("preview missing user-message fixture");

// Minimal DOM sufficient to run boot + i18n
function makeNode(name, attrs = {}) {
  const node = {
    nodeType: name ? 1 : 9,
    nodeName: name ? name.toUpperCase() : "#document",
    tagName: name ? name.toUpperCase() : undefined,
    childNodes: [],
    children: [],
    attributes: { ...attrs },
    parentElement: null,
    isContentEditable: false,
    style: {
      setProperty(k, v) {
        this[k] = v;
      },
    },
    className: attrs.class || "",
    id: attrs.id || "",
    textContent: "",
    get classList() {
      const self = this;
      return {
        add(...xs) {
          const cur = new Set((self.className || "").split(/\s+/).filter(Boolean));
          xs.forEach((x) => cur.add(x));
          self.className = [...cur].join(" ");
        },
        contains(x) {
          return (self.className || "").split(/\s+/).includes(x);
        },
      };
    },
    appendChild(child) {
      child.parentElement = this;
      this.childNodes.push(child);
      if (child.nodeType === 1) this.children.push(child);
      if (child.id === "cl-closure-tokens") document._styles.tokens = child;
      if (child.id === "cl-closure-theme") document._styles.theme = child;
      if (child.id === "cl-closure-typography") document._styles.typography = child;
      return child;
    },
    getElementById(id) {
      if (this.id === id) return this;
      for (const c of this.children) {
        const hit = c.getElementById(id);
        if (hit) return hit;
      }
      return null;
    },
    querySelectorAll(sel) {
      const out = [];
      const walk = (el) => {
        if (el.nodeType !== 1) return;
        if (match(el, sel)) out.push(el);
        el.children.forEach(walk);
      };
      // include self only for "*" or when this is an element
      if (this.nodeType === 1) walk(this);
      else this.children.forEach(walk);
      return out;
    },
    closest(sel) {
      let cur = this;
      while (cur && cur.nodeType === 1) {
        if (match(cur, sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    hasAttribute(n) {
      return Object.prototype.hasOwnProperty.call(this.attributes, n);
    },
    getAttribute(n) {
      return this.attributes[n];
    },
    setAttribute(n, v) {
      this.attributes[n] = v;
      if (n === "id") this.id = v;
      if (n === "class") this.className = v;
    },
    removeAttribute(n) {
      delete this.attributes[n];
    },
    addEventListener() {},
    removeEventListener() {},
    removeChild(child) {
      this.childNodes = this.childNodes.filter((c) => c !== child);
      this.children = this.children.filter((c) => c !== child);
      if (child && child.parentElement === this) child.parentElement = null;
      return child;
    },
    get firstChild() {
      return this.childNodes[0] || null;
    },
  };
  return node;
}

function makeText(value) {
  return {
    nodeType: 3,
    nodeValue: value,
    parentElement: null,
  };
}

function match(el, sel) {
  if (sel === "*") return el.nodeType === 1;
  // very small matcher: tag, .class, #id, [attr], [attr='x'], comma lists, or lists
  return sel.split(",").some((part) => {
    part = part.trim();
    if (part.startsWith(".")) return (el.className || "").split(/\s+/).includes(part.slice(1));
    if (part.startsWith("#")) return el.id === part.slice(1);
    const attrEq = part.match(/^\[([^=\]]+)='([^']+)'\]$/);
    if (attrEq) return el.getAttribute(attrEq[1]) === attrEq[2];
    const attr = part.match(/^\[([^\]]+)\]$/);
    if (attr) return el.hasAttribute(attr[1]);
    return el.tagName === part.toUpperCase();
  });
}

const documentElement = makeNode("html");
const head = makeNode("head");
const body = makeNode("body");
documentElement.appendChild(head);
documentElement.appendChild(body);
documentElement.classList.add; // ensure

const document = {
  documentElement,
  head,
  body,
  _styles: {},
  getElementById(id) {
    return documentElement.getElementById(id);
  },
  querySelector(sel) {
    const all = documentElement.querySelectorAll(sel);
    return all[0] || null;
  },
  querySelectorAll(sel) {
    return documentElement.querySelectorAll(sel);
  },
  createElement(name) {
    return makeNode(name);
  },
  addEventListener() {},
};

// fixtures
const aux = makeNode("div", { id: "workbench.parts.auxiliarybar", class: "part auxiliarybar" });
body.appendChild(aux);

const title = makeNode("div", { id: "workbench.parts.titlebar", class: "titlebar" });
const fileWord = makeText("File");
title.appendChild(fileWord);
body.appendChild(title);

const editor = makeNode("div", { class: "monaco-editor" });
const pre = makeNode("pre");
const code = makeNode("code");
const codeText = makeText("Save");
code.appendChild(codeText);
pre.appendChild(code);
editor.appendChild(pre);
body.appendChild(editor);

const user = makeNode("div", { "data-user-message": "" });
user.setAttribute("data-user-message", "");
const userText = makeText("Save");
user.appendChild(userText);
body.appendChild(user);

const chat = makeNode("div", { class: "chat" });
const conv = makeText("New Conversation");
chat.appendChild(conv);
body.appendChild(chat);

class MutationObserver {
  constructor() {}
  observe() {}
}

const windowObj = {
  document,
  console,
  MutationObserver,
  __cl_i18n_dict: undefined,
  __cl_tokens_css: undefined,
  __cl_theme_css: undefined,
  __cl_typography_css: undefined,
};
windowObj.window = windowObj;

vm.runInNewContext(bundle, { window: windowObj, document, console, MutationObserver, setTimeout, clearTimeout });

if (!documentElement.classList.contains("cl-closure-skin")) fail("html class not applied");
if (!aux.hasAttribute("data-chat-panel")) fail("auxiliary bar was not marked data-chat-panel");
if (!document.getElementById("cl-closure-tokens")) fail("tokens style missing");
if (!document.getElementById("cl-closure-theme")) fail("theme style missing");
if (!document.getElementById("cl-closure-typography")) fail("typography style missing");
if (fileWord.nodeValue !== "文件") fail(`title File should be 文件, got ${fileWord.nodeValue}`);
if (conv.nodeValue !== "新建对话") fail(`New Conversation should be 新建对话, got ${conv.nodeValue}`);
if (codeText.nodeValue !== "Save") fail("editor code was translated");
if (userText.nodeValue !== "Save") fail("user message was translated");

if (!bundle.includes("__cl_start_pet")) fail("missing pet runtime");
if (!bundle.includes("window.__cl_pet_css")) fail("missing pet css payload");
if (bundle.includes("data:video")) fail("videos must not be packed into inject.js");
if (!bundle.includes("--cl-pet-w, 210px") || !bundle.includes("bottom: 8px")) fail("pet must be 210px bottom-right");
const pet = document.getElementById("cl-pet");
if (!pet) fail("pet was not mounted");
if (pet.parentElement !== aux) fail("pet must mount on the chat panel, not elsewhere");
if (editor.getElementById("cl-pet")) fail("pet must not mount inside the editor");
if (!pet.hasAttribute("data-cl-pet") || !pet.hasAttribute("data-ag-no-i18n")) fail("pet missing i18n skip attrs");
const bubble = document.getElementById("cl-pet-bubble");
if (!bubble) fail("quota bubble missing");
if (!bubble.hasAttribute("hidden")) fail("empty bubble must stay hidden");
if (document.getElementById("cl-pet-val-gemini") || document.getElementById("cl-pet-val-claude") || document.getElementById("cl-pet-val-gpt")) {
  fail("unread quota rows must not be rendered");
}

windowObj.clPetQuota({ gemini: "72%", claude: "41%", gpt: "41%" });
if (bubble.hasAttribute("hidden")) fail("bubble should show when quotas are present");
const g0 = document.getElementById("cl-pet-val-gemini");
const c0 = document.getElementById("cl-pet-val-claude");
const p0 = document.getElementById("cl-pet-val-gpt");
if (!g0 || !c0 || !p0) fail("pet quota rows missing after set");
if (g0.textContent !== "72%" || c0.textContent !== "41%" || p0.textContent !== "41%") {
  fail(`set_quota did not paint, got ${g0.textContent}/${c0.textContent}/${p0.textContent}`);
}

windowObj.clPetQuota({ gemini: "72%", claude: "", gpt: "" });
if (document.getElementById("cl-pet-val-claude") || document.getElementById("cl-pet-val-gpt")) {
  fail("unread Claude/GPT rows must disappear");
}
if (document.getElementById("cl-pet-val-gemini").textContent !== "72%") fail("Gemini row should remain");

windowObj.clPetQuota({ gemini: "", claude: "", gpt: "" });
if (!document.getElementById("cl-pet-bubble").hasAttribute("hidden")) fail("bubble must hide when all rows are empty");

body.innerText = [
  "Gemini Models",
  "Five Hour Limit Remaining 72%",
  "Weekly Limit Remaining 90%",
  "Claude and GPT models",
  "Five Hour Limit Remaining 41%",
  "Weekly Limit Remaining 80%",
].join("\n");
windowObj.__cl_refresh_pet();
const g1 = document.getElementById("cl-pet-val-gemini");
const c1 = document.getElementById("cl-pet-val-claude");
const p1 = document.getElementById("cl-pet-val-gpt");
if (!g1 || !c1 || !p1 || g1.textContent !== "72%" || c1.textContent !== "41%" || p1.textContent !== "41%") {
  fail(`dom scrape missed quotas, got ${g1 && g1.textContent}/${c1 && c1.textContent}/${p1 && p1.textContent}`);
}

const parsed = parseUsage(JSON.stringify({
  status: "SUCCESS",
  command: {
    data: {
      groups: [
        {
          name: "Gemini Models",
          buckets: [
            { id: "gemini-5h", window: "5h", remaining_fraction: 0.72 },
            { id: "gemini-week", window: "weekly", remaining_fraction: 0.9 },
          ],
        },
        {
          name: "Claude and GPT models",
          buckets: [
            { id: "3p-5h", window: "five_hour", remaining_fraction: 0.41 },
            { id: "3p-week", window: "weekly", remaining_fraction: 0.8 },
          ],
        },
      ],
    },
  },
}));
if (!parsed || parsed.gemini !== "72%" || parsed.claude !== "41%" || parsed.gpt !== "41%") {
  fail(`parseUsage mismatch: ${JSON.stringify(parsed)}`);
}
if (parseUsage("") !== null) fail("empty usage json must not invent numbers");
if (parseUsage("{") !== null) fail("broken usage json must not invent numbers");

if (!bundle.includes("__cl_set_workbench_bg") || !bundle.includes("--cl-wallpaper-opacity")) {
  fail("missing workbench wallpaper runtime");
}
if (bundle.includes("data:image")) fail("wallpaper must not be packed into inject.js");
if (bundle.includes("--vscode-editor-background")) fail("must not override editor background token");
if (!document.getElementById("cl-closure-wallpaper")) fail("wallpaper style missing");
if (!bundle.includes("[data-chat-panel]::before") || !bundle.includes("--cl-wallpaper-opacity: 0.2")) {
  fail("wallpaper must target chrome/chat at 20% opacity");
}
if (bundle.includes("html.cl-workbench-bg .monaco-editor")) fail("wallpaper must not paint through the editor");
if (documentElement.style["--cl-wallpaper"]) fail("wallpaper var must wait for a local url");
windowObj.__cl_set_workbench_bg("https://example.com/evil.png");
if (documentElement.style["--cl-wallpaper"]) fail("remote wallpaper url must be ignored");
windowObj.__cl_set_workbench_bg("../assets/bg/wallpaper.webp");
if (documentElement.style["--cl-wallpaper"] !== 'url("../assets/bg/wallpaper.webp")') {
  fail(`wallpaper css var mismatch: ${documentElement.style["--cl-wallpaper"]}`);
}

console.log("smoke ok");
