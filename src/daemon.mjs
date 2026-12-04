#!/usr/bin/env node
/**
 * 本机回环 CDP 注入。不改 app.asar，找不到调试端口就当没皮肤。
 * 默认探测 9222 / 9223 / 9224；也可设 ANTIGRAVITY_CDP_PORT。
 * 默认盯着端口。只向 workbench 主界面打完整注入包；类型可以是 page 或 webview，但须通过工作台探测。DevTools、扩展页、worker、iframe 不打。
 * CL_DAEMON_ONCE=1 时只扫一轮（没有端口则退出码 2）。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { readOfficialQuota } from "./quota-cli.mjs";
import { startAssetServer } from "./asset-server.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bundlePath = path.join(root, "dist-bundle", "inject.js");
const once = process.env.CL_DAEMON_ONCE === "1";
const pollMs = Number(process.env.CL_DAEMON_POLL_MS || 2000);
const ports = process.env.ANTIGRAVITY_CDP_PORT
  ? [Number(process.env.ANTIGRAVITY_CDP_PORT)]
  : [9222, 9223, 9224];

const SOURCE_GLOBS = [
  "scripts/build.mjs",
  "src/boot.js",
  "src/i18n-runtime.js",
  "src/pet.js",
  "src/pet.css",
  "src/quota-cli.mjs",
  "src/asset-server.mjs",
  "src/wallpaper.css",
  "src/wallpaper.js",
  "src/tokens.css",
  "src/theme.css",
  "user/typography.css",
  "vendor/i18n/zh-CN.json",
  "fonts/proportional.woff2",
  "fonts/monospaced.woff2",
  "fonts/orbitron-900.woff2",
];

function newestSourceMtime() {
  let max = 0;
  for (const rel of SOURCE_GLOBS) {
    const p = path.join(root, rel);
    try {
      const s = fs.statSync(p);
      if (s.mtimeMs > max) max = s.mtimeMs;
    } catch {}
  }
  return max;
}

function ensureBundle() {
  let stale = true;
  try {
    const b = fs.statSync(bundlePath);
    stale = newestSourceMtime() > b.mtimeMs;
  } catch {
    stale = true;
  }
  if (stale) {
    const r = spawnSync(process.execPath, [path.join(root, "scripts/build.mjs")], {
      stdio: "inherit",
    });
    if (r.status !== 0) throw new Error("build failed");
  }
  return fs.readFileSync(bundlePath, "utf8");
}

async function listTargets(port) {
  const res = await fetch(`http://127.0.0.1:${port}/json/list`, {
    signal: AbortSignal.timeout(800),
  });
  if (!res.ok) throw new Error(`list ${port} ${res.status}`);
  return res.json();
}

const SKIP_TYPES = new Set([
  "service_worker",
  "shared_worker",
  "worker",
  "browser",
  "node",
  "iframe",
  "other",
]);

function isExtensionOrDevtoolsUrl(url) {
  return /^(devtools:|chrome-devtools:|chrome-extension:|chrome-error:|vscode-webview:|vscode-webview-resource:)/i.test(url)
    || /[?&]extensionId=/i.test(url)
    || /\/extensions\//i.test(url);
}

function looksLikeWorkbenchUrl(url) {
  if (isExtensionOrDevtoolsUrl(url)) return false;
  return /^vscode-file:/i.test(url) && /workbench\.html(?:[?#]|$)/i.test(url);
}

function urlHint(t) {
  const url = String(t?.url || "");
  const typ = String(t?.type || "");
  if (!t?.webSocketDebuggerUrl) return "skip";
  if (SKIP_TYPES.has(typ)) return "skip";
  if (typ !== "page" && typ !== "webview") return "skip";
  if (isExtensionOrDevtoolsUrl(url)) return "skip";
  if (looksLikeWorkbenchUrl(url)) return "host";
  return "probe";
}

// 先用很小的表达式认 workbench 主界面，确认后再打 1.8MB 包。
const HOST_PROBE = `(function(){
  try {
    var loc = window.location;
    var href = String((loc && loc.href) || "");
    if (/^(devtools:|chrome-devtools:|chrome-extension:|chrome-error:|vscode-webview:|vscode-webview-resource:)/i.test(href)) return "non_host";
    if (/[?&]extensionId=/i.test(href) || /\\/extensions\\//i.test(href)) return "non_host";
    if (loc && loc.protocol === "vscode-file:" && /workbench\\.html(?:[?#]|$)/i.test(href)) return "host";
    if (typeof document !== "undefined" && document.querySelector &&
        document.querySelector(".monaco-workbench, #workbench\\\\.parts\\\\.editor, #workbench\\\\.parts\\\\.sidebar"))
      return "host";
    if (typeof document !== "undefined" && document.body && document.body.classList &&
        document.body.classList.contains("theme-standalone") && document.getElementById("root"))
      return "host";
    if (!document || !document.documentElement || document.readyState === "loading" ||
        (loc && (loc.protocol === "chrome-error:" || loc.protocol === "about:" || loc.protocol === "data:")))
      return "pending";
    return "non_host";
  } catch (e) {
    return "pending";
  }
})()`;

async function withCdp(wsUrl, fn) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("ws timeout")), 8000);
    ws.addEventListener("open", () => {
      clearTimeout(t);
      resolve();
    });
    ws.addEventListener("error", () => {
      clearTimeout(t);
      reject(new Error("ws error"));
    });
  });

  let nextId = 1;
  const pending = new Map();
  ws.addEventListener("message", (ev) => {
    let msg;
    try { msg = JSON.parse(String(ev.data)); } catch { return; }
    if (msg.id == null) return;
    const job = pending.get(msg.id);
    if (!job) return;
    pending.delete(msg.id);
    job.resolve(msg);
  });

  function call(method, params, timeoutMs = 8000) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`${method} timeout`));
      }, timeoutMs);
      pending.set(id, {
        resolve: (msg) => {
          clearTimeout(timer);
          if (msg.error) reject(new Error(`${method}: ${msg.error.message || JSON.stringify(msg.error)}`));
          else resolve(msg);
        },
      });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  try {
    return await fn(call);
  } finally {
    try { ws.close(); } catch {}
  }
}

function evalValue(msg) {
  return msg?.result?.result?.value;
}

async function probeHost(wsUrl) {
  return withCdp(wsUrl, async (call) => {
    const msg = await call("Runtime.evaluate", {
      expression: HOST_PROBE,
      returnByValue: true,
    }, 4000);
    const v = evalValue(msg);
    if (v === "host" || v === "non_host" || v === "pending") return v;
    return "pending";
  });
}

async function injectTarget(wsUrl, source) {
  await withCdp(wsUrl, async (call) => {
    await call("Page.enable", {});
    await call("Page.addScriptToEvaluateOnNewDocument", { source }, 20000);
    const check = await call("Runtime.evaluate", {
      expression: "!!window.__cl_closure_skin_booted",
      returnByValue: true,
    });
    if (evalValue(check) !== true) {
      await call("Runtime.evaluate", { expression: source, returnByValue: false }, 30000);
    }
  });
}

const seen = new Set();
const workbenches = new Map();
let waitingLogged = false;
let assetBase = "";
let wallpaperUrl = "";

async function pushWorkbenchBg() {
  if (!wallpaperUrl || !workbenches.size) return;
  const expression = `window.__cl_set_workbench_bg && window.__cl_set_workbench_bg(${JSON.stringify(wallpaperUrl)})`;
  for (const [key, wsUrl] of workbenches) {
    try {
      await withCdp(wsUrl, async (call) => {
        await call("Runtime.evaluate", { expression, returnByValue: false }, 8000);
      });
    } catch (err) {
      console.warn(`wallpaper push skip ${key}: ${err.message}`);
    }
  }
}

async function pushPetMedia() {
  if (!assetBase || !workbenches.size) return;
  const expression = `window.__cl_set_pet_media && window.__cl_set_pet_media(${JSON.stringify({ base: assetBase })})`;
  for (const [key, wsUrl] of workbenches) {
    try {
      await withCdp(wsUrl, async (call) => {
        await call("Runtime.evaluate", { expression, returnByValue: false }, 8000);
      });
    } catch (err) {
      console.warn(`pet media skip ${key}: ${err.message}`);
    }
  }
}

async function pushQuota() {
  const quota = await readOfficialQuota();
  if (!quota || (!quota.gemini && !quota.claude && !quota.gpt)) return;
  if (!workbenches.size) return;
  const expression = `window.__cl_set_quota && window.__cl_set_quota(${JSON.stringify(quota)})`;
  for (const [key, wsUrl] of workbenches) {
    try {
      await withCdp(wsUrl, async (call) => {
        await call("Runtime.evaluate", { expression, returnByValue: false }, 8000);
      });
    } catch (err) {
      console.warn(`quota push skip ${key}: ${err.message}`);
    }
  }
}

async function sweep(source) {
  let seenPort = false;
  let injected = 0;
  for (const port of ports) {
    let targets;
    try {
      targets = await listTargets(port);
      seenPort = true;
    } catch {
      continue;
    }
    for (const t of targets) {
      const hint = urlHint(t);
      if (hint === "skip") continue;
      const key = `${port}:${t.id || t.webSocketDebuggerUrl}`;
      if (seen.has(key)) continue;
      try {
        let kind = hint;
        if (kind !== "host") {
          kind = await probeHost(t.webSocketDebuggerUrl);
        }
        if (kind === "pending") continue;
        if (kind !== "host") {
          seen.add(key);
          continue;
        }
        await injectTarget(t.webSocketDebuggerUrl, source);
        seen.add(key);
        workbenches.set(key, t.webSocketDebuggerUrl);
        injected += 1;
        console.log(`injected ${t.title || t.url || t.id} via :${port}`);
      } catch (err) {
        console.warn(`skip ${t.id}: ${err.message}`);
      }
    }
  }
  return { seenPort, injected };
}

async function main() {
  const assets = await startAssetServer(path.join(root, "assets"));
  if (assets) {
    assetBase = assets.base || "";
    wallpaperUrl = assets.wallpaper || "";
  }
  const source = ensureBundle();
  if (once) {
    const { seenPort, injected } = await sweep(source);
    if (seenPort) {
      await pushWorkbenchBg();
      await pushPetMedia();
      await pushQuota();
    }
    if (!seenPort) {
      console.log("没有发现 Antigravity 调试端口（9222/9223）。注入挂了就当没皮肤：请用 --remote-debugging-port=9222 启动后再跑 npm start。");
      process.exit(2);
    }
    console.log(`done, injected ${injected} target(s)`);
    return;
  }

  console.log(`watching CDP ${ports.join("/")} (ctrl+c to stop). 找不到端口就当没皮肤，不会改安装包。`);
  for (;;) {
    const src = ensureBundle();
    const { seenPort, injected } = await sweep(src);
    if (!seenPort && !waitingLogged) {
      console.log("还没有 Antigravity 调试端口（9222/9223/9224）。请用 --remote-debugging-port=9222 启动后再等注入；注入挂了就当没皮肤。");
      waitingLogged = true;
    }
    if (seenPort) waitingLogged = false;
    if (injected) console.log(`this sweep injected ${injected} target(s)`);
    if (seenPort) {
      await pushWorkbenchBg();
      await pushPetMedia();
      await pushQuota();
    }
    await new Promise((r) => setTimeout(r, pollMs));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
