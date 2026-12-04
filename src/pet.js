/* 对话区桌宠：只显示 Gemini / Claude / GPT 额度。
   读不到的那条不渲染；三条都空则隐藏气泡。不写假数字。
   人物动作由本地守护进程提供视频地址，不把 webm 打进注入包。 */
window.__cl_start_pet = function () {
  if (window.__cl_pet_started) return;
  window.__cl_pet_started = true;

  const LABELS = [
    ["gemini", "Gemini"],
    ["claude", "Claude"],
    ["gpt", "GPT"],
  ];
  const state = { gemini: "", claude: "", gpt: "" };
  let mediaBase = "";

  function addStyle() {
    if (document.getElementById("cl-closure-pet-style")) return;
    const el = document.createElement("style");
    el.id = "cl-closure-pet-style";
    el.textContent = window.__cl_pet_css || "";
    (document.head || document.documentElement).appendChild(el);
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const k of Object.keys(attrs)) {
        const v = attrs[k];
        if (k === "className") node.className = v;
        else if (k === "text") node.textContent = v;
        else if (k === "id") {
          node.id = v;
          node.setAttribute("id", v);
        } else node.setAttribute(k, v);
      }
    }
    (children || []).forEach((c) => node.appendChild(c));
    return node;
  }

  function ensurePet(root) {
    if (!root) return null;
    let pet = document.getElementById("cl-pet");
    if (pet) return pet;
    const bubble = el("div", { id: "cl-pet-bubble" });
    bubble.id = "cl-pet-bubble";
    bubble.setAttribute("hidden", "");
    const video = el("video", {
      autoplay: "",
      loop: "",
      muted: "",
      playsinline: "",
    });
    video.muted = true;
    video.autoplay = true;
    video.loop = true;
    video.setAttribute("playsinline", "");
    pet = el(
      "div",
      { id: "cl-pet", "data-cl-pet": "", "data-ag-no-i18n": "", "aria-label": "Model quota" },
      [bubble, video],
    );
    pet.id = "cl-pet";
    if (typeof pet.addEventListener === "function") pet.addEventListener("click", onPetClick);
    if (typeof getComputedStyle === "function") {
      try {
        const pos = getComputedStyle(root).position;
        if (!pos || pos === "static") root.style.position = "relative";
      } catch {}
    } else if (root.style && !root.style.position) {
      root.style.position = "relative";
    }
    root.appendChild(pet);
    applyMedia();
    return pet;
  }

  function petVideo() {
    const pet = document.getElementById("cl-pet");
    if (!pet) return null;
    if (typeof pet.querySelector === "function") {
      const v = pet.querySelector("video");
      if (v) return v;
    }
    const kids = pet.children || [];
    for (let i = 0; i < kids.length; i++) {
      const name = kids[i].tagName || kids[i].nodeName || "";
      if (String(name).toLowerCase() === "video") return kids[i];
    }
    return null;
  }

  function applyMedia() {
    const video = petVideo();
    if (!video || !mediaBase) return;
    const idle = mediaBase + "idle.webm";
    if (video.getAttribute("src") === idle && video.src) return;
    video.loop = true;
    video.src = idle;
    video.setAttribute("src", idle);
    if (typeof video.play === "function") {
      try {
        const p = video.play();
        if (p && typeof p.catch === "function") p.catch(function () {});
      } catch {}
    }
  }

  function onPetClick(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    const video = petVideo();
    if (!video || !mediaBase) return;
    const clip = mediaBase + "interact_1.webm";
    video.loop = false;
    video.src = clip;
    video.setAttribute("src", clip);
    const back = function () {
      video.removeEventListener("ended", back);
      applyMedia();
    };
    video.addEventListener("ended", back);
    if (typeof video.play === "function") {
      try {
        const p = video.play();
        if (p && typeof p.catch === "function") p.catch(function () {});
      } catch {}
    }
  }

  function renderBubble() {
    const bubble = document.getElementById("cl-pet-bubble");
    if (!bubble) return;
    while (bubble.firstChild) bubble.removeChild(bubble.firstChild);
    let has = false;
    for (let i = 0; i < LABELS.length; i++) {
      const key = LABELS[i][0];
      const label = LABELS[i][1];
      const val = typeof state[key] === "string" ? state[key].trim() : "";
      if (!val) continue;
      has = true;
      const row = el("div", { className: "cl-pet-row", "data-cl-quota": key }, [
        el("span", { className: "cl-pet-name", text: label }),
        el("span", { className: "cl-pet-val", text: val, id: "cl-pet-val-" + key }),
      ]);
      bubble.appendChild(row);
    }
    if (has) {
      if (typeof bubble.removeAttribute === "function") bubble.removeAttribute("hidden");
      else if (bubble.attributes) delete bubble.attributes.hidden;
    } else {
      bubble.setAttribute("hidden", "");
    }
  }

  function applyQuota(next) {
    if (!next || typeof next !== "object") return;
    for (const key of ["gemini", "claude", "gpt"]) {
      if (typeof next[key] === "string") state[key] = next[key];
    }
    renderBubble();
  }

  function formatFraction(n) {
    if (typeof n !== "number" || !Number.isFinite(n)) return "";
    const pct = Math.max(0, Math.min(1, n)) * 100;
    const rounded = Math.abs(pct - Math.round(pct)) < 0.05 ? Math.round(pct) : Math.round(pct * 10) / 10;
    return rounded + "%";
  }

  function formatPercentText(raw) {
    const t = String(raw || "").trim();
    const m = t.match(/^(\d+(?:\.\d+)?)\s*%$/);
    if (!m) return "";
    const n = Number(m[1]);
    if (!Number.isFinite(n) || n < 0 || n > 100) return "";
    return formatFraction(n / 100);
  }

  function pickBucket(remaining5h, remainingWeekly) {
    if (remaining5h) return remaining5h;
    if (remainingWeekly) return remainingWeekly;
    return "";
  }

  function sliceAfter(text, idx, nextIdx) {
    const end = nextIdx >= 0 ? nextIdx : Math.min(text.length, idx + 280);
    return text.slice(idx, end);
  }

  function findLabelIndex(hay, labels) {
    let best = -1;
    for (const label of labels) {
      const i = hay.indexOf(label);
      if (i >= 0 && (best < 0 || i < best)) best = i;
    }
    return best < 0 ? null : best;
  }

  function remainingInSlice(slice) {
    const five = /(?:five hour limit remaining|5\s*小时剩余额度)\s*[:：]?\s*(\d+(?:\.\d+)?\s*%)/i.exec(slice);
    const week = /(?:weekly limit remaining|每周剩余额度)\s*[:：]?\s*(\d+(?:\.\d+)?\s*%)/i.exec(slice);
    return pickBucket(five ? formatPercentText(five[1]) : "", week ? formatPercentText(week[1]) : "");
  }

  function scrapeDom() {
    if (!document.body || typeof document.body.innerText !== "string") return null;
    const raw = document.body.innerText;
    if (!raw) return null;
    const hay = raw.replace(/\u00a0/g, " ");
    const low = hay.toLowerCase();
    const geminiAt = findLabelIndex(low, ["gemini models", "gemini 模型"]);
    const sharedAt = findLabelIndex(low, ["claude and gpt models", "claude 与 gpt 模型"]);
    const out = { gemini: "", claude: "", gpt: "" };
    if (geminiAt !== null) {
      const next = sharedAt !== null && sharedAt > geminiAt ? sharedAt : -1;
      out.gemini = remainingInSlice(sliceAfter(hay, geminiAt, next));
    }
    if (sharedAt !== null) {
      const next = geminiAt !== null && geminiAt > sharedAt ? geminiAt : -1;
      const shared = remainingInSlice(sliceAfter(hay, sharedAt, next));
      if (shared) {
        out.claude = shared;
        out.gpt = shared;
      }
    }
    if (out.gemini || out.claude || out.gpt) return out;
    return null;
  }

  function mount() {
    addStyle();
    const root =
      document.querySelector("[data-chat-panel]") ||
      document.getElementById("workbench.parts.auxiliarybar") ||
      document.querySelector(".monaco-workbench .part.auxiliarybar");
    if (!ensurePet(root)) return false;
    renderBubble();
    applyMedia();
    return true;
  }

  function setQuota(next) {
    applyQuota(next);
  }

  window.clPetQuota = setQuota;
  window.__cl_set_quota = setQuota;
  window.__cl_set_pet_media = function (info) {
    if (!info) return;
    let base = typeof info === "string" ? info : info.base || "";
    if (!base && info.idle) base = String(info.idle).replace(/idle\.webm$/i, "");
    base = String(base || "");
    if (!base) return;
    if (base.slice(-1) !== "/") base += "/";
    mediaBase = base;
    applyMedia();
  };
  window.__cl_refresh_pet = tick;

  function tick() {
    if (!document.getElementById("cl-pet")) mount();
    const scraped = scrapeDom();
    if (scraped) applyQuota(scraped);
  }

  try {
    if (document.body) tick();
    else document.addEventListener("DOMContentLoaded", tick, { once: true });
    if (typeof MutationObserver === "function") {
      const mo = new MutationObserver(() => {
        if (!document.getElementById("cl-pet")) mount();
      });
      mo.observe(document.documentElement, { childList: true, subtree: true });
    }
    if (typeof setInterval === "function") setInterval(tick, 8000);
  } catch (err) {
    console.warn("[closure-skin] pet skipped:", err && err.message);
  }
};
