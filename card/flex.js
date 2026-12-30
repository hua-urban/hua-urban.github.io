// LINE Flex Carousel（支援「三款預設模板 4 張」與「自己設計 2～10 張含想約喝杯咖啡認識我」）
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

  function safeTelUrl(phone) {
    if (typeof phone !== "string") return "";
    const digits = phone.replace(/[^\d+]/g, "");
    if (!digits || digits.length < 7) return "";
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

  function buildCustom(profile, cfg, lib) {
    const custom = profile.custom || {};
    const mainColor = "#1F2421";
    const accentColor = "#C8102E";
    const shareUrl = profile.memberNo
      ? cfg.publicUrl + "?id=" + encodeURIComponent(profile.memberNo)
      : cfg.publicUrl;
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

    const coverHttps = safeHttpsUrl(custom.coverUrl, "") || safeHttpsUrl(profile.photo, "") || lib.themes.A.flexHero;
    const slidesHttps = (Array.isArray(custom.slides) ? custom.slides : [])
      .map((u) => safeHttpsUrl(u, ""))
      .filter(Boolean)
      .slice(0, 8);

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

    const endCoverHttps = safeHttpsUrl(custom.endCoverUrl, "");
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
                { type: "text", text: "每週三 " + cfg.meetingTime + " 線上例會（邀請人請填「" + name + "」）", size: "xs", color: "#666666", wrap: true }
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
    if (bytes(message.contents) > 50000) {
      throw new Error("名片分享資料超過 LINE 上限，請減少圖卡張數或精簡文字。");
    }
    return message;
  }

  function buildTemplate(profile, cfg, lib) {
    const theme = lib.themes[profile.theme] || lib.themes.A;
    const chain = lib.chains[profile.chainCode] || lib.chains.E;

    const mainColor = theme.main || "#0D3D38";
    const accentColor = theme.accent || "#CF2030";
    const shareUrl = profile.memberNo
      ? cfg.publicUrl + "?id=" + encodeURIComponent(profile.memberNo)
      : cfg.publicUrl;
    const lineUrl = normalizeLineUrl(profile.lineUrl);
    const telUrl = safeTelUrl(profile.phone);
    const guestUrl = safeHttpsUrl(cfg.guestUrl, "https://hua-urban.com/guest/");
    const siteUrl = safeHttpsUrl(cfg.siteUrl, "https://hua-urban.com/");

    const name = (profile.name || "華都更夥伴").trim().slice(0, 30);
    const company = (profile.company || "BNI 華都更分會").trim().slice(0, 48);
    const profession = (profile.profession || "都市更新與房產協作").trim().slice(0, 48);
    const slogan = (profile.slogan || "專業引薦，一起把好案子做好").trim().slice(0, 72);
    const specialty = (profile.specialty || profession).trim().slice(0, 48);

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
        url: theme.flexHero,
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
          { type: "text", text: "01 / 04   BNI 華都更分會", size: "xs", color: accentColor, weight: "bold" },
          { type: "text", text: name, size: "xxl", weight: "bold", color: mainColor, wrap: true },
          { type: "text", text: company, size: "sm", color: "#333333", wrap: true },
          { type: "text", text: "專業別：" + profession, size: "sm", color: mainColor, weight: "bold", wrap: true, margin: "sm" },
          { type: "text", text: slogan.replace(/\n+/g, " "), size: "md", color: "#1A211E", weight: "bold", wrap: true, margin: "md" },
          ...(contactLines.length ? [{ type: "separator", margin: "md" }, { type: "box", layout: "vertical", spacing: "xs", margin: "sm", contents: contactLines }] : [])
        ]
      },
      footer: commonFooter
    };

    const card2 = {
      type: "bubble",
      size: "mega",
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          { type: "text", text: "02 / 04   我的產業鏈", size: "xs", color: accentColor, weight: "bold" },
          { type: "text", text: chain.fullName, size: "xl", weight: "bold", color: mainColor, wrap: true },
          { type: "text", text: chain.lead, size: "sm", color: "#444444", wrap: true, margin: "sm" },
          { type: "separator", margin: "md" },
          { type: "box", layout: "vertical", spacing: "xs", margin: "sm", contents: chain.steps.map(([h, d]) => ({ type: "text", text: h + "：" + d, size: "sm", color: "#222222", wrap: true })) },
          { type: "separator", margin: "md" },
          { type: "text", text: "找我處理：" + specialty, size: "sm", weight: "bold", color: accentColor, wrap: true, margin: "sm" }
        ]
      },
      footer: commonFooter
    };

    const card3 = {
      type: "bubble",
      size: "mega",
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          { type: "text", text: "03 / 04   BNI 華都更分會", size: "xs", color: accentColor, weight: "bold" },
          { type: "text", text: "以都市更新為主題的商務分會", size: "lg", weight: "bold", color: mainColor, wrap: true },
          { type: "text", text: "我們做都更和老屋改建。設計、建材、法律、金融，碰到案子互相引薦。", size: "sm", color: "#444444", wrap: true },
          { type: "box", layout: "vertical", spacing: "xs", margin: "sm", contents: lib.chapterChains.map((c) => ({ type: "text", text: "• " + c, size: "sm", color: "#222222", wrap: true })) },
          { type: "text", text: "加入華都更，大家都更好了", size: "sm", weight: "bold", color: mainColor, align: "center", margin: "md" }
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

    const card4 = {
      type: "bubble",
      size: "mega",
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          { type: "text", text: "04 / 04   想多認識華都更？", size: "xs", color: accentColor, weight: "bold" },
          { type: "text", text: "來線上例會坐坐", size: "xl", weight: "bold", color: mainColor, wrap: true },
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
          { type: "text", text: "報名表的邀請人請填「" + name + "」", size: "sm", weight: "bold", color: mainColor, wrap: true, margin: "md" }
        ]
      },
      footer: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          { type: "button", style: "primary", color: accentColor, height: "sm", action: { type: "uri", label: "預約來賓體驗", uri: guestUrl } },
          { type: "button", style: "link", height: "sm", color: mainColor, action: { type: "uri", label: "打開 " + name + " 的名片", uri: shareUrl } }
        ]
      }
    };

    const message = {
      type: "flex",
      altText: name + "｜" + company + "・BNI 華都更電子名片",
      contents: { type: "carousel", contents: [card1, card2, card3, card4] }
    };
    if (bytes(message.contents) > 50000) {
      throw new Error("名片分享資料超過 LINE 大小上限，請精簡文字後再試。");
    }
    return message;
  }

  function build(profile, config, dataLib) {
    const cfg = config || window.HUA_CARD_CONFIG;
    const lib = dataLib || window.HUA_CARD_DATA;
    if (profile && profile.mode === "custom") {
      return buildCustom(profile, cfg, lib);
    }
    return buildTemplate(profile, cfg, lib);
  }

  return { build, safeHttpsUrl, safeTelUrl, normalizeLineUrl };
})();
