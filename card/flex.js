// LINE Flex Carousel（模板 4～8 張，自訂 2～10 張）
window.HuaCardFlex = (() => {
  "use strict";

  const bytes = (obj) => new TextEncoder().encode(JSON.stringify(obj)).length;

  function safeHttpsUrl(raw, fallback) {
    if (typeof raw !== "string" || !raw.trim()) return fallback || "";
    const trimmed = raw.trim();
    try {
      const u = new URL(trimmed);
      if (u.protocol === "https:" && !u.username && !u.password && u.href.length <= 1000) {
        return u.href;
      }
    } catch (_) {}
    return fallback || "";
  }

  function imageUrl(raw, label, required = false) {
    if (raw == null || (typeof raw === "string" && !raw.trim())) {
      if (required) throw new Error(label + "缺少圖片，請先上傳並儲存。");
      return "";
    }
    const url = safeHttpsUrl(raw, "");
    if (!url) throw new Error(label + "必須是已上傳的 HTTPS 圖片網址，請先上傳並儲存。");
    return url;
  }

  function checkPayload(message) {
    const carousel = message.contents;
    if (carousel.contents.some(bubble => bytes(bubble) > 30000)) {
      throw new Error("單張名片分享資料超過 LINE 30 KB 上限，請精簡該頁內容。");
    }
    if (bytes(carousel) > 50000) {
      throw new Error("整組名片分享資料超過 LINE 50 KB 上限，請減少圖卡張數或精簡文字。");
    }
    return message;
  }

  function safeTelUrl(phone) {
    if (typeof phone !== "string") return "";
    // 先轉半形，再取第一組完整號碼。分機與第二支電話不接在後面。
    const plain = phone.normalize("NFKC").replace(/[\u2010-\u2015\u2212\u30fc]/g, "-");
    const digits = (plain.match(/\+?[\d(][\d\s().-]*/g) || [])
      .map(part => part.replace(/[^\d+]/g, "").replace(/^\+8860/, "+886"))
      .find(part => /^\+?\d{7,15}$/.test(part));
    if (!digits) return "";
    if (digits.startsWith("09") && digits.length === 10) {
      return "tel:+886" + digits.slice(1);
    }
    return "tel:" + digits;
  }

  function normalizeLineUrl(raw) {
    if (typeof raw !== "string") return "";
    const s = raw.trim();
    if (!s) return "";
    if (/^https:\/\//i.test(s)) return safeHttpsUrl(s, "");
    if (/^line\.me\//i.test(s)) return safeHttpsUrl("https://" + s, "");
    const clean = s.replace(/\s+/g, "");
    if (/^@[A-Za-z0-9._-]+$/.test(clean)) {
      return safeHttpsUrl("https://line.me/R/ti/p/" + encodeURIComponent(clean), "");
    }
    if (/^[A-Za-z0-9._-]{3,40}$/.test(clean)) {
      return safeHttpsUrl("https://line.me/ti/p/~" + encodeURIComponent(clean), "");
    }
    return "";
  }

  function chainCodes(profile, lib) {
    const data = lib || window.HUA_CARD_DATA;
    if (!profile || !data || !data.chains) throw new Error("產業鏈資料不足，請重新載入名片。");
    const lists = [profile.chainCodes, profile.custom && profile.custom.chainCodes];
    for (const list of lists) {
      if (list != null && !Array.isArray(list)) throw new Error("產業鏈清單格式錯誤，請重新選擇。");
    }
    const selected = lists.find(list => Array.isArray(list) && list.length) ||
      [profile.chainCode || "E"];
    const result = [];
    for (const code of selected) {
      if (typeof code !== "string" || !/^[A-E]$/.test(code) ||
          !Object.prototype.hasOwnProperty.call(data.chains, code)) {
        throw new Error("產業鏈代號無效，請從 A 到 E 重新選擇。");
      }
      if (!result.includes(code)) result.push(code);
    }
    return result;
  }

  function cardUrl(profile, cfg, lib) {
    if (!profile || !cfg || !safeHttpsUrl(cfg.publicUrl, "")) {
      throw new Error("完整名片網址必須是有效的 HTTPS 網址，請確認網站設定。");
    }
    if (profile.mode === "custom") {
      return profile.memberNo ? cfg.publicUrl + "?id=" + encodeURIComponent(profile.memberNo) : cfg.publicUrl;
    }
    const codes = chainCodes(profile, lib);
    const url = new URL(cfg.publicUrl);
    url.search = "";
    url.hash = "";
    if (profile.memberNo) url.searchParams.set("id", profile.memberNo);
    if (codes.length > 1) url.searchParams.set("chains", codes.join(""));
    return url.href;
  }

  function chainSceneUrl(theme, code, cfg) {
    if (theme.chainScenes == null) return "";
    const themeCode = theme.code;
    if (!["A", "B", "C"].includes(themeCode) || !/^[A-E]$/.test(code)) {
      throw new Error("產業鏈圖片的模板或代號無效，請確認網站設定。");
    }
    const expected = themeCode === "C"
      ? (code === "E" ? "assets/bg-c2.png" : "assets/chain-c-" + code.toLowerCase() + ".png")
      : "assets/chain-" + themeCode.toLowerCase() + "-" + code.toLowerCase() + ".jpg";
    if (theme.chainScenes[code] !== expected || !safeHttpsUrl(cfg.publicUrl, "")) {
      throw new Error("產業鏈圖片路徑不符合模板設定，請確認圖片檔案。");
    }
    return templateAssetUrl(expected, cfg);
  }

  // 依卡片用途取得固定圖檔，不依產業鏈的數量或排列取圖。
  function closingSceneUrl(theme, index, cfg) {
    if (!["A", "B", "C"].includes(theme.code) || ![2, 3].includes(index)) {
      throw new Error("分會或例會的圖片模板無效，請確認網站設定。");
    }
    const expected = theme.code === "C"
      ? "assets/bg-c" + (index + 1) + ".png"
      : "assets/" + (index === 2 ? "chapter-" : "invite-") + theme.code.toLowerCase() + ".jpg";
    const configured = theme.scenes?.[index];
    if (configured != null && configured !== expected) {
      throw new Error("分會或例會圖片路徑不符合模板設定，請確認圖片檔案。");
    }
    return templateAssetUrl(expected, cfg);
  }

  function templateAssetUrl(expected, cfg) {
    const base = new URL(cfg.publicUrl);
    base.search = "";
    base.hash = "";
    if (!base.pathname.endsWith("/")) base.pathname += "/";
    const url = new URL(expected, base);
    if (url.origin !== base.origin || url.protocol !== "https:" ||
        url.pathname !== base.pathname + expected) {
      throw new Error("模板圖片必須位於名片網站的 assets 目錄。");
    }
    return url.href;
  }

  function buildCustom(profile, cfg, lib) {
    const custom = profile.custom || {};
    const mainColor = "#1F2421";
    const accentColor = "#C8102E";
    const shareUrl = cardUrl(profile, cfg, lib);
    const lineUrl = normalizeLineUrl(profile.lineUrl);
    const telUrl = safeTelUrl(profile.phone);
    const bookingUrl = safeHttpsUrl(profile.bookingUrl, "");
    const guestUrl = safeHttpsUrl(cfg.guestUrl, "https://hua-urban.com/guest/");

    const name = (profile.name || "華都更夥伴").trim().slice(0, 30);
    const company = (profile.company || "BNI 華都更分會").trim().slice(0, 48);
    const profession = (profile.profession || "都市更新與房產協作").trim().slice(0, 48);
    const slogan = (profile.slogan || "專業引薦，一起把好案子做好").trim().slice(0, 72);
    const coffeeHeadline = (custom.coffeeHeadline || "想約喝杯咖啡認識我？").trim().slice(0, 30);
    const coffeeNote = (custom.coffeeNote || "有興趣聊聊合作，隨時約我喝杯咖啡。").trim().slice(0, 90);

    const coverHttps = imageUrl(custom.coverUrl, "封面", true);
    if (custom.slides != null && !Array.isArray(custom.slides)) {
      throw new Error("內頁圖片清單格式錯誤，請重新儲存圖卡。");
    }
    const slides = custom.slides || [];
    if (slides.length > 8) {
      throw new Error("內頁圖片超過 8 張，整組名片最多 10 張，請先調整。");
    }
    const slidesHttps = Array.from(slides, (u, i) => imageUrl(u, "第 " + (i + 2) + " 張圖片", true));
    const endCoverHttps = imageUrl(custom.endCoverUrl, "末頁圖片");

    const bubbles = [];
    const barPad = {
      paddingTop: "12px",
      paddingBottom: "12px",
      paddingStart: "14px",
      paddingEnd: "14px"
    };

    // 第 1 張：半身照／自製封面（不疊字，滿版呈現；單排清爽聯絡底欄）
    const coverBtns = [];
    if (lineUrl) {
      coverBtns.push({ type: "button", style: "primary", color: mainColor, height: "sm", action: { type: "uri", label: "加 LINE", uri: lineUrl } });
    }
    if (telUrl) {
      coverBtns.push({
        type: "button",
        style: lineUrl ? "secondary" : "primary",
        color: lineUrl ? undefined : mainColor,
        height: "sm",
        action: { type: "uri", label: "打電話", uri: telUrl }
      });
    }
    if (!coverBtns.length) {
      coverBtns.push({ type: "button", style: "primary", color: mainColor, height: "sm", action: { type: "uri", label: "查看名片", uri: shareUrl } });
    }

    const coverBubble = {
      type: "bubble",
      size: "mega",
      hero: {
        type: "image",
        url: coverHttps,
        size: "full",
        aspectRatio: "2:3",
        aspectMode: "cover",
        action: { type: "uri", label: "打開完整名片", uri: shareUrl }
      },
      footer: Object.assign({
        type: "box",
        layout: "horizontal",
        spacing: "md",
        contents: coverBtns
      }, barPad)
    };
    bubbles.push(coverBubble);

    // 第 2～N 張：夥伴自製圖卡（不放任何按鈕，完整直式 2:3 居中呈現，避免底部多餘按鈕與裁切）
    slidesHttps.forEach((imgUrl, idx) => {
      bubbles.push({
        type: "bubble",
        size: "mega",
        styles: {
          body: { backgroundColor: "#F6F4EF" }
        },
        body: {
          type: "box",
          layout: "vertical",
          paddingAll: "0px",
          justifyContent: "center",
          contents: [
            {
              type: "image",
              url: imgUrl,
              size: "full",
              aspectRatio: "2:3",
              aspectMode: "cover",
              action: { type: "uri", label: "查看第 " + (idx + 2) + " 頁", uri: shareUrl }
            }
          ]
        }
      });
    });

    if (endCoverHttps) {
      // 自訂末頁圖卡：維持單排清爽底欄，與第 1 張完全等高齊平、不再擠三顆按鈕
      const endRow = [];
      if (bookingUrl) {
        endRow.push({ type: "button", style: "primary", color: accentColor, height: "sm", action: { type: "uri", label: "預約線上例會", uri: guestUrl } });
        endRow.push({ type: "button", style: "secondary", height: "sm", action: { type: "uri", label: "約喝杯咖啡", uri: bookingUrl } });
      } else {
        endRow.push({ type: "button", style: "primary", color: accentColor, height: "sm", action: { type: "uri", label: "預約華都更線上例會", uri: guestUrl } });
      }

      bubbles.push({
        type: "bubble",
        size: "mega",
        hero: {
          type: "image",
          url: endCoverHttps,
          size: "full",
          aspectRatio: "2:3",
          aspectMode: "cover",
          action: { type: "uri", label: "打開完整名片", uri: shareUrl }
        },
        footer: Object.assign({
          type: "box",
          layout: "horizontal",
          spacing: "md",
          contents: endRow
        }, barPad)
      });
    } else {
      // 預設最後一張：「想約喝杯咖啡認識我？」行動卡
      const coffeeBtns = [];
      if (bookingUrl) {
        coffeeBtns.push({
          type: "button",
          style: "primary",
          color: accentColor,
          height: "sm",
          action: { type: "uri", label: "線上挑時間約喝咖啡", uri: bookingUrl }
        });
      }
      const rowBtns = [];
      if (lineUrl) {
        rowBtns.push({
          type: "button",
          style: bookingUrl ? "secondary" : "primary",
          color: bookingUrl ? undefined : accentColor,
          height: "sm",
          action: { type: "uri", label: bookingUrl ? "加 LINE 聊聊" : "加 LINE 約喝杯咖啡", uri: lineUrl }
        });
      }
      if (telUrl) {
        rowBtns.push({
          type: "button",
          style: "secondary",
          height: "sm",
          action: { type: "uri", label: "打電話", uri: telUrl }
        });
      }
      if (rowBtns.length) {
        coffeeBtns.push({ type: "box", layout: "horizontal", spacing: "sm", contents: rowBtns });
      }
      coffeeBtns.push({
        type: "button",
        style: "link",
        height: "sm",
        color: mainColor,
        action: { type: "uri", label: "來華都更週三線上例會坐坐", uri: guestUrl }
      });

      bubbles.push({
        type: "bubble",
        size: "mega",
        body: {
          type: "box",
          layout: "vertical",
          spacing: "md",
          contents: [
            { type: "text", text: "BNI 華都更分會", size: "xs", color: accentColor, weight: "bold" },
            { type: "text", text: coffeeHeadline, size: "xl", weight: "bold", color: mainColor, wrap: true },
            { type: "text", text: coffeeNote, size: "sm", color: "#4A524F", wrap: true },
            {
              type: "box",
              layout: "vertical",
              backgroundColor: "#F7F5F2",
              cornerRadius: "md",
              paddingAll: "md",
              spacing: "xs",
              contents: [
                { type: "text", text: name + "｜" + profession, size: "sm", weight: "bold", color: mainColor, wrap: true },
                { type: "text", text: company, size: "xs", color: "#555555", wrap: true },
                ...(profile.specialty ? [{ type: "text", text: "專長服務：" + profile.specialty, size: "xs", color: "#555555", wrap: true }] : []),
                ...(profile.phone ? [{ type: "text", text: "手機：" + profile.phone, size: "xs", color: "#555555", wrap: true }] : []),
                ...(profile.email ? [{ type: "text", text: "Email：" + profile.email, size: "xs", color: "#555555", wrap: true }] : []),
                { type: "text", text: "每週三 " + cfg.meetingTime + " 線上例會（" + cfg.socialTime + " 交流），報名表邀請人請填「" + name + "」。", size: "xs", color: "#666666", wrap: true }
              ]
            }
          ]
        },
        footer: Object.assign({
          type: "box",
          layout: "vertical",
          spacing: "sm",
          contents: coffeeBtns
        }, barPad)
      });
    }

    const message = {
      type: "flex",
      altText: name + "｜" + company + "・" + coffeeHeadline,
      contents: { type: "carousel", contents: bubbles }
    };
    return checkPayload(message);
  }

  function buildTemplate(profile, cfg, lib) {
    const has = (items, key) => Object.prototype.hasOwnProperty.call(items, key);
    if (profile.theme && !has(lib.themes, profile.theme)) {
      throw new Error("選取的模板不存在，請重新選擇後再分享。");
    }
    const theme = lib.themes[profile.theme || "A"];
    const codes = chainCodes(profile, lib);
    const chains = codes.map(code => lib.chains[code]);
    if (!theme || chains.some(chain => !chain || !Array.isArray(chain.steps)) || !Array.isArray(lib.chapterChains)) {
      throw new Error("模板或產業鏈資料不足，請重新載入名片後再分享。");
    }
    const heroUrl = imageUrl(theme.flexHero, "模板建築背景", true);
    const total = 3 + codes.length;
    const page = n => String(n).padStart(2, "0") + " / " + String(total).padStart(2, "0");

    const mainColor = theme.main || "#0D3D38";
    const accentColor = theme.accent || "#CF2030";
    const shareUrl = cardUrl(profile, cfg, lib);
    const lineUrl = normalizeLineUrl(profile.lineUrl);
    const telUrl = safeTelUrl(profile.phone);
    const guestUrl = safeHttpsUrl(cfg.guestUrl, "https://hua-urban.com/guest/");
    const siteUrl = safeHttpsUrl(cfg.siteUrl, "https://hua-urban.com/");
    const photoUrl = imageUrl(profile.photo, "個人照片");

    const name = (profile.name || "華都更夥伴").trim().slice(0, 30);
    const company = (profile.company || "BNI 華都更分會").trim().slice(0, 48);
    const profession = (profile.profession || "都市更新與房產協作").trim().slice(0, 48);
    const slogan = (profile.slogan || "專業引薦，一起把好案子做好").trim().slice(0, 72);
    const specialty = (profile.specialty || profession).trim().slice(0, 60);

    const footerButtons = [];
    if (lineUrl) {
      footerButtons.push({ type: "button", style: "primary", color: mainColor, height: "sm", action: { type: "uri", label: "加 LINE", uri: lineUrl } });
    }
    if (telUrl) {
      footerButtons.push({
        type: "button",
        style: lineUrl ? "secondary" : "primary",
        color: lineUrl ? undefined : mainColor,
        height: "sm",
        action: { type: "uri", label: "打電話", uri: telUrl }
      });
    }

    const commonFooter = {
      type: "box",
      layout: "vertical",
      spacing: "sm",
      contents: [
        ...(footerButtons.length ? [{ type: "box", layout: "horizontal", spacing: "sm", contents: footerButtons }] : []),
        { type: "button", style: "link", height: "sm", color: mainColor, action: { type: "uri", label: "打開完整電子名片", uri: shareUrl } }
      ]
    };

    const contactLines = [];
    if (profile.phone && profile.phone.trim()) contactLines.push({ type: "text", text: "手機：" + profile.phone.trim(), size: "xs", color: "#555555", wrap: true });
    if (profile.email && profile.email.trim()) contactLines.push({ type: "text", text: "Email：" + profile.email.trim(), size: "xs", color: "#555555", wrap: true });

    const card1 = {
      type: "bubble",
      size: "mega",
      hero: {
        type: "image",
        url: heroUrl,
        size: "full",
        aspectRatio: "20:10",
        aspectMode: "cover",
        action: { type: "uri", label: "查看名片", uri: shareUrl }
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          { type: "text", text: page(1) + "   BNI 華都更分會", size: "xs", color: accentColor, weight: "bold" },
          { type: "text", text: name, size: "xxl", weight: "bold", color: mainColor, wrap: true },
          { type: "text", text: company, size: "sm", color: "#333333", wrap: true },
          ...(photoUrl ? [{ type: "image", url: photoUrl, size: "md", aspectRatio: "1:1", aspectMode: "cover" }] : []),
          { type: "text", text: "專業別：" + profession, size: "sm", color: mainColor, weight: "bold", wrap: true, margin: "sm" },
          { type: "text", text: slogan.replace(/\n+/g, " "), size: "md", color: "#1A211E", weight: "bold", wrap: true, margin: "md" },
          ...(contactLines.length ? [{ type: "separator", margin: "md" }, { type: "box", layout: "vertical", spacing: "xs", margin: "sm", contents: contactLines }] : [])
        ]
      },
      footer: commonFooter
    };

    // 同一組圖文規則套用到產業鏈、分會和邀請頁。紅底圖左側保留給可讀的白字。
    function illustratedHeading(url, labels, whiteLabels) {
      if (!url) return labels;
      const image = { type: "image", url, size: "full", aspectRatio: "15:7", aspectMode: "cover" };
      if (theme.code === "A") return [image, ...labels];
      if (theme.code === "B") return [...labels, image];
      return [{
        type: "box", layout: "vertical", paddingAll: "0px", backgroundColor: "#CF2030",
        contents: [
          { ...image, aspectRatio: "1080:531" },
          {
            type: "box", layout: "vertical", position: "absolute",
            offsetTop: "20%", offsetStart: "5%", offsetEnd: "52%", spacing: "xs",
            contents: whiteLabels.map(label => ({ ...label, color: "#FFFFFF", wrap: true }))
          }
        ]
      }];
    }

    const chainCards = chains.map((chain, index) => {
      const sceneUrl = chainSceneUrl(theme, codes[index], cfg);
      const pageText = { type: "text", text: page(index + 2) + "   我的產業鏈", size: "xs", color: accentColor, weight: "bold" };
      const title = { type: "text", text: chain.fullName, size: "xl", weight: "bold", color: mainColor, wrap: true };
      if (sceneUrl && theme.code === "C" &&
          (typeof chain.nameLine1 !== "string" || typeof chain.nameLine2 !== "string" ||
           !chain.nameLine1.trim() || !chain.nameLine2.trim())) {
        throw new Error("產業鏈標題資料不足，請重新載入名片。");
      }
      const heading = illustratedHeading(sceneUrl, [pageText, title], [
        pageText,
        { type: "text", text: chain.nameLine1, size: "md", weight: "bold" },
        { type: "text", text: chain.nameLine2, size: "md", weight: "bold" }
      ]);
      return {
        type: "bubble",
        size: "mega",
        body: {
          type: "box",
          layout: "vertical",
          spacing: "sm",
          contents: [
            ...heading,
            { type: "text", text: chain.lead, size: "sm", color: "#444444", wrap: true, margin: "sm" },
            { type: "separator", margin: "md" },
            { type: "box", layout: "vertical", spacing: "xs", margin: "sm", contents: chain.steps.map(([h, d]) => ({ type: "text", text: h + "：" + d, size: "sm", color: "#222222", wrap: true })) },
            ...(chain.tail ? [{ type: "text", text: chain.tail, size: "sm", color: "#444444", wrap: true }] : []),
            { type: "separator", margin: "md" },
            { type: "text", text: "找我處理：" + specialty, size: "sm", weight: "bold", color: accentColor, wrap: true, margin: "sm" }
          ]
        },
        footer: commonFooter
      };
    });

    const chapterTitle = { type: "text", text: "BNI 華都更分會", size: "lg", weight: "bold", color: mainColor, wrap: true };
    const chapterTopic = { type: "text", text: "以都市更新為主題的商務分會", size: "sm", weight: "bold", color: mainColor, wrap: true };
    const chapterPage = { type: "text", text: page(total - 1), size: "xs", weight: "bold", color: accentColor };
    const chapterHeading = illustratedHeading(closingSceneUrl(theme, 2, cfg), [
      chapterPage, chapterTitle, chapterTopic
    ], [
      { ...chapterPage, text: chapterPage.text + "   BNI" },
      { ...chapterTitle, text: "華都更分會", size: "md" }
    ]);
    if (theme.code === "C") chapterHeading.push(chapterTopic);
    const card3 = {
      type: "bubble",
      size: "mega",
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          ...chapterHeading,
          { type: "text", text: "我們做都更和老屋改建。設計、建材、法律、金融，碰到案子互相引薦。", size: "sm", color: "#444444", wrap: true },
          { type: "text", text: "50 多位夥伴，五條產業鏈：", size: "sm", weight: "bold", color: mainColor, wrap: true },
          { type: "box", layout: "vertical", spacing: "xs", margin: "sm", contents: lib.chapterChains.map((c) => ({ type: "text", text: "• " + c, size: "sm", color: "#222222", wrap: true })) },
          { type: "text", text: "加入華都更　大家都更好了", size: "sm", weight: "bold", color: mainColor, align: "center", margin: "md" }
        ]
      },
      footer: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          { type: "button", style: "secondary", height: "sm", action: { type: "uri", label: "前往分會網站", uri: siteUrl } },
          { type: "button", style: "link", height: "sm", color: mainColor, action: { type: "uri", label: "打開完整電子名片", uri: shareUrl } }
        ]
      }
    };

    const invitePage = { type: "text", text: page(total), size: "xs", color: accentColor, weight: "bold" };
    const inviteQuestion = { type: "text", text: "想多認識華都更？", size: "sm", color: accentColor, weight: "bold", wrap: true };
    const inviteTitle = { type: "text", text: "來線上例會坐坐", size: "xl", weight: "bold", color: mainColor, wrap: true };
    const inviteHeading = illustratedHeading(closingSceneUrl(theme, 3, cfg), [
      { ...inviteQuestion, text: invitePage.text + "   " + inviteQuestion.text }, inviteTitle
    ], [
      invitePage, { ...inviteQuestion, size: "xs" }, { ...inviteTitle, size: "sm" }
    ]);
    const card4 = {
      type: "bubble",
      size: "mega",
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          ...inviteHeading,
          { type: "text", text: "先來聽一次，認識做都更和老屋改建的夥伴。在家用電腦或手機就能參加。", size: "sm", color: "#444444", wrap: true },
          {
            type: "box",
            layout: "vertical",
            backgroundColor: "#F6F6F6",
            cornerRadius: "md",
            paddingAll: "md",
            margin: "md",
            contents: [
              { type: "text", text: "每週三・線上舉行", size: "xs", color: "#555555", align: "center" },
              { type: "text", text: cfg.meetingTime, size: "xl", weight: "bold", color: accentColor, align: "center" },
              { type: "text", text: cfg.socialTime + " 開始商務交流", size: "xs", color: "#555555", align: "center" }
            ]
          },
          { type: "text", text: "報名表的邀請人請填「" + name + "」。想先問問，直接找我就好。", size: "sm", weight: "bold", color: mainColor, wrap: true, margin: "md" }
        ]
      },
      footer: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          { type: "button", style: "primary", color: accentColor, height: "sm", action: { type: "uri", label: "預約來賓體驗", uri: guestUrl } },
          { type: "button", style: "link", height: "sm", color: mainColor, action: { type: "uri", label: "打開完整名片", uri: shareUrl } }
        ]
      }
    };

    const message = {
      type: "flex",
      altText: name + "｜" + company + "・BNI 華都更電子名片",
      contents: { type: "carousel", contents: [card1, ...chainCards, card3, card4] }
    };
    return checkPayload(message);
  }

  function build(profile, config, dataLib) {
    const cfg = config || window.HUA_CARD_CONFIG;
    const lib = dataLib || window.HUA_CARD_DATA;
    if (!profile || typeof profile !== "object" || !cfg) {
      throw new Error("名片或模板資料不足，請重新載入名片後再分享。");
    }
    if (profile.mode !== "custom" && (!lib || !lib.themes || !lib.chains)) {
      throw new Error("模板資料不足，請重新載入名片後再分享。");
    }
    const hasValue = value => value != null && (typeof value !== "string" || !!value.trim());
    if (!safeHttpsUrl(cfg.publicUrl, "")) {
      throw new Error("完整名片網址必須是有效的 HTTPS 網址，請確認網站設定。");
    }
    if (hasValue(profile.lineUrl) && !normalizeLineUrl(profile.lineUrl)) {
      throw new Error("LINE 連結或 ID 格式錯誤，請編輯名片後再分享。");
    }
    if (profile.mode === "custom" && hasValue(profile.bookingUrl) && !safeHttpsUrl(profile.bookingUrl, "")) {
      throw new Error("咖啡預約連結必須是有效的 HTTPS 網址，請編輯後再分享。");
    }
    if (hasValue(cfg.guestUrl) && !safeHttpsUrl(cfg.guestUrl, "")) {
      throw new Error("例會預約網址必須是有效的 HTTPS 網址，請確認網站設定。");
    }
    if (hasValue(cfg.siteUrl) && !safeHttpsUrl(cfg.siteUrl, "")) {
      throw new Error("分會網站網址必須是有效的 HTTPS 網址，請確認網站設定。");
    }
    if (profile.mode === "custom") {
      return buildCustom(profile, cfg, lib);
    }
    return buildTemplate(profile, cfg, lib);
  }

  return { build, safeHttpsUrl, safeTelUrl, normalizeLineUrl, chainCodes, cardUrl };
})();
