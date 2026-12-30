"use strict";
(() => {
  const CFG = window.HUA_CARD_CONFIG;
  const LIB = window.HUA_CARD_DATA;
  const FLEX = window.HuaCardFlex;
  const LOCAL_PREFIX = "hua.ecard.v2:";
  const LOCAL_OWNER_KEY = "hua.ecard.v2:ownerNo";

  const $ = (id) => document.getElementById(id);
  const rail = $("rail");
  const dots = $("dots");
  const cardMain = $("cardMain");
  const ownerBar = $("ownerBar");
  const onboarding = $("onboarding");
  const editDialog = $("editDialog");
  const shareDialog = $("shareDialog");
  const editForm = $("editForm");
  const desktop = window.matchMedia("(min-width: 1220px)");

  const state = {
    roster: [],
    profile: null,
    currentCard: 0,
    viewId: "",
    isOwnerView: false,
    synced: false,
    liffApi: null,
    inClient: false,
    lineUser: null, // { userId, displayName, pictureUrl }
    draftPhoto: "",
    draftTheme: "A",
    noticeTimer: 0
  };

  // ── 輕量內嵌 SVG 圖示（零外連、色票隨 currentColor 切換） ──
  const ICONS = {
    phone: '<svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
    mail: '<svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 7L2 7"/></svg>',
    chat: '<svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.5 8.5 0 0 1-3.8-.9L3 21l2-5.2a8.4 8.4 0 1 1 16-4.3z"/></svg>',
    share: '<svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>'
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function tell(msg) {
    const box = $("notice");
    box.textContent = msg;
    box.hidden = false;
    clearTimeout(state.noticeTimer);
    state.noticeTimer = setTimeout(() => {
      box.hidden = true;
    }, 2800);
  }

  function normMemberNo(raw) {
    const digits = String(raw || "").replace(/\D/g, "");
    if (!digits) return "";
    return digits.padStart(3, "0");
  }

  // ── 套用三款定稿視覺變數 ──
  function applyTheme(code) {
    const theme = LIB.themes[code] || LIB.themes.A;
    const root = document.documentElement;
    for (const [k, v] of Object.entries(theme.vars)) {
      root.style.setProperty(k, v);
    }
    cardMain.className = theme.code;
  }

  // ── 依資料渲染四張滑動卡片（嚴格用 textContent 防 XSS） ──
  function buildFooter(pageIdx, profile, isLast) {
    const footer = el("footer");
    const pageRow = el("div", "page");
    const track = el("div", "track");
    track.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 4; i += 1) {
      const seg = document.createElement("i");
      if (i === pageIdx) seg.className = "on";
      track.append(seg);
    }
    pageRow.append(track, document.createTextNode((pageIdx + 1) + "／4"));
    footer.append(pageRow);

    const lineUrl = FLEX.normalizeLineUrl(profile.lineUrl);
    const telUrl = FLEX.safeTelUrl(profile.phone);

    if (lineUrl || telUrl) {
      const pair = el("div", lineUrl && telUrl ? "pair" : "pair one");
      if (lineUrl) {
        const aLine = el("a", "action");
        aLine.href = lineUrl;
        aLine.target = "_blank";
        aLine.rel = "noopener noreferrer";
        aLine.innerHTML = ICONS.chat;
        aLine.append(document.createTextNode("加 LINE"));
        pair.append(aLine);
      }
      if (telUrl) {
        const aTel = el("a", "action");
        aTel.href = telUrl;
        aTel.innerHTML = ICONS.phone;
        aTel.append(document.createTextNode("打電話"));
        pair.append(aTel);
      }
      footer.append(pair);
    }

    const btnShare = el("button", isLast ? "action share secondary" : "action share");
    btnShare.type = "button";
    btnShare.innerHTML = ICONS.share;
    btnShare.append(document.createTextNode("分享名片"));
    btnShare.onclick = openShareFlow;
    footer.append(btnShare);
    return footer;
  }

  function buildScene(theme, cardIndex, portraitSrc, altName) {
    const scene = el("div", "scene");
    if (theme.code === "C" && theme.scenes && theme.scenes[cardIndex]) {
      scene.setAttribute("aria-hidden", "true");
      scene.style.backgroundImage = 'url("' + theme.scenes[cardIndex] + '")';
    }
    if (cardIndex === 0 && theme.code !== "C") {
      const img = el("img");
      img.id = "portrait";
      img.alt = altName;
      if (portraitSrc) {
        img.src = portraitSrc;
        img.hidden = false;
      } else {
        img.hidden = true;
      }
      scene.append(img);
    }
    return scene;
  }

  function buildQuoteNode(sloganText, themeCode) {
    const p = el("p", "quote");
    const lines = String(sloganText || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (!lines.length) {
      p.textContent = "專業引薦，一起把好案子做好";
      return p;
    }
    if (lines.length === 1) {
      p.textContent = lines[0];
      return p;
    }
    if (themeCode === "C") {
      const first = el("span", "first", lines[0]);
      const br = el("br", "split");
      p.append(first, br, document.createTextNode(lines.slice(1).join(" ")));
    } else {
      const br = el("br", "split");
      p.append(document.createTextNode(lines[0]), br, document.createTextNode(lines.slice(1).join(" ")));
    }
    return p;
  }

  function renderDeck(profile) {
    if (!profile) return;
    state.profile = profile;
    const theme = LIB.themes[profile.theme] || LIB.themes.A;
    const chain = LIB.chains[profile.chainCode] || LIB.chains.E;
    applyTheme(theme.code);
    document.title = (profile.name || "夥伴") + "｜華都更・" + theme.name;
    rail.setAttribute("aria-label", (profile.name || "夥伴") + "的華都更名片，左右滑動切換");

    const safePhoto =
      typeof profile.photo === "string" &&
      (/^data:image\/(jpeg|png|webp);base64,/i.test(profile.photo) || /^https:\/\//i.test(profile.photo))
        ? profile.photo
        : "";

    // ── 第 1 張：個人名片 ──
    const c1 = el("article", "card");
    c1.setAttribute("aria-label", "個人名片");
    const h1 = el("header");
    if (safePhoto) h1.classList.add("has-photo");
    h1.append(buildScene(theme, 0, safePhoto, profile.name || "頭像"));

    const hd1 = el("div", "heading");
    const person = el("div", "person");
    person.append(el("h1", null, profile.name || "華都更夥伴"));
    const pComp = el("p");
    pComp.append(el("span", "company", profile.company || "BNI 華都更分會"));
    person.append(pComp);
    hd1.append(person);
    h1.append(hd1);

    if (theme.code === "C") {
      const img = el("img");
      img.id = "portrait";
      img.alt = profile.name || "頭像";
      if (safePhoto) {
        img.src = safePhoto;
        img.hidden = false;
      } else {
        img.hidden = true;
      }
      h1.append(img);
    }

    const body1 = el("div", "content");
    const intro = el("div", "intro");
    const prof = el("p", "prof");
    prof.append(el("span", null, "專業別："), document.createTextNode(profile.profession || "都市更新與房產協作"));
    const quote = buildQuoteNode(profile.slogan, theme.code);
    if (theme.code === "C") intro.append(quote, prof);
    else intro.append(prof, quote);
    body1.append(intro);

    if (profile.phone || profile.email) {
      const contact = el("div", "contact");
      if (profile.phone) {
        const pTel = el("p");
        pTel.innerHTML = ICONS.phone;
        pTel.append(el("span", null, "手機：" + profile.phone));
        contact.append(pTel);
      }
      if (profile.email) {
        const pMail = el("p");
        pMail.innerHTML = ICONS.mail;
        pMail.append(el("span", null, "Email：" + profile.email));
        contact.append(pMail);
      }
      body1.append(contact);
    }
    c1.append(h1, body1, buildFooter(0, profile, false));

    // ── 第 2 張：我的產業鏈 ──
    const c2 = el("article", "card");
    c2.setAttribute("aria-label", "我的產業鏈");
    const h2 = el("header");
    h2.append(buildScene(theme, 1));
    const hd2 = el("div", "heading");
    const title2 = el("h2");
    title2.append(
      el("small", null, "我的產業鏈"),
      document.createTextNode(chain.nameLine1),
      el("br", "split"),
      document.createTextNode(chain.nameLine2)
    );
    hd2.append(title2);
    h2.append(hd2);

    const body2 = el("div", "content");
    body2.append(el("p", null, chain.lead));
    const ol2 = el("ol", "chain");
    chain.steps.forEach(([leadWord, desc]) => {
      const li = el("li");
      li.append(el("b", null, leadWord), document.createTextNode("：" + desc));
      ol2.append(li);
    });
    body2.append(ol2, el("p", null, chain.tail));
    const callout = el("p", "callout", "找我處理：" + (profile.specialty || profile.profession || "歡迎聊聊合作"));
    body2.append(callout);
    c2.append(h2, body2, buildFooter(1, profile, false));

    // ── 第 3 張：BNI 華都更分會 ──
    const c3 = el("article", "card");
    c3.setAttribute("aria-label", "華都更");
    const h3 = el("header");
    h3.append(buildScene(theme, 2));
    const hd3 = el("div", "heading");
    const title3 = el("h2", "chapter-name");
    title3.append(el("span", null, "BNI "), document.createTextNode("華都更分會"));
    hd3.append(title3);
    if (theme.code === "B") {
      hd3.append(el("p", "topic", "以都市更新為主題的商務分會"));
    }
    h3.append(hd3);

    const body3 = el("div", "content");
    if (theme.code !== "B") {
      body3.append(el("p", "topic", "以都市更新為主題的商務分會"));
    }
    body3.append(el("p", null, "我們做都更和老屋改建。設計、建材、法律、金融，碰到案子互相引薦。"));
    const chapBox = el("div", "chapter-box");
    const chapLead = el("p", null, "50 多位夥伴，五條產業鏈：");
    chapLead.style.fontWeight = "700";
    const chapList = el("ol", "chapter");
    LIB.chapterChains.forEach((name) => chapList.append(el("li", null, name)));
    chapBox.append(chapLead, chapList);
    const aSite = el("a", "action site", "分會網站");
    aSite.href = CFG.siteUrl;
    aSite.target = "_blank";
    aSite.rel = "noopener noreferrer";
    body3.append(chapBox, el("p", "motto", "加入華都更　大家都更好了"), aSite);
    c3.append(h3, body3, buildFooter(2, profile, false));

    // ── 第 4 張：邀請例會 ──
    const c4 = el("article", "card");
    c4.setAttribute("aria-label", "邀請例會");
    const h4 = el("header");
    h4.append(buildScene(theme, 3));
    const hd4 = el("div", "heading");
    const title4 = el("h2", "hook");
    title4.append(el("small", null, "想多認識華都更？"), document.createTextNode("來線上例會坐坐"));
    hd4.append(title4);
    h4.append(hd4);

    const body4 = el("div", "content");
    body4.append(el("p", null, "先來聽一次，認識做都更和老屋改建的夥伴。在家用電腦或手機就能參加。"));
    const meeting = el("div", "meeting");
    meeting.append(
      document.createTextNode("每週三，線上舉行，"),
      el("strong", "time", CFG.meetingTime),
      document.createTextNode(CFG.socialTime + " 開始商務交流")
    );
    const aGuest = el("a", "action reserve", "預約來賓體驗");
    aGuest.href = CFG.guestUrl;
    aGuest.target = "_blank";
    aGuest.rel = "noopener noreferrer";

    const note = el("p", "note");
    note.append(
      document.createTextNode("報名表的邀請人請填"),
      el("strong", "inviter", "「" + (profile.name || "華都更夥伴") + "」"),
      document.createTextNode("。"),
      document.createElement("br"),
      document.createTextNode("想先問問，直接找我就好。")
    );
    body4.append(meeting, aGuest, note);
    c4.append(h4, body4, buildFooter(3, profile, true));

    rail.replaceChildren(c1, c2, c3, c4);
    renderDots();
    go(state.currentCard);
    updateOwnerChrome();
  }

  function renderDots() {
    dots.replaceChildren();
    for (let i = 0; i < 4; i += 1) {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", "第 " + (i + 1) + " 張");
      b.onclick = () => go(i);
      dots.append(b);
    }
  }

  function mark(n) {
    state.currentCard = n;
    dots.querySelectorAll("button").forEach((b, i) => {
      b.setAttribute("aria-current", String(i === n));
    });
  }

  function go(n) {
    const cards = rail.children;
    if (!cards.length) return;
    n = Math.max(0, Math.min(3, n));
    if (!desktop.matches) {
      rail.scrollLeft = n === 3 ? rail.scrollWidth - rail.clientWidth : cards[n].offsetLeft - cards[0].offsetLeft;
    }
    mark(n);
  }

  rail.addEventListener("scroll", () => {
    if (desktop.matches || rail.children.length < 4) return;
    const x = rail.scrollLeft;
    const max = rail.scrollWidth - rail.clientWidth;
    const step = rail.children[1].offsetLeft - rail.children[0].offsetLeft;
    if (step > 0) {
      mark(x >= max - 2 ? 3 : Math.max(0, Math.min(3, Math.round(x / step))));
    }
  }, { passive: true });

  document.addEventListener("keydown", (e) => {
    if (desktop.matches || document.querySelector("dialog[open]")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); go(state.currentCard + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(state.currentCard - 1); }
  });

  function updateOwnerChrome() {
    const showTopBar = state.isOwnerView && Boolean(state.profile);
    ownerBar.hidden = !showTopBar;
    $("btnOwnerEditBottom").hidden = !showTopBar;
    if (showTopBar) {
      $("ownerLabel").textContent = "NO." + (state.profile.memberNo || "---") + " " + (state.profile.name || "");
      $("syncBadge").textContent = CFG.apiUrl
        ? (state.synced ? "已同步分會後台" : "編輯後自動同步")
        : "預覽模式（存本機）";
      const curTheme = state.profile.theme || "A";
      $("quickThemes").querySelectorAll(".qt-btn").forEach((b) => {
        b.setAttribute("aria-pressed", String(b.dataset.theme === curTheme));
      });
    }
  }

  // ── 頭像瀏覽器端正方形裁切＋壓縮（固定 < 35 KB，Google Sheet 單格安全存） ──
  function compressPhotoFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("無法讀取圖片，請重選。"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("圖片格式不支援，請改選 JPG 或 PNG。"));
        img.onload = () => {
          const size = 400;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          const minSide = Math.min(img.width, img.height);
          const sx = Math.floor((img.width - minSide) / 2);
          const sy = Math.floor((img.height - minSide) * 0.25); // 略偏上保留人臉
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, size, size);
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

          let quality = 0.82;
          let dataUrl = canvas.toDataURL("image/jpeg", quality);
          while (dataUrl.length > 42000 && quality > 0.35) {
            quality -= 0.1;
            dataUrl = canvas.toDataURL("image/jpeg", quality);
          }
          if (dataUrl.length > 46000) {
            reject(new Error("圖片壓縮後仍偏大，請換一張較簡潔的頭像。"));
            return;
          }
          resolve(dataUrl);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // ── 中央名冊與分會後台 API 讀寫 ──
  async function loadRoster() {
    if (window.HuaMembers && typeof window.HuaMembers.load === "function") {
      try {
        const res = await window.HuaMembers.load();
        if (res && res.ok && res.snapshot && Array.isArray(res.snapshot.members)) {
          state.roster = res.snapshot.members;
          populateMemberSelects();
          return;
        }
      } catch (_) {}
    }
    // 離線備援：至少提供種子夥伴可選
    state.roster = Object.values(LIB.seeds).map((s) => ({
      memberNo: s.memberNo,
      name: s.name,
      profession: s.profession,
      chains: [s.chainCode]
    }));
    populateMemberSelects();
  }

  function findRosterMember(memberNo) {
    const no = normMemberNo(memberNo);
    return state.roster.find((m) => normMemberNo(m.memberNo) === no) || null;
  }

  function populateMemberSelects() {
    const list = state.roster.slice().sort((a, b) => a.memberNo.localeCompare(b.memberNo));
    [$("onbMemberSelect"), $("fMemberNo")].forEach((sel) => {
      if (!sel) return;
      sel.replaceChildren();
      sel.append(el("option", null, "請選擇分會編號與姓名"));
      sel.firstChild.value = "";
      list.forEach((m) => {
        const opt = document.createElement("option");
        opt.value = normMemberNo(m.memberNo);
        opt.textContent = "NO." + opt.value + " " + m.name + (m.profession ? "（" + m.profession + "）" : "");
        sel.append(opt);
      });
    });
  }

  function loadLocalProfile(memberNo) {
    try {
      const raw = localStorage.getItem(LOCAL_PREFIX + normMemberNo(memberNo));
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveLocalProfile(profile) {
    try {
      localStorage.setItem(LOCAL_PREFIX + normMemberNo(profile.memberNo), JSON.stringify(profile));
      localStorage.setItem(LOCAL_OWNER_KEY, normMemberNo(profile.memberNo));
    } catch (_) {}
  }

  async function apiGet(params) {
    if (!CFG.apiUrl) return null;
    const qs = new URLSearchParams(params).toString();
    const res = await fetch(CFG.apiUrl + "?" + qs, { method: "GET", cache: "no-store", credentials: "omit" });
    if (!res.ok) throw new Error("無法連線名片後台");
    return res.json();
  }

  async function apiSave(payload) {
    if (!CFG.apiUrl) return null;
    // 用 text/plain 避開 CORS 預檢，Apps Script doPost 直接 JSON.parse(e.postData.contents)
    const res = await fetch(CFG.apiUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("儲存失敗，請稍後再試");
    return res.json();
  }

  function buildDefaultFromRoster(memberNo) {
    const no = normMemberNo(memberNo);
    const seed = LIB.seeds[no];
    if (seed) return Object.assign({}, seed);
    const m = findRosterMember(no);
    if (!m) return null;
    return {
      memberNo: no,
      name: m.name,
      company: "",
      profession: m.profession || "",
      slogan: "",
      phone: "",
      email: "",
      lineUrl: "",
      chainCode: (m.chains && m.chains[0]) || "E",
      specialty: "",
      theme: "A",
      photo: (state.lineUser && state.lineUser.pictureUrl) || ""
    };
  }

  // ── 編輯表單互動與即時迷你名片預覽 ──
  function renderLivePreview() {
    const box = $("livePreviewCard");
    if (!box) return;
    const code = LIB.themes[state.draftTheme] ? state.draftTheme : "A";
    const theme = LIB.themes[code];
    const no = normMemberNo($("fMemberNo").value);
    const rm = findRosterMember(no);
    const sm = LIB.seeds[no];
    const name = (rm && rm.name) || (sm && sm.name) || (state.profile && state.profile.name) || "華都更夥伴";
    const comp = $("fCompany").value.trim() || "公司名稱";
    const prof = $("fProfession").value.trim() || "專業別";
    const slogan = $("fSlogan").value.trim() || "一句話標語預覽";
    const photo = state.draftPhoto || "";

    box.className = "live-preview lp-" + code;
    box.replaceChildren();

    const head = el("div", photo ? "lp-head has-photo" : "lp-head");
    const scene = el("div", "lp-scene");
    if (photo && code !== "C") {
      const img = el("img", "lp-photo");
      img.src = photo;
      img.alt = name;
      scene.append(img);
    }
    const tw = el("div", "lp-title-wrap");
    tw.append(el("div", "lp-name", name), el("div", "lp-comp", comp));
    head.append(scene, tw);
    if (photo && code === "C") {
      const img = el("img", "lp-photo");
      img.src = photo;
      img.alt = name;
      head.append(img);
    }

    const body = el("div", "lp-body");
    body.append(
      el("div", "lp-prof", "專業別：" + prof),
      el("div", "lp-quote", slogan.replace(/\r?\n/g, " "))
    );

    const foot = el("div", "lp-foot");
    foot.append(el("span", "lp-tag", theme.name), el("span", "lp-bar", "分享名片"));
    box.append(head, body, foot);
  }

  function setThemeButtons(code) {
    state.draftTheme = LIB.themes[code] ? code : "A";
    $("themePicker").querySelectorAll(".theme-opt").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.theme === state.draftTheme));
    });
    renderLivePreview();
  }

  function refreshPhotoPreview() {
    const img = $("photoPreview");
    const has = Boolean(state.draftPhoto);
    img.hidden = !has;
    $("btnClearPhoto").hidden = !has;
    if (has) img.src = state.draftPhoto;
    else img.removeAttribute("src");
    $("btnUseLinePhoto").hidden = !(state.lineUser && state.lineUser.pictureUrl);
    renderLivePreview();
  }

  function openEditModal(initialProfile, lockMemberSelect) {
    const p = initialProfile || state.profile || buildDefaultFromRoster("007");
    $("editErr").hidden = true;
    $("fMemberNo").value = normMemberNo(p.memberNo);
    $("fMemberNo").disabled = Boolean(lockMemberSelect);
    $("fCompany").value = p.company || "";
    $("fProfession").value = p.profession || "";
    $("fSlogan").value = p.slogan || "";
    $("fChainCode").value = LIB.chains[p.chainCode] ? p.chainCode : "E";
    $("fSpecialty").value = p.specialty || "";
    $("fPhone").value = p.phone || "";
    $("fEmail").value = p.email || "";
    $("fLineUrl").value = p.lineUrl || "";
    state.draftPhoto = p.photo || "";
    setThemeButtons(p.theme || "A");
    refreshPhotoPreview();
    editDialog.showModal();
  }

  $("fMemberNo").addEventListener("change", () => {
    const no = normMemberNo($("fMemberNo").value);
    if (!no) return;
    const existing = loadLocalProfile(no) || buildDefaultFromRoster(no);
    if (!existing) return;
    if (!$("fCompany").value) $("fCompany").value = existing.company || "";
    $("fProfession").value = existing.profession || "";
    $("fChainCode").value = existing.chainCode || "E";
    if (!$("fSlogan").value && existing.slogan) $("fSlogan").value = existing.slogan;
    if (!$("fSpecialty").value && existing.specialty) $("fSpecialty").value = existing.specialty;
    renderLivePreview();
  });

  ["fCompany", "fProfession", "fSlogan"].forEach((fid) => {
    $(fid).addEventListener("input", renderLivePreview);
  });

  // 頂部快速風格切換：在大名片主畫面直接比較三款，並同步儲存
  $("quickThemes").querySelectorAll(".qt-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!state.profile) return;
      const nextTheme = btn.dataset.theme;
      if (!LIB.themes[nextTheme] || state.profile.theme === nextTheme) return;
      const updated = Object.assign({}, state.profile, { theme: nextTheme });
      renderDeck(updated);
      saveLocalProfile(updated);
      tell("已切換為「" + LIB.themes[nextTheme].name + "」風格");
      if (CFG.apiUrl && state.synced) {
        try {
          await apiSave({
            action: "save",
            lineUserId: (state.lineUser && state.lineUser.userId) || "",
            lineDisplayName: (state.lineUser && state.lineUser.displayName) || "",
            card: updated
          });
        } catch (_) {}
      }
    });
  });

  $("themePicker").querySelectorAll(".theme-opt").forEach((btn) => {
    btn.addEventListener("click", () => {
      setThemeButtons(btn.dataset.theme);
      // 即時預覽背景與卡片風格
      if (state.profile) {
        renderDeck(Object.assign({}, state.profile, { theme: state.draftTheme }));
      }
    });
  });

  $("btnPickPhoto").onclick = () => $("photoInput").click();
  $("photoInput").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      tell("正在壓縮頭像…");
      state.draftPhoto = await compressPhotoFile(file);
      refreshPhotoPreview();
      tell("頭像已就緒，按「儲存名片」即套用。");
    } catch (err) {
      $("editErr").textContent = err.message;
      $("editErr").hidden = false;
    }
  };
  $("btnUseLinePhoto").onclick = () => {
    if (state.lineUser && state.lineUser.pictureUrl) {
      state.draftPhoto = state.lineUser.pictureUrl;
      refreshPhotoPreview();
      tell("已套用 LINE 大頭貼。");
    }
  };
  $("btnClearPhoto").onclick = () => {
    state.draftPhoto = "";
    refreshPhotoPreview();
  };

  editForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errBox = $("editErr");
    errBox.hidden = true;

    const no = normMemberNo($("fMemberNo").value);
    if (!no) {
      errBox.textContent = "請先選擇你的分會編號與姓名。";
      errBox.hidden = false;
      return;
    }
    const rosterMember = findRosterMember(no);
    const seedMember = LIB.seeds[no];
    const displayName = (rosterMember && rosterMember.name) || (seedMember && seedMember.name) || ("夥伴 " + no);

    const lineRaw = $("fLineUrl").value.trim();
    if (lineRaw && !FLEX.normalizeLineUrl(lineRaw)) {
      errBox.textContent = "加 LINE 欄位請貼完整 https://line.me/... 連結，或填入你的 LINE ID。";
      errBox.hidden = false;
      return;
    }

    const nextProfile = {
      memberNo: no,
      name: displayName,
      company: $("fCompany").value.trim(),
      profession: $("fProfession").value.trim(),
      slogan: $("fSlogan").value.trim(),
      chainCode: $("fChainCode").value,
      specialty: $("fSpecialty").value.trim(),
      phone: $("fPhone").value.trim(),
      email: $("fEmail").value.trim(),
      lineUrl: lineRaw,
      theme: state.draftTheme,
      photo: state.draftPhoto
    };

    const btnSave = $("btnSaveCard");
    btnSave.disabled = true;
    btnSave.textContent = "儲存中…";

    try {
      if (CFG.apiUrl) {
        const res = await apiSave({
          action: "save",
          lineUserId: (state.lineUser && state.lineUser.userId) || "",
          lineDisplayName: (state.lineUser && state.lineUser.displayName) || "",
          card: nextProfile
        });
        if (!res || !res.ok) {
          throw new Error((res && res.error) || "雲端儲存失敗，請稍後再試。");
        }
        state.synced = true;
      } else {
        state.synced = false;
      }
      saveLocalProfile(nextProfile);
      state.isOwnerView = true;
      onboarding.hidden = true;
      $("deck").hidden = false;
      renderDeck(nextProfile);
      editDialog.close();
      tell(state.synced ? "已儲存並同步到分會電子名片後台！" : "已儲存至本機預覽（待後台網址上線即同步雲端）。");
    } catch (err) {
      errBox.textContent = err.message || "儲存失敗";
      errBox.hidden = false;
    } finally {
      btnSave.disabled = false;
      btnSave.textContent = "儲存名片";
    }
  });

  // ── 分享名片（LINE 內一鍵 shareTargetPicker，外部給清楚選項） ──
  function getShareUrl() {
    if (!state.profile || !state.profile.memberNo) return CFG.publicUrl;
    return CFG.publicUrl + "?id=" + encodeURIComponent(state.profile.memberNo);
  }

  async function copyShareUrl() {
    const url = getShareUrl();
    try {
      await navigator.clipboard.writeText(url);
      tell("已複製專屬名片網址！");
    } catch (_) {
      window.prompt("請手動複製你的專屬名片網址：", url);
    }
  }

  async function shareViaLine() {
    if (!state.liffApi || !state.profile) return false;
    if (!state.liffApi.isLoggedIn()) {
      state.liffApi.login({ redirectUri: window.location.href });
      return true;
    }
    if (!state.liffApi.isApiAvailable("shareTargetPicker")) {
      return false;
    }
    const flexMsg = FLEX.build(state.profile, CFG, LIB);
    const result = await state.liffApi.shareTargetPicker([flexMsg]);
    if (result && result.status === "success") {
      tell("已送出四張滑動電子名片給 LINE 好友！");
    } else {
      tell("已取消分享。");
    }
    return true;
  }

  async function openShareFlow() {
    if (!state.profile) return;
    // 在 LINE 內且已支援好友選擇器時，直接跳好友清單最直覺！
    if (state.inClient && state.liffApi && state.liffApi.isLoggedIn() && state.liffApi.isApiAvailable("shareTargetPicker")) {
      try {
        await shareViaLine();
        return;
      } catch (_) {}
    }

    const body = $("shareBody");
    body.replaceChildren();
    const shareUrl = getShareUrl();
    const info = el("div", "info-box",
      state.liffApi
        ? (state.inClient ? "已連接 LINE，可直接挑選好友送出四張滑動電子名片。" : "外部瀏覽器模式：可登入 LINE 送出滑動卡片，或直接複製專屬網址。")
        : "可複製你的專屬名片網址貼給好友，或在 LINE 裡點「資訊組小幫手」選單直接分享滑動卡片。"
    );
    body.append(info);

    const addOption = (title, sub, onClick) => {
      const btn = el("button", "share-item");
      btn.type = "button";
      const wrap = el("span", null, title);
      wrap.append(el("small", null, sub));
      btn.append(wrap);
      btn.onclick = async () => {
        btn.disabled = true;
        try { await onClick(); }
        catch (err) { tell(err.message || "分享失敗，請再試一次。"); }
        finally { btn.disabled = false; }
      };
      body.append(btn);
    };

    if (state.liffApi) {
      if (!state.liffApi.isLoggedIn()) {
        addOption("登入 LINE 並分享四張滑動名片", "登入後可挑選好友或群組，一次送出四張滑動卡片。", () => {
          state.liffApi.login({ redirectUri: window.location.href });
        });
      } else if (state.liffApi.isApiAvailable("shareTargetPicker")) {
        addOption("用 LINE 傳送四張滑動名片", "挑選 LINE 好友或群組直接送出。", async () => {
          shareDialog.close();
          await shareViaLine();
        });
      }
    }

    addOption("複製專屬名片網址", shareUrl, async () => {
      await copyShareUrl();
      shareDialog.close();
    });

    if (navigator.share) {
      addOption("用手機系統分享", "交給手機內建分享選單傳到其他 App。", async () => {
        await navigator.share({
          title: state.profile.name + "｜BNI 華都更電子名片",
          text: state.profile.name + "（" + (state.profile.company || "BNI 華都更分會") + "）的電子名片",
          url: shareUrl
        });
        shareDialog.close();
      });
    }

    shareDialog.showModal();
  }

  // ── LINE LIFF 初始化 ──
  async function initLiff() {
    if (!CFG.liffId || window.location.protocol !== "https:") return;
    try {
      await new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "https://static.line-scdn.net/liff/edge/versions/2.32.1/sdk.js";
        const t = setTimeout(() => reject(new Error("LIFF SDK timeout")), 10000);
        s.onload = () => { clearTimeout(t); resolve(); };
        s.onerror = () => { clearTimeout(t); reject(new Error("LIFF SDK error")); };
        document.head.append(s);
      });
      await window.liff.init({ liffId: CFG.liffId });
      state.liffApi = window.liff;
      state.inClient = window.liff.isInClient();
      if (window.liff.isLoggedIn()) {
        try {
          const p = await window.liff.getProfile();
          state.lineUser = {
            userId: p.userId || "",
            displayName: p.displayName || "",
            pictureUrl: p.pictureUrl || ""
          };
        } catch (_) {}
      }
    } catch (_) {
      state.liffApi = null;
    }
  }

  // ── 綁定頁面共用按鈕 ──
  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => btn.closest("dialog").close());
  });
  $("btnCopyLink").onclick = copyShareUrl;
  $("btnEditCard").onclick = () => openEditModal(state.profile, Boolean(state.synced && state.lineUser));
  $("btnOwnerEditBottom").onclick = () => openEditModal(state.profile, Boolean(state.synced && state.lineUser));

  $("btnStartClaim").onclick = () => {
    const no = normMemberNo($("onbMemberSelect").value);
    if (!no) {
      tell("請先選擇你的分會編號與姓名。");
      return;
    }
    const draft = loadLocalProfile(no) || buildDefaultFromRoster(no);
    openEditModal(draft, false);
  };

  $("btnPreviewDemo").onclick = () => {
    onboarding.hidden = true;
    $("deck").hidden = false;
    state.isOwnerView = true;
    renderDeck(Object.assign({}, LIB.seeds["003"]));
    tell("目前顯示 003 劉羿岑示範名片，點右上角「編輯名片」可切換成你自己。");
  };

  // ── 啟動主流程 ──
  async function boot() {
    const qs = new URLSearchParams(window.location.search);
    const idParam = normMemberNo(qs.get("id"));
    state.viewId = idParam;

    await Promise.all([loadRoster(), initLiff()]);

    // 模式 1：帶 ?id=XXX → 公開瀏覽該夥伴名片
    if (idParam) {
      let card = null;
      if (CFG.apiUrl) {
        try {
          const res = await apiGet({
            id: idParam,
            viewerUid: (state.lineUser && state.lineUser.userId) || ""
          });
          if (res && res.ok && res.card) {
            card = res.card;
            state.synced = true;
            if (state.lineUser && res.ownerMatch) state.isOwnerView = true;
          }
        } catch (_) {}
      }
      if (!card) card = loadLocalProfile(idParam) || buildDefaultFromRoster(idParam);
      if (!card) {
        card = Object.assign({}, LIB.seeds["003"]);
        tell("找不到編號 " + idParam + " 的名片，先顯示示範版。");
      }
      // 若本機曾存過本人編號且相符，顯示編輯鈕方便自己修改
      if (!state.isOwnerView && localStorage.getItem(LOCAL_OWNER_KEY) === idParam) {
        state.isOwnerView = true;
      }
      onboarding.hidden = true;
      $("deck").hidden = false;
      renderDeck(card);
      return;
    }

    // 模式 2：不帶 ?id=（從 LINE 選單「我的華都更電子名片」點進來）
    if (CFG.apiUrl && state.lineUser && state.lineUser.userId) {
      try {
        const res = await apiGet({ lineUserId: state.lineUser.userId });
        if (res && res.ok && res.card) {
          state.synced = true;
          state.isOwnerView = true;
          saveLocalProfile(res.card);
          onboarding.hidden = true;
          $("deck").hidden = false;
          renderDeck(res.card);
          return;
        }
      } catch (_) {}
    }

    const savedOwner = normMemberNo(localStorage.getItem(LOCAL_OWNER_KEY));
    if (savedOwner) {
      const localCard = loadLocalProfile(savedOwner);
      if (localCard) {
        state.isOwnerView = true;
        onboarding.hidden = true;
        $("deck").hidden = false;
        renderDeck(localCard);
        return;
      }
    }

    // 首次開啟：顯示「領取我的華都更電子名片」畫面
    $("deck").hidden = true;
    onboarding.hidden = false;
  }

  boot();
})();
