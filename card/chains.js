// 三款定稿視覺（街角日光／建築之間／紅色街廓）、五條產業鏈標準文案與示範種子
window.HUA_CARD_DATA = Object.freeze({
  themes: {
    A: {
      code: "A",
      name: "街角日光",
      desc: "暖白紙感・深墨綠重點",
      main: "#0D3D38",
      accent: "#CF2030",
      flexHero: "https://hua-urban.com/card/assets/flex-a.jpg",
      scenes: [null, null, "assets/chapter-a.jpg", "assets/invite-a.jpg"],
      chainScenes: {
        A: "assets/chain-a-a.jpg",
        B: "assets/chain-a-b.jpg",
        C: "assets/chain-a-c.jpg",
        D: "assets/chain-a-d.jpg",
        E: "assets/chain-a-e.jpg"
      },
      vars: {
        "--main": "#0D3D38",
        "--ink": "#1A211E",
        "--soft": "#EEF1F0",
        "--rule": "#D7DAD9",
        "--paper": "#FAF9F2",
        "--canvas": "#E6E9E8",
        "--muted": "#5F6563",
        "--brand": "#CF2030",
        "--accent": "#CF2030",
        "--share": "#0D3D38",
        "--cta": "#CF2030",
        "--sky": "#FAF9F2",
        "--title": "#0D3D38",
        "--subtitle": "#1A211E",
        "--marker": "#CF2030",
        "--photo": 'url("assets/bg-a.jpg")'
      }
    },
    B: {
      code: "B",
      name: "建築之間",
      desc: "俐落藍白・標題置頂建築感",
      main: "#113264",
      accent: "#CF2030",
      flexHero: "https://hua-urban.com/card/assets/flex-b.jpg",
      scenes: [null, null, "assets/chapter-b.jpg", "assets/invite-b.jpg"],
      chainScenes: {
        A: "assets/chain-b-a.jpg",
        B: "assets/chain-b-b.jpg",
        C: "assets/chain-b-c.jpg",
        D: "assets/chain-b-d.jpg",
        E: "assets/chain-b-e.jpg"
      },
      vars: {
        "--main": "#113264",
        "--ink": "#1C2024",
        "--soft": "#E6F4FE",
        "--rule": "#D9D9E0",
        "--paper": "#F4FAFF",
        "--canvas": "#F0F0F3",
        "--muted": "#60646C",
        "--brand": "#CF2030",
        "--accent": "#CF2030",
        "--share": "#CF2030",
        "--cta": "#CF2030",
        "--sky": "#113264",
        "--title": "#FFFFFF",
        "--subtitle": "#FFFFFF",
        "--marker": "#CF2030",
        "--photo": 'url("assets/bg-b.jpg")'
      }
    },
    C: {
      code: "C",
      name: "紅色街廓",
      desc: "品牌紅頁首・暖棕現代格調",
      main: "#3E332E",
      accent: "#CF2030",
      flexHero: "https://hua-urban.com/card/assets/flex-c.jpg",
      chainScenes: {
        A: "assets/chain-c-a.png",
        B: "assets/chain-c-b.png",
        C: "assets/chain-c-c.png",
        D: "assets/chain-c-d.png",
        E: "assets/bg-c2.png"
      },
      scenes: [
        "assets/bg-c1.png",
        "assets/bg-c2.png",
        "assets/bg-c3.png",
        "assets/bg-c4.png"
      ],
      vars: {
        "--main": "#3E332E",
        "--ink": "#21201C",
        "--soft": "#F6EEE7",
        "--rule": "#E4CDB7",
        "--paper": "#FCF9F6",
        "--canvas": "#F0E4D9",
        "--muted": "#815E46",
        "--brand": "#CF2030",
        "--accent": "#CF2030",
        "--share": "#3E332E",
        "--cta": "#3E332E",
        "--sky": "#CF2030",
        "--title": "#FFFFFF",
        "--subtitle": "#FFFFFF",
        "--marker": "#CF2030",
        "--photo": "none"
      }
    }
  },

  chains: {
    A: {
      code: "A",
      nameLine1: "地主改建",
      nameLine2: "整合鏈",
      fullName: "地主改建整合鏈",
      lead: "從住戶共識、產權估價到建築與資金，每一步都有鏈上夥伴接住。",
      steps: [
        ["談", "地主共識、溝通整合"],
        ["評", "產權盤點、估價分析"],
        ["建", "建築規劃、工程營造"],
        ["法", "契約信託、資金調度"]
      ],
      tail: "把改建問題逐一釐清，\n讓專業在對的時機接棒。"
    },
    B: {
      code: "B",
      nameLine1: "老屋現金流",
      nameLine2: "升級鏈",
      fullName: "老屋現金流升級鏈",
      lead: "從房源評估、裝修整備到招租管理，讓老屋的下一步有人接棒。",
      steps: [
        ["找", "老屋評估、房源盤點"],
        ["改", "翻修裝潢、軟裝整備"],
        ["租", "招租媒合、包租代管"],
        ["管", "日常維護、現金流升級"]
      ],
      tail: "先看清屋況與條件，\n再串起整條收益路徑。"
    },
    C: {
      code: "C",
      nameLine1: "高齡安居Ｘ",
      nameLine2: "資產傳承鏈",
      fullName: "高齡安居Ｘ資產傳承鏈",
      lead: "從退休傳承、房產活化到無障礙安居，讓資產安排照顧一家人的下一步。",
      steps: [
        ["盤", "家庭資產、風險盤點"],
        ["傳", "退休規劃、稅務傳承"],
        ["住", "高齡友善、無障礙設計"],
        ["護", "房產活化、照護支持"]
      ],
      tail: "把家的現在和未來一起想，\n讓合適的專業接手。"
    },
    D: {
      code: "D",
      nameLine1: "商用不動產",
      nameLine2: "升級鏈",
      fullName: "商用不動產升級鏈",
      lead: "從辦公室、店面到廠房倉庫，讓空間、工程與營運一次升級。",
      steps: [
        ["選", "據點評估、商用租賃"],
        ["設", "空間規劃、形象改造"],
        ["工", "節能通風、機電施工"],
        ["營", "數位導入、長期維護"]
      ],
      tail: "先看見案場真正的問題，\n讓專業一起接上。"
    },
    E: {
      code: "E",
      nameLine1: "房產金融Ｘ",
      nameLine2: "品牌經營鏈",
      fullName: "房產金融Ｘ品牌經營鏈",
      lead: "買房、裝修、出租到長期維護，每一段都有鏈上的夥伴接住。",
      steps: [
        ["買", "找案、評估、買進"],
        ["裝", "裝修、軟裝、家電"],
        ["租", "出租、代管、營運"],
        ["養", "維護、節能、永續"]
      ],
      tail: "一路搭配金融規劃、\n保險傳承與品牌經營。"
    }
  },

  chapterChains: [
    "地主改建整合",
    "老屋現金流升級",
    "高齡安居Ｘ資產傳承",
    "商用不動產升級",
    "房產金融Ｘ品牌經營"
  ],

  // 內建示範種子（雲端後台已有資料時以雲端為準）
  seeds: {
    "003": {
      memberNo: "003",
      name: "劉羿岑",
      company: "國際精工股份有限公司",
      profession: "永續與 AI 協作教練",
      slogan: "AI 無限可能，從我能到我們能，陪你學會、陪你帶隊！",
      phone: "0912191569",
      email: "l.yitsen@gmail.com",
      lineUrl: "https://line.me/ti/p/SjolcF43tw",
      chainCode: "D",
      specialty: "個人/企業 AI 應用與培訓、團隊協作培力、品牌網站AI重塑",
      theme: "B",
      photo: ""
    },
    "007": {
      mode: "custom",
      memberNo: "007",
      name: "張瓊安",
      company: "窩的家控股",
      profession: "仲介經紀人-新北市三重、蘆洲、新莊",
      slogan: "老屋活化到資產配置，\n陪你把老房子變成好資產",
      phone: "0981615303",
      email: "qiongan0208@gmail.com",
      lineUrl: "qiong_an",
      chainCode: "E",
      specialty: "三重蘆洲新莊不動產買賣、包租代管評估",
      theme: "A",
      photo: "",
      bookingUrl: "",
      custom: {
        coverUrl: "https://lh3.googleusercontent.com/d/1fmutrcayI7mfud9HGdVqNF1N9xJEB3ZW=w1080",
        coverOverlay: false,
        slides: [
          "https://lh3.googleusercontent.com/d/1ucfF3ReeB-5sf4tcD3vMpK8AxT7ZCWb8=w1080"
        ],
        endCoverUrl: "https://lh3.googleusercontent.com/d/1JzFiwKjWSihej33JaxTR_nENisCFJtfM=w1080",
        coffeeHeadline: "想約喝杯咖啡認識我？",
        coffeeNote: "來三重找我喝杯咖啡吧"
      }
    }
  }
});
