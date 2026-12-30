// 自己設計模式：複製生圖指令，由夥伴在常用 AI 工具生完圖再上傳
window.HuaCardPrompts = (() => {
  "use strict";

  function val(s, fallback) {
    const t = String(s || "").trim();
    return t || fallback;
  }

  function buildFromForm(info) {
    const name = val(info.name, "你的姓名");
    const company = val(info.company, "你的公司或品牌");
    const profession = val(info.profession, "你的專業別");
    const slogan = val(info.slogan, "一句話說明你的服務").replace(/\r?\n+/g, " ");
    const specialty = val(info.specialty, "主要服務項目");
    const chainName = val(info.chainName, "BNI 華都更分會");

    const p1 = [
      "請幫我設計一張直式 2:3（1040×1560）電子名片【第 1 張：封面】。",
      "",
      "畫面要求：",
      "- 以我附上的個人半身照為主，留白乾淨，手機上大字好讀。",
      "- 配色沉穩（暖白、深灰或深綠），少量酒紅點綴，不要霓虹光暈與花俏邊框。",
      "- 全部用繁體中文，字體筆畫正確，卡片最底部保留 12% 空白。",
      "",
      "放上文字：",
      "- 姓名：" + name,
      "- 公司：" + company,
      "- 專業別：" + profession,
      "- 一句話：" + slogan,
      "- 角落小標：BNI 華都更分會"
    ].join("\n");

    const p2 = [
      "延續第 1 張的配色與字體，設計直式 2:3（1040×1560）電子名片【第 2 張：服務介紹】。",
      "",
      "排版要求：",
      "- 給手機滑動看，大字清楚，分成 3 塊、留白足夠，不要塞滿小字。",
      "- 全部用繁體中文。",
      "",
      "放上文字：",
      "- 頂部：" + name + "｜" + profession,
      "- 主標：我可以幫你處理什麼？",
      "- 服務項目：" + specialty,
      "- 產業鏈：" + chainName,
      "- 結語：身邊有需要的人，歡迎找我聊聊。"
    ].join("\n");

    const p3 = [
      "延續前兩張風格，設計直式 2:3（1040×1560）電子名片【第 3 張：案例與合作】。",
      "",
      "排版要求：",
      "- 乾淨有條理，手機一屏看完；若我有附作品照請直接融入，不要加花邊。",
      "- 全部用繁體中文。",
      "",
      "放上文字：",
      "- 頂部：" + company,
      "- 主標：我正在找這樣的合作夥伴",
      "- 強項：" + specialty,
      "- 標語：" + slogan
    ].join("\n");

    return [
      { key: "p1", label: "第 1 張｜封面", tip: "附上半身照一起貼給 ChatGPT 或 Gemini。", text: p1 },
      { key: "p2", label: "第 2 張｜服務", tip: "在同個對話貼上，會延續第 1 張風格。", text: p2 },
      { key: "p3", label: "第 3 張｜案例", tip: "想加幾張就生幾張，存好圖在下方上傳。", text: p3 }
    ];
  }

  function buildFromBizCard(info) {
    const name = val(info.name, "");
    const profession = val(info.profession, "");
    const chainName = val(info.chainName, "BNI 華都更分會");
    const refLine = name
      ? "- 核對用字：" + name + (profession ? "（" + profession + "）" : "") + "，避免辨識錯字。"
      : "- 名片文字請逐字核對，避免錯別字。";

    const p1 = [
      "我會附上【紙本名片照片】（若有一起附【個人半身照】，請當主角）。",
      "請先讀懂我名片上的姓名、公司、職稱與色系，設計直式 2:3（1040×1560）電子名片【第 1 張：封面】。",
      "",
      "要求：",
      "- 繁體中文，姓名、公司、職稱照名片寫，不改字不漏字。",
      refLine,
      "- 依名片寫一句 12～18 字短標語；角落加小標「BNI 華都更分會」。",
      "- 延續原本名片的色系，乾淨留白，不要霓虹光暈，最底部留 12% 空白。"
    ].join("\n");

    const p2 = [
      "照剛剛上傳的【紙本名片照片】，延續第 1 張風格，設計直式 2:3（1040×1560）【第 2 張：專業服務】。",
      "",
      "要求：",
      "- 從紙本名片整理出 3 項最清楚的服務重點，大字條列，5 秒看懂。",
      "- 頂部標示我的姓名與專業別，底部加註「" + chainName + "」。",
      "- 繁體中文，分 3 塊、留白足夠，不要塞滿小字。"
    ].join("\n");

    const p3 = [
      "延續前兩張風格，照【紙本名片照片】的專業領域，設計直式 2:3（1040×1560）【第 3 張：理想引薦】。",
      "",
      "要求：",
      "- 主標：我正在找這樣的合作夥伴",
      "- 列出 3 種最適合介紹給我的客戶或合作對象。",
      "- 若我有附作品照請直接融入；繁體中文，手機一屏看完。"
    ].join("\n");

    return [
      { key: "p1", label: "第 1 張｜封面", tip: "先傳紙本名片照（可加半身照），再貼這段。", text: p1 },
      { key: "p2", label: "第 2 張｜服務", tip: "同個對話貼上，AI 會照名片整理 3 項服務。", text: p2 },
      { key: "p3", label: "第 3 張｜引薦", tip: "同個對話貼上，可加傳作品照。", text: p3 }
    ];
  }

  function buildAll(info, sourceMode) {
    if (sourceMode === "bizcard") return buildFromBizCard(info || {});
    return buildFromForm(info || {});
  }

  return { buildAll };
})();
