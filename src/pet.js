/* 对话区桌宠（对照 dsh-closure-pet 适配 Antigravity Gemini / Claude 额度）：
   - 默认收起额度气泡，点击可露希尔展开（含 5小时额度 + 周额度 + 重置时间）。
   - 支持点击轮换动作 + 可露希尔像素台词气泡 + 音效、拖拽定位、右键菜单、低额度提醒。 */
window.__cl_start_pet = function () {
  if (window.__cl_pet_started) return;
  window.__cl_pet_started = true;

  const LABELS = [
    ["gemini", "Gemini"],
    ["claude", "Claude"],
    ["gpt", "GPT"],
  ];
  const INTERACT_CLIPS = ["interact_1.webm", "interact_2.webm", "happy.webm", "celebrate.webm"];
  const SCALES = [0.5, 0.7, 0.85, 1.0];
  const BASE_W = 300;
  const BASE_H = 253;
  const PREFS_KEY = "cl_closure_pet_prefs_v1";
  const QUOTA_KEY = "cl_closure_pet_quota_v1";

  const DIALOGUES_CLICK = [
    "Hello~ 博士今天有什么想采购的吗？",
    "啊对了！博士不考虑一下成为会员吗？轻轻松松就能帮罗德岛省下不少预算开支！",
    "已经打过折了，博士！你怎么问我也没法更便宜了！",
    "只要是在供货清单上的东西，采购部都能帮你搞定，嘿嘿。",
    "今天也辛苦了，博士。",
    "给，咖啡。看你那黑眼圈，昨晚又熬夜写代码了吧？",
    "烧烤味饼干，来一片？碳酸水我冰在工程部冰箱里了。",
    "我就在采购部等着各位，想了解我，还用得着看我的档案吗？",
    "我敢说没有困难可以打败天才工程师可露希尔，也没有什么能击垮罗德岛！",
    "算起来，这已经是我第三次“修好”罗德岛了吧？这次顺便把你的终端也一起修了。",
    "需要我帮你盯着 Gemini 和 Claude 的剩余额度吗博士？嘿嘿不贵不贵~也就……百分之二十的抽成。",
    "博士，别忘了给我买点零食哦~",
    "采购部这么多种类的零食，当然是有特殊渠道才能买到啦！为了支持采购部的工作，不许砍价！",
    "总工程师确实什么都要懂，不过和焊接金属相比，还是让 Lancet-2 叫我“可爱的可露希尔姐姐”更有趣。",
    "凯尔希医生回来就比什么都强……可她能不能别再让整个罗德岛的事情都来找我啊！",
    "其实我也挺想去前线参与行动的，不过每次都被凯尔希医生撵回来了。",
    "他们就算吸我的血也只能吸到咖啡——今晚也是全靠黑咖啡续命。",
    "别担心，不管前面是什么，我都会在工程部等着修你的热水壶的，嘿嘿。",
    "动力层的基站故障了，后勤部要升级终端，华法琳找我也有事……博士，能不能把灯光调暗点让我补五分钟觉……呜……",
    "没有就自己造一个呗！当年卡兹戴尔没网的时候，我也是在阁楼里自己折腾出来的。",
    "我？晋升？我还能怎么晋升啊，罗德岛超级总工程师？",
    "博士，大家表现得这么好，是不是应该采购点东西奖励一下？ZOOT 快捷支付随时待命！",
  ];
  const DIALOGUES_LOW = [
    "博士！Gemini / Claude 额度快见底了\n省着点用啦！",
    "额度的事……再想想办法吧，博士。采购部也没法赊账啊！",
    "别太担心，博士。现在的额度我还能再坚持一段时间。",
    "警报警报！剩余额度低于 20%，要不要先切个轻量模型喘口气？",
    "采购部的号码我写在你衣服上了，额度用光了也有人接听哦！",
    "这消耗速度比罗德岛本舰主引擎还猛……博士，看一眼重置倒计时吧！",
  ];
  const DIALOGUES_THINK = [
    "让我想想……",
    "别急，我还在算呢。",
    "这个方案还可以再优化一下。",
    "一直盯着屏幕头都晕了……巧克力巧克力……",
    "啊啊……速战速决吧！",
    "今天的工作量有点大啊博士……",
    "PRTS 和 ZOOT 都在全速跑着呢，稍等几秒！",
    "这就是典型的屎山逻辑……看天才工程师可露希尔给你拆了重写！",
    "通讯？稍等，我接一下——什么？故障？哪里？……博士，陪我一起去好不好……",
    "正在检索本舰数据库……顺便偷偷摸两秒鱼，别告诉阿米娅。",
    "要是能把你脑子里的程序改改，让你别天天给我找活干，算不算做了件好事？",
    "难是难了点——不过我当然会成功的，看着吧博士！",
  ];

  const state = { gemini: "", claude: "", gpt: "", details: null };
  let mediaBase = "";
  let interactIdx = 0;
  let lastTalkLine = "";
  let talkTimer = null;
  let endHandler = null;
  let playingOneShot = false;
  let swapSeq = 0;
  let warnedLow = false;
  let quotaOpen = false;
  let isThinking = false;
  let thinkCheckTimer = null;
  let prefs = { sound: true, pinQuota: false, scale: 0.7, right: null, bottom: null };

  function loadJson(key) {
    try {
      if (typeof localStorage === "undefined") return null;
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveJson(key, val) {
    try {
      if (typeof localStorage === "undefined") return;
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  }

  const savedPrefs = loadJson(PREFS_KEY);
  if (savedPrefs && typeof savedPrefs === "object") {
    if (typeof savedPrefs.sound === "boolean") prefs.sound = savedPrefs.sound;
    if (typeof savedPrefs.pinQuota === "boolean") prefs.pinQuota = savedPrefs.pinQuota;
    if (typeof savedPrefs.scale === "number" && savedPrefs.scale >= 0.4 && savedPrefs.scale <= 1.2) {
      prefs.scale = savedPrefs.scale;
    }
    if (typeof savedPrefs.right === "number") prefs.right = savedPrefs.right;
    if (typeof savedPrefs.bottom === "number") prefs.bottom = savedPrefs.bottom;
  }
  quotaOpen = !!prefs.pinQuota;

  const savedQuota = loadJson(QUOTA_KEY);
  if (savedQuota && typeof savedQuota === "object") {
    for (const k of ["gemini", "claude", "gpt"]) {
      if (typeof savedQuota[k] === "string" && savedQuota[k].trim()) state[k] = savedQuota[k].trim();
    }
    if (savedQuota.details && typeof savedQuota.details === "object") {
      state.details = savedQuota.details;
    }
  }

  function addStyle() {
    if (document.getElementById("cl-closure-pet-style")) return;
    const elNode = document.createElement("style");
    elNode.id = "cl-closure-pet-style";
    elNode.textContent = window.__cl_pet_css || "";
    (document.head || document.documentElement).appendChild(elNode);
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

  function playSfx(name) {
    if (!prefs.sound || !mediaBase || typeof Audio !== "function") return;
    try {
      const a = new Audio(mediaBase + name);
      a.volume = 0.45;
      const p = a.play();
      if (p && typeof p.catch === "function") p.catch(function () {});
    } catch {}
  }

  function parsePctNum(val) {
    const m = String(val || "").trim().match(/^(\d+(?:\.\d+)?)\s*%$/);
    return m ? Number(m[1]) : NaN;
  }

  function isLowQuota() {
    const g = parsePctNum(state.gemini);
    const c = parsePctNum(state.claude);
    const gw = state.details && state.details.gemini ? parsePctNum(state.details.gemini.week) : NaN;
    const cw = state.details && state.details.claude ? parsePctNum(state.details.claude.week) : NaN;
    return (Number.isFinite(g) && g <= 20)
      || (Number.isFinite(c) && c <= 20)
      || (Number.isFinite(gw) && gw <= 20)
      || (Number.isFinite(cw) && cw <= 20);
  }

  function idleClipName() {
    if (isThinking) return "think_idle.webm";
    return isLowQuota() ? "sad_idle.webm" : "idle.webm";
  }

  function detectAgentThinking() {
    try {
      if (typeof document.querySelector !== "function") return false;
      if (document.querySelector('[data-testid="input-cancel-button"]')) return true;
      if (document.querySelector('button[aria-label*="取消生成"]')) return true;
      if (document.querySelector('button[aria-label*="Stop generating"]')) return true;
      return false;
    } catch {
      return false;
    }
  }

  function syncThinkingState() {
    const next = detectAgentThinking();
    if (next === isThinking) return;
    isThinking = next;
    if (!mediaBase) return;
    if (isThinking) {
      playOneShot("think_begin.webm");
    } else {
      playOneShot("think_exit.webm");
    }
  }

  function scheduleThinkingCheck() {
    if (thinkCheckTimer) return;
    thinkCheckTimer = setTimeout(function () {
      thinkCheckTimer = null;
      syncThinkingState();
    }, 150);
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function formatResetTime(iso) {
    if (!iso) return "已满 / 未开始计时";
    const ts = Date.parse(iso);
    if (!Number.isFinite(ts) || ts <= 86400000) return "已满 / 未开始计时";
    const now = Date.now();
    const diffMs = ts - now;
    const d = new Date(ts);
    const nowD = new Date(now);
    const sameDay = d.getFullYear() === nowD.getFullYear()
      && d.getMonth() === nowD.getMonth()
      && d.getDate() === nowD.getDate();
    const hm = pad2(d.getHours()) + ":" + pad2(d.getMinutes());
    const datePart = sameDay ? ("今日 " + hm) : (pad2(d.getMonth() + 1) + "/" + pad2(d.getDate()) + " " + hm);
    if (diffMs <= 0) return datePart + " 重置";
    const totalMin = Math.ceil(diffMs / 60000);
    const days = Math.floor(totalMin / 1440);
    const hours = Math.floor((totalMin % 1440) / 60);
    const mins = totalMin % 60;
    let rel = "";
    if (days > 0) rel = days + "天" + (hours > 0 ? hours + "小时" : "") + "后";
    else if (hours > 0) rel = hours + "小时" + (mins > 0 ? mins + "分" : "") + "后";
    else rel = mins + "分钟后";
    return datePart + " 重置（" + rel + "）";
  }

  function syncQuotaVisibility() {
    const pet = document.getElementById("cl-pet");
    const bubble = document.getElementById("cl-pet-bubble");
    if (!pet || !pet.classList) return;
    const hasData = !!(bubble && !bubble.hasAttribute("hidden"));
    const show = hasData && (quotaOpen || prefs.pinQuota);
    if (typeof pet.classList.add === "function" && typeof pet.classList.remove === "function") {
      if (show) {
        pet.classList.remove("cl-quota-closed");
        pet.classList.add("cl-quota-open");
      } else {
        pet.classList.add("cl-quota-closed");
        pet.classList.remove("cl-quota-open");
      }
    }
  }

  function syncTalkSide(pet) {
    if (!pet || !pet.classList || typeof pet.getBoundingClientRect !== "function") return;
    try {
      const r = pet.getBoundingClientRect();
      const vw = typeof window !== "undefined" ? window.innerWidth || 1200 : 1200;
      const onLeftSide = r.left < vw * 0.4;
      if (onLeftSide && typeof pet.classList.add === "function") pet.classList.add("cl-talk-right");
      else if (!onLeftSide && typeof pet.classList.remove === "function") pet.classList.remove("cl-talk-right");
    } catch {}
  }

  function showTalk(text, durationMs) {
    const pet = document.getElementById("cl-pet");
    const talk = document.getElementById("cl-pet-talk");
    if (!talk || !text) return;
    syncTalkSide(pet);
    while (talk.firstChild) talk.removeChild(talk.firstChild);
    const bar = el("div", { className: "cl-talk-bar" }, [
      el("span", { text: "> CLOSURE.EXE" }),
      el("span", { text: "▪ ▪ ×" }),
    ]);
    const body = el("div", { className: "cl-talk-body" }, [
      el("span", { text: text }),
      el("span", { className: "cl-talk-cursor", text: "_" }),
    ]);
    talk.appendChild(bar);
    talk.appendChild(body);
    if (typeof talk.removeAttribute === "function") talk.removeAttribute("hidden");
    else if (talk.attributes) delete talk.attributes.hidden;
    if (talkTimer) clearTimeout(talkTimer);
    talkTimer = setTimeout(function () {
      talk.setAttribute("hidden", "");
      talkTimer = null;
    }, durationMs || 5500);
  }

  function applyScaleAndPos(pet) {
    if (!pet || !pet.style) return;
    const w = Math.round(BASE_W * prefs.scale);
    const h = Math.round(BASE_H * prefs.scale);
    if (typeof pet.style.setProperty === "function") {
      pet.style.setProperty("--cl-pet-w", w + "px");
      pet.style.setProperty("--cl-pet-h", h + "px");
    }
    if (typeof prefs.right === "number" && typeof prefs.bottom === "number") {
      pet.style.right = prefs.right + "px";
      pet.style.bottom = prefs.bottom + "px";
    } else {
      pet.style.right = "";
      pet.style.bottom = "";
    }
  }

  function closeMenu() {
    const menu = document.getElementById("cl-pet-menu");
    if (menu) menu.setAttribute("hidden", "");
  }

  function buildMenu(pet) {
    const menu = el("div", { id: "cl-pet-menu", hidden: "" });
    function refreshMenu() {
      while (menu.firstChild) menu.removeChild(menu.firstChild);
      const bSound = el("button", { type: "button", text: "音效：" + (prefs.sound ? "开" : "关") });
      bSound.addEventListener("click", function (ev) {
        ev.stopPropagation();
        prefs.sound = !prefs.sound;
        saveJson(PREFS_KEY, prefs);
        if (prefs.sound) playSfx("click.ogg");
        closeMenu();
      });
      const bPin = el("button", { type: "button", text: "常驻额度：" + (prefs.pinQuota ? "开" : "关") });
      bPin.addEventListener("click", function (ev) {
        ev.stopPropagation();
        prefs.pinQuota = !prefs.pinQuota;
        quotaOpen = prefs.pinQuota;
        saveJson(PREFS_KEY, prefs);
        syncQuotaVisibility();
        closeMenu();
      });
      const nextScaleIdx = (SCALES.indexOf(prefs.scale) + 1) % SCALES.length;
      const bScale = el("button", {
        type: "button",
        text: "大小：" + prefs.scale + "x → " + SCALES[nextScaleIdx] + "x",
      });
      bScale.addEventListener("click", function (ev) {
        ev.stopPropagation();
        prefs.scale = SCALES[nextScaleIdx];
        saveJson(PREFS_KEY, prefs);
        applyScaleAndPos(pet);
        closeMenu();
      });
      const bReset = el("button", { type: "button", text: "重置位置" });
      bReset.addEventListener("click", function (ev) {
        ev.stopPropagation();
        prefs.right = null;
        prefs.bottom = null;
        saveJson(PREFS_KEY, prefs);
        applyScaleAndPos(pet);
        closeMenu();
      });
      menu.appendChild(bSound);
      menu.appendChild(bPin);
      menu.appendChild(bScale);
      menu.appendChild(bReset);
    }
    menu._refresh = refreshMenu;
    return menu;
  }

  function wireDragAndClick(pet) {
    if (typeof pet.addEventListener !== "function") return;
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let startRight = 8;
    let startBottom = 8;

    pet.addEventListener("pointerdown", function (ev) {
      if (ev.button !== 0) return;
      if (ev.target && ev.target.closest && ev.target.closest("#cl-pet-menu, #cl-pet-bubble")) return;
      dragging = true;
      moved = false;
      startX = ev.clientX;
      startY = ev.clientY;
      const cs = typeof getComputedStyle === "function" ? getComputedStyle(pet) : null;
      startRight = cs ? parseFloat(cs.right) || 8 : 8;
      startBottom = cs ? parseFloat(cs.bottom) || 8 : 8;
      if (typeof pet.setPointerCapture === "function") {
        try { pet.setPointerCapture(ev.pointerId); } catch {}
      }
    });

    pet.addEventListener("pointermove", function (ev) {
      if (!dragging) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > 5) {
        moved = true;
        pet.classList.add("cl-dragging");
        closeMenu();
      }
      if (!moved) return;
      const vw = typeof window !== "undefined" ? window.innerWidth || 1200 : 1200;
      const vh = typeof window !== "undefined" ? window.innerHeight || 800 : 800;
      const maxR = Math.max(8, vw - (pet.offsetWidth || 210) - 8);
      const maxB = Math.max(8, vh - (pet.offsetHeight || 177) - 8);
      const nextR = Math.max(8, Math.min(maxR, Math.round(startRight - dx)));
      const nextB = Math.max(8, Math.min(maxB, Math.round(startBottom - dy)));
      prefs.right = nextR;
      prefs.bottom = nextB;
      pet.style.right = nextR + "px";
      pet.style.bottom = nextB + "px";
    });

    pet.addEventListener("pointerup", function (ev) {
      if (!dragging) return;
      dragging = false;
      pet.classList.remove("cl-dragging");
      if (typeof pet.releasePointerCapture === "function") {
        try { pet.releasePointerCapture(ev.pointerId); } catch {}
      }
      if (moved) {
        saveJson(PREFS_KEY, prefs);
        pet._skipNextClick = true;
        setTimeout(function () { pet._skipNextClick = false; }, 120);
      }
    });

    pet.addEventListener("click", function (ev) {
      if (ev && ev.target && ev.target.closest && ev.target.closest("#cl-pet-menu, #cl-pet-bubble")) return;
      if (pet._skipNextClick) return;
      closeMenu();
      onPetClick(ev);
    });

    pet.addEventListener("contextmenu", function (ev) {
      ev.preventDefault();
      const menu = document.getElementById("cl-pet-menu");
      if (!menu) return;
      if (menu.hasAttribute("hidden")) {
        if (typeof menu._refresh === "function") menu._refresh();
        menu.removeAttribute("hidden");
      } else {
        menu.setAttribute("hidden", "");
      }
    });

    if (typeof document.addEventListener === "function") {
      document.addEventListener("click", function (ev) {
        if (!ev.target || !ev.target.closest || !ev.target.closest("#cl-pet")) {
          closeMenu();
          if (!prefs.pinQuota && quotaOpen) {
            quotaOpen = false;
            syncQuotaVisibility();
          }
        }
      });
    }
  }

  function ensurePet(root) {
    if (!root) return null;
    let pet = document.getElementById("cl-pet");
    if (pet) return pet;
    const bubble = el("div", { id: "cl-pet-bubble" });
    bubble.id = "cl-pet-bubble";
    bubble.setAttribute("hidden", "");
    const talk = el("div", { id: "cl-pet-talk", hidden: "" });
    const videoA = el("video", {
      className: "cl-v-active",
      muted: "",
      playsinline: "",
      preload: "auto",
    });
    const videoB = el("video", {
      muted: "",
      playsinline: "",
      preload: "auto",
    });
    for (const v of [videoA, videoB]) {
      v.muted = true;
      v.autoplay = false;
      v.loop = false;
      v.setAttribute("playsinline", "");
    }
    pet = el(
      "div",
      {
        id: "cl-pet",
        className: prefs.pinQuota ? "cl-quota-open" : "cl-quota-closed",
        "data-cl-pet": "",
        "data-ag-no-i18n": "",
        "aria-label": "Model quota",
      },
      [bubble, talk, videoA, videoB],
    );
    pet.id = "cl-pet";
    const menu = buildMenu(pet);
    pet.appendChild(menu);
    applyScaleAndPos(pet);
    wireDragAndClick(pet);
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

  function petVideos() {
    const pet = document.getElementById("cl-pet");
    if (!pet) return [];
    if (typeof pet.querySelectorAll === "function") {
      return Array.from(pet.querySelectorAll("video"));
    }
    const out = [];
    const kids = pet.children || [];
    for (let i = 0; i < kids.length; i++) {
      const name = kids[i].tagName || kids[i].nodeName || "";
      if (String(name).toLowerCase() === "video") out.push(kids[i]);
    }
    return out;
  }

  function activeAndStandby() {
    const vs = petVideos();
    if (vs.length === 0) return { active: null, standby: null };
    if (vs.length === 1) return { active: vs[0], standby: vs[0] };
    const isBActive = vs[1].classList && typeof vs[1].classList.contains === "function" && vs[1].classList.contains("cl-v-active");
    return isBActive ? { active: vs[1], standby: vs[0] } : { active: vs[0], standby: vs[1] };
  }

  function safePlay(v) {
    if (!v || typeof v.play !== "function") return;
    try {
      const p = v.play();
      if (p && typeof p.catch === "function") p.catch(function () {});
    } catch {}
  }

  function preloadStandby(clipName) {
    const pair = activeAndStandby();
    if (!pair.standby || pair.standby === pair.active || !mediaBase || !clipName) return;
    const url = mediaBase + clipName;
    if (pair.standby.getAttribute("src") === url) return;
    pair.standby.autoplay = false;
    pair.standby.loop = false;
    if (typeof pair.standby.pause === "function") {
      try { pair.standby.pause(); } catch {}
    }
    pair.standby.src = url;
    pair.standby.setAttribute("src", url);
    if (typeof pair.standby.load === "function") {
      try { pair.standby.load(); } catch {}
    }
  }

  function swapToClip(clipName, loop, onEnded) {
    const pair = activeAndStandby();
    if (!pair.active || !mediaBase) return;
    const url = mediaBase + clipName;
    const prev = pair.active;
    const target = pair.standby || pair.active;
    const mySeq = ++swapSeq;
    playingOneShot = !loop;

    if (endHandler && typeof prev.removeEventListener === "function") {
      prev.removeEventListener("ended", endHandler);
      endHandler = null;
    }

    // Same clip already active: just restart or keep looping
    if (prev.getAttribute("src") === url && prev.src) {
      prev.loop = !!loop;
      if (!loop) {
        try { prev.currentTime = 0; } catch {}
        if (onEnded && typeof prev.addEventListener === "function") {
          endHandler = function () {
            if (mySeq !== swapSeq) return;
            onEnded();
          };
          prev.addEventListener("ended", endHandler);
        }
      }
      safePlay(prev);
      return;
    }

    target.autoplay = false;
    target.loop = !!loop;
    const alreadyLoaded = target.getAttribute("src") === url && (target.readyState || 0) >= 2;
    if (!alreadyLoaded) {
      if (typeof target.pause === "function") {
        try { target.pause(); } catch {}
      }
      target.src = url;
      target.setAttribute("src", url);
      if (typeof target.load === "function") {
        try { target.load(); } catch {}
      }
    }

    const commitSwap = function () {
      if (mySeq !== swapSeq) return;
      if (!loop) {
        try { target.currentTime = 0; } catch {}
      }
      if (target !== prev) {
        if (target.classList && typeof target.classList.add === "function") target.classList.add("cl-v-active");
        if (prev.classList && typeof prev.classList.remove === "function") prev.classList.remove("cl-v-active");
        if (typeof prev.pause === "function") {
          try { prev.pause(); } catch {}
        }
      }
      if (!loop && onEnded && typeof target.addEventListener === "function") {
        endHandler = function () {
          if (mySeq !== swapSeq) return;
          onEnded();
        };
        target.addEventListener("ended", endHandler);
      }
      safePlay(target);
      if (loop) {
        preloadStandby(INTERACT_CLIPS[interactIdx % INTERACT_CLIPS.length]);
      } else {
        preloadStandby(idleClipName());
      }
    };

    if (alreadyLoaded || target === prev || typeof target.addEventListener !== "function") {
      commitSwap();
    } else {
      const onReady = function () {
        target.removeEventListener("canplay", onReady);
        commitSwap();
      };
      target.addEventListener("canplay", onReady);
    }
  }

  function applyMedia(force) {
    const pair = activeAndStandby();
    if (!pair.active || !mediaBase) return;
    if (!force && playingOneShot) return;
    const clip = idleClipName();
    const url = mediaBase + clip;
    if (!force && pair.active.getAttribute("src") === url && pair.active.src) {
      preloadStandby(INTERACT_CLIPS[interactIdx % INTERACT_CLIPS.length]);
      return;
    }
    swapToClip(clip, true, null);
  }

  function playOneShot(clipName) {
    swapToClip(clipName, false, function () {
      const pair = activeAndStandby();
      if (pair.active && endHandler && typeof pair.active.removeEventListener === "function") {
        pair.active.removeEventListener("ended", endHandler);
      }
      endHandler = null;
      playingOneShot = false;
      applyMedia(true);
    });
  }

  if (typeof document.addEventListener === "function") {
    document.addEventListener("visibilitychange", function () {
      const pair = activeAndStandby();
      if (!pair.active) return;
      if (document.hidden) {
        if (typeof pair.active.pause === "function") { try { pair.active.pause(); } catch {} }
      } else {
        safePlay(pair.active);
      }
    });
  }

  function onPetClick(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    playSfx("click.ogg");
    if (!playingOneShot) {
      const clip = INTERACT_CLIPS[interactIdx % INTERACT_CLIPS.length];
      interactIdx += 1;
      playOneShot(clip);
    }
    if (!prefs.pinQuota) {
      quotaOpen = !quotaOpen;
      renderBubble();
    }
    const pool = isThinking ? DIALOGUES_THINK : (isLowQuota() ? DIALOGUES_LOW : DIALOGUES_CLICK);
    let line = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && line === lastTalkLine) {
      line = pool[(pool.indexOf(line) + 1) % pool.length];
    }
    lastTalkLine = line;
    showTalk(line, 5800);
  }

  function makeBucketRow(label, val, valId, resetIso) {
    const n = parsePctNum(val);
    const low = Number.isFinite(n) && n <= 20;
    const rowCls = low ? "cl-pet-row cl-low" : "cl-pet-row";
    const valAttrs = { className: "cl-pet-val", text: val };
    if (valId) valAttrs.id = valId;
    const nodes = [
      el("div", { className: rowCls }, [
        el("span", { className: "cl-pet-name", text: label }),
        el("span", valAttrs),
      ]),
    ];
    if (Number.isFinite(n)) {
      const pct = Math.max(0, Math.min(100, n));
      const fill = el("div", { className: "cl-pet-bar-fill" });
      if (fill.style) fill.style.width = pct + "%";
      nodes.push(el("div", { className: low ? "cl-pet-bar cl-low" : "cl-pet-bar" }, [fill]));
    }
    if (resetIso !== undefined) {
      nodes.push(el("div", { className: "cl-pet-reset", text: formatResetTime(resetIso) }));
    }
    return nodes;
  }

  function renderBubble() {
    const bubble = document.getElementById("cl-pet-bubble");
    if (!bubble) return;
    while (bubble.firstChild) bubble.removeChild(bubble.firstChild);
    let has = false;
    const d = state.details && typeof state.details === "object" ? state.details : null;

    if (d && (d.gemini || d.claude)) {
      if (d.gemini && (d.gemini.h5 || d.gemini.week)) {
        has = true;
        const gNodes = [el("div", { className: "cl-pet-group-title", text: "◆ Gemini" })];
        if (d.gemini.h5) {
          makeBucketRow("5小时额度", d.gemini.h5, "cl-pet-val-gemini", d.gemini.h5Reset).forEach((n) => gNodes.push(n));
        }
        if (d.gemini.week) {
          const id = d.gemini.h5 ? "" : "cl-pet-val-gemini";
          makeBucketRow("周额度", d.gemini.week, id, d.gemini.weekReset).forEach((n) => gNodes.push(n));
        }
        bubble.appendChild(el("div", { className: "cl-pet-group", "data-cl-quota": "gemini" }, gNodes));
      }
      if (d.claude && (d.claude.h5 || d.claude.week)) {
        has = true;
        const cNodes = [el("div", { className: "cl-pet-group-title", text: "◆ Claude / GPT" })];
        if (d.claude.h5) {
          makeBucketRow("5小时额度", d.claude.h5, "cl-pet-val-claude", d.claude.h5Reset).forEach((n) => cNodes.push(n));
        }
        if (d.claude.week) {
          const id = d.claude.h5 ? "" : "cl-pet-val-claude";
          makeBucketRow("周额度", d.claude.week, id, d.claude.weekReset).forEach((n) => cNodes.push(n));
        }
        bubble.appendChild(el("div", { className: "cl-pet-group", "data-cl-quota": "claude" }, cNodes));
      }
    } else {
      for (let i = 0; i < LABELS.length; i++) {
        const key = LABELS[i][0];
        const label = LABELS[i][1];
        const val = typeof state[key] === "string" ? state[key].trim() : "";
        if (!val) continue;
        has = true;
        const n = parsePctNum(val);
        const rowCls = Number.isFinite(n) && n <= 20 ? "cl-pet-row cl-low" : "cl-pet-row";
        const row = el("div", { className: rowCls, "data-cl-quota": key }, [
          el("span", { className: "cl-pet-name", text: label }),
          el("span", { className: "cl-pet-val", text: val, id: "cl-pet-val-" + key }),
        ]);
        bubble.appendChild(row);
      }
    }

    if (has) {
      if (typeof bubble.removeAttribute === "function") bubble.removeAttribute("hidden");
      else if (bubble.attributes) delete bubble.attributes.hidden;
    } else {
      bubble.setAttribute("hidden", "");
    }
    syncQuotaVisibility();
  }

  function applyQuota(next, persist) {
    if (!next || typeof next !== "object") return;
    const wasLow = isLowQuota();
    let changed = false;
    for (const key of ["gemini", "claude", "gpt"]) {
      if (typeof next[key] === "string" && next[key] !== state[key]) {
        state[key] = next[key];
        changed = true;
      }
    }
    if (next.details && typeof next.details === "object") {
      state.details = next.details;
      changed = true;
    } else if (!next.details && !next.gemini && !next.claude && !next.gpt) {
      state.details = null;
    }
    if (persist && (state.gemini || state.claude || state.gpt)) {
      saveJson(QUOTA_KEY, state);
    }
    renderBubble();
    const nowLow = isLowQuota();
    if (nowLow && !warnedLow) {
      warnedLow = true;
      playSfx("fail.ogg");
      showTalk(DIALOGUES_LOW[0], 6000);
      applyMedia(true);
    } else if (wasLow && !nowLow && (state.gemini || state.claude)) {
      warnedLow = false;
      playSfx("coin.ogg");
      playOneShot("celebrate.webm");
      showTalk("额度恢复啦~可露希尔继续为你效力！", 5000);
    } else if (changed && !endHandler) {
      applyMedia(false);
    }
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
    const five = /(?:five hour limit remaining|5\s*小时剩余额度|5h\s*remaining)\s*[:：]?\s*(\d+(?:\.\d+)?\s*%)/i.exec(slice);
    const week = /(?:weekly limit remaining|每周剩余额度|weekly\s*remaining)\s*[:：]?\s*(\d+(?:\.\d+)?\s*%)/i.exec(slice);
    const generic = /(?:remaining|剩余)\s*[:：]?\s*(\d+(?:\.\d+)?\s*%)/i.exec(slice);
    return pickBucket(
      five ? formatPercentText(five[1]) : "",
      week ? formatPercentText(week[1]) : generic ? formatPercentText(generic[1]) : "",
    );
  }

  function scrapeDom() {
    if (!document.body || typeof document.body.innerText !== "string") return null;
    const raw = document.body.innerText;
    if (!raw) return null;
    const hay = raw.replace(/\u00a0/g, " ");
    const low = hay.toLowerCase();
    const geminiAt = findLabelIndex(low, ["gemini models", "gemini 模型", "gemini quota"]);
    const sharedAt = findLabelIndex(low, ["claude and gpt models", "claude 与 gpt 模型", "claude models", "claude 模型", "claude quota"]);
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
    applyQuota(next, false);
  }

  window.clPetQuota = setQuota;
  window.__cl_set_quota = function (next) {
    if (!next || typeof next !== "object") return;
    if (next.gemini || next.claude || next.gpt || next.details) applyQuota(next, true);
  };
  window.__cl_set_pet_media = function (info) {
    if (!info) return;
    let base = typeof info === "string" ? info : info.base || "";
    if (!base && info.idle) base = String(info.idle).replace(/idle\.webm$/i, "");
    base = String(base || "");
    if (!base) return;
    if (base.slice(-1) !== "/") base += "/";
    const sameBase = mediaBase === base;
    mediaBase = base;
    const pair = activeAndStandby();
    if (sameBase && pair.active && pair.active.src) return;
    applyMedia(false);
  };
  window.__cl_refresh_pet = tick;

  function tick() {
    if (!document.getElementById("cl-pet")) mount();
    syncThinkingState();
    const scraped = scrapeDom();
    if (scraped) applyQuota(scraped, true);
  }

  try {
    if (document.body) tick();
    else document.addEventListener("DOMContentLoaded", tick, { once: true });
    if (typeof MutationObserver === "function") {
      const mo = new MutationObserver(() => {
        if (!document.getElementById("cl-pet")) mount();
        scheduleThinkingCheck();
      });
      mo.observe(document.documentElement, { childList: true, subtree: true });
    }
    if (typeof setInterval === "function") setInterval(tick, 8000);
  } catch (err) {
    console.warn("[closure-skin] pet skipped:", err && err.message);
  }
};
