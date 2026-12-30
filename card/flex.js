// LINE Flex Carousel（四張滑動電子名片）產生與格式檢查器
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
    // 若夥伴只填了 LINE ID（例如 @abc 或 joan123），自動轉成官方加好友網址
    const clean = s.replace(/\s+/g, "");
    if (/^@[A-Za-z0-9._-]+$/.test(clean)) {
      return safeHttpsUrl("https://line.me/R/ti/p/" + encodeURIComponent(clean), "");
    }
    if (/^[A-Za-z0-9._-]{3,40}$/.test(clean)) {
      return safeHttpsUrl("https://line.me/ti/p/~" + encodeURIComponent(clean), "");
    }
    return "";
  }

  function build(profile, config, dataLib) {
    const cfg = config || window.HUA_CARD_CONFIG;
    const lib = dataLib || window.HUA_CARD_DATA;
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
      footerButtons.push({
        type: "button",
        style: "primary",
        color: mainColor,
        height: "sm",
        action: { type: "uri", label: "加 LINE", uri: lineUrl }
      });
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
        ...(footerButtons.length
          ? [{ type: "box", layout: "horizontal", spacing: "sm", contents: footerButtons }]
          : []),
        {
          type: "button",
          style: "link",
          height: "sm",
          color: mainColor,
          action: { type: "uri", label: "打開完整電子名片", uri: shareUrl }
        }
      ]
    };

    const contactLines = [];
    if (profile.phone && profile.phone.trim()) {
      contactLines.push({ type: "text", text: "手機：" + profile.phone.trim(), size: "xs", color: "#555555", wrap: true });
    }
    if (profile.email && profile.email.trim()) {
      contactLines.push({ type: "text", text: "Email：" + profile.email.trim(), size: "xs", color: "#555555", wrap: true });
    }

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
          ...(contactLines.length
            ? [{ type: "separator", margin: "md" }, { type: "box", layout: "vertical", spacing: "xs", margin: "sm", contents: contactLines }]
            : [])
        ]
      },
      footer: commonFooter
    };

    const chainStepLines = chain.steps.map(([head, desc]) => ({
      type: "text",
      text: head + "：" + desc,
      size: "sm",
      color: "#222222",
      wrap: true
    }));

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
          { type: "box", layout: "vertical", spacing: "xs", margin: "sm", contents: chainStepLines },
          { type: "separator", margin: "md" },
          { type: "text", text: "找我處理：" + specialty, size: "sm", weight: "bold", color: accentColor, wrap: true, margin: "sm" }
        ]
      },
      footer: commonFooter
    };

    const chapterList = lib.chapterChains.map((c) => ({
      type: "text",
      text: "• " + c,
      size: "sm",
      color: "#222222",
      wrap: true
    }));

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
          { type: "box", layout: "vertical", spacing: "xs", margin: "sm", contents: chapterList },
          { type: "text", text: "加入華都更，大家都更好了", size: "sm", weight: "bold", color: mainColor, align: "center", margin: "md" }
        ]
      },
      footer: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          {
            type: "button",
            style: "secondary",
            height: "sm",
            action: { type: "uri", label: "前往分會網站", uri: siteUrl }
          },
          {
            type: "button",
            style: "link",
            height: "sm",
            color: mainColor,
            action: { type: "uri", label: "打開完整電子名片", uri: shareUrl }
          }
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
          {
            type: "button",
            style: "primary",
            color: accentColor,
            height: "sm",
            action: { type: "uri", label: "預約來賓體驗", uri: guestUrl }
          },
          {
            type: "button",
            style: "link",
            height: "sm",
            color: mainColor,
            action: { type: "uri", label: "打開 " + name + " 的名片", uri: shareUrl }
          }
        ]
      }
    };

    const message = {
      type: "flex",
      altText: name + "｜" + company + "・BNI 華都更電子名片",
      contents: {
        type: "carousel",
        contents: [card1, card2, card3, card4]
      }
    };

    const size = bytes(message.contents);
    if (size > 50000) {
      throw new Error("名片分享資料超過 LINE 大小上限，請精簡文字後再試。");
    }
    return message;
  }

  return { build, safeHttpsUrl, safeTelUrl, normalizeLineUrl };
})();
