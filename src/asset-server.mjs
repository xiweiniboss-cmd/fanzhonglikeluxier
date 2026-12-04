/**
 * 本机回环静态服务，只给桌宠 webm 用。不绑定外网，不做目录列出。
 * 视频不打进 inject.js。
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const ALLOWED = new Set([
  "idle.webm",
  "interact_1.webm",
  "interact_2.webm",
  "talk.webm",
  "think_idle.webm",
  "think_begin.webm",
  "think_exit.webm",
  "sad_idle.webm",
  "sad_begin.webm",
  "sad_exit.webm",
  "happy.webm",
  "celebrate.webm",
]);

export function startAssetServer(videoDir) {
  if (!videoDir || !fs.existsSync(videoDir)) return Promise.resolve(null);
  const hasIdle = fs.existsSync(path.join(videoDir, "idle.webm"));
  if (!hasIdle) {
    console.log("assets/video/ 里还没有 idle.webm，桌宠先不播动作；额度气泡仍可显示。");
    return Promise.resolve(null);
  }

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
    if (!ALLOWED.has(name)) {
      res.writeHead(404);
      res.end();
      return;
    }
    const file = path.join(videoDir, name);
    if (!fs.existsSync(file)) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, {
      "Content-Type": "video/webm",
      "Cache-Control": "public, max-age=3600",
      "Access-Control-Allow-Origin": "*",
    });
    fs.createReadStream(file).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const base = `http://127.0.0.1:${addr.port}/`;
      console.log(`pet clips at ${base} (loopback only)`);
      resolve({ server, base });
    });
  });
}
