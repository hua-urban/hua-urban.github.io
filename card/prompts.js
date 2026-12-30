// 自己設計模式：依專業別自動配對不同色系與構圖，並帶入華都更完整產業鏈四步敘述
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

  function formatChainBlock(info) {
    const ch = info.chain || null;
    const fullName = val((ch && ch.fullName) || info.chainName, "房產金融Ｘ品牌經營鏈");
    const lead = val(ch && ch.lead, "案子從頭到尾的關鍵環節，都有同組跨業夥伴接力協助。");
    const steps = (ch && Array.isArray(ch.steps) && ch.steps.length)
      ? ch.steps.map((s) => "  • 【" + s[0] + "】" + s[1]).join("\n")
      : "  • 串聯上下游專業夥伴，一站式對接解決關鍵卡點";
    const tail = val(ch && ch.tail, "跨業合作，把案子一次做到位。").replace(/\r?\n+/g, "");
    return [
      "- 區標：我的產業鏈｜" + fullName,
      "- 導語：" + lead,
      "- 四步接力（請用清楚橫線條列，開頭單字放大加粗）：",
      steps,
      "- 結尾金句：" + tail
    ].join("\n");
  }

  function buildFromForm(info, styleChoice) {
    const name = val(info.name, "你的姓名");
    const company = val(info.company, "你的公司或品牌");
    const profession = val(info.profession, "你的專業別");
    const slogan = val(info.slogan, "一句話說明你的服務").replace(/\r?\n+/g, " ");
    const specialty = val(info.specialty, "主要服務項目");
    const st = resolveStyle(info, styleChoice);
    const chainBlock = formatChainBlock(info);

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
      "延續第 1 張「" + st.name + "」的配色與字體，設計直式 2:3（1040×1560）電子名片【第 2 張：服務項目與我的產業鏈】。",
      "",
      "版面份量要求（重要）：",
      "- 整張版面要充實平衡、像專業簡報頁（文字區塊與留白約 6:4），絕不要空蕩蕩只印三四行字！",
      "- 上下分成兩大清晰區塊，加上細分隔線、編號標籤與色條點綴；全部使用繁體中文。",
      "",
      "【上半區：個人三大具體服務】",
      "- 頂部小標：" + name + "｜" + profession,
      "- 主標題：我可以幫你處理什麼？",
      "- 請依我的專業別「" + profession + "」與主要服務「" + specialty + "」，自動拆解並寫出 3 個具體的服務項目，用 01 / 02 / 03 編號排開（每項都要有「4～8 字粗體小標」＋「12～20 字說明能解決什麼實際問題」，不要只照抄一行字！）。",
      "",
      "【下半區：我的華都更產業鏈實力】",
      chainBlock,
      "- 底部醒目色條：找我處理：" + specialty
    ].join("\n");

    const p3 = [
      "延續前兩張「" + st.name + "」風格，設計直式 2:3（1040×1560）電子名片【第 3 張：理想引薦與分會例會】。",
      "",
      "版面份量要求：",
      "- 上下兩區飽滿平衡（不要大片留白只放幾行字）；若我有附實景作品照請自然融入版面。全部用繁體中文。",
      "",
      "【上半區：3 種最適合介紹給我的對象】",
      "- 頂部小標：" + company + "｜" + name,
      "- 主標題：身邊有這 3 種朋友，歡迎介紹給我",
      "- 請依我的專業「" + profession + "」與服務「" + specialty + "」，具體寫出 3 個真實的客戶或合作情境，編號 01 / 02 / 03（每項含「6～10 字情境小標」＋「14～22 字具體描述」）。",
      "",
      "【下半區：認識我們的跨業團隊】",
      "- 資訊框標題：BNI 華都更分會｜50 多位跨業夥伴・五條不動產產業鏈",
      "- 內容：每週三 07:00–09:00 線上例會（06:30 商務交流），報名表邀請人請填「" + name + "」。"
    ].join("\n");

    return {
      style: st,
      items: [
        { key: "p1", label: "第 1 張｜封面", tip: "附上半身照一起貼給 ChatGPT 或 Gemini。", text: p1 },
        { key: "p2", label: "第 2 張｜服務與產業鏈", tip: "已帶入完整產業鏈四步敘述，同個對話貼上即可。", text: p2 },
        { key: "p3", label: "第 3 張｜理想引薦", tip: "想加幾張就生幾張，存好圖在下方上傳。", text: p3 }
      ]
    };
  }

  function buildFromBizCard(info, styleChoice) {
    const name = val(info.name, "");
    const profession = val(info.profession, "");
    const st = resolveStyle(info, styleChoice);
    const chainBlock = formatChainBlock(info);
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
      "照剛剛上傳的【紙本名片照片】，延續第 1 張風格，設計直式 2:3（1040×1560）【第 2 張：專業服務與我的產業鏈】。",
      "",
      "版面份量要求（重要）：",
      "- 版面要充實平衡（文字與留白約 6:4），上下分成兩大清晰區塊，絕不要空蕩蕩只印三四行字！全部用繁體中文。",
      "",
      "【上半區：個人三大具體服務】",
      "- 主標題：我可以幫你處理什麼？",
      "- 請從我的紙本名片上提煉並展開 3 個具體服務項目，用 01 / 02 / 03 編號排開（每項都要有「4～8 字粗體小標」＋「12～20 字說明幫客戶解決什麼問題」）。",
      "",
      "【下半區：我的華都更產業鏈實力】",
      chainBlock
    ].join("\n");

    const p3 = [
      "延續前兩張風格，照【紙本名片照片】的專業領域，設計直式 2:3（1040×1560）【第 3 張：理想引薦與分會例會】。",
      "",
      "要求：",
      "- 上下兩區飽滿平衡（若我有附作品照請自然融入）；全部用繁體中文。",
      "- 上半區主標：身邊有這 3 種朋友，歡迎介紹給我 → 依名片業務寫出 3 個真實的客戶或合作情境，編號 01 / 02 / 03（每項含小標＋14～22 字說明）。",
      "- 下半區資訊框：BNI 華都更分會｜50 多位跨業夥伴・每週三 07:00–09:00 線上例會（06:30 交流）" + (name ? "，邀請人請填「" + name + "」。" : "。")
    ].join("\n");

    return {
      style: st,
      items: [
        { key: "p1", label: "第 1 張｜封面", tip: "先傳紙本名片照（可加半身照），再貼這段。", text: p1 },
        { key: "p2", label: "第 2 張｜服務與產業鏈", tip: "已帶入完整產業鏈四步敘述，同個對話貼上即可。", text: p2 },
        { key: "p3", label: "第 3 張｜理想引薦", tip: "同個對話貼上，可加傳作品照。", text: p3 }
      ]
    };
  }

  function buildAll(info, sourceMode, styleChoice) {
    if (sourceMode === "bizcard") return buildFromBizCard(info || {}, styleChoice);
    return buildFromForm(info || {}, styleChoice);
  }

  return { STYLES, detectStyleId, resolveStyle, buildAll };
})();
