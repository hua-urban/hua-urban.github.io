// 自己設計模式：依專業別自動配對不同色系與構圖（支援 9 種風格自由切換，避免全分會撞衫）
window.HuaCardPrompts = (() => {
  "use strict";

  const STYLES = [
    {
      id: "arch",
      name: "建築水泥風",
      desc: "淺水泥灰底＋炭黑粗襯線字＋紅磚橘細線點綴，像建築專刊，大量留白，幾何結構俐落。",
      variants: [
        "淺水泥灰底配炭黑大字，只用一道紅磚橘細線點綴。",
        "冷白石材底配深石墨灰大字，加上細長建築尺規線條。",
        "溫灰清水模質感底配純黑襯線標題，角落少量赤陶紅點綴。"
      ]
    },
    {
      id: "interior",
      name: "藝廊暖木風",
      desc: "暖米亞麻紙底＋胡桃木深棕字＋柔光空間感，不對稱畫冊排版，留白充足。",
      variants: [
        "暖米亞麻紙底配胡桃木深棕字，帶柔光留白與不對稱編排。",
        "燕麥白底配深可可棕標題與淺沙金細線，像空間攝影畫冊。",
        "溫潤霧白底配暖炭灰字與木質色塊，構圖安靜耐看。"
      ]
    },
    {
      id: "craft",
      name: "職人霧黑風",
      desc: "霧黑炭灰底＋工程橘或暖黃重點色＋粗體黑體大字，線條俐落硬派。",
      variants: [
        "霧黑炭灰底配純白粗黑體大字，重點用工程橘色條標出。",
        "深鋼鐵灰底配亮白字體與暖琥珀黃細線，呈現工程職人俐落感。",
        "消光黑底配淺銀灰細線與單一亮橘標籤，對比強烈好讀。"
      ]
    },
    {
      id: "estate",
      name: "都會地產畫報風",
      desc: "象牙白底＋墨綠或深藍＋香檳金細線，半身照為主視覺，像精品地產雜誌。",
      variants: [
        "象牙白底配深森林綠標題與極細香檳金分隔線，半身照佔大片視覺。",
        "暖白紙底配深酒紅標題與炭黑內文，雜誌封面式大留白構圖。",
        "柔米白底配深墨藍字體與細灰線框，乾淨都會感。"
      ]
    },
    {
      id: "rental",
      name: "日光生活誌風",
      desc: "奶油白底＋陶土暖橘或鼠尾草綠點綴，自然光感，親切有家的溫度。",
      variants: [
        "奶油白底配鼠尾草綠標題與陶土暖橘色塊點綴，明亮親切。",
        "暖米白底配陽光杏橘重點與深橄欖綠文字，自然光生活誌風格。",
        "淺亞麻白底配暖棕色大字與柔和圓角區塊，有居家的安心感。"
      ]
    },
    {
      id: "legal",
      name: "經典書刊海軍藍",
      desc: "紙白底＋海軍深藍＋霧金細框＋端莊明體字，沉穩可信賴。",
      variants: [
        "純淨紙白底配海軍深藍明體標題與霧金細框，版面莊重平衡。",
        "象牙白底配深普魯士藍字體與極細雙線裝飾，經典出版物風格。"
      ]
    },
    {
      id: "finance",
      name: "私銀年報深藍金",
      desc: "深午夜藍底＋純白數字與細白分隔線＋淡金點綴，低調有份量。",
      variants: [
        "深午夜藍底配純白大字與淡香檳金細線，像私人銀行年報。",
        "深墨綠底配象牙白標題與霧金細分隔線，沉穩俐落。",
        "深炭藍底配乾淨純白無襯線字體與單一銀灰線條，專業有份量。"
      ]
    },
    {
      id: "tech",
      name: "當代撞色海報風",
      desc: "純白或深墨底配單一鮮明撞色（鈷藍或珊瑚紅），現代大字排版，辨識度高。",
      variants: [
        "純白底配純黑特粗標題與鮮明鈷藍色塊點綴，現代設計海報感。",
        "深墨黑底配純白大字與單一電光藍細線，極簡科技感但不加霓虹光暈。",
        "淺冷灰底配深黑大字與珊瑚紅色塊，俐落搶眼。"
      ]
    },
    {
      id: "edu",
      name: "清新編輯風",
      desc: "淺暖白底＋靛藍與芥末黃點綴，像現代專欄或人物專訪封面，好親近。",
      variants: [
        "淺暖白底配柔和靛藍標題與少量芥末黃螢光筆色塊，像人物專訪封面。",
        "米白紙底配深青綠文字與暖珊瑚橘小標，親切明快有閱讀感。"
      ]
    }
  ];

  const STYLE_MAP = {};
  STYLES.forEach((s) => { STYLE_MAP[s.id] = s; });

  function val(s, fallback) {
    const t = String(s || "").trim();
    return t || fallback;
  }

  function detectStyleId(profession, chainCode) {
    const p = String(profession || "");
    if (/建築|都更|危老|估價|鑑定|土地開發|地主召集|營造/.test(p)) return "arch";
    if (/室內設計|軟裝|大板磚|磁磚|建材|家電|商務中心|廚具|燈飾|裝修/.test(p)) return "interior";
    if (/工程|鋼結構|蒸氣|熱能|回收|鐵網|水電|空調|泥作|農地廠房/.test(p)) return "craft";
    if (/包租|代管|老屋翻新|隔套|置產|投資客/.test(p)) return "rental";
    if (/仲介|代銷|高資產房地產|商辦/.test(p)) return "estate";
    if (/法律|法務|律師|地政士|代書|會計/.test(p)) return "legal";
    if (/貸款|房貸|金融|財務|理財|人壽|保險|資產傳承|證券/.test(p)) return "finance";
    if (/軟體|ERP|AI|物流|資通訊|系統|行銷|影音|攝影|網站|人力派遣/.test(p)) return "tech";
    if (/教育|諮詢|天賦|家教|韓語|培訓|美業|餐飲|醫療|長照/.test(p)) return "edu";
    if (chainCode === "A") return "arch";
    if (chainCode === "B") return "rental";
    if (chainCode === "C") return "legal";
    if (chainCode === "D") return "craft";
    return "estate";
  }

  function pickPaletteLine(styleObj, memberNo) {
    const list = styleObj.variants || [styleObj.desc];
    const n = parseInt(String(memberNo || "0").replace(/\D/g, ""), 10) || 0;
    return list[n % list.length];
  }

  function resolveStyle(info, styleChoice) {
    const autoId = detectStyleId(info && info.profession, info && info.chainCode);
    const chosenId = (styleChoice && STYLE_MAP[styleChoice]) ? styleChoice : autoId;
    const obj = STYLE_MAP[chosenId] || STYLES[0];
    return {
      autoId,
      autoName: (STYLE_MAP[autoId] || STYLES[0]).name,
      id: obj.id,
      name: obj.name,
      paletteLine: pickPaletteLine(obj, info && info.memberNo),
      isAuto: !styleChoice || styleChoice === "auto"
    };
  }

  function buildFromForm(info, styleChoice) {
    const name = val(info.name, "你的姓名");
    const company = val(info.company, "你的公司或品牌");
    const profession = val(info.profession, "你的專業別");
    const slogan = val(info.slogan, "一句話說明你的服務").replace(/\r?\n+/g, " ");
    const specialty = val(info.specialty, "主要服務項目");
    const chainName = val(info.chainName, "BNI 華都更分會");
    const st = resolveStyle(info, styleChoice);

    const p1 = [
      "請幫我設計一張直式 2:3（1040×1560）電子名片【第 1 張：封面】。",
      "",
      "風格與配色（" + st.name + "）：",
      "- " + st.paletteLine,
      "- 以我附上的個人半身照為主，留白乾淨，手機上大字好讀，不要霓虹光暈與花俏邊框。",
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
      "延續第 1 張的「" + st.name + "」配色與字體，設計直式 2:3（1040×1560）電子名片【第 2 張：服務介紹】。",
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
      "延續前兩張「" + st.name + "」風格，設計直式 2:3（1040×1560）電子名片【第 3 張：案例與合作】。",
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

    return {
      style: st,
      items: [
        { key: "p1", label: "第 1 張｜封面", tip: "附上半身照一起貼給 ChatGPT 或 Gemini。", text: p1 },
        { key: "p2", label: "第 2 張｜服務", tip: "在同個對話貼上，會延續第 1 張風格。", text: p2 },
        { key: "p3", label: "第 3 張｜案例", tip: "想加幾張就生幾張，存好圖在下方上傳。", text: p3 }
      ]
    };
  }

  function buildFromBizCard(info, styleChoice) {
    const name = val(info.name, "");
    const profession = val(info.profession, "");
    const chainName = val(info.chainName, "BNI 華都更分會");
    const st = resolveStyle(info, styleChoice);
    const useCardColor = !styleChoice || styleChoice === "auto";
    const styleLine = useCardColor
      ? "- 優先延續我紙本名片原本的品牌色；若原名片底色太單調，改用「" + st.name + "」：" + st.paletteLine
      : "- 風格改採「" + st.name + "」：" + st.paletteLine;
    const refLine = name
      ? "- 核對用字：" + name + (profession ? "（" + profession + "）" : "") + "，避免辨識錯字。"
      : "- 名片文字請逐字核對，避免錯別字。";

    const p1 = [
      "我會附上【紙本名片照片】（若有一起附【個人半身照】，請當主角）。",
      "請先讀懂我名片上的姓名、公司、職稱與業務，設計直式 2:3（1040×1560）電子名片【第 1 張：封面】。",
      "",
      "要求：",
      "- 繁體中文，姓名、公司、職稱照名片寫，不改字不漏字。",
      refLine,
      "- 依名片寫一句 12～18 字短標語；角落加小標「BNI 華都更分會」。",
      styleLine,
      "- 乾淨留白，不要霓虹光暈，最底部留 12% 空白。"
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

    return {
      style: st,
      items: [
        { key: "p1", label: "第 1 張｜封面", tip: "先傳紙本名片照（可加半身照），再貼這段。", text: p1 },
        { key: "p2", label: "第 2 張｜服務", tip: "同個對話貼上，AI 會照名片整理 3 項服務。", text: p2 },
        { key: "p3", label: "第 3 張｜引薦", tip: "同個對話貼上，可加傳作品照。", text: p3 }
      ]
    };
  }

  function buildAll(info, sourceMode, styleChoice) {
    if (sourceMode === "bizcard") return buildFromBizCard(info || {}, styleChoice);
    return buildFromForm(info || {}, styleChoice);
  }

  return { STYLES, detectStyleId, resolveStyle, buildAll };
})();
