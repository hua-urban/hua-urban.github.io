"use strict";
(() => {
  const CFG = window.HUA_CARD_CONFIG;
  const LIB = window.HUA_CARD_DATA;
  const FLEX = window.HuaCardFlex;
  const PROMPTS = window.HuaCardPrompts;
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
    totalCards: 4,
    viewId: "",
    isOwnerView: false,
    synced: false,
    liffApi: null,
    inClient: false,
    lineUser: null,
    draftMode: "template", // "custom" | "template"
    draftTheme: "A",
    draftPhoto: "",
    draftCover: "",
    draftEndCover: "",
    draftSlides: [], // [{ url, pendingDataUrl? }]
    activePromptKey: "p1",
    promptSourceMode: "form", // "form" | "bizcard"
    promptStyleChoice: "auto", // "auto" or style id
    noticeTimer: 0
  };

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
    const openDlg = document.querySelector("dialog[open]");
    const host = openDlg || document.body;
    if (box.parentNode !== host) host.appendChild(box);
    box.textContent = msg;
    box.hidden = false;
    clearTimeout(state.noticeTimer);
    state.noticeTimer = setTimeout(() => { box.hidden = true; }, 2900);
  }

  async function copyTextReliable(text, sourceEl) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    try {
      const ta = sourceEl || document.createElement("textarea");
      const temp = !sourceEl;
      if (temp) {
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none;";
        (document.querySelector("dialog[open]") || document.body).appendChild(ta);
      }
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand("copy");
      if (temp) ta.remove();
      return Boolean(ok);
    } catch (_) {
      return false;
    }
  }

  function normMemberNo(raw) {
    const digits = String(raw || "").replace(/\D/g, "");
    return digits ? digits.padStart(3, "0") : "";
  }

  function isSafeImgSrc(raw) {
    return typeof raw === "string" &&
      (/^data:image\/(jpeg|png|webp);base64,/i.test(raw) || /^https:\/\//i.test(raw));
  }

  // ── 套用主題色票 ──
  function applyTheme(code, isCustom) {
    const theme = LIB.themes[code] || LIB.themes.A;
    const root = document.documentElement;
    if (isCustom) {
      root.style.setProperty("--main", "#1F2421");
      root.style.setProperty("--ink", "#1A211E");
      root.style.setProperty("--soft", "#F2F0EC");
      root.style.setProperty("--rule", "#DFDCD5");
      root.style.setProperty("--paper", "#FAF8F5");
      root.style.setProperty("--canvas", "#ECE9E3");
      root.style.setProperty("--muted", "#5F5B54");
      root.style.setProperty("--brand", "#C8102E");
      root.style.setProperty("--accent", "#C8102E");
      root.style.setProperty("--share", "#1F2421");
      root.style.setProperty("--cta", "#C8102E");
      root.style.setProperty("--marker", "#C8102E");
      cardMain.className = "CUSTOM";
      return;
    }
    for (const [k, v] of Object.entries(theme.vars)) {
      root.style.setProperty(k, v);
    }
    cardMain.className = theme.code;
  }

  // ── 共用卡片頁尾（動態支援總頁數 N；可選 extraNodes 放在頁碼正下方、聯絡按鈕上方） ──
  function buildFooter(pageIdx, total, profile, isLast, extraNodes) {
    const footer = el("footer");
    const pageRow = el("div", "page");
    const track = el("div", "track");
    track.setAttribute("aria-hidden", "true");
    for (let i = 0; i < total; i += 1) {
      const seg = document.createElement("i");
      if (i === pageIdx) seg.className = "on";
      track.append(seg);
    }
    pageRow.append(track, document.createTextNode((pageIdx + 1) + "／" + total));
    footer.append(pageRow);

    if (Array.isArray(extraNodes) && extraNodes.length) {
      const extraWrap = el("div", "footer-extra");
      extraNodes.forEach((n) => extraWrap.append(n));
      footer.append(extraWrap);
    }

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

  // ── 渲染：模式 1「自己設計（半身照封面＋自由多張圖卡＋固定想約喝杯咖啡認識我）」 ──
  function renderCustomDeck(profile) {
    const custom = profile.custom || {};
    applyTheme("A", true);
    document.title = (profile.name || "夥伴") + "｜華都更電子名片";
    rail.setAttribute("aria-label", (profile.name || "夥伴") + "的電子名片，左右滑動切換");

    const slides = (Array.isArray(custom.slides) ? custom.slides : []).filter(isSafeImgSrc);
    const total = 2 + slides.length; // 第 1 張封面 + N 張自訂圖 + 最後 1 張喝咖啡
    state.totalCards = total;

    const nodes = [];

    // 第 1 張：半身照／自製封面（不疊字，保留純淨畫面）
    const coverCard = el("article", "card");
    coverCard.setAttribute("aria-label", "個人封面名片");
    const media1 = el("div", "custom-media-wrap");
    const coverSrc = isSafeImgSrc(custom.coverUrl) ? custom.coverUrl : (isSafeImgSrc(profile.photo) ? profile.photo : "assets/flex-a.jpg");
    const img1 = el("img", "custom-media-img");
    img1.src = coverSrc;
    img1.fetchPriority = "high";
    img1.decoding = "async";
    img1.alt = (profile.name || "夥伴") + "封面照";
    media1.append(img1);
    coverCard.append(media1, buildFooter(0, total, profile, false));
    nodes.push(coverCard);

    // 第 2～N 張：夥伴自己上傳的圖卡
    slides.forEach((src, i) => {
      const card = el("article", "card");
      card.setAttribute("aria-label", "第 " + (i + 2) + " 張自訂圖卡");
      const media = el("div", "custom-media-wrap");
      const img = el("img", "custom-media-img");
      img.src = src;
      img.decoding = "async";
      img.alt = (profile.name || "夥伴") + "介紹圖 " + (i + 2);
      media.append(img);
      card.append(media, buildFooter(i + 1, total, profile, false));
      nodes.push(card);
    });

    // 最後一張：若有上傳自己的末頁圖卡，直接滿版顯示該圖卡並於頁碼下方接上按鈕；未上傳則顯示系統預設喝咖啡卡
    const endCard = el("article", "card");
    endCard.setAttribute("aria-label", "預約與聯絡");
    const endCoverSrc = isSafeImgSrc(custom.endCoverUrl) ? custom.endCoverUrl : "";
    const bookingHref = FLEX.safeHttpsUrl(profile.bookingUrl, "");
    const lineHref = FLEX.normalizeLineUrl(profile.lineUrl);
    const telHref = FLEX.safeTelUrl(profile.phone);

    if (endCoverSrc) {
      const mediaEnd = el("div", "custom-media-wrap");
      const imgEnd = el("img", "custom-media-img");
      imgEnd.src = endCoverSrc;
      imgEnd.decoding = "async";
      imgEnd.alt = (profile.name || "夥伴") + "末頁邀請卡";
      mediaEnd.append(imgEnd);

      const extraBtns = [];
      const aGuest = el("a", "action reserve", "預約華都更線上例會");
      aGuest.href = CFG.guestUrl;
      aGuest.target = "_blank";
      aGuest.rel = "noopener noreferrer";
      extraBtns.push(aGuest);
      if (bookingHref) {
        const aBook = el("a", "action site", "線上挑時間約喝咖啡");
        aBook.href = bookingHref;
        aBook.target = "_blank";
        aBook.rel = "noopener noreferrer";
        extraBtns.push(aBook);
      }
      endCard.append(mediaEnd, buildFooter(total - 1, total, profile, true, extraBtns));
    } else {
      const top = el("div", "coffee-card-top");
      top.append(
        el("span", "coffee-eyebrow", "BNI 華都更分會"),
        el("h2", null, custom.coffeeHeadline || "想約喝杯咖啡認識我？"),
        el("p", null, custom.coffeeNote || "有興趣聊聊合作，隨時約我喝杯咖啡。")
      );

      const content = el("div", "content");
      const pbox = el("div", "coffee-profile-box");
      pbox.append(
        el("strong", null, (profile.name || "華都更夥伴") + (profile.memberNo ? "（NO." + profile.memberNo + "）" : "")),
        el("span", null, (profile.company || "BNI 華都更分會") + "｜" + (profile.profession || ""))
      );
      if (profile.specialty) pbox.append(el("span", null, "專長服務：" + profile.specialty));
      if (profile.phone) pbox.append(el("span", null, "手機：" + profile.phone));
      if (profile.email) pbox.append(el("span", null, "Email：" + profile.email));
      content.append(pbox);

      if (bookingHref) {
        const aBook = el("a", "action reserve", "線上挑時間約喝咖啡");
        aBook.href = bookingHref;
        aBook.target = "_blank";
        aBook.rel = "noopener noreferrer";
        content.append(aBook);
      } else if (lineHref) {
        const aCoffeeLine = el("a", "action reserve", "加 LINE 約喝杯咖啡");
        aCoffeeLine.href = lineHref;
        aCoffeeLine.target = "_blank";
        aCoffeeLine.rel = "noopener noreferrer";
        content.append(aCoffeeLine);
      } else if (telHref) {
        const aCoffeeTel = el("a", "action reserve", "打電話約喝杯咖啡");
        aCoffeeTel.href = telHref;
        content.append(aCoffeeTel);
      }

      const meet = el("div", "coffee-meet-box");
      meet.append(
        document.createTextNode("每週三 "),
        el("strong", null, CFG.meetingTime),
        document.createTextNode(" 線上例會（" + CFG.socialTime + " 交流），報名表邀請人請填「" + (profile.name || "我") + "」。")
      );
      const aGuest = el("a", "action site", "預約華都更線上例會");
      aGuest.href = CFG.guestUrl;
      aGuest.target = "_blank";
      aGuest.rel = "noopener noreferrer";
      content.append(meet, aGuest);

      endCard.append(top, content, buildFooter(total - 1, total, profile, true));
    }
    nodes.push(endCard);

    rail.replaceChildren(...nodes);
    renderDots(total);
    go(Math.min(state.currentCard, total - 1));
    updateOwnerChrome();
  }

  // ── 渲染：模式 2「預設模板（三款定稿：街角日光 A / 建築之間 B / 紅色街廓 C）」 ──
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
      if (portraitSrc) { img.src = portraitSrc; img.hidden = false; }
      else img.hidden = true;
      scene.append(img);
    }
    return scene;
  }

  function buildQuoteNode(sloganText, themeCode) {
    const p = el("p", "quote");
    const lines = String(sloganText || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (!lines.length) { p.textContent = "專業引薦，一起把好案子做好"; return p; }
    if (lines.length === 1) { p.textContent = lines[0]; return p; }
    if (themeCode === "C") {
      p.append(el("span", "first", lines[0]), el("br", "split"), document.createTextNode(lines.slice(1).join(" ")));
    } else {
      p.append(document.createTextNode(lines[0]), el("br", "split"), document.createTextNode(lines.slice(1).join(" ")));
    }
    return p;
  }

  function renderTemplateDeck(profile) {
    const theme = LIB.themes[profile.theme] || LIB.themes.A;
    const chain = LIB.chains[profile.chainCode] || LIB.chains.E;
    applyTheme(theme.code, false);
    state.totalCards = 4;
    document.title = (profile.name || "夥伴") + "｜華都更・" + theme.name;
    rail.setAttribute("aria-label", (profile.name || "夥伴") + "的華都更名片，左右滑動切換");

    const safePhoto = isSafeImgSrc(profile.photo) ? profile.photo : "";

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
      if (safePhoto) { img.src = safePhoto; img.hidden = false; }
      else img.hidden = true;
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
    c1.append(h1, body1, buildFooter(0, 4, profile, false));

    const c2 = el("article", "card");
    c2.setAttribute("aria-label", "我的產業鏈");
    const h2 = el("header");
    h2.append(buildScene(theme, 1));
    const hd2 = el("div", "heading");
    const title2 = el("h2");
    title2.append(el("small", null, "我的產業鏈"), document.createTextNode(chain.nameLine1), el("br", "split"), document.createTextNode(chain.nameLine2));
    hd2.append(title2);
    h2.append(hd2);
    const body2 = el("div", "content");
    body2.append(el("p", null, chain.lead));
    const ol2 = el("ol", "chain");
    chain.steps.forEach(([w, d]) => {
      const li = el("li");
      li.append(el("b", null, w), document.createTextNode("：" + d));
      ol2.append(li);
    });
    body2.append(ol2, el("p", null, chain.tail), el("p", "callout", "找我處理：" + (profile.specialty || profile.profession || "歡迎聊聊合作")));
    c2.append(h2, body2, buildFooter(1, 4, profile, false));

    const c3 = el("article", "card");
    c3.setAttribute("aria-label", "華都更");
    const h3 = el("header");
    h3.append(buildScene(theme, 2));
    const hd3 = el("div", "heading");
    const title3 = el("h2", "chapter-name");
    title3.append(el("span", null, "BNI "), document.createTextNode("華都更分會"));
    hd3.append(title3);
    if (theme.code === "B") hd3.append(el("p", "topic", "以都市更新為主題的商務分會"));
    h3.append(hd3);
    const body3 = el("div", "content");
    if (theme.code !== "B") body3.append(el("p", "topic", "以都市更新為主題的商務分會"));
    body3.append(el("p", null, "我們做都更和老屋改建。設計、建材、法律、金融，碰到案子互相引薦。"));
    const chapBox = el("div", "chapter-box");
    const chapLead = el("p", null, "50 多位夥伴，五條產業鏈：");
    chapLead.style.fontWeight = "700";
    const chapList = el("ol", "chapter");
    LIB.chapterChains.forEach((n) => chapList.append(el("li", null, n)));
    chapBox.append(chapLead, chapList);
    const aSite = el("a", "action site", "分會網站");
    aSite.href = CFG.siteUrl;
    aSite.target = "_blank";
    aSite.rel = "noopener noreferrer";
    body3.append(chapBox, el("p", "motto", "加入華都更　大家都更好了"), aSite);
    c3.append(h3, body3, buildFooter(2, 4, profile, false));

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
    meeting.append(document.createTextNode("每週三，線上舉行，"), el("strong", "time", CFG.meetingTime), document.createTextNode(CFG.socialTime + " 開始商務交流"));
    const aGuest = el("a", "action reserve", "預約來賓體驗");
    aGuest.href = CFG.guestUrl;
    aGuest.target = "_blank";
    aGuest.rel = "noopener noreferrer";
    const note = el("p", "note");
    note.append(document.createTextNode("報名表的邀請人請填"), el("strong", "inviter", "「" + (profile.name || "華都更夥伴") + "」"), document.createTextNode("。"), document.createElement("br"), document.createTextNode("想先問問，直接找我就好。"));
    body4.append(meeting, aGuest, note);
    c4.append(h4, body4, buildFooter(3, 4, profile, true));

    rail.replaceChildren(c1, c2, c3, c4);
    renderDots(4);
    go(Math.min(state.currentCard, 3));
    updateOwnerChrome();
  }

  function renderDeck(profile) {
    if (!profile) return;
    state.profile = profile;
    if (profile.mode === "custom") renderCustomDeck(profile);
    else renderTemplateDeck(profile);
  }

  function renderDots(total) {
    dots.replaceChildren();
    for (let i = 0; i < total; i += 1) {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", "第 " + (i + 1) + " 張");
      b.onclick = () => go(i);
      dots.append(b);
    }
  }

  function mark(n) {
    state.currentCard = n;
    dots.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-current", String(i === n)));
  }

  function go(n) {
    const cards = rail.children;
    if (!cards.length) return;
    n = Math.max(0, Math.min(cards.length - 1, n));
    if (!desktop.matches || state.profile?.mode === "custom") {
      rail.scrollLeft = n === cards.length - 1 ? rail.scrollWidth - rail.clientWidth : cards[n].offsetLeft - cards[0].offsetLeft;
    }
    mark(n);
  }

  rail.addEventListener("scroll", () => {
    const cards = rail.children;
    if (cards.length < 2) return;
    if (desktop.matches && state.profile?.mode !== "custom") return;
    const x = rail.scrollLeft;
    const max = rail.scrollWidth - rail.clientWidth;
    const step = cards[1].offsetLeft - cards[0].offsetLeft;
    if (step > 0) mark(x >= max - 2 ? cards.length - 1 : Math.max(0, Math.min(cards.length - 1, Math.round(x / step))));
  }, { passive: true });

  document.addEventListener("keydown", (e) => {
    if (document.querySelector("dialog[open]")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); go(state.currentCard + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(state.currentCard - 1); }
  });

  function updateOwnerChrome() {
    const showTopBar = state.isOwnerView && Boolean(state.profile);
    ownerBar.hidden = !showTopBar;
    $("btnOwnerEditBottom").hidden = !showTopBar;
    if (showTopBar) {
      $("ownerLabel").textContent = "NO." + (state.profile.memberNo || "---") + " " + (state.profile.name || "");
      $("syncBadge").textContent = state.profile.mode === "custom"
        ? "自己設計版"
        : (CFG.apiUrl ? (state.synced ? "已同步分會後台" : "預設模板") : "本機預覽");
      const isTemplate = state.profile.mode !== "custom";
      $("quickThemes").hidden = !isTemplate;
      if (isTemplate) {
        const curTheme = state.profile.theme || "A";
        $("quickThemes").querySelectorAll(".qt-btn").forEach((b) => {
          b.setAttribute("aria-pressed", String(b.dataset.theme === curTheme));
        });
      }
    }
  }

  // ── 瀏覽器端圖片縮圖壓縮（正方形頭像 400×400，自訂直式圖卡 720×1080 清晰 JPEG） ──
  function compressImage(file, mode) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("無法讀取圖片，請重選。"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("圖片格式不支援，請選 JPG、PNG 或 WebP。"));
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          if (mode === "avatar") {
            const s = 400;
            canvas.width = s;
            canvas.height = s;
            const minSide = Math.min(img.width, img.height);
            const sx = Math.floor((img.width - minSide) / 2);
            const sy = Math.floor((img.height - minSide) * 0.25);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, s, s);
            ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, s, s);
            let q = 0.82;
            let dataUrl = canvas.toDataURL("image/jpeg", q);
            while (dataUrl.length > 42000 && q > 0.35) { q -= 0.1; dataUrl = canvas.toDataURL("image/jpeg", q); }
            resolve(dataUrl);
            return;
          }
          // 直式 2:3 清晰圖卡（最寬 720px、最高 1080px，保持原始比例居中裁切或等比縮放）
          const targetW = 720;
          const targetH = 1080;
          canvas.width = targetW;
          canvas.height = targetH;
          ctx.fillStyle = "#181818";
          ctx.fillRect(0, 0, targetW, targetH);
          const scale = Math.max(targetW / img.width, targetH / img.height);
          const sw = targetW / scale;
          const sh = targetH / scale;
          const sx = (img.width - sw) / 2;
          const sy = (img.height - sh) * (mode === "cover" ? 0.2 : 0.5);
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
          let q = 0.82;
          let dataUrl = canvas.toDataURL("image/jpeg", q);
          while (dataUrl.length > 260000 && q > 0.45) { q -= 0.08; dataUrl = canvas.toDataURL("image/jpeg", q); }
          resolve(dataUrl);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // ── API 呼叫 ──
  async function apiGet(params) {
    if (!CFG.apiUrl) return null;
    const qs = new URLSearchParams(params).toString();
    const res = await fetch(CFG.apiUrl + "?" + qs, { method: "GET", cache: "no-store", credentials: "omit" });
    if (!res.ok) throw new Error("無法連線名片後台");
    return res.json();
  }

  async function apiPost(payload) {
    if (!CFG.apiUrl) return null;
    const res = await fetch(CFG.apiUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("後端請求失敗，請稍後再試");
    return res.json();
  }

  async function uploadImageToCloud(memberNo, slotName, dataUrl) {
    if (!CFG.apiUrl) return dataUrl;
    const res = await apiPost({
      action: "uploadImage",
      memberNo: memberNo || "000",
      slot: slotName,
      dataUrl: dataUrl
    });
    if (!res || !res.ok || !res.url) {
      throw new Error((res && res.error) || "圖片上傳至分會雲端失敗，請稍後再試。");
    }
    return res.url;
  }

  // ── 中央名冊與本機快取（24 小時快取，背景更新，絕不擋首屏顯示） ──
  const ROSTER_CACHE_KEY = "hua.ecard.v2:roster";
  const ROSTER_CACHE_TTL = 24 * 60 * 60 * 1000;

  function loadCachedRoster() {
    try {
      const raw = localStorage.getItem(ROSTER_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.members) && parsed.members.length) return parsed;
    } catch (_) {}
    return null;
  }

  function saveCachedRoster(members) {
    try {
      localStorage.setItem(ROSTER_CACHE_KEY, JSON.stringify({ ts: Date.now(), members }));
    } catch (_) {}
  }

  async function loadRoster() {
    const cached = loadCachedRoster();
    if (cached) {
      state.roster = cached.members;
      populateMemberSelects();
      if (Date.now() - (cached.ts || 0) < ROSTER_CACHE_TTL) return;
    } else {
      state.roster = Object.values(LIB.seeds).map((s) => ({
        memberNo: s.memberNo, name: s.name, profession: s.profession, chains: [s.chainCode]
      }));
      populateMemberSelects();
    }
    if (window.HuaMembers && typeof window.HuaMembers.load === "function") {
      try {
        const res = await window.HuaMembers.load();
        if (res && res.ok && res.snapshot && Array.isArray(res.snapshot.members)) {
          state.roster = res.snapshot.members;
          saveCachedRoster(res.snapshot.members);
          populateMemberSelects();
          return;
        }
      } catch (_) {}
    }
  }

  function findRosterMember(no) {
    const n = normMemberNo(no);
    return state.roster.find((m) => normMemberNo(m.memberNo) === n) || null;
  }

  function populateMemberSelects() {
    const list = state.roster.slice().sort((a, b) => a.memberNo.localeCompare(b.memberNo));
    [$("onbMemberSelect"), $("fMemberNo")].forEach((sel) => {
      if (!sel) return;
      sel.replaceChildren();
      const first = el("option", null, "請選擇分會編號與姓名");
      first.value = "";
      sel.append(first);
      list.forEach((m) => {
        const opt = document.createElement("option");
        opt.value = normMemberNo(m.memberNo);
        opt.textContent = "NO." + opt.value + " " + m.name + (m.profession ? "（" + m.profession + "）" : "");
        sel.append(opt);
      });
    });
  }

  function loadLocalProfile(no) {
    try { const raw = localStorage.getItem(LOCAL_PREFIX + normMemberNo(no)); return raw ? JSON.parse(raw) : null; }
    catch (_) { return null; }
  }

  function cacheCard(p) {
    if (!p || !p.memberNo) return;
    try { localStorage.setItem(LOCAL_PREFIX + normMemberNo(p.memberNo), JSON.stringify(p)); }
    catch (_) {}
  }

  function saveLocalProfile(p) {
    if (!p || !p.memberNo) return;
    try {
      localStorage.setItem(LOCAL_PREFIX + normMemberNo(p.memberNo), JSON.stringify(p));
      localStorage.setItem(LOCAL_OWNER_KEY, normMemberNo(p.memberNo));
    } catch (_) {}
  }

  function buildDefaultFromRoster(no) {
    const n = normMemberNo(no);
    const seed = LIB.seeds[n];
    if (seed) return Object.assign({ mode: "template", bookingUrl: "", custom: { coverUrl: "", coverOverlay: false, slides: [], coffeeHeadline: "想約喝杯咖啡認識我？", coffeeNote: "" } }, seed);
    const m = findRosterMember(n);
    if (!m) return null;
    return {
      mode: "template",
      memberNo: n,
      name: m.name,
      company: "",
      profession: m.profession || "",
      slogan: "",
      phone: "",
      email: "",
      lineUrl: "",
      bookingUrl: "",
      chainCode: (m.chains && m.chains[0]) || "E",
      specialty: "",
      theme: "A",
      photo: (state.lineUser && state.lineUser.pictureUrl) || "",
      custom: { coverUrl: "", coverOverlay: false, slides: [], coffeeHeadline: "想約喝杯咖啡認識我？", coffeeNote: "" }
    };
  }

  // ── 編輯表單：Prompt 生成器、三款預覽、自訂多圖管理 ──
  function renderPromptsUI() {
    if (!PROMPTS) return;
    const no = normMemberNo($("fMemberNo").value);
    const rm = findRosterMember(no);
    const chain = LIB.chains[$("fChainCode").value] || LIB.chains.E;
    const res = PROMPTS.buildAll({
      memberNo: no,
      name: (rm && rm.name) || (state.profile && state.profile.name) || "",
      company: $("fCompany").value,
      profession: $("fProfession").value,
      slogan: $("fSlogan").value,
      specialty: $("fSpecialty").value,
      chainCode: $("fChainCode").value,
      chainName: chain.fullName,
      chain: chain
    }, state.promptSourceMode, state.promptStyleChoice);
    const items = res.items;
    const st = res.style;
    const styleSel = $("fPromptStyle");
    if (styleSel) {
      if (!styleSel.options.length) {
        styleSel.append(new Option("自動配對（" + st.autoName + "）", "auto"));
        PROMPTS.STYLES.forEach((s) => styleSel.append(new Option(s.name + "｜" + s.desc.slice(0, 14) + "…", s.id)));
      } else {
        styleSel.options[0].textContent = "自動配對（" + st.autoName + "）";
      }
      styleSel.value = state.promptStyleChoice;
    }
    const srcWrap = $("promptSrcSwitch");
    if (srcWrap) {
      srcWrap.querySelectorAll(".ps-btn").forEach((b) => {
        b.setAttribute("aria-pressed", String(b.dataset.src === state.promptSourceMode));
      });
    }
    const guide = $("bizcardGuide");
    if (guide) guide.hidden = state.promptSourceMode !== "bizcard";
    const tabs = $("promptTabs");
    tabs.replaceChildren();
    let active = items[0];
    items.forEach((it) => {
      if (it.key === state.activePromptKey) active = it;
      const b = el("button", "pt-btn", it.label);
      b.type = "button";
      b.setAttribute("aria-pressed", String(it.key === state.activePromptKey));
      b.onclick = () => { state.activePromptKey = it.key; renderPromptsUI(); };
      tabs.append(b);
    });
    $("promptTip").textContent = active.tip;
    $("promptBox").value = active.text;
  }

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
    const slogan = $("fSlogan").value.trim() || "一句話主張預覽";
    const photo = state.draftPhoto || "";

    box.className = "live-preview lp-" + code;
    box.replaceChildren();
    const head = el("div", photo ? "lp-head has-photo" : "lp-head");
    const scene = el("div", "lp-scene");
    if (photo && code !== "C") { const img = el("img", "lp-photo"); img.src = photo; img.alt = name; scene.append(img); }
    const tw = el("div", "lp-title-wrap");
    tw.append(el("div", "lp-name", name), el("div", "lp-comp", comp));
    head.append(scene, tw);
    if (photo && code === "C") { const img = el("img", "lp-photo"); img.src = photo; img.alt = name; head.append(img); }
    const body = el("div", "lp-body");
    body.append(el("div", "lp-prof", "專業別：" + prof), el("div", "lp-quote", slogan.replace(/\r?\n/g, " ")));
    const foot = el("div", "lp-foot");
    foot.append(el("span", "lp-tag", theme.name), el("span", "lp-bar", "分享名片"));
    box.append(head, body, foot);
  }

  function renderCustomCoverPreview() {
    const img = $("customCoverPreview");
    const has = Boolean(state.draftCover);
    img.hidden = !has;
    $("btnClearCover").hidden = !has;
    if (has) img.src = state.draftCover;
    else img.removeAttribute("src");
  }

  function renderCustomEndCoverPreview() {
    const img = $("customEndCoverPreview");
    if (!img) return;
    const has = Boolean(state.draftEndCover);
    img.hidden = !has;
    $("btnClearEndCover").hidden = !has;
    if (has) img.src = state.draftEndCover;
    else img.removeAttribute("src");
  }

  function renderCustomSlidesList() {
    const box = $("customSlidesList");
    box.replaceChildren();
    if (!state.draftSlides.length) {
      box.append(el("p", "prompt-tip", "可略過，未上傳時僅顯示封面與末頁。"));
      return;
    }
    state.draftSlides.forEach((src, idx) => {
      const row = el("div", "slide-row");
      const img = el("img", "slide-mini");
      img.src = src;
      img.alt = "第 " + (idx + 2) + " 張";
      const meta = el("div", "slide-meta", "第 " + (idx + 2) + " 張圖卡");
      meta.append(el("small", null, src.startsWith("https://") ? "已存分會雲端" : "待儲存時上傳雲端"));
      const ops = el("div", "slide-ops");
      const up = el("button", "mini-op", "↑");
      up.type = "button";
      up.disabled = idx === 0;
      up.onclick = () => {
        const tmp = state.draftSlides[idx - 1];
        state.draftSlides[idx - 1] = state.draftSlides[idx];
        state.draftSlides[idx] = tmp;
        renderCustomSlidesList();
      };
      const dn = el("button", "mini-op", "↓");
      dn.type = "button";
      dn.disabled = idx === state.draftSlides.length - 1;
      dn.onclick = () => {
        const tmp = state.draftSlides[idx + 1];
        state.draftSlides[idx + 1] = state.draftSlides[idx];
        state.draftSlides[idx] = tmp;
        renderCustomSlidesList();
      };
      const rm = el("button", "mini-op", "✕");
      rm.type = "button";
      rm.onclick = () => { state.draftSlides.splice(idx, 1); renderCustomSlidesList(); };
      ops.append(up, dn, rm);
      row.append(img, meta, ops);
      box.append(row);
    });
  }

  function setDraftMode(mode) {
    state.draftMode = mode === "custom" ? "custom" : "template";
    $("modeSwitch").querySelectorAll(".ms-btn").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.mode === state.draftMode));
    });
    const isTpl = state.draftMode === "template";
    ["fCompany", "fProfession", "fSlogan", "fSpecialty"].forEach((fid) => {
      const inp = $(fid);
      if (inp) inp.required = isTpl;
    });
    $("customSection").hidden = isTpl;
    $("templateSection").hidden = !isTpl;
    if (!isTpl) renderPromptsUI();
    else renderLivePreview();
  }

  function setThemeButtons(code) {
    state.draftTheme = LIB.themes[code] ? code : "A";
    $("themePicker").querySelectorAll(".theme-opt").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.theme === state.draftTheme));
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

  function openEditModal(initialProfile, lockMemberSelect, forceMode) {
    const p = initialProfile || state.profile || buildDefaultFromRoster("007");
    const custom = p.custom || {};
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
    $("fBookingUrl").value = p.bookingUrl || "";
    $("fCoffeeNote").value = custom.coffeeNote || "";

    state.draftPhoto = p.photo || "";
    state.draftCover = custom.coverUrl || "";
    state.draftEndCover = custom.endCoverUrl || "";
    state.draftSlides = Array.isArray(custom.slides) ? custom.slides.slice() : [];
    setThemeButtons(p.theme || "A");
    refreshPhotoPreview();
    renderCustomCoverPreview();
    renderCustomEndCoverPreview();
    renderCustomSlidesList();
    setDraftMode(forceMode || p.mode || "template");
    editDialog.showModal();
  }

  // 事件綁定
  $("modeSwitch").querySelectorAll(".ms-btn").forEach((b) => {
    b.addEventListener("click", () => setDraftMode(b.dataset.mode));
  });

  $("promptSrcSwitch").querySelectorAll(".ps-btn").forEach((b) => {
    b.addEventListener("click", () => {
      state.promptSourceMode = b.dataset.src === "bizcard" ? "bizcard" : "form";
      renderPromptsUI();
    });
  });

  $("fPromptStyle").addEventListener("change", () => {
    state.promptStyleChoice = $("fPromptStyle").value || "auto";
    renderPromptsUI();
  });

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
    renderPromptsUI();
  });

  ["fCompany", "fProfession", "fSlogan", "fSpecialty", "fChainCode"].forEach((fid) => {
    $(fid).addEventListener("input", () => { renderLivePreview(); renderPromptsUI(); });
    $(fid).addEventListener("change", () => { renderLivePreview(); renderPromptsUI(); });
  });

  let copyBtnTimer = 0;
  $("btnCopyPrompt").onclick = async () => {
    const box = $("promptBox");
    const btn = $("btnCopyPrompt");
    const txt = box.value;
    const ok = await copyTextReliable(txt, box);
    if (ok) {
      btn.classList.add("copied");
      btn.textContent = "✓ 已複製";
      clearTimeout(copyBtnTimer);
      copyBtnTimer = setTimeout(() => {
        btn.classList.remove("copied");
        btn.textContent = "複製指令";
      }, 2600);
      tell("✓ 已複製，貼給 AI 生完圖再回來上傳。");
    } else {
      box.focus();
      box.select();
      box.setSelectionRange(0, txt.length);
      tell("已全選文字，請長按按「複製」。");
    }
  };

  $("themePicker").querySelectorAll(".theme-opt").forEach((btn) => {
    btn.addEventListener("click", () => setThemeButtons(btn.dataset.theme));
  });

  $("quickThemes").querySelectorAll(".qt-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!state.profile || state.profile.mode === "custom") return;
      const nextTheme = btn.dataset.theme;
      if (!LIB.themes[nextTheme] || state.profile.theme === nextTheme) return;
      const updated = Object.assign({}, state.profile, { theme: nextTheme });
      renderDeck(updated);
      saveLocalProfile(updated);
      tell("已切換為「" + LIB.themes[nextTheme].name + "」風格");
      if (CFG.apiUrl && state.synced) {
        try {
          await apiPost({
            action: "save",
            lineUserId: (state.lineUser && state.lineUser.userId) || "",
            lineDisplayName: (state.lineUser && state.lineUser.displayName) || "",
            card: updated
          });
        } catch (_) {}
      }
    });
  });

  // 模板模式頭像
  $("btnPickPhoto").onclick = () => $("photoInput").click();
  $("photoInput").onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      tell("正在處理頭像…");
      state.draftPhoto = await compressImage(f, "avatar");
      refreshPhotoPreview();
      tell("頭像已就緒。");
    } catch (err) { $("editErr").textContent = err.message; $("editErr").hidden = false; }
  };
  $("btnUseLinePhoto").onclick = () => {
    if (state.lineUser && state.lineUser.pictureUrl) { state.draftPhoto = state.lineUser.pictureUrl; refreshPhotoPreview(); tell("已套用 LINE 大頭貼。"); }
  };
  $("btnClearPhoto").onclick = () => { state.draftPhoto = ""; refreshPhotoPreview(); };

  // 自己設計模式：第 1 張半身照／封面
  $("btnPickCover").onclick = () => $("coverInput").click();
  $("coverInput").onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      tell("正在調整第 1 張直式封面…");
      state.draftCover = await compressImage(f, "cover");
      renderCustomCoverPreview();
      tell("第 1 張封面已就緒。");
    } catch (err) { $("editErr").textContent = err.message; $("editErr").hidden = false; }
  };
  $("btnClearCover").onclick = () => { state.draftCover = ""; renderCustomCoverPreview(); };

  // 自己設計模式：選填自訂末頁圖卡
  $("btnPickEndCover").onclick = () => $("endCoverInput").click();
  $("endCoverInput").onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      tell("正在調整末頁圖卡…");
      state.draftEndCover = await compressImage(f, "cover");
      renderCustomEndCoverPreview();
      tell("末頁圖卡已就緒。");
    } catch (err) { $("editErr").textContent = err.message; $("editErr").hidden = false; }
  };
  $("btnClearEndCover").onclick = () => { state.draftEndCover = ""; renderCustomEndCoverPreview(); };

  // 自己設計模式：第 2～N 張自由加張
  $("btnAddSlides").onclick = () => $("slidesInput").click();
  $("slidesInput").onchange = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    const room = 8 - state.draftSlides.length;
    if (room <= 0) { tell("第 2 張以後最多上傳 8 張。"); return; }
    tell("正在壓縮 " + Math.min(files.length, room) + " 張圖片…");
    for (const f of files.slice(0, room)) {
      try {
        const dataUrl = await compressImage(f, "slide");
        state.draftSlides.push(dataUrl);
      } catch (err) {
        $("editErr").textContent = err.message;
        $("editErr").hidden = false;
      }
    }
    renderCustomSlidesList();
    tell("圖片已加入，按儲存即上傳雲端。");
  };

  // 送出儲存（自己設計模式自動把待上傳圖傳上分會公開圖庫拿 https://lh3... 網址！）
  editForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errBox = $("editErr");
    errBox.hidden = true;

    const no = normMemberNo($("fMemberNo").value);
    if (!no) { errBox.textContent = "請先選擇你的分會編號與姓名。"; errBox.hidden = false; return; }
    if (state.draftMode === "custom" && !state.draftCover) {
      errBox.textContent = "自己設計模式請先上傳「第 1 張：半身照／自製封面」。";
      errBox.hidden = false;
      return;
    }

    const lineRaw = $("fLineUrl").value.trim();
    if (lineRaw && !FLEX.normalizeLineUrl(lineRaw)) {
      errBox.textContent = "加 LINE 欄位請貼完整 https://line.me/... 連結，或填入你的 LINE ID。";
      errBox.hidden = false;
      return;
    }
    const bookRaw = $("fBookingUrl").value.trim();
    if (bookRaw && !FLEX.safeHttpsUrl(bookRaw, "")) {
      errBox.textContent = "預約連結請填入完整的 https:// 網址。";
      errBox.hidden = false;
      return;
    }

    const rm = findRosterMember(no);
    const sm = LIB.seeds[no];
    const displayName = (rm && rm.name) || (sm && sm.name) || ("夥伴 " + no);

    const btnSave = $("btnSaveCard");
    btnSave.disabled = true;
    btnSave.textContent = "上傳圖片與儲存中…";

    try {
      let finalCover = state.draftCover;
      let finalEndCover = state.draftEndCover;
      const finalSlides = [];

      if (state.draftMode === "custom") {
        if (finalCover && finalCover.startsWith("data:image/")) {
          btnSave.textContent = "上傳第 1 張封面…";
          finalCover = await uploadImageToCloud(no, "cover", finalCover);
        }
        for (let i = 0; i < state.draftSlides.length; i += 1) {
          let s = state.draftSlides[i];
          if (s.startsWith("data:image/")) {
            btnSave.textContent = "上傳第 " + (i + 2) + " 張圖片…";
            s = await uploadImageToCloud(no, "slide-" + (i + 2), s);
          }
          finalSlides.push(s);
        }
        if (finalEndCover && finalEndCover.startsWith("data:image/")) {
          btnSave.textContent = "上傳末頁圖卡…";
          finalEndCover = await uploadImageToCloud(no, "end", finalEndCover);
        }
      }

      const nextProfile = {
        mode: state.draftMode,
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
        bookingUrl: bookRaw,
        theme: state.draftTheme,
        photo: state.draftPhoto,
        custom: {
          coverUrl: finalCover || "",
          coverOverlay: false,
          slides: finalSlides,
          endCoverUrl: finalEndCover || "",
          coffeeHeadline: "想約喝杯咖啡認識我？",
          coffeeNote: $("fCoffeeNote").value.trim()
        }
      };

      btnSave.textContent = "寫入分會名片總表…";
      if (CFG.apiUrl) {
        const res = await apiPost({
          action: "save",
          lineUserId: (state.lineUser && state.lineUser.userId) || "",
          lineDisplayName: (state.lineUser && state.lineUser.displayName) || "",
          card: nextProfile
        });
        if (!res || !res.ok) throw new Error((res && res.error) || "雲端儲存失敗，請稍後再試。");
        state.synced = true;
      }

      state.draftCover = finalCover;
      state.draftEndCover = finalEndCover;
      state.draftSlides = finalSlides;
      saveLocalProfile(nextProfile);
      state.isOwnerView = true;
      onboarding.hidden = true;
      $("deck").hidden = false;
      renderDeck(nextProfile);
      editDialog.close();
      tell(state.synced ? "已儲存並同步到分會電子名片後台！" : "已儲存至本機預覽。");
    } catch (err) {
      errBox.textContent = err.message || "儲存失敗";
      errBox.hidden = false;
    } finally {
      btnSave.disabled = false;
      btnSave.textContent = "儲存名片";
    }
  });

  // ── 分享名片（支援雙模式 Flex Carousel） ──
  function getShareUrl() {
    if (!state.profile || !state.profile.memberNo) return CFG.publicUrl;
    return CFG.publicUrl + "?id=" + encodeURIComponent(state.profile.memberNo);
  }

  async function copyShareUrl() {
    const url = getShareUrl();
    const ok = await copyTextReliable(url, null);
    if (ok) tell("✓ 已複製專屬名片網址！");
    else window.prompt("請手動複製你的專屬名片網址：", url);
  }

  async function shareViaLine() {
    if (!state.liffApi || !state.profile) return false;
    if (!state.liffApi.isLoggedIn()) { state.liffApi.login({ redirectUri: window.location.href }); return true; }
    if (!state.liffApi.isApiAvailable("shareTargetPicker")) return false;
    const flexMsg = FLEX.build(state.profile, CFG, LIB);
    const result = await state.liffApi.shareTargetPicker([flexMsg]);
    tell(result && result.status === "success" ? "已送出滑動電子名片給 LINE 好友！" : "已取消分享。");
    return true;
  }

  async function openShareFlow() {
    if (!state.profile) return;
    if (state.inClient && state.liffApi && state.liffApi.isLoggedIn() && state.liffApi.isApiAvailable("shareTargetPicker")) {
      try { await shareViaLine(); return; } catch (_) {}
    }
    const body = $("shareBody");
    body.replaceChildren();
    const shareUrl = getShareUrl();
    body.append(el("div", "info-box",
      state.liffApi
        ? (state.inClient ? "可直接選 LINE 好友送出滑動名片。" : "可登入 LINE 傳送卡片，或直接複製網址。")
        : "複製網址貼給好友，或在 LINE 資訊組小幫手開啟分享。"
    ));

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
        addOption("登入 LINE 並分享滑動名片", "登入後可挑選好友或群組直接送出整組卡片。", () => state.liffApi.login({ redirectUri: window.location.href }));
      } else if (state.liffApi.isApiAvailable("shareTargetPicker")) {
        addOption("用 LINE 傳送滑動名片", "挑選 LINE 好友或群組直接送出。", async () => { shareDialog.close(); await shareViaLine(); });
      }
    }
    addOption("複製專屬名片網址", shareUrl, async () => { await copyShareUrl(); shareDialog.close(); });
    if (navigator.share) {
      addOption("用手機系統分享", "交給手機內建分享選單傳到其他 App。", async () => {
        await navigator.share({ title: state.profile.name + "｜BNI 華都更電子名片", url: shareUrl });
        shareDialog.close();
      });
    }
    shareDialog.showModal();
  }

  async function initLiff() {
    if (!CFG.liffId || window.location.protocol !== "https:") return;
    try {
      if (!window.liff) {
        await new Promise((resolve, reject) => {
          const s = document.createElement("script");
          s.src = "https://static.line-scdn.net/liff/edge/versions/2.32.1/sdk.js";
          const t = setTimeout(() => reject(new Error("timeout")), 8000);
          s.onload = () => { clearTimeout(t); resolve(); };
          s.onerror = () => { clearTimeout(t); reject(new Error("error")); };
          document.head.append(s);
        });
      }
      await window.liff.init({ liffId: CFG.liffId });
      state.liffApi = window.liff;
      state.inClient = window.liff.isInClient();
      if (window.liff.isLoggedIn()) {
        try {
          const p = await window.liff.getProfile();
          state.lineUser = { userId: p.userId || "", displayName: p.displayName || "", pictureUrl: p.pictureUrl || "" };
        } catch (_) {}
      }
    } catch (_) { state.liffApi = null; }
  }

  function hideBootLoader() {
    const loader = $("bootLoader");
    if (loader) loader.hidden = true;
  }

  function profileFingerprint(p) {
    try { return JSON.stringify(p || null); } catch (_) { return ""; }
  }

  document.querySelectorAll("[data-close]").forEach((btn) => btn.addEventListener("click", () => btn.closest("dialog").close()));
  $("btnCopyLink").onclick = copyShareUrl;
  $("btnEditCard").onclick = () => openEditModal(state.profile, Boolean(state.synced && state.lineUser));
  $("btnOwnerEditBottom").onclick = () => openEditModal(state.profile, Boolean(state.synced && state.lineUser));

  function startClaim(mode) {
    const no = normMemberNo($("onbMemberSelect").value);
    if (!no) { tell("請先在上方選擇你的分會編號與姓名。"); return; }
    const draft = loadLocalProfile(no) || buildDefaultFromRoster(no);
    openEditModal(draft, false, mode);
  }
  $("btnClaimCustom").onclick = () => startClaim("custom");
  $("btnClaimTemplate").onclick = () => startClaim("template");

  async function previewDemoCard(no, labelText) {
    hideBootLoader();
    onboarding.hidden = true;
    $("deck").hidden = false;
    state.isOwnerView = true;
    const localOrSeed = loadLocalProfile(no) || (LIB.seeds[no] ? Object.assign({ mode: "template" }, LIB.seeds[no]) : null);
    if (localOrSeed) renderDeck(localOrSeed);
    tell("目前顯示 " + labelText + "，點右上角「編輯名片」可建立自己的。");
    if (CFG.apiUrl) {
      try {
        const res = await apiGet({ id: no });
        if (res && res.ok && res.card && profileFingerprint(res.card) !== profileFingerprint(state.profile)) {
          cacheCard(res.card);
          renderDeck(res.card);
        }
      } catch (_) {}
    }
  }

  $("btnPreviewDemo003").onclick = () => previewDemoCard("003", "003 劉羿岑（預設模板示範）");
  $("btnPreviewDemo007").onclick = () => previewDemoCard("007", "007 張瓊安（自己設計示範）");

  async function boot() {
    const qs = new URLSearchParams(window.location.search);
    const idParam = normMemberNo(qs.get("id"));
    state.viewId = idParam;

    // 中央名冊完全背景載入，不擋首屏
    loadRoster();
    const liffPromise = initLiff();

    if (idParam) {
      // 1) 有本機快取或內建種子 → 0ms 秒開顯示
      const instantCard = loadLocalProfile(idParam) || (LIB.seeds[idParam] ? Object.assign({ mode: "template" }, LIB.seeds[idParam]) : null);
      if (instantCard) {
        if (localStorage.getItem(LOCAL_OWNER_KEY) === idParam) state.isOwnerView = true;
        hideBootLoader();
        onboarding.hidden = true;
        $("deck").hidden = false;
        renderDeck(instantCard);
      }

      // 2) 立刻發起雲端查詢（不等 LIFF 初始化）
      const cloudPromise = CFG.apiUrl ? apiGet({ id: idParam }).catch(() => null) : Promise.resolve(null);
      const [cloudRes] = await Promise.all([cloudPromise, liffPromise]);

      let finalCard = null;
      if (cloudRes && cloudRes.ok && cloudRes.card) {
        finalCard = cloudRes.card;
        state.synced = true;
        cacheCard(finalCard);
      }
      if (!finalCard && !instantCard) {
        finalCard = buildDefaultFromRoster(idParam);
      }
      if (!finalCard && !instantCard) {
        finalCard = Object.assign({ mode: "template" }, LIB.seeds["003"]);
        tell("找不到編號 " + idParam + " 的名片，先顯示示範版。");
      }

      // 若在 LINE 內且已登入，背景確認本人權限
      if (CFG.apiUrl && state.lineUser && state.lineUser.userId && finalCard) {
        apiGet({ id: idParam, viewerUid: state.lineUser.userId }).then((r) => {
          if (r && r.ok && r.ownerMatch) {
            state.isOwnerView = true;
            saveLocalProfile(finalCard);
            updateOwnerChrome();
          }
        }).catch(() => {});
      }

      hideBootLoader();
      onboarding.hidden = true;
      $("deck").hidden = false;
      if (finalCard && (!instantCard || profileFingerprint(finalCard) !== profileFingerprint(state.profile))) {
        if (!state.isOwnerView && localStorage.getItem(LOCAL_OWNER_KEY) === idParam) state.isOwnerView = true;
        renderDeck(finalCard);
      } else {
        updateOwnerChrome();
      }
      return;
    }

    // 無 ?id（從圖文選單或直接開 /card/）：先檢查本機快取，有就秒出名片！
    const savedOwner = normMemberNo(localStorage.getItem(LOCAL_OWNER_KEY));
    const localCard = savedOwner ? loadLocalProfile(savedOwner) : null;
    if (localCard) {
      state.isOwnerView = true;
      hideBootLoader();
      onboarding.hidden = true;
      $("deck").hidden = false;
      renderDeck(localCard);
    }

    // 背景同步 LIFF 與分會雲端資料
    await liffPromise;
    if (CFG.apiUrl && state.lineUser && state.lineUser.userId) {
      try {
        const res = await apiGet({ lineUserId: state.lineUser.userId });
        if (res && res.ok && res.card) {
          state.synced = true;
          state.isOwnerView = true;
          saveLocalProfile(res.card);
          hideBootLoader();
          onboarding.hidden = true;
          $("deck").hidden = false;
          if (!localCard || profileFingerprint(res.card) !== profileFingerprint(state.profile)) {
            renderDeck(res.card);
          } else {
            updateOwnerChrome();
          }
          return;
        }
      } catch (_) {}
    }

    if (localCard) return;

    hideBootLoader();
    $("deck").hidden = true;
    onboarding.hidden = false;
  }

  boot();
})();
