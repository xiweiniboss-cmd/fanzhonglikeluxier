/**
 * 在用户本机读取官方 `agy usage --json`。找不到命令或解析失败就返回空，不编数字。
 * 60 秒缓存；只用 execFile 固定参数，不走 shell。
 */
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const CACHE_TTL_MS = 60_000;
let cached = { at: 0, value: { gemini: "", claude: "", gpt: "" } };
let loggedMissing = false;
let resolved = null;

function isExecutable(p) {
  try {
    const st = fs.statSync(p);
    if (!st.isFile()) return false;
    if (process.platform === "win32") return /\.(exe|cmd|bat)$/i.test(p);
    fs.accessSync(p, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function resolveAgy() {
  if (resolved && (resolved.bare || isExecutable(resolved.cmd))) return resolved;
  const home = os.homedir();
  const candidates = [];
  if (process.platform === "win32") {
    const localAppData = process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
    candidates.push(
      path.join(localAppData, "agy", "bin", "agy.exe"),
      path.join(localAppData, "Programs", "Antigravity", "bin", "agy.exe"),
      path.join(localAppData, "Programs", "Antigravity", "resources", "bin", "agy.exe"),
    );
  } else {
    candidates.push(path.join(home, ".local", "bin", "agy"), "/opt/homebrew/bin/agy", "/usr/local/bin/agy", "/usr/bin/agy");
  }
  const sep = process.platform === "win32" ? ";" : ":";
  const names = process.platform === "win32" ? ["agy.exe", "agy.cmd", "agy.bat"] : ["agy"];
  for (const dir of String(process.env.PATH || "").split(sep)) {
    if (!dir) continue;
    for (const n of names) candidates.push(path.join(dir, n));
  }
  for (const cand of candidates) {
    if (isExecutable(cand)) {
      resolved = { cmd: cand, bare: false };
      return resolved;
    }
  }
  resolved = { cmd: process.platform === "win32" ? "agy.exe" : "agy", bare: true };
  return resolved;
}

function formatFraction(n) {
  if (typeof n !== "number" || !Number.isFinite(n)) return "";
  const pct = Math.max(0, Math.min(1, n)) * 100;
  const rounded = Math.abs(pct - Math.round(pct)) < 0.05 ? Math.round(pct) : Math.round(pct * 10) / 10;
  return rounded + "%";
}

function remainingOf(bucket) {
  const raw = bucket?.remaining_fraction ?? bucket?.remainingFraction;
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() ? Number(raw) : NaN;
  return Number.isFinite(n) ? formatFraction(n) : "";
}

function windowOf(bucket) {
  const s = `${bucket?.window || ""} ${bucket?.id || bucket?.bucketId || ""} ${bucket?.name || bucket?.displayName || ""}`.toLowerCase();
  if (s.includes("5h") || s.includes("five hour") || s.includes("5-hour") || s.includes("5 hour")) return "5h";
  if (s.includes("week")) return "weekly";
  return "";
}

function validResetTime(bucket) {
  const raw = bucket?.reset_time ?? bucket?.resetTime ?? "";
  if (!raw || typeof raw !== "string") return "";
  const ts = Date.parse(raw);
  if (!Number.isFinite(ts) || ts <= 86_400_000) return "";
  return raw;
}

function pickBucketDetails(buckets) {
  let five = "";
  let fiveReset = "";
  let weekly = "";
  let weeklyReset = "";
  for (const b of buckets || []) {
    const win = windowOf(b);
    const rem = remainingOf(b);
    if (!rem) continue;
    const rst = validResetTime(b);
    if (win === "5h" && !five) {
      five = rem;
      fiveReset = rst;
    } else if (win === "weekly" && !weekly) {
      weekly = rem;
      weeklyReset = rst;
    }
  }
  return {
    primary: five || weekly || "",
    h5: five,
    h5Reset: fiveReset,
    week: weekly,
    weekReset: weeklyReset,
  };
}

function classify(group) {
  const text = `${group?.name || group?.displayName || ""} ${group?.description || ""}`.toLowerCase();
  if (text.includes("claude") || text.includes("gpt")) return "shared";
  if (text.includes("gemini")) return "gemini";
  return "";
}

function parseUsage(stdout) {
  const trimmed = String(stdout || "").trim();
  if (!trimmed) return null;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  if (parsed.status && String(parsed.status).toUpperCase() !== "SUCCESS") return null;
  const data = parsed.command?.data || parsed.data || parsed;
  const groups = Array.isArray(data?.groups) ? data.groups : [];
  const out = { gemini: "", claude: "", gpt: "", details: { gemini: null, claude: null } };
  for (const g of groups) {
    const kind = classify(g);
    const info = pickBucketDetails(g?.buckets);
    if (!kind || !info.primary) continue;
    if (kind === "gemini") {
      out.gemini = info.primary;
      out.details.gemini = { h5: info.h5, h5Reset: info.h5Reset, week: info.week, weekReset: info.weekReset };
    }
    if (kind === "shared") {
      out.claude = info.primary;
      out.gpt = info.primary;
      out.details.claude = { h5: info.h5, h5Reset: info.h5Reset, week: info.week, weekReset: info.weekReset };
    }
  }
  return out;
}

export async function readOfficialQuota() {
  const now = Date.now();
  if (now - cached.at < CACHE_TTL_MS) return cached.value;
  const bin = resolveAgy();
  try {
    const { stdout } = await execFileAsync(bin.cmd, ["usage", "--json"], {
      timeout: 12000,
      windowsHide: true,
      maxBuffer: 1024 * 1024,
    });
    const parsed = parseUsage(stdout) || { gemini: "", claude: "", gpt: "" };
    cached = { at: now, value: parsed };
    return parsed;
  } catch (err) {
    const missing = err && (err.code === "ENOENT" || /not found/i.test(String(err.message || "")));
    if (missing && !loggedMissing) {
      console.log("本机没有 `agy` 命令，桌宠改从用量界面读额度；读不到就空着。");
      loggedMissing = true;
    }
    cached = { at: now, value: cached.value };
    return cached.value;
  }
}

export { parseUsage };
