"use strict";
(() => {
  const settings = window.HUA_CARD_CONFIG;
  const localSite = window.location.protocol === "file:" ||
    ["127.0.0.1", "localhost", "[::1]"].includes(window.location.hostname);
  // 在本機打開正式檔案也不會上傳至分會後台。測試版只接受同站模擬服務。
  const offline = localSite && !/^\/(?!\/)/.test(settings.apiUrl || "");
  const CFG = offline ? { ...settings, apiUrl: "", liffId: "" } : settings;
  const LIB = window.HUA_CARD_DATA;
  const FLEX = window.HuaCardFlex;
  const PROMPTS = window.HuaCardPrompts;
  const LOCAL_PREFIX = "hua.ecard.v2:";
  const LOCAL_OWNER_KEY = "hua.ecard.v2:ownerNo";
  const OWNER_RECORD = LOCAL_PREFIX + "savedByOwner";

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
    demo: false,
    previewTheme: "",
    viewRevision: 0,
    themeBusy: false,
    readyToShare: false,
    rosterReady: false,
    rosterTask: null,
    edit: null,
    isOwnerView: false,
    synced: false,
    liffApi: null,
    inClient: false,
    lineUser: null,
    lineExpired: false,
    draftMode: "template", // "custom" | "template"
    draftTheme: "A",
    draftChains: [],
    draftPhoto: "",
    draftCover: "",
    draftEndCover: "",
    draftSlides: [],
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
    const digits = String(raw ?? "").trim();
    return /^\d+$/.test(digits) ? digits.padStart(3, "0") : "";
  }

  // 只在公開讀取和分享時使用別名，註冊及會員身分仍只接受原本的編號。
  const AMA_ID = "003-1";
  function publicCardId(raw) {
    return raw === AMA_ID ? AMA_ID : normMemberNo(raw);
  }

  function isSafeImgSrc(raw) {
    return typeof raw === "string" &&
      (/^data:image\/(jpeg|png|webp);base64,/i.test(raw) || Boolean(FLEX.safeHttpsUrl(raw, "")));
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
  function customImage(src, alt, priority = false) {
    const media = el("div", "custom-media-wrap");
    const image = el("img", "custom-media-img");
    image.alt = alt;
    image.decoding = "async";
    if (priority) image.fetchPriority = "high";
    const unavailableImage = () => {
      media.replaceChildren(el("p", "image-error", alt + "暫時無法顯示，請重新讀取或向分享者確認。"));
    };
    if (isSafeImgSrc(src)) {
      image.onerror = unavailableImage;
      image.src = src;
      media.append(image);
    } else unavailableImage();
    return media;
  }

  function renderCustomDeck(profile) {
    const custom = profile.custom || {};
    applyTheme("A", true);
    const cases = profile.memberNo === AMA_ID ? [
      ["台南大橋國中風雨球場", "daqiao-junior-high-school"],
      ["看馬場怎麼選吊扇", "hanover-riding-club"],
      ["看賣場的客製細節", "costco-kaohsiung"],
      ["看新烏日站的規劃", "xinwuri-station"]
    ] : null;
    function caseLinks(index, fallback) {
      if (!cases?.[index] || total !== cases.length) return fallback;
      const [label, anchor] = cases[index];
      const link = el("a", "action site", label);
      link.href = "https://www.amafans.com/cases#" + anchor;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      return [link];
    }
    document.title = (profile.name || "夥伴") + (cases ? "｜有風的地方・Ama Fans 國際精工" : "｜華都更電子名片");
    rail.setAttribute("aria-label", (profile.name || "夥伴") + "的電子名片，左右滑動切換");

    const slides = Array.isArray(custom.slides) ? Array.from(custom.slides) : [];
    const total = 2 + slides.length; // 第 1 張封面 + N 張自訂圖 + 最後 1 張喝咖啡
    state.totalCards = total;

    const nodes = [];

    // 第 1 張：半身照／自製封面（不疊字，保留純淨畫面）
    const coverCard = el("article", "card");
    coverCard.setAttribute("aria-label", "個人封面名片");
    const media1 = customImage(custom.coverUrl, (profile.name || "夥伴") + "封面照", true);
    coverCard.append(media1, buildFooter(0, total, profile, false, caseLinks(0)));
    nodes.push(coverCard);

    // 第 2～N 張：夥伴自己上傳的圖卡
    slides.forEach((src, i) => {
      const card = el("article", "card");
      card.setAttribute("aria-label", "第 " + (i + 2) + " 張自訂圖卡");
      const media = customImage(src, "第 " + (i + 2) + " 張介紹圖");
      card.append(media, buildFooter(i + 1, total, profile, false, caseLinks(i + 1)));
      nodes.push(card);
    });

    // 最後一張：若有上傳自己的末頁圖卡，直接滿版顯示該圖卡並於頁碼下方接上按鈕；未上傳則顯示系統預設喝咖啡卡
    const endCard = el("article", "card");
    endCard.setAttribute("aria-label", "預約與聯絡");
    const endCoverSrc = custom.endCoverUrl || "";
    const bookingHref = FLEX.safeHttpsUrl(profile.bookingUrl, "");
    const lineHref = FLEX.normalizeLineUrl(profile.lineUrl);
    const telHref = FLEX.safeTelUrl(profile.phone);

    if (endCoverSrc) {
      const mediaEnd = customImage(endCoverSrc, (profile.name || "夥伴") + "末頁邀請卡");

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
      endCard.append(mediaEnd, buildFooter(total - 1, total, profile, true, caseLinks(total - 1, extraBtns)));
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
    const scene = el("div", "scene scene-" + cardIndex);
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

  // 場景跟著卡片用途走，複選或改變順序都不影響分會與例會用圖。
  function illustratedScene(theme, cardIndex, src, pageIndex) {
    const scene = buildScene(theme, cardIndex);
    scene.setAttribute("aria-hidden", "true");
    if (!src) return scene;
    const img = el("img", cardIndex === 1 ? "chain-art" : "closing-art");
    img.alt = "";
    img.decoding = "async";
    if (pageIndex === state.currentCard) img.fetchPriority = "high";
    // A、B 保留同一幅圖的原始圖集做備援。C 若獨立圖檔失效，保留同款紅底建築。
    const fallback = theme.code === "C" && cardIndex >= 2
      ? 'url("' + theme.scenes[0] + '")' : scene.style.backgroundImage;
    // 前兩款的圖集會隨封面載入，獨立圖尚未解碼時也能顯示同一個場景。
    if (cardIndex === 1 || theme.code === "C") scene.style.backgroundImage = "none";
    img.addEventListener("error", () => {
      img.hidden = true;
      scene.style.backgroundImage = fallback;
    }, {once:true});
    img.src = src;
    scene.append(img);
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

  // 表單與名片使用同一個姓名字串，避免英文姓氏在窄螢幕單獨換行。
  function nameHeading(tag, className, name) {
    const match = /^([\u3400-\u9fff]{2,5})([A-Za-z]+(?: [A-Za-z]+)+)$/.exec(name);
    if (!match || name !== CFG.cardDirector?.name) return el(tag, className, name);
    const heading = el(tag, className, match[1]);
    heading.append(el("span", "english-name", match[2]));
    return heading;
  }

  function renderTemplateDeck(profile) {
    const theme = LIB.themes[profile.theme] || LIB.themes.A;
    const codes = FLEX.chainCodes(profile, LIB);
    const total = 3 + codes.length;
    applyTheme(theme.code, false);
    state.totalCards = total;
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
    person.append(nameHeading("h1", null, profile.name || "華都更夥伴"));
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
    c1.append(h1, body1, buildFooter(0, total, profile, false));

    const chainCards = codes.map((code, i) => {
      const chain = LIB.chains[code];
      const c2 = el("article", "card");
      c2.dataset.chain = code;
      c2.setAttribute("aria-label", "我的產業鏈・" + chain.fullName);
      const h2 = el("header");
      h2.append(illustratedScene(theme, 1, theme.chainScenes?.[code], i + 1));
      const hd2 = el("div", "heading");
      const title2 = el("h2");
      title2.append(el("small", null, "我的產業鏈"), document.createTextNode(chain.nameLine1), el("br", "split"), document.createTextNode(chain.nameLine2));
      hd2.append(title2);
      h2.append(hd2);
      const body2 = el("div", "content");
      const lead = el("p", "chain-lead");
      const splitAt = chain.lead.indexOf("，") + 1;
      if (splitAt) {
        lead.append(document.createTextNode(chain.lead.slice(0, splitAt)), el("span", null, chain.lead.slice(splitAt)));
      } else lead.textContent = chain.lead;
      body2.append(lead);
      const ol2 = el("ol", "chain");
      chain.steps.forEach(([w, d]) => {
        const li = el("li");
        li.append(el("b", null, w), document.createTextNode("：" + d));
        ol2.append(li);
      });
      body2.append(ol2, el("p", null, chain.tail), el("p", "callout", "找我處理：" + (profile.specialty || profile.profession || "歡迎聊聊合作")));
      c2.append(h2, body2, buildFooter(i + 1, total, profile, false));
      return c2;
    });

    const c3 = el("article", "card");
    c3.setAttribute("aria-label", "華都更");
    const h3 = el("header");
    h3.append(illustratedScene(theme, 2, theme.scenes?.[2], total - 2));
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
    c3.append(h3, body3, buildFooter(total - 2, total, profile, false));

    const c4 = el("article", "card");
    c4.setAttribute("aria-label", "邀請例會");
    const h4 = el("header");
    h4.append(illustratedScene(theme, 3, theme.scenes?.[3], total - 1));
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
    c4.append(h4, body4, buildFooter(total - 1, total, profile, true));

    rail.replaceChildren(c1, ...chainCards, c3, c4);
    renderDots(total);
    go(Math.min(state.currentCard, total - 1));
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

  // 依可見高度量整組卡片。先合併聯絡列，再縮留白及場景圖，保留文字自然換行。
  let fitFrame = 0;
  function fitDeck() {
    if (!state.profile || $("deck").hidden || editDialog.open || shareDialog.open || demoChains.open) return;
    const viewport = window.visualViewport;
    if (viewport?.scale > 1.02) return;
    const root = document.documentElement;
    root.classList.remove("single-row", "snug", "shortest");
    root.style.removeProperty("--trim");
    const media = rail.querySelectorAll(".custom-media-wrap");
    media.forEach(node => node.style.removeProperty("max-height"));
    if (desktop.matches) return;
    const height = Math.min(window.innerHeight, viewport?.height || window.innerHeight);
    const space = height - (rail.getBoundingClientRect().top + window.scrollY)
      - (cardMain.offsetHeight - rail.offsetHeight) - parseFloat(getComputedStyle(document.body).paddingBottom) - 3;
    const over = () => Math.ceil(rail.getBoundingClientRect().height - space);
    if (over() > 0) root.classList.add("single-row");
    if (over() > 12) root.classList.add("snug");
    if (over() > 45) root.classList.add("shortest");
    if (media.length) {
      const limits = Array.from(media, node => Math.max(236, Math.floor(space - node.nextElementSibling.offsetHeight)));
      media.forEach((node, i) => { node.style.maxHeight = limits[i] + "px"; });
    } else if (over() > 0) {
      root.style.setProperty("--trim", over() + "px");
    }
  }

  function scheduleFit() {
    if (fitFrame || !window.requestAnimationFrame) return;
    fitFrame = window.requestAnimationFrame(() => {
      fitFrame = 0;
      fitDeck();
    });
  }
  window.addEventListener?.("resize", scheduleFit, {passive:true});
  window.addEventListener?.("pageshow", scheduleFit);
  window.visualViewport?.addEventListener("resize", scheduleFit, {passive:true});
  document.fonts?.ready.then(scheduleFit);
  editDialog.addEventListener("close", scheduleFit);
  shareDialog.addEventListener("close", scheduleFit);

  function updateOwnerChrome() {
    scheduleFit();
    const showTopBar = (state.isOwnerView || state.demo) && Boolean(state.profile);
    ownerBar.hidden = !showTopBar;
    $("btnOwnerEditBottom").hidden = !state.isOwnerView || !showTopBar;
    $("btnExitDemo").hidden = !state.demo && !(offline && state.isOwnerView);
    $("btnEditCard").hidden = !state.isOwnerView;
    $("btnDemoChains").hidden = !state.demo || state.profile?.mode === "custom";
    $("btnEditCard").disabled = $("btnOwnerEditBottom").disabled = state.themeBusy;
    $("btnCopyLink").hidden = !state.readyToShare || (state.demo && state.profile.mode !== "custom");
    $("btnCopyLink").disabled = state.themeBusy;
    if (showTopBar) {
      $("ownerLabel").textContent = "NO." + (state.profile.memberNo || "---") + " " + (state.profile.name || "");
      $("syncBadge").textContent = state.demo ? "範例預覽"
        : state.themeBusy ? "儲存中…"
        : state.synced && state.profile.mode !== "custom" && FLEX.chainCodes(state.profile, LIB).length > 1 ? "複選隨連結分享"
        : state.synced ? "已同步分會後台"
        : CFG.apiUrl ? "尚未同步" : "本機預覽";
      const isTemplate = state.profile.mode !== "custom";
      $("quickThemes").hidden = !isTemplate;
      if (isTemplate) {
        const curTheme = state.profile.theme || "A";
        $("quickThemes").querySelectorAll(".qt-btn").forEach((b) => {
          b.disabled = state.themeBusy;
          b.setAttribute("aria-pressed", String(b.dataset.theme === curTheme));
        });
      }
    }
  }

  // ── 瀏覽器端圖片縮圖壓縮（正方形頭像 400×400，自訂直式圖卡 720×1080 清晰 JPEG） ──
  async function compressImage(file, mode) {
    if (file.type && !/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      throw new Error("請選擇 JPG、PNG 或 WebP 圖片。");
    }
    const img = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reader.onabort = () => reject(new Error("無法讀取圖片，請重選。"));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error("圖片格式不支援，請選 JPG、PNG 或 WebP。"));
        image.onload = () => resolve(image);
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
    const avatar = mode === "avatar";
    const canvas = document.createElement("canvas");
    const w = canvas.width = avatar ? 400 : 720;
    const h = canvas.height = avatar ? 400 : 1080;
    const ctx = canvas.getContext("2d");
    if (!ctx || !img.width || !img.height) throw new Error("無法處理圖片，請改選較小的檔案。");
    try {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      if (avatar) {
        const side = Math.min(img.width, img.height);
        ctx.drawImage(img, Math.floor((img.width - side) / 2), Math.floor((img.height - side) / 4), side, side, 0, 0, w, h);
      } else {
        // 自製圖卡可能已含文字。以等比留白轉成 2:3，整張保留，不裁掉上下邊。
        const scale = Math.min(w / img.width, h / img.height);
        const dw = img.width * scale, dh = img.height * scale;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      }
      let q = 0.82;
      let data = canvas.toDataURL("image/jpeg", q);
      const limit = avatar ? 42000 : 260000;
      while (data.length > limit && q > (avatar ? 0.35 : 0.45)) {
        q -= avatar ? 0.10 : 0.08;
        data = canvas.toDataURL("image/jpeg", q);
      }
      return data;
    } catch (_) { throw new Error("圖片處理失敗，請改選較小的圖片。"); }
  }

  // ── API 呼叫 ──
  function bounded(promise, ms, message, controller) {
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error(message));
        controller?.abort();
      }, ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
  }

  async function requestJson(url, options) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const submit = options.method === "POST";
    const request = fetch(url, {...options, credentials:"omit", signal:controller?.signal}).then(res => {
      if (!res.ok) throw new Error("名片後台暫時無法使用，請稍後再試。");
      return res.json();
    });
    return bounded(request, submit ? 30000 : 12000,
      submit ? "等待逾時，尚未確認是否已儲存。請先確認分會後台再重試。" : "暫時無法讀取名片。", controller);
  }

  async function apiGet(params) {
    if (!CFG.apiUrl) return null;
    return requestJson(CFG.apiUrl + "?" + new URLSearchParams(params), {method:"GET", cache:"no-store"});
  }

  async function apiPost(payload) {
    if (!CFG.apiUrl) return null;
    return requestJson(CFG.apiUrl, {
      method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify(payload)
    });
  }

  async function saveToCloud(profile) {
    const result = await apiPost({
      action:"save", lineUserId:state.lineUser?.userId || "",
      lineDisplayName:state.lineUser?.displayName || "", card:profile
    });
    if (result?.ok !== true) throw new Error(typeof result?.error === "string" ? result.error : "後台未確認儲存，請稍後再試。");
    const no = normMemberNo(profile.memberNo);
    if ((result.card && !matchesMember(result.card, no)) ||
        (result.memberNo != null && normMemberNo(result.memberNo) !== no)) {
      throw new Error("後台回傳的編號不符，請先確認名片再重試。");
    }
  }

  async function uploadImageToCloud(memberNo, slotName, dataUrl) {
    if (!CFG.apiUrl) return dataUrl;
    const no = normMemberNo(memberNo);
    if (!no) throw new Error("請先確認名片編號再上傳圖片。");
    const res = await apiPost({
      action: "uploadImage",
      memberNo: no,
      slot: slotName,
      dataUrl: dataUrl
    });
    if (res?.ok !== true || !FLEX.safeHttpsUrl(res.url, "")) {
      throw new Error((res && res.error) || "圖片上傳至分會雲端失敗，請稍後再試。");
    }
    return FLEX.safeHttpsUrl(res.url, "");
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

  // 中央名冊的正式編號是 001–999。另列名片專用的董顧，不寫入共用名冊或快取。
  function cardRoster(members) {
    const director = CFG.cardDirector;
    if (!director || offline || !members.length) return members;
    const names = [director.name, ...(director.aliases || [])];
    const duplicate = members.some(m => m && (
      normMemberNo(m.memberNo) === director.memberNo ||
      names.includes(m.name) ||
      (Array.isArray(m.aliases) && m.aliases.some(alias => names.includes(alias)))
    ));
    return duplicate ? members : [director, ...members];
  }

  // 直接讀中央名冊，不看 24 小時快取。成功才更新畫面與快取。
  async function refreshRoster() {
    if (offline || typeof window.HuaMembers?.load !== "function") return false;
    try {
      const res = await bounded(window.HuaMembers.load(), 15000, "名冊讀取逾時。");
      if (!res?.ok || !Array.isArray(res.snapshot?.members) || !res.snapshot.members.length) return false;
      state.roster = cardRoster(res.snapshot.members);
      state.rosterReady = true;
      saveCachedRoster(res.snapshot.members);
      populateMemberSelects();
      return true;
    } catch (_) { return false; }
  }

  async function loadRoster() {
    const cached = offline ? null : loadCachedRoster();
    if (cached) {
      state.roster = cardRoster(cached.members);
      state.rosterReady = true;
      populateMemberSelects();
      if (Date.now() - (cached.ts || 0) < ROSTER_CACHE_TTL) return;
    }
    if (!cached) {
      $("rosterHint").textContent = "正在讀取名冊，可以先看下方範例。";
      $("rosterHint").hidden = false;
    }
    if (await refreshRoster()) {
      $("rosterHint").hidden = true;
      return;
    }
    if (offline) {
      state.roster = [
        {memberNo:"901",name:"測試甲",profession:"測試規劃",chains:["E"]},
        {memberNo:"902",name:"測試乙",profession:"測試設計",chains:["A"]}
      ];
      state.rosterReady = true;
    }
    populateMemberSelects();
    $("rosterHint").textContent = offline ? "本機預覽，資料只存這台裝置，不會上傳或傳送名片。"
      : cached ? "目前使用上次的名冊。請核對姓名與編號後再儲存。"
      : "暫時讀不到名冊，請稍後重新整理。下方範例仍可瀏覽。";
    $("rosterHint").hidden = false;
  }

  function findRosterMember(no) {
    const n = normMemberNo(no);
    return state.roster.find((m) => normMemberNo(m.memberNo) === n) || null;
  }

  function populateMemberSelects() {
    const list = state.roster.filter(m => m && normMemberNo(m.memberNo) && m.name)
      .sort((a, b) => normMemberNo(a.memberNo).localeCompare(normMemberNo(b.memberNo)));
    [$("onbMemberSelect"), $("fMemberNo")].forEach((sel) => {
      if (!sel) return;
      const prev = normMemberNo(sel.value);
      const previous = sel.selectedOptions?.[0]?.dataset;
      sel.replaceChildren();
      const first = el("option", null, "請選擇分會編號與姓名");
      first.value = "";
      sel.append(first);
      list.forEach((m) => {
        const opt = document.createElement("option");
        opt.value = normMemberNo(m.memberNo);
        opt.dataset.memberName = m.name;
        opt.dataset.memberId = m.memberId || "";
        const label = m === CFG.cardDirector
          ? m.name + "・" + m.role
          : m.name + (m.profession ? "（" + m.profession + "）" : "");
        opt.textContent = "NO." + opt.value + " " + label;
        sel.append(opt);
      });
      const match = list.find(m => normMemberNo(m.memberNo) === prev);
      if (prev && match && (!previous?.memberName || previous.memberName === match.name) &&
          (!previous?.memberId || previous.memberId === match.memberId)) {
        sel.value = prev;
      } else if (prev && sel === $("fMemberNo") && editDialog.open && !state.edit?.saving) {
        // 名冊變動時不把原來的資料移給新的人，也不代替使用者選擇第一筆。
        sel.value = "";
        setEditError("名冊已更新，請關閉編輯並重新確認分會編號與姓名。");
      }
    });
    $("onbMemberSelect").disabled = !list.length;
  }

  function readLocal(key) {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  }

  function readRecord(key) {
    try { return JSON.parse(readLocal(key) || "null"); } catch (_) { return null; }
  }

  function matchesMember(card, no) {
    return !!(no && card && publicCardId(card.memberNo) === no);
  }

  function savedOwner() {
    const saved = readRecord(OWNER_RECORD);
    if (saved?.card && normMemberNo(saved.card.memberNo)) return saved;
    // 舊版在範例換色時也寫入本人編號，故 003、007 的舊快取不能自動認領。
    const no = normMemberNo(readLocal(LOCAL_OWNER_KEY));
    if (!no || no === "003" || no === "007") return null;
    const card = readRecord(LOCAL_PREFIX + no);
    return matchesMember(card, no) ? {card, synced:false} : null;
  }

  function cachedPublicCard(no) {
    const p = readRecord(LOCAL_PREFIX + "public:" + no);
    return matchesMember(p, no) ? p : null;
  }

  function cacheCard(p) {
    if (!p || !p.memberNo) return;
    try { localStorage.setItem(LOCAL_PREFIX + "public:" + publicCardId(p.memberNo), JSON.stringify(p)); }
    catch (_) {}
  }

  function saveLocalProfile(p, synced = state.synced) {
    if (!p || !normMemberNo(p.memberNo)) return false;
    try {
      // 編號與內容在同一筆操作保存，避免配額不足只寫進一半。
      localStorage.setItem(OWNER_RECORD, JSON.stringify({
        card:p, synced:!!synced, linkedToLine:Boolean(state.lineUser?.userId)
      }));
      return true;
    } catch (_) { return false; }
  }

  function buildDefaultFromRoster(no) {
    const n = normMemberNo(no);
    const m = findRosterMember(n);
    if (!m) return null;
    const chains = Array.isArray(m.chains) ? m.chains.filter(c => /^[A-E]$/.test(c)) : [];
    // 董顧未指定華都更產業鏈，首次製作由本人勾選。
    const chainCodes = m === CFG.cardDirector ? [] : FLEX.chainCodes({chainCodes:chains}, LIB);
    return {
      mode: "template",
      memberNo: n,
      name: m.name,
      company: m === CFG.cardDirector ? m.company : "",
      profession: m.profession || "",
      slogan: "",
      phone: "",
      email: "",
      lineUrl: "",
      bookingUrl: "",
      chainCode: chainCodes[0], chainCodes,
      specialty: "",
      theme: "A",
      photo: "",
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
      name: state.edit?.name || rm?.name || "",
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
    const name = state.edit?.name || findRosterMember(no)?.name || "華都更夥伴";
    const comp = $("fCompany").value.trim() || "公司名稱";
    const prof = $("fProfession").value.trim() || "專業別";
    const slogan = $("fSlogan").value.trim() || "一句話主張預覽";
    const photo = isSafeImgSrc(state.draftPhoto) ? state.draftPhoto : "";

    box.className = "live-preview lp-" + code;
    box.replaceChildren();
    const head = el("div", photo ? "lp-head has-photo" : "lp-head");
    const scene = el("div", "lp-scene");
    if (photo && code !== "C") { const img = el("img", "lp-photo"); img.src = photo; img.alt = name; scene.append(img); }
    const tw = el("div", "lp-title-wrap");
    tw.append(nameHeading("div", "lp-name", name), el("div", "lp-comp", comp));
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
    if (isSafeImgSrc(state.draftCover)) img.src = state.draftCover;
    else img.removeAttribute("src");
  }

  function renderCustomEndCoverPreview() {
    const img = $("customEndCoverPreview");
    if (!img) return;
    const has = Boolean(state.draftEndCover);
    img.hidden = !has;
    $("btnClearEndCover").hidden = !has;
    if (isSafeImgSrc(state.draftEndCover)) img.src = state.draftEndCover;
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
      if (isSafeImgSrc(src)) img.src = src;
      img.alt = "第 " + (idx + 2) + " 張";
      const meta = el("div", "slide-meta", "第 " + (idx + 2) + " 張圖卡");
      meta.append(el("small", null, !CFG.apiUrl ? "本機預覽" : String(src).startsWith("https://") ? "已存分會雲端" : "待儲存時上傳雲端"));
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

  const allChains = ["A", "B", "C", "D", "E"];
  const demoChains = $("demoChainDialog");

  function setDraftChains(codes) {
    state.draftChains = codes.slice();
    const count = codes.length;
    $("fChainCode").value = codes[0] || "";
    for (const code of allChains) {
      const rank = codes.indexOf(code);
      $("fChain" + code).checked = rank !== -1;
      $("chainRank" + code).textContent = rank === -1 ? "" : String(rank + 1);
    }
    $("chainSummary").textContent = count
      ? "已選 " + count + " 條，名片共 " + (count + 3) + " 張" : "請至少勾選一條產業鏈。";
    $("chainSummary").classList.toggle("empty", !count);
    $("btnAllChains").textContent = count === allChains.length ? "全部取消" : "全選";
    $("btnDemoApply").disabled = !count;
    if (count && fieldWithError === $("fChainA")) clearEditError();
  }

  for (const code of allChains) {
    $("fChain" + code).addEventListener("change", () => {
      const selected = state.draftChains.filter(item => item !== code);
      if ($("fChain" + code).checked) selected.push(code);
      setDraftChains(selected);
    });
  }
  $("btnAllChains").onclick = () => {
    const selected = state.draftChains;
    setDraftChains(selected.length === allChains.length ? [] :
      [...selected, ...allChains.filter(code => !selected.includes(code))]);
  };

  // 同一組核取方塊可在範例中試用。這個對話框沒有儲存、上傳或分享操作。
  $("btnDemoChains").onclick = () => {
    if (!state.demo || !state.profile || state.profile.mode === "custom" || demoChains.open) return;
    state.viewRevision++;
    setDraftChains(FLEX.chainCodes(state.profile, LIB));
    $("demoPickerSlot").append($("chainPicker"));
    demoChains.showModal();
    demoChains.scrollTop = 0;
  };
  demoChains.addEventListener("close", () => {
    if (!demoChains.open) $("editPickerSlot").append($("chainPicker"));
    scheduleFit();
  });
  $("btnDemoApply").onclick = () => {
    if (!demoChains.open || !state.demo || !state.draftChains.length) return;
    const codes = state.draftChains.slice();
    demoChains.close();
    state.currentCard = 1;
    state.readyToShare = false;
    renderDeck({...state.profile, chainCode:codes[0], chainCodes:codes});
  };

  function setDraftMode(mode) {
    state.draftMode = mode === "custom" ? "custom" : "template";
    editForm.dataset.mode = state.draftMode;
    clearEditError();
    $("modeSwitch").querySelectorAll(".ms-btn").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.mode === state.draftMode));
    });
    const isTpl = state.draftMode === "template";
    ["fCompany", "fProfession", "fSlogan", "fSpecialty"].forEach((fid) => {
      const inp = $(fid);
      if (inp) inp.required = isTpl;
    });
    $("fBookingUrl").disabled = isTpl;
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
    if (isSafeImgSrc(state.draftPhoto)) img.src = state.draftPhoto;
    else img.removeAttribute("src");
    $("btnUseLinePhoto").hidden = !(state.lineUser && state.lineUser.pictureUrl);
    renderLivePreview();
  }

  // 編輯窗依手機鍵盤實際留下的空間排版。只捲動內容，不移動儲存列。
  const editFields = $("editFields");
  function fitEditorViewport() {
    if (!editDialog.open) return;
    const vv = window.visualViewport;
    if (vv?.scale > 1.02) return;
    const height = Math.min(window.innerHeight, vv?.height || window.innerHeight);
    if (!height) return;
    const panel = Math.min(900, Math.floor(height * (height < 480 ? 0.98 : 0.94)));
    const changed = editDialog.style.getPropertyValue("--edit-height") !== panel + "px";
    editDialog.style.setProperty("--edit-height", panel + "px");
    editDialog.style.setProperty("--edit-top", Math.round((vv?.offsetTop || 0) + (height - panel) / 2) + "px");
    editDialog.classList.toggle("compact-editor", height < 480);
    const active = document.activeElement;
    if (changed && editFields.contains(active) && active.matches("input, textarea, select")) {
      active.scrollIntoView({block:"nearest", inline:"nearest"});
    }
  }
  window.addEventListener?.("resize", fitEditorViewport, {passive:true});
  window.visualViewport?.addEventListener("resize", fitEditorViewport, {passive:true});
  window.visualViewport?.addEventListener("scroll", fitEditorViewport, {passive:true});

  let fieldWithError = null;
  function clearEditError() {
    if (fieldWithError) {
      fieldWithError.removeAttribute("aria-invalid");
      fieldWithError.removeAttribute("aria-errormessage");
      fieldWithError = null;
    }
    $("editErr").hidden = true;
    $("editErr").textContent = "";
  }

  function setEditError(message, fieldId) {
    clearEditError();
    const box = $("editErr");
    box.hidden = false;
    box.textContent = message;
    box.scrollTop = 0;
    const field = fieldId && $(fieldId);
    if (!field || field.disabled) return;
    const folded = field.closest("details");
    if (folded) folded.open = true;
    fieldWithError = field;
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-errormessage", "editErr");
    field.focus?.({preventScroll:true});
    field.scrollIntoView?.({block:"center", inline:"nearest"});
  }

  function fieldError(fieldId, message) {
    const err = new Error(message);
    err.fieldId = fieldId;
    throw err;
  }

  // 保留瀏覽器的必填、電子郵件及網址檢查，改在送出時用固定的繁中提示引導修正。
  // 原生浮窗在部分手機內建瀏覽器會被擋住，且會在 submit 事件前中止。
  editForm.noValidate = true;
  function validateEditFields() {
    for (const field of editForm.querySelectorAll("input, textarea, select")) {
      if (!field.willValidate) continue;
      if (field.required && !field.value.trim()) {
        if (field.id === "fMemberNo") fieldError(field.id, "請先選擇你的分會編號與姓名。");
        const label = field.labels?.[0]?.textContent.trim() || "必填欄位";
        fieldError(field.id, "請填寫「" + label + "」。");
      }
      if (field.validity.valid) continue;
      if (field.id === "fEmail") fieldError(field.id, "請輸入完整的電子郵件地址，或將這欄留空。");
      if (field.id === "fBookingUrl") fieldError(field.id, "預約網址請以 https:// 開頭，或將這欄留空。");
      const label = field.labels?.[0]?.textContent.trim() || "表單";
      fieldError(field.id, "請檢查「" + label + "」的格式或長度。");
    }
  }
  editForm.addEventListener("input", e => {
    if (fieldWithError && e.target === fieldWithError) clearEditError();
  });

  function setEditBusy(edit) {
    const busy = edit.pending || edit.saving;
    const btn = $("btnSaveCard");
    btn.disabled = Boolean(busy);
    btn.textContent = edit.saving ? "儲存中…" : edit.pending ? "處理圖片中…" : "儲存名片";
    $("saveHint").textContent = edit.saving ? "正在儲存，請保持此頁開啟。"
      : edit.pending ? "圖片處理完成後即可儲存。"
      : CFG.apiUrl ? "儲存後，名片和圖片會公開。" : "只儲存到這台裝置，不會公開。";
    editFields.inert = edit.saving;
    editForm.setAttribute("aria-busy", String(Boolean(busy)));
    editDialog.querySelectorAll("[data-close]").forEach(b => { b.disabled = edit.saving; });
    ["btnPickPhoto","btnUseLinePhoto","btnClearPhoto","btnPickCover","btnClearCover",
      "btnPickEndCover","btnClearEndCover","btnAddSlides"].forEach(id => { $(id).disabled = Boolean(busy); });
    $("customSlidesList").inert = Boolean(busy);
  }

  function fillEditDraft(p, locked, mode) {
    const no = normMemberNo(p.memberNo);
    const custom = p.custom || {};
    state.edit = {
      base:p, no, name:p.name || "", memberId:findRosterMember(no)?.memberId || "",
      locked, pending:false, saving:false, uploaded:new Map()
    };
    state.activePromptKey = "p1";
    state.promptSourceMode = "form";
    state.promptStyleChoice = "auto";
    setEditBusy(state.edit);
    const choice = $("fMemberNo");
    if (locked && no && !findRosterMember(no)) {
      const own = el("option", null, "NO." + no + " " + state.edit.name);
      own.value = no;
      own.dataset.memberName = state.edit.name;
      choice.replaceChildren(own);
    }
    choice.value = no;
    choice.disabled = locked;
    ["coverInput","slidesInput","endCoverInput","photoInput"].forEach(id => { $(id).value = ""; });
    editForm.querySelectorAll("details").forEach(d => { d.open = false; });
    $("fCompany").value = p.company || "";
    $("fProfession").value = p.profession || "";
    $("fSlogan").value = p.slogan || "";
    setDraftChains(!locked && Array.isArray(p.chainCodes) ? p.chainCodes : FLEX.chainCodes(p, LIB));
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
    setDraftMode(mode || p.mode || "template");
    if (state.draftMode === "template") renderPromptsUI();
  }

  function ownerIsCurrent(p) {
    if (CFG.apiUrl && !state.rosterReady && !state.lineUser?.userId) {
      tell("暫時無法從名冊確認編號，請稍後重新讀取。");
      return false;
    }
    if (state.rosterReady && findRosterMember(p.memberNo)?.name !== p.name) {
      tell("名冊中的姓名或編號已變更，請先按「重新註冊」確認。");
      return false;
    }
    return true;
  }

  const sameName = (a, b) => [a, b].map(v => String(v || "").normalize("NFKC").replace(/\s+/g, ""))
    .every((v, _, all) => v && v === all[0]);

  // 名冊改名時讓本人確認後沿用新姓名。編號可能已換人，未經 LINE 確認的名片不放行。
  async function withRosterName(card) {
    const no = normMemberNo(card.memberNo);
    if (!offline) {
      tell("正在確認最新名冊，請稍候。");
      if (!await refreshRoster()) { tell("暫時讀不到最新名冊，請稍後再試。"); return null; }
    }
    const member = findRosterMember(no);
    if (!member) { tell("名冊目前沒有 NO." + no + "，請聯絡分會確認編號。"); return null; }
    if (member.name === card.name) return card;
    const next = {...card, name:member.name};
    if (sameName(member.name, card.name) || member.aliases?.some(alias => sameName(alias, card.name))) return next;
    if (CFG.apiUrl && !(state.synced && state.lineUser?.userId)) {
      tell("名冊姓名已變更，請用原本的 LINE 帳號登入後再更新。");
      return null;
    }
    return await confirmRename(no, card.name, member.name) ? next : null;
  }

  let answerRename = null;
  function confirmRename(no, before, after) {
    const dialog = $("renameDialog");
    if (dialog.open) return Promise.resolve(false);
    $("renameText").textContent = "NO." + no + " 在名冊上的姓名是「" + after + "」，你的名片目前是「" + before +
      "」。如果是同一個人，請按「更新姓名」，再到編輯頁儲存。";
    return new Promise(resolve => {
      answerRename = resolve;
      dialog.showModal();
    });
  }
  function finishRename(ok) {
    const answer = answerRename;
    answerRename = null;
    if ($("renameDialog").open) $("renameDialog").close();
    answer?.(ok);
  }
  $("btnRenameYes").onclick = () => finishRename(true);
  $("renameDialog").addEventListener("close", () => finishRename(false));

  function openEditModal(p, locked, mode) {
    if (!p || state.edit || editDialog.open || (locked && !ownerIsCurrent(p))) return;
    $("editPickerSlot").append($("chainPicker"));
    $("editDlgTitle").textContent = locked ? "重新註冊名片" : "建立電子名片";
    $("registerHint").hidden = !locked;
    fillEditDraft(p, locked, mode);
    editDialog.showModal();
    fitEditorViewport();
    editFields.scrollTop = 0;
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
    const edit = state.edit;
    if (!edit) return;
    const no = normMemberNo($("fMemberNo").value);
    if (edit.locked || edit.saving || no === edit.no) {
      $("fMemberNo").value = edit.no;
      return;
    }
    fillEditDraft(buildDefaultFromRoster(no) || {}, false, state.draftMode);
  });

  $("fBookingUrl").addEventListener("invalid", () => {
    const details = $("fBookingUrl").closest("details");
    if (details) details.open = true;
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

  const storageError = "無法儲存至本機。請檢查瀏覽器儲存權限或可用空間，再試一次。";
  const cacheWarning = "已同步分會後台，但本機無法保存副本。請檢查瀏覽器權限或空間。";

  $("quickThemes").querySelectorAll(".qt-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (state.themeBusy || state.edit || !state.profile || state.profile.mode === "custom") return;
      const nextTheme = btn.dataset.theme;
      if (!LIB.themes[nextTheme] || (state.profile.theme || "A") === nextTheme) return;
      // 後台儲存後會換新的更新時間。留著舊時間，重開時會把複選順序當成過期。
      const updated = {...state.profile, theme:nextTheme};
      delete updated.updatedAt;
      if (state.demo) {
        state.previewTheme = nextTheme;
        state.readyToShare = false;
        renderDeck(updated);
        return;
      }
      if (!state.isOwnerView) return;
      const cloud = Boolean(CFG.apiUrl && state.synced);
      if (!ownerIsCurrent(updated)) return;
      state.themeBusy = true;
      updateOwnerChrome();
      try {
        if (cloud) await saveToCloud(updated);
        const cached = saveLocalProfile(updated, cloud);
        if (!cloud && !cached) throw new Error(storageError);
        if (cloud) cacheCard(updated);
        state.synced = state.readyToShare = cloud;
        renderDeck(updated);
        tell(!cached ? cacheWarning : (cloud ? "已同步" : "已在本機套用") + "「" + LIB.themes[nextTheme].name + "」。");
      } catch (err) {
        // 送出前不覆蓋原版。拒絕、斷線、逾時均保留原版並讓使用者重試。
        tell("未確認切換風格，已保留原版。" + readableFailure(err));
      } finally {
        state.themeBusy = false;
        updateOwnerChrome();
      }
    });
  });

  function readableFailure(err) {
    return err instanceof Error && /[\u4e00-\u9fff]/.test(err.message) ? err.message : "請檢查網路後再試。";
  }

  // 每次開啟編輯或改選夥伴都會建立新的 edit。已取消的工作不得回填新草稿。
  function bindImagePicker(inputId, buttonId, mode, accept) {
    $(buttonId).onclick = () => $(inputId).click();
    $(inputId).onchange = async e => {
      const edit = state.edit;
      const files = Array.from(e.target.files || []);
      e.target.value = "";
      if (!edit || edit.pending || edit.saving || !files.length) return;
      const room = mode === "slide" ? 8 - state.draftSlides.length : 1;
      if (room < 1) { setEditError("最多可加入 8 張介紹圖，請先移除不需要的圖片。"); return; }
      edit.pending = true;
      clearEditError();
      setEditBusy(edit);
      try {
        const chosen = files.slice(0, room);
        for (const [idx, f] of chosen.entries()) {
          $("saveHint").textContent = "正在處理圖片 " + (idx + 1) + "／" + chosen.length + "，請稍候。";
          const src = await bounded(compressImage(f, mode), 30000, "處理圖片逾時，請改選較小的檔案。");
          if (state.edit !== edit || !editDialog.open) return;
          if (!isSafeImgSrc(src)) throw new Error("無法讀取圖片，請重新選取。");
          accept(src);
        }
        if (files.length > room) setEditError("僅加入前 " + room + " 張，介紹圖以 8 張為限。");
        else tell("圖片已就緒，按「儲存名片」即可保存。");
      } catch (err) {
        if (state.edit === edit) setEditError(readableFailure(err));
      } finally {
        if (state.edit === edit) {
          edit.pending = false;
          setEditBusy(edit);
        }
      }
    };
  }

  bindImagePicker("photoInput", "btnPickPhoto", "avatar", src => {
    state.draftPhoto = src; refreshPhotoPreview();
  });
  bindImagePicker("coverInput", "btnPickCover", "cover", src => {
    state.draftCover = src; renderCustomCoverPreview();
  });
  bindImagePicker("endCoverInput", "btnPickEndCover", "cover", src => {
    state.draftEndCover = src; renderCustomEndCoverPreview();
  });
  bindImagePicker("slidesInput", "btnAddSlides", "slide", src => {
    state.draftSlides.push(src); renderCustomSlidesList();
  });
  $("btnUseLinePhoto").onclick = () => {
    if (isSafeImgSrc(state.lineUser?.pictureUrl)) { state.draftPhoto = state.lineUser.pictureUrl; refreshPhotoPreview(); }
  };
  $("btnClearPhoto").onclick = () => { state.draftPhoto = ""; refreshPhotoPreview(); };
  $("btnClearCover").onclick = () => { state.draftCover = ""; renderCustomCoverPreview(); };
  $("btnClearEndCover").onclick = () => { state.draftEndCover = ""; renderCustomEndCoverPreview(); };

  async function prepareImage(edit, slot, src, label) {
    if (!src) return "";
    if (!isSafeImgSrc(src)) throw new Error(label + "的圖片格式無效，請重新選取。");
    if (!CFG.apiUrl || !src.startsWith("data:")) return src;
    const earlier = edit.uploaded.get(slot);
    if (earlier?.src === src) return earlier.url;
    $("saveHint").textContent = "正在上傳" + label + "，請稍候。";
    const url = await uploadImageToCloud(edit.no, slot, src);
    edit.uploaded.set(slot, {src, url});
    return url;
  }

  // 已存的另一種模式整組保留，不把隱藏欄位的無效內容或尚未確認的圖片一起送出。
  function readDraft(edit) {
    const no = normMemberNo($("fMemberNo").value);
    const member = findRosterMember(no);
    if (!no || no !== edit.no || !edit.name) fieldError("fMemberNo", "請先選擇你的分會編號與姓名。");
    if ((!member && (!edit.locked || state.rosterReady)) || (member && member.name !== edit.name) ||
        (edit.memberId && edit.memberId !== member?.memberId)) {
      throw new Error("名冊已更新，請重新確認分會編號與姓名。");
    }
    const custom = state.draftMode === "custom";
    if (!custom && !state.draftChains.length) fieldError("fChainA", "請至少勾選一條產業鏈。");
    const chainCodes = custom ? FLEX.chainCodes(edit.base, LIB) : state.draftChains.slice();
    if (custom && !state.draftCover) fieldError("btnPickCover", "請先選取第 1 張封面。");
    if (custom && state.draftSlides.length > 8) throw new Error("介紹圖以 8 張為限，請移除多餘的圖片。");
    const lineUrl = $("fLineUrl").value.trim();
    if (lineUrl && !FLEX.normalizeLineUrl(lineUrl)) fieldError("fLineUrl", "請填寫有效的 LINE 加好友連結或 LINE ID。");
    const bookingUrl = custom ? $("fBookingUrl").value.trim() : FLEX.safeHttpsUrl(edit.base.bookingUrl, "");
    if (custom && bookingUrl && !FLEX.safeHttpsUrl(bookingUrl, "")) {
      fieldError("fBookingUrl", "預約網址請以 https:// 開頭，或將這欄留空。");
    }
    const phone = $("fPhone").value.normalize("NFKC").trim();
    if (phone && !FLEX.safeTelUrl(phone)) {
      fieldError("fPhone", "請填寫可撥打的電話號碼，例如 0912-345-678，或將這欄留空。");
    }
    const base = edit.base.custom || {};
    return {
      mode:state.draftMode, memberNo:no, name:edit.name,
      company:$("fCompany").value.trim(), profession:$("fProfession").value.trim(),
      slogan:$("fSlogan").value.trim(), chainCode:chainCodes[0], chainCodes,
      specialty:$("fSpecialty").value.trim(), phone,
      email:$("fEmail").value.trim(), lineUrl, bookingUrl, theme:state.draftTheme,
      photo:custom ? edit.base.photo || "" : state.draftPhoto,
      custom:custom ? {
        ...(chainCodes.length > 1 ? {chainCodes} : {}),
        coverUrl:state.draftCover, coverOverlay:false, slides:state.draftSlides.slice(),
        endCoverUrl:state.draftEndCover, coffeeHeadline:base.coffeeHeadline || "想約喝杯咖啡認識我？",
        coffeeNote:$("fCoffeeNote").value.trim()
      } : {
        ...(chainCodes.length > 1 ? {chainCodes} : {}),
        coverUrl:base.coverUrl || "", coverOverlay:Boolean(base.coverOverlay),
        slides:Array.isArray(base.slides) ? base.slides.slice() : [],
        endCoverUrl:base.endCoverUrl || "", coffeeHeadline:base.coffeeHeadline || "想約喝杯咖啡認識我？",
        coffeeNote:base.coffeeNote || ""
      }
    };
  }

  editForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const edit = state.edit;
    if (!edit || !editDialog.open || edit.saving || edit.pending) return;
    clearEditError();
    try {
      validateEditFields();
      const next = readDraft(edit);
      edit.saving = true;
      setEditBusy(edit);
      const cloud = Boolean(CFG.apiUrl);
      if (next.mode === "custom") {
        const c = next.custom;
        c.coverUrl = await prepareImage(edit, "cover", c.coverUrl, "第 1 張封面");
        for (let i = 0; i < c.slides.length; i++) {
          if (!c.slides[i]) throw new Error("第 " + (i + 2) + " 張圖片遺失，請重新選取。");
          c.slides[i] = await prepareImage(edit, "slide-" + (i + 2), c.slides[i], "第 " + (i + 2) + " 張圖片");
        }
        c.endCoverUrl = await prepareImage(edit, "end", c.endCoverUrl, "末頁圖卡");
      } else {
        next.photo = await prepareImage(edit, "avatar", next.photo, "個人照");
      }
      if (state.edit !== edit || !editDialog.open) return;
      const current = findRosterMember(edit.no);
      if (state.rosterReady && (current?.name !== edit.name || (edit.memberId && current?.memberId !== edit.memberId))) {
        throw new Error("名冊已更新，請重新確認分會編號與姓名。");
      }
      if (cloud) {
        $("saveHint").textContent = "正在同步到分會名片後台，請稍候。";
        await saveToCloud(next);
      }
      if (state.edit !== edit || !editDialog.open) return;
      const cached = saveLocalProfile(next, cloud);
      if (!cached && !cloud) throw new Error(storageError);
      if (cloud) cacheCard(next);
      if (next.mode !== state.profile?.mode || next.mode === "template") state.currentCard = 0;
      showCard(next, {owner:true, synced:cloud, share:cloud});
      edit.saving = false;
      setEditBusy(edit);
      closeEditor();
      tell(!cached ? cacheWarning : !cloud ? "已儲存至本機，尚未公開。"
        : next.mode === "template" && next.chainCodes.length > 1
          ? "已儲存，請用新版名片連結分享完整的產業鏈。" : "已儲存並同步到分會名片後台。");
    } catch (err) {
      if (state.edit === edit) setEditError(readableFailure(err), err?.fieldId);
    } finally {
      if (state.edit === edit) {
        edit.saving = false;
        setEditBusy(edit);
      }
    }
  });

  // ── 分享名片（支援雙模式 Flex Carousel） ──
  function getShareUrl() {
    const no = publicCardId(state.profile?.memberNo);
    if (!no || no !== state.viewId || !state.readyToShare || state.themeBusy) return "";
    return FLEX.cardUrl({...state.profile, memberNo:no}, CFG, LIB);
  }

  function shareHint() {
    if (state.themeBusy) return "風格儲存中，完成後再分享。";
    if (state.demo) return "目前是範例預覽，風格和產業鏈只供試看，沒有發佈這個版本。";
    if (!CFG.apiUrl) return "本機預覽尚未公開。這台裝置的修改不會出現在官網，無法分享網址。";
    return "尚未確認這張名片的公開版本，請先完成同步或重新讀取。";
  }

  async function copyShareUrl() {
    const url = getShareUrl();
    if (!url) { tell(shareHint()); return; }
    const ok = await copyTextReliable(url, null);
    if (shareDialog.open) shareDialog.close();
    if (ok) tell("已複製專屬名片網址。");
    else window.prompt("請手動複製你的專屬名片網址：", url);
  }

  function canPick() {
    try { return state.liffApi?.isLoggedIn() && state.liffApi.isApiAvailable("shareTargetPicker"); }
    catch (_) { return false; }
  }

  let sharing = false;
  async function shareViaLine() {
    if (sharing || !getShareUrl()) return;
    if (!canPick()) throw new Error("目前無法開啟 LINE 好友選單。");
    sharing = true;
    try {
      const flexMsg = FLEX.build(state.profile, CFG, LIB);
      const result = await state.liffApi.shareTargetPicker([flexMsg]);
      if (shareDialog.open) shareDialog.close();
      tell(result?.status === "success" ? "已送出滑動電子名片。" : "已取消或未確認送出。");
    } finally { sharing = false; }
  }

  async function openShareFlow() {
    if (sharing || shareDialog.open || !state.profile) return;
    const url = getShareUrl();
    if (!url) { tell(shareHint()); return; }
    let error = "";
    if (state.inClient && canPick()) {
      try { await shareViaLine(); return; }
      catch (err) { error = "未能傳送滑動名片。" + readableFailure(err) + "也可以改用網址分享。"; }
    }
    if (url !== getShareUrl()) return;
    const body = $("shareBody");
    body.replaceChildren();
    const expired = canRelogin();
    body.append(el("div", "info-box", error || (expired
      ? "LINE 登入已失效。重新登入後可挑選好友，也可以直接複製網址。"
      : canPick()
      ? "可選擇 LINE 好友傳送整組名片，或直接複製網址。"
      : "複製網址貼給好友，即可開啟這組名片。")));

    const addOption = (title, sub, onClick) => {
      const btn = el("button", "share-item");
      btn.type = "button";
      const wrap = el("span", null, title);
      wrap.append(el("small", null, sub));
      btn.append(wrap);
      btn.onclick = async () => {
        if (url !== getShareUrl()) { shareDialog.close(); tell(shareHint()); return; }
        btn.disabled = true;
        try { await onClick(); }
        catch (err) { tell(err?.name === "AbortError" ? "已取消分享。" : readableFailure(err)); }
        finally { btn.disabled = false; }
      };
      body.append(btn);
    };
    if (state.liffApi && !state.liffApi.isLoggedIn()) {
      addOption("登入 LINE", "登入後，在這張名片按「分享名片」即可挑選好友。", () => state.liffApi.login({redirectUri:url}));
    } else if (expired) {
      addOption("重新登入 LINE", "登入後，在這張名片按「分享名片」即可挑選好友。", () => relogin(url));
    } else if (canPick()) {
      addOption("用 LINE 傳送滑動名片", "挑選 LINE 好友或群組直接送出。", shareViaLine);
    }
    addOption("複製專屬名片網址", url, copyShareUrl);
    if (navigator.share) {
      addOption("用手機系統分享", "選擇手機上的其他應用程式。", async () => {
        await navigator.share({title:state.profile.name + "｜BNI 華都更電子名片", url});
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
      await bounded(window.liff.init({liffId:CFG.liffId}), 9000, "LINE 初始化逾時。");
      state.liffApi = window.liff;
      state.inClient = window.liff.isInClient();
      if (window.liff.isLoggedIn()) {
        try {
          const p = await bounded(window.liff.getProfile(), 6000, "LINE 身分確認逾時。");
          state.lineUser = { userId: p.userId || "", displayName: p.displayName || "", pictureUrl: p.pictureUrl || "" };
        } catch (_) { state.lineExpired = true; }
      }
    } catch (_) { state.liffApi = null; }
  }

  // SDK 仍記得登入狀態、實際憑證已失效時，要先登出才能重新登入。LINE 內建畫面不支援這個動作。
  function canRelogin() { return Boolean(state.liffApi && state.lineExpired && !state.inClient); }
  function relogin(redirectUri) {
    try { state.liffApi.logout(); } catch (_) {}
    state.liffApi.login({redirectUri});
  }

  function hideBootLoader() {
    const loader = $("bootLoader");
    if (loader) loader.hidden = true;
  }

  function closeEditor() {
    if (state.edit?.saving) return;
    state.edit = null;
    editDialog.close();
  }

  document.querySelectorAll("[data-close]").forEach((btn) => btn.addEventListener("click", () => {
    const dialog = btn.closest("dialog");
    if (dialog === editDialog) closeEditor();
    else dialog.close();
  }));
  editDialog.addEventListener("cancel", (e) => {
    if (state.edit?.saving) e.preventDefault();
    else state.edit = null;
  });
  editDialog.addEventListener("close", () => {
    if (!editDialog.open) state.edit = null;
  });
  $("btnCopyLink").onclick = copyShareUrl;
  let checkingOwner = false;
  async function openOwnerEditor() {
    if (!state.isOwnerView || !state.profile || state.themeBusy || checkingOwner) return;
    if (!state.rosterTask) startRoster();
    if (CFG.apiUrl && !state.rosterReady && !state.lineUser?.userId) await state.rosterTask;
    const current = state.profile;
    if (!state.isOwnerView || !current || state.themeBusy || checkingOwner) return;
    // 姓名與名冊一致時直接開啟，只有不同時才重抓名冊並請本人確認。
    if (!state.rosterReady || findRosterMember(current.memberNo)?.name === current.name) {
      openEditModal(current, true);
      return;
    }
    checkingOwner = true;
    try {
      const card = await withRosterName(current);
      if (card && state.isOwnerView && state.profile === current && !state.themeBusy) {
        openEditModal(card, true);
      }
    } finally { checkingOwner = false; }
  }
  $("btnEditCard").onclick = $("btnOwnerEditBottom").onclick = openOwnerEditor;
  $("btnLoginOwner").onclick = () => {
    if (!state.liffApi || state.liffApi.isLoggedIn()) return;
    try { state.liffApi.login({redirectUri:CFG.publicUrl + "?register=1"}); }
    catch (_) { tell("暫時無法開啟 LINE 登入，請用原本的 LINE 帳號開啟名片。"); }
  };

  function startClaim(mode) {
    if (onboarding.hidden || state.edit) return;
    const draft = buildDefaultFromRoster($("onbMemberSelect").value);
    if (!draft) { tell("請先在上方選擇你的分會編號與姓名。"); return; }
    // 新建只讀名冊公開欄位，不能取用曾經看過的名片或其他帳號的草稿。
    openEditModal(draft, false, mode);
  }
  $("btnClaimCustom").onclick = () => startClaim("custom");
  $("btnClaimTemplate").onclick = () => startClaim("template");

  function showStart() {
    state.viewRevision++;
    state.profile = null;
    state.viewId = "";
    state.currentCard = 0;
    state.demo = state.synced = state.isOwnerView = state.readyToShare = false;
    state.previewTheme = "";
    document.title = "BNI 華都更分會電子名片";
    hideBootLoader();
    $("unavailable").hidden = $("deck").hidden = true;
    onboarding.hidden = false;
    rail.replaceChildren();
    dots.replaceChildren();
    updateOwnerChrome();
  }

  function unavailable(no, reason) {
    showStart();
    onboarding.hidden = true;
    $("unavailable").hidden = false;
    $("btnRelogin").hidden = true;
    $("unavailableReason").textContent = reason ||
      (no ? "目前找不到編號 " + no + " 的名片，請向分享者確認連結，或稍後再試。" : "名片連結的編號格式有誤，請向分享者索取完整連結。");
  }

  function showCard(card, {owner = false, demo = false, synced = false, share = false} = {}) {
    state.viewId = publicCardId(card.memberNo);
    // 只更新 000 已知舊姓名的顯示。保留本人填過的專業、照片、勾選與儲存狀態。
    const director = CFG.cardDirector;
    if (director && state.viewId === director.memberNo && director.aliases?.includes(card.name) &&
        (!state.rosterReady || findRosterMember(state.viewId) === director)) {
      card = {...card, name:director.name};
    }
    state.isOwnerView = owner;
    state.demo = demo;
    state.synced = synced;
    state.readyToShare = share;
    state.previewTheme = "";
    hideBootLoader();
    $("unavailable").hidden = onboarding.hidden = true;
    $("deck").hidden = false;
    renderDeck(card);
  }

  function hasChainList(p) {
    return [p.chainCodes, p.custom?.chainCodes].some(v => Array.isArray(v) && v.length);
  }

  // 舊版後台只回傳第一條。複選連結只補足同一主鏈，不修改會員資料或公開快取。
  function publicVersion(card, codes) {
    if (!codes || card.mode === "custom" || hasChainList(card) || (card.chainCode || "E") !== codes[0]) return card;
    return {...card, chainCodes:codes};
  }

  function openConfirmedOwner(card) {
    // 只在後台已確認本人的情況下，接回同編號、同姓名的本機複選順序。
    const saved = savedOwner();
    const prev = saved?.card;
    if (saved?.linkedToLine && saved.synced && matchesMember(prev, normMemberNo(card.memberNo)) &&
        prev.name === card.name && prev.mode === card.mode && !hasChainList(card) && hasChainList(prev) &&
        (!prev.updatedAt || !card.updatedAt || prev.updatedAt === card.updatedAt)) {
      card = publicVersion(card, FLEX.chainCodes(prev, LIB));
    }
    saveLocalProfile(card, true);
    showCard(card, {owner:true, synced:true, share:true});
  }

  async function previewDemoCard(no, codes, {theme, page = 1} = {}) {
    if (onboarding.hidden || !LIB.seeds[no]) return;
    const revision = ++state.viewRevision;
    state.currentCard = 0;
    const sample = {mode:"template", ...LIB.seeds[no]};
    if (codes && sample.mode !== "custom") {
      // 指定勾選的範例完全使用內建資料，不會被稍後的雲端回應覆蓋。
      state.currentCard = page - 1;
      showCard({...sample, theme:theme ?? sample.theme, chainCode:codes[0], chainCodes:codes}, {demo:true});
      return;
    }
    showCard(sample, {demo:true});
    if (!CFG.apiUrl) return;
    try {
      const res = await apiGet({id:no});
      if (revision !== state.viewRevision || !state.demo || state.previewTheme) return;
      if (!res?.ok || !matchesMember(res.card, no)) return;
      // 範例固定用指定風格，避免畫面中途換色。與本人公開的風格不同時，只供試看。
      const keepTheme = sample.mode !== "custom" && res.card.mode !== "custom";
      const next = keepTheme ? {...res.card, theme:sample.theme} : res.card;
      showCard(next, {demo:true, share:next.theme === res.card.theme});
    } catch (_) { /* 範例仍可瀏覽，不將預覽存入本人名片。 */ }
  }

  $("btnPreviewDemo003").onclick = () => previewDemoCard("003");
  $("btnPreviewDemo007").onclick = () => previewDemoCard("007");
  $("btnExitDemo").onclick = () => {
    if (!state.demo && !(offline && state.isOwnerView && !state.themeBusy)) return;
    if (new URLSearchParams(window.location.search).has("demo")) {
      // 從免登入範例離開後，回到一般入口走完整的 LINE 本人確認流程。
      if (!localSite && window.location.protocol === "https:" && window.location.replace) {
        window.location.replace(CFG.publicUrl);
        return;
      }
      window.history?.replaceState(null, "", window.location.pathname);
    }
    showStart();
    if (!state.rosterTask && $("newMemberChoice").hidden !== true) startRoster();
  };
  $("btnRetry").onclick = () => window.location.reload();
  $("btnRelogin").onclick = () => {
    if (!canRelogin()) return;
    const register = new URLSearchParams(window.location.search).get("register") === "1";
    try { relogin(CFG.publicUrl + (register ? "?register=1" : "")); }
    catch (_) { tell("暫時無法開啟 LINE 登入，請稍後再試。"); }
  };

  async function loadView() {
    const qs = new URLSearchParams(window.location.search);
    const no = publicCardId(qs.get("id"));
    if (qs.has("id") && (!no || qs.getAll("id").length !== 1)) {
      unavailable("");
      return;
    }
    const encoded = qs.get("chains") || "";
    if (qs.has("chains") && (qs.getAll("chains").length !== 1 || !/^[A-E]{1,5}$/.test(encoded) ||
        new Set(encoded).size !== encoded.length || (!no && !qs.has("demo")))) {
      unavailable("", "產業鏈連結格式有誤，請向分享者索取完整連結。");
      return;
    }
    const codes = encoded ? [...encoded] : null;
    if (qs.has("demo")) {
      if (no || qs.getAll("demo").length !== 1 || qs.get("demo") !== "003") {
        unavailable("");
        return;
      }
      // 只有範例連結接受指定風格與起始頁，不套用到夥伴的正式名片或個人草稿。
      const demoCodes = codes || FLEX.chainCodes(LIB.seeds["003"], LIB);
      const theme = qs.get("theme");
      const page = qs.get("page") ?? "1";
      if (qs.getAll("theme").length > 1 || (theme !== null && !/^[ABC]$/.test(theme)) ||
          qs.getAll("page").length > 1 || !/^[1-8]$/.test(page) || Number(page) > demoCodes.length + 3) {
        unavailable("", "範例風格或頁碼有誤，請重新開啟完整的預覽連結。");
        return;
      }
      showStart();
      await previewDemoCard("003", demoCodes, {theme, page:Number(page)});
      return;
    }
    const login = initLiff();
    if (no) {
      // 有指定編號，只能顯示確實相符的公開資料，不從名冊或草稿拼湊。
      // 內建範例不會跟著本人更新，連得到後台時不拿來代替正式名片。
      const instant = cachedPublicCard(no) || (!CFG.apiUrl && LIB.seeds[no] ? {mode:"template", ...LIB.seeds[no]} : null);
      if (instant) showCard(publicVersion(instant, codes));
      const res = CFG.apiUrl ? await apiGet({id:no}).catch(() => null) : null;
      // 後台會移除連字號。只接受這張自訂名片的確切回傳值，不轉換 003 或 031。
      if (no === AMA_ID && res?.ok && res.card?.mode === "custom" && res.card.memberNo === "0031") {
        res.card = {...res.card, memberNo:AMA_ID};
      }
      if (!res?.ok || !matchesMember(res.card, no)) {
        if (!res && instant) {
          if (CFG.apiUrl) tell("目前無法連線，顯示上次的預覽，暫停分享。");
          return;
        }
        unavailable(no, !res && CFG.apiUrl ? "目前無法讀取編號 " + no + " 的名片，請檢查網路後再試。" : "");
        return;
      }
      cacheCard(res.card);
      showCard(publicVersion(res.card, codes), {synced:true, share:true});
      if (codes || no === AMA_ID) return;
      await login;
      const uid = state.lineUser?.userId;
      if (!uid) return;
      const verified = await apiGet({id:no, viewerUid:uid}).catch(() => null);
      if (verified?.ok && verified.ownerMatch === true && matchesMember(verified.card, no)) {
        openConfirmedOwner(verified.card);
      }
      return;
    }

    await login;
    if (CFG.apiUrl && state.lineUser?.userId) {
      const res = await apiGet({lineUserId:state.lineUser.userId}).catch(() => null);
      if (res?.ok && normMemberNo(res.card?.memberNo) && res.ownerMatch !== false) {
        openConfirmedOwner(res.card);
        return;
      }
      if (!res) {
        unavailable("", "目前無法確認您的名片，請檢查網路後重試。");
        return;
      }
    } else if (!state.liffApi?.isLoggedIn()) {
      const saved = savedOwner();
      if (saved?.linkedToLine) {
        $("welcomeText").textContent = "若已透過 LINE 建立名片，請回到原本的 LINE 帳號開啟。";
      } else if (saved) {
        const confirmed = Boolean(CFG.apiUrl && saved.synced === true);
        showCard(saved.card, {owner:true, synced:confirmed, share:confirmed});
        return;
      }
    } else {
      unavailable("", canRelogin() ? "LINE 登入已失效，請重新登入。"
        : "暫時無法確認 LINE 身分。請關閉這個畫面，再從 LINE 重新開啟。");
      $("btnRelogin").hidden = !canRelogin();
      return;
    }
    if (state.liffApi && !state.liffApi.isLoggedIn()) $("btnLoginOwner").hidden = false;
    if (!state.rosterTask && (state.lineUser?.userId || !CFG.apiUrl)) startRoster();
    if (qs.get("register") === "1") {
      $("startTitle").textContent = "重新註冊名片";
      if (!state.lineUser?.userId && CFG.apiUrl) {
        $("newMemberChoice").hidden = $("setupModes").hidden = $("rosterHint").hidden = true;
        $("btnNewCard").hidden = false;
      }
      $("welcomeText").textContent = state.lineUser?.userId
        ? "這個 LINE 帳號尚未找到原有名片。首次建立請選擇自己的編號。"
        : "若已用 LINE 建立名片，請用原本的 LINE 帳號登入，載入已儲存的內容。";
    }
    showStart();
  }

  function startRoster() {
    state.rosterTask = loadRoster().catch(() => {
      $("rosterHint").textContent = "暫時讀不到名冊，請稍後重新整理。";
      $("rosterHint").hidden = false;
    });
  }

  async function boot() {
    const qs = new URLSearchParams(window.location.search);
    if (!qs.has("demo") && (qs.get("register") !== "1" || !!qs.get("id"))) startRoster();
    try {
      await loadView();
      if (qs.get("register") === "1" && !qs.has("id") && !qs.has("demo") && state.isOwnerView) {
        await openOwnerEditor();
        if (editDialog.open) window.history?.replaceState(null, "", window.location.pathname);
      }
    } catch (_) { unavailable("", "暫時無法開啟名片，請重新讀取。"); }
  }

  boot();
})();
