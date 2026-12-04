/**
 * 本机回环静态服务：桌宠 webm 和工作台背景图。
 * 不绑定外网，不做目录列出，不把文件打进 inject.js。
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const FILES = {
  "idle.webm": { dir: "video", type: "video/webm" },
  "interact_1.webm": { dir: "video", type: "video/webm" },
  "interact_2.webm": { dir: "video", type: "video/webm" },
  "talk.webm": { dir: "video", type: "video/webm" },
  "think_idle.webm": { dir: "video", type: "video/webm" },
  "think_begin.webm": { dir: "video", type: "video/webm" },
  "think_exit.webm": { dir: "video", type: "video/webm" },
  "sad_idle.webm": { dir: "video", type: "video/webm" },
  "sad_begin.webm": { dir: "video", type: "video/webm" },
  "sad_exit.webm": { dir: "video", type: "video/webm" },
  "happy.webm": { dir: "video", type: "video/webm" },
  "celebrate.webm": { dir: "video", type: "video/webm" },
  "click.ogg": { dir: "audio", type: "audio/ogg" },
  "coin.ogg": { dir: "audio", type: "audio/ogg" },
  "fail.ogg": { dir: "audio", type: "audio/ogg" },
  "turnfail.ogg": { dir: "audio", type: "audio/ogg" },
  "wallpaper.webp": { dir: "bg", type: "image/webp" },
  "workbench.jpg": { dir: "bg", type: "image/jpeg" },
  "workbench.webp": { dir: "bg", type: "image/webp" },
  "workbench.png": { dir: "bg", type: "image/png" },
};

function resolveFile(assetsRoot, name) {
  const meta = FILES[name];
  if (!meta) return null;
  const file = path.join(assetsRoot, meta.dir, name);
  if (!fs.existsSync(file)) return null;
  return { file, type: meta.type };
}

export function startAssetServer(assetsRoot) {
  if (!assetsRoot || !fs.existsSync(assetsRoot)) return Promise.resolve(null);
  const hasIdle = !!resolveFile(assetsRoot, "idle.webm");
  const wallpaper =
    resolveFile(assetsRoot, "wallpaper.webp") ||
    resolveFile(assetsRoot, "workbench.webp") ||
    resolveFile(assetsRoot, "workbench.jpg") ||
    resolveFile(assetsRoot, "workbench.png");
  if (!hasIdle && !wallpaper) {
    console.log("assets/ 里还没有 idle.webm 或工作台背景图；桌宠动作和背景都先空着。");
    return Promise.resolve(null);
  }
  if (!hasIdle) console.log("assets/video/ 里还没有 idle.webm，桌宠先不播动作；额度气泡仍可显示。");
  if (!wallpaper) console.log("assets/bg/ 里还没有 wallpaper.webp，工作台先不铺背景图。");

  const server = http.createServer((req, res) => {
    const addr = req.socket.remoteAddress || "";
    if (addr !== "127.0.0.1" && addr !== "::1" && addr !== "::ffff:127.0.0.1") {
      res.writeHead(403);
      res.end();
      return;
    }
    if (req.method !== "GET") {
      res.writeHead(405);
      res.end();
      return;
    }
    let name = "";
    try {
      name = path.basename(new URL(req.url || "/", "http://127.0.0.1").pathname);
    } catch {
      res.writeHead(400);
      res.end();
      return;
    }
    const found = resolveFile(assetsRoot, name);
    if (!found) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, {
      "Content-Type": found.type,
      "Cache-Control": "public, max-age=3600",
      "Access-Control-Allow-Origin": "*",
    });
    fs.createReadStream(found.file).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const base = `http://127.0.0.1:${addr.port}/`;
      console.log(`local assets at ${base} (loopback only)`);
      resolve({
        server,
        base,
        wallpaper: wallpaper ? base + path.basename(wallpaper.file) : "",
      });
    });
  });
}
