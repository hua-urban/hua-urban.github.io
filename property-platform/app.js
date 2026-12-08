/* Shared optional follow-up questions for browsers, Node and Apps Script V8. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HuaduCategoryDetails = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var yesNo = ['有', '沒有', '不清楚'];
  var ongoing = ['是', '否', '不清楚'];
  function question(key, label, type, options) {
    return {key:key,label:label,type:type||'text',maxLength:type==='textarea'?2000:500,options:options||null};
  }
  var groups = [
    {category:'整合',title:'整合需求補充',fields:[
      question('priorContact','過去是否有建商或開發公司前來接洽？','select',yesNo),
      question('contactCompany','是哪一家？'),
      question('contactWhen','大約是多久以前？'),
      question('discussionStage','當時洽談到什麼階段？','textarea'),
      question('ongoingContact','目前是否仍持續聯繫或推進整合？','select',ongoing)
    ]},
    {category:'出售',title:'出售需求補充',fields:[
      question('priorEntrustment','過去是否曾委託仲介、代書或其他合作夥伴協助出售？','select',yesNo),
      question('entrustedParty','委託的對象是誰？'),
      question('entrustedWhen','大約是多久以前？'),
      question('buyerOffers','期間是否有買方出價？','select',yesNo),
      question('currentlyForSale','目前是否仍在委託出售中？','select',ongoing)
    ]},
    {category:'出租',title:'出租需求補充',fields:[
      question('previouslyRented','過去是否曾經出租？','select',yesNo),
      question('approximateRent','租金約為多少？'),
      question('currentStatus','目前是出租中，還是空置中？','select',['出租中','空置中','其他','不清楚']),
      question('vacancyDuration','若已空置，大約多久了？')
    ]},
    {category:'貸款活化',title:'貸款活化需求補充',fields:[
      question('hasLoan','目前是否有貸款？','select',yesNo),
      question('loanBalance','貸款餘額約為多少？'),
      question('reappraised','是否曾請銀行重新鑑價？','select',yesNo),
      question('appraisalAmount','鑑價金額約為多少？'),
      question('topupConsiderations','目前尚未直接向銀行申請增貸，主要有哪些考量？','textarea')
    ]}
  ];
  function fail(message) {var e=new Error(message);e.code='INVALID_CATEGORY_DETAILS';throw e;}
  function object(value) {return value!==null && typeof value==='object' && !Array.isArray(value);}
  function normalize(value, categories) {
    if(value===undefined || value===null)return {};
    if(!object(value))fail('需求補充資料格式不正確。');
    var allowed=groups.map(function(group){return group.category;}),selected=Array.isArray(categories)?categories:[];
    Object.keys(value).forEach(function(category){if(allowed.indexOf(category)<0)fail('需求補充包含不支援的分類。');});
    var output={};
    groups.forEach(function(group){
      if(selected.indexOf(group.category)<0 || !Object.prototype.hasOwnProperty.call(value,group.category))return;
      var answers=value[group.category];if(!object(answers))fail(group.title+'格式不正確。');
      var keys=group.fields.map(function(field){return field.key;});
      Object.keys(answers).forEach(function(key){if(keys.indexOf(key)<0)fail(group.title+'包含不支援的欄位。');});
      var normalized={};
      group.fields.forEach(function(field){
        if(!Object.prototype.hasOwnProperty.call(answers,field.key))return;
        var answer=answers[field.key];
        if(typeof answer!=='string' || answer.length>field.maxLength || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(answer))fail(field.label+'請填寫 '+field.maxLength+' 字以內的文字。');
        answer=answer.trim();if(!answer)return;
        if(field.options && field.options.indexOf(answer)<0)fail(field.label+'請選擇有效選項。');
        normalized[field.key]=answer;
      });
      if(Object.keys(normalized).length)output[group.category]=normalized;
    });
    return output;
  }
  function answeredGroups(value,categories) {
    var data=normalize(value,categories);
    return groups.filter(function(group){return !!data[group.category];}).map(function(group){return {category:group.category,title:group.title,answers:group.fields.filter(function(field){return !!data[group.category][field.key];}).map(function(field){return {key:field.key,label:field.label,value:data[group.category][field.key]};})};});
  }
  function toText(value,categories) {
    return answeredGroups(value,categories).map(function(group){return '【'+group.category+'】\n'+group.answers.map(function(answer){return answer.label+' '+answer.value;}).join('\n');}).join('\n\n');
  }
  groups.forEach(function(group){group.fields.forEach(function(field){if(field.options)Object.freeze(field.options);Object.freeze(field);});Object.freeze(group.fields);Object.freeze(group);});Object.freeze(groups);
  return Object.freeze({groups:groups,normalize:normalize,answeredGroups:answeredGroups,toText:toText});
});

/* Raster PDF export: Chinese text uses the browser's fonts and is not searchable. */
(function () {
  'use strict';

  const WIDTH = 1190;
  const HEIGHT = 1684;
  const MARGIN = 88;
  const CONTENT_TOP = 170;
  const CONTENT_BOTTOM = HEIGHT - 120;
  const FONT = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  const encoder = new TextEncoder();

  function encodePdf(pages) {
    const chunks = [];
    const offsets = [0];
    let length = 0;
    const append = (value) => {
      const bytes = typeof value === 'string' ? encoder.encode(value) : value;
      chunks.push(bytes);
      length += bytes.length;
    };
    const object = (id, content) => {
      offsets[id] = length;
      append(`${id} 0 obj\n${content}\nendobj\n`);
    };

    append('%PDF-1.4\n');
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
    pages.forEach((bytes, index) => {
      const pageId = 3 + index * 3;
      const imageId = pageId + 1;
      const streamId = pageId + 2;
      object(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${streamId} 0 R >>`);
      offsets[imageId] = length;
      append(`${imageId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${WIDTH} /Height ${HEIGHT} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`);
      append(bytes);
      append('\nendstream\nendobj\n');
      const commands = 'q\n595 0 0 842 0 0 cm\n/Im0 Do\nQ\n';
      object(streamId, `<< /Length ${encoder.encode(commands).length} >>\nstream\n${commands}endstream`);
    });
    const xref = length;
    append(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
    for (let id = 1; id < offsets.length; id += 1) {
      append(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
    }
    append(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(chunks, { type: 'application/pdf' });
  }

  function jpegBytes(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(async (blob) => {
        if (!blob) {
          reject(new Error('無法產生 PDF 頁面影像。'));
          return;
        }
        try {
          resolve(new Uint8Array(await blob.arrayBuffer()));
        } catch (error) {
          reject(error);
        }
      }, 'image/jpeg', 0.92);
    });
  }

  async function decodeImage(data) {
    if (!data || typeof data.base64 !== 'string' || !data.base64.trim()) {
      throw new Error('圖片內容為空。');
    }
    const mimeType = data.mimeType || 'image/jpeg';
    if (!mimeType.startsWith('image/')) throw new Error('檔案不是圖片。');
    const raw = atob(data.base64.replace(/^data:[^,]*,/, '').replace(/\s/g, ''));
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
    const image = new Image();
    try {
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error('瀏覽器無法解碼圖片。'));
        image.src = url;
      });
      if (!image.naturalWidth || !image.naturalHeight) throw new Error('圖片尺寸無效。');
      return { image, release: () => { image.src = ''; URL.revokeObjectURL(url); } };
    } catch (error) {
      image.src = '';
      URL.revokeObjectURL(url);
      throw error;
    }
  }

  async function create({ title = '案件資料', sections = [], images = [], loadImage, onProgress = () => {} } = {}) {
    if (images.length && typeof loadImage !== 'function') throw new Error('缺少圖片載入功能。');
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('瀏覽器不支援 PDF 頁面繪製。');
    const pages = [];
    let y = CONTENT_TOP;
    let dirty = false;
    const font = (size = 26, bold = false) => { ctx.font = `${bold ? '600' : '400'} ${size}px ${FONT}`; };
    const wrap = (value, width) => {
      const lines = [];
      for (const paragraph of String(value ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n')) {
        let line = '';
        for (const character of paragraph) {
          if (line && ctx.measureText(line + character).width > width) {
            lines.push(line);
            line = '';
          }
          line += character;
        }
        lines.push(line);
      }
      return lines;
    };
    const startPage = () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#253548';
      font(26, true);
      // The complete title is printed in the document body; the running header is compact.
      let header = String(title).replace(/\s+/g, ' ');
      while (header && ctx.measureText(header).width > WIDTH - MARGIN * 2 - 30) header = header.slice(0, -1);
      if (header !== String(title).replace(/\s+/g, ' ')) header += '…';
      ctx.fillText(header, MARGIN, 72);
      ctx.fillStyle = '#536171';
      font(22);
      ctx.fillText(`第 ${pages.length + 1} 頁`, MARGIN, HEIGHT - 70);
      ctx.fillStyle = '#172536';
      y = CONTENT_TOP;
      dirty = false;
    };
    const savePage = async () => {
      pages.push(await jpegBytes(canvas));
      onProgress(`已產生 ${pages.length} 頁`);
    };
    const write = async (value, size = 26, bold = false) => {
      font(size, bold);
      const lines = wrap(value, WIDTH - MARGIN * 2);
      const lineHeight = Math.ceil(size * 1.55);
      for (const line of lines) {
        if (y + lineHeight > CONTENT_BOTTOM) {
          await savePage();
          startPage();
        }
        font(size, bold);
        ctx.fillText(line, MARGIN, y);
        y += lineHeight;
        dirty = true;
      }
    };

    try {
      startPage();
      await write(title, 38, true);
      y += 28;
      for (const section of sections) {
        if (section.heading) {
          y += 16;
          await write(section.heading, 31, true);
          y += 12;
        }
        for (const [label, value] of section.fields || []) {
          if (label) await write(label, 26, true);
          await write(value);
          y += 20;
        }
      }
      if (dirty) await savePage();

      for (let i = 0; i < images.length; i += 1) {
        const item = images[i];
        const name = String(item.fileName || item.id || `圖片 ${i + 1}`);
        onProgress(`正在載入圖片 ${i + 1}／${images.length}：${name}`);
        let loaded;
        try {
          loaded = await decodeImage(await loadImage(item));
          startPage();
          await write(`圖片 ${i + 1}／${images.length}`, 30, true);
          await write(name, 26);
          // An exceptionally long filename may span pages; the image stays intact on the next one.
          if (CONTENT_BOTTOM - y < 180) {
            await savePage();
            startPage();
          }
          y += 24;
          const availableHeight = CONTENT_BOTTOM - y;
          const scale = Math.min((WIDTH - MARGIN * 2) / loaded.image.naturalWidth, availableHeight / loaded.image.naturalHeight);
          const width = loaded.image.naturalWidth * scale;
          const height = loaded.image.naturalHeight * scale;
          ctx.drawImage(loaded.image, (WIDTH - width) / 2, y + (availableHeight - height) / 2, width, height);
          await savePage();
        } catch (error) {
          throw new Error(`圖片「${name}」匯出失敗：${error.message || String(error)}`);
        } finally {
          if (loaded) loaded.release();
        }
      }
      onProgress('正在完成 PDF');
      return encodePdf(pages);
    } finally {
      // Release the large backing store after both success and failure.
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  window.HuaduCasePdf = { create };
}());

"use strict";
(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const categories = ["整合", "出售", "出租", "貸款活化"];
  const categoryQuestions = window.HuaduCategoryDetails;
  const statusNames = {
    draft: "尚未送審",
    pending: "待評估",
    needs_info: "待補充",
    published: "已評估",
    withdrawn: "已撤回",
    expired: "已失效",
    deleted: "已封存",
  };
  const icons = { 整合: "▦", 出售: "⌂", 出租: "▤", 貸款活化: "↗" };
  const reviewAdapter = window.HUADU_REVIEW_ADAPTER;
  const publicAdapter = window.HUADU_PUBLIC_ADAPTER;
  const adminAdapter = window.HUADU_ADMIN_ADAPTER;
  const adminEntry =
    !!adminAdapter || !publicAdapter && (document.body.dataset.adminEntry === "true" ||
    new URLSearchParams(location.search).get("admin") === "1");
  const sessionKey = reviewAdapter
    ? "huaduIntakeReviewV2"
    : adminEntry
      ? adminAdapter ? "huaduNameEmailAdminV4" : "huaduLeadershipSessionV2"
      : publicAdapter ? "huaduIntakeHttpV3" : "huaduIntakeSessionV2";
  const gas =
    typeof google !== "undefined" && google.script && google.script.run;
  const state = {
    token: sessionStorage.getItem(sessionKey) || "",
    user: null,
    members: [],
    cases: [],
    view: "overview",
    loginMode: "member",
    environment: reviewAdapter ? "review" : adminAdapter ? "name-email" : publicAdapter ? "google-public" : gas ? "google" : "local",
    query: "",
    category: "",
    status: "",
    files: [],
    imageUrls: [],
    submission: null,
    busy: false,
    detail: null,
  };
  let toastTimer, lastFocus, imageViewer;
  const roleName = (role) =>
    ({ member: "會內夥伴", reviewer: "需求管理", info: "資訊組管理" })[role] ||
    "會內夥伴";
  const staff = () => state.user && state.user.role !== "member";
  const info = () => state.user && state.user.role === "info";
  const date = (value) =>
    value
      ? new Date(value).toLocaleDateString("zh-TW", {
          month: "2-digit",
          day: "2-digit",
        })
      : "—";
  const badge = (s) =>
    `<span class="tag ${s === "published" ? "green" : s === "pending" ? "gold" : s === "needs_info" ? "wine" : "gray"}">${esc(statusNames[s] || s)}</span>`;
  function toast(message, error = false) {
    const n = $("#toast");
    n.textContent = message;
    n.className = "toast show" + (error ? " error" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => n.classList.remove("show"), 5000);
  }
  let submissionSessionRecovery;
  async function api(action, payload = {}, canRecover = true) {
    const request = { action, payload, token: state.token };
    let result;
    if (reviewAdapter) result = await reviewAdapter.rpc(request);
    else if (adminAdapter) result = await adminAdapter.rpc(request);
    else if (publicAdapter) result = await publicAdapter.rpc(request);
    else if (gas)
      result = await new Promise((resolve, reject) =>
        google.script.run
          .withSuccessHandler(resolve)
          .withFailureHandler((e) =>
            reject(new Error(e.message || "服務暫時無法使用")),
          )
          .rpc(request),
      );
    else {
      const response = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
        credentials: "same-origin",
      });
      result = await response.json();
    }
    if (!result?.ok) {
      const sessionExpired = ["UNAUTHORIZED", "SESSION_EXPIRED", "AUTH_REQUIRED"]
        .includes(result?.error?.code);
      const publicSubmission = !!publicAdapter && !adminEntry &&
        ["bootstrap", "createCase", "uploadImage", "finalizeCase"].includes(action);
      if (sessionExpired && publicSubmission && canRecover) {
        // The server rejected authentication before writing. Renew only this tab,
        // then retry once with the same request key / receipt / image payload.
        if (state.token === request.token || !state.token) {
          if (!submissionSessionRecovery) {
            submissionSessionRecovery = (async () => {
              const started = await api("startSubmission", {}, false);
              if (!started?.token) throw new Error("填報連線暫時無法恢復，請稍後再試。");
              state.token = started.token;
              state.user = started;
              sessionStorage.setItem(sessionKey, started.token);
            })().finally(() => { submissionSessionRecovery = null; });
          }
          await submissionSessionRecovery;
        }
        return api(action, payload, false);
      }
      if (sessionExpired && action !== "login") {
        state.token = "";
        state.user = null;
        sessionStorage.removeItem(sessionKey);
        if (adminEntry) renderLogin();
      }
      const failure = new Error(sessionExpired && publicSubmission
        ? "填報連線暫時無法恢復，已填內容仍在此頁，請稍後再試。"
        : result?.error?.message || "操作未完成，請稍後再試。");
      failure.code = result?.error?.code;
      throw failure;
    }
    return result.data;
  }
  const brandIcon = reviewAdapter || publicAdapter ? "brand/icon-512.png" : "https://hua-urban.com/property-platform/brand/icon-512.png";
  function brandMark() { return `<img class="brand-mark brand-icon" src="${brandIcon}" alt="都更">`; }
  function brand() {
    return `<div class="brand">${brandMark()}<div><strong>華都更</strong><small>PROPERTY COLLABORATION</small></div></div>`;
  }
  function renderLogin(error = "") {
    closeImageViewer();
    document.title = "授權處理人員登入｜華都更";
    if (adminAdapter) {
      const name = $("#admin-login-name")?.value || "", email = $("#admin-login-email")?.value || "";
      $("#app").innerHTML = `<main id="main" class="leadership-login"><form id="name-email-login" class="panel leadership-login-card"><h1>請填入姓名、Email</h1><div class="field"><label for="admin-login-name">姓名</label><input id="admin-login-name" name="name" autocomplete="name" maxlength="80" value="${esc(name)}" required></div><div class="field"><label for="admin-login-email">Email</label><input id="admin-login-email" name="email" type="email" autocomplete="email" maxlength="254" value="${esc(email)}" required></div>${error ? `<p class="notice error" role="alert">${esc(error)}</p>` : ""}<button class="btn primary" type="submit">登入</button></form></main>`;
      return;
    }
    const local = state.environment === "local" && !reviewAdapter && ["localhost", "127.0.0.1"].includes(location.hostname);
    $("#app").innerHTML =
      `<main id="main" class="leadership-login"><a href="https://hua-urban.com/admin/" class="hint">← 返回華都更管理中心</a><div class="panel leadership-login-card">${brand()}<h1>需求媒合後臺</h1><p>授權處理人員專用。</p>${error ? `<div class="notice error" role="alert">${esc(error)}</div>` : ""}${local ? `<form id="login-form"><input type="hidden" name="mode" value="admin">${field("username", "本機測試帳號", { required: true })}${field("password", "本機測試密碼", { type: "password", required: true })}<button class="btn primary" type="submit">登入本機測試後臺</button><p class="hint">僅本機：reviewer／huadu-review-demo，或 info／huadu-info-demo。</p></form>` : `<button class="btn primary" data-action="google-login">使用 Google 帳戶登入</button><p class="hint">僅限已授權帳戶。請在 Google 畫面選擇您的帳戶。</p>`}</div></main>`;
  }
  function navigation() {
    return `<div class="nav-title">授權處理人員</div>${[
      ["review", "☷", "需求與媒合"],
      ["new", "＋", "代為登錄需求"],
    ]
      .map(
        ([v, i, label]) =>
          `<button class="nav-link ${state.view === v ? "active" : ""}" data-view="${v}"><span class="nav-icon">${i}</span>${label}</button>`,
      )
      .join("")}`;
  }
  function shell(content) {
    const notice = reviewAdapter
      ? '<div class="notice review-notice">登錄頁示範：資料只保存在此瀏覽器，不會寄出確認信。請勿填入真實個資。</div>'
      : "";
    if (!staff()) {
      $("#app").innerHTML =
        `<div class="intake-shell"><header class="intake-header"><div class="brand intake-wordmark"><picture><source srcset="https://hua-urban.com/assets/bni-logo.webp" type="image/webp"><img class="brand-logo" src="https://hua-urban.com/assets/bni-logo.png" width="44" height="17" alt="BNI"></picture><span class="brand-divider" aria-hidden="true"></span><span class="brand-name">華都更 <span>Hua Urban+</span></span></div><a class="btn small subtle" href="https://hua-urban.com/">回華都更首頁</a></header><main id="main" class="intake-content" tabindex="-1">${notice}${content}</main><footer class="intake-footer">華都更・房地產需求登錄　｜　登錄內容僅供授權處理人員協助媒合與引薦。</footer></div>`;
      document.title =
        state.view === "receipt"
          ? "需求登錄資料｜華都更"
          : "房地產需求登錄｜華都更";
      return;
    }
    $("#app").innerHTML =
      `<div class="shell"><aside class="sidebar" aria-label="主要導覽">${brand()}<nav>${navigation()}</nav><div class="sidebar-bottom"><a class="nav-link" href="https://hua-urban.com/admin/">← 管理中心</a><button class="nav-link" data-action="logout">登出</button></div></aside><div class="main-wrap"><header class="topbar"><button class="mobile-menu" aria-label="開啟或關閉選單" aria-expanded="false" data-action="menu">☰</button><div class="breadcrumb">華都更 <span>／　需求媒合後臺</span></div><div class="account"><span class="tag">授權處理人員專用</span><span>${esc(state.user?.displayName || "已授權 Google 帳戶")}</span></div></header><main id="main" class="content" tabindex="-1">${content}<footer class="page-footer"><span>華都更・需求媒合後臺</span><span>v0.2.0</span></footer></main></div></div>`;
    document.title = "需求媒合後臺｜華都更";
  }
  const pageHead = (eye, title, desc, actions = "") =>
    `<div class="page-head"><div><div class="eyebrow">${eye}</div><h1>${title}</h1><p>${desc}</p></div>${actions}</div>`;
  function filteredCases() {
    return state.cases.filter(
      (c) =>
        (!state.query ||
          [c.title, c.city, c.district, c.summary, c.description]
            .join(" ")
            .toLowerCase()
            .includes(state.query.toLowerCase())) &&
        (!state.category || c.categories?.includes(state.category)) &&
        (!state.status || c.status === state.status),
    );
  }
  function filterbar(admin = false) {
    return `<div class="filterbar"><div class="searchbox"><span aria-hidden="true">⌕</span><label class="sr-only" for="case-search">搜尋案件、地區或需求</label><input id="case-search" type="search" value="${esc(state.query)}" placeholder="搜尋案件、地區或需求…"></div><label class="sr-only" for="category-filter">需求分類</label><select id="category-filter"><option value="">所有需求</option>${categories.map((c) => `<option ${c === state.category ? "selected" : ""}>${c}</option>`).join("")}</select>${
      admin
        ? `<label class="sr-only" for="status-filter">案件狀態</label><select id="status-filter"><option value="">所有狀態</option>${Object.entries(
            statusNames,
          )
            .map(
              ([k, v]) =>
                `<option value="${k}" ${k === state.status ? "selected" : ""}>${v}</option>`,
            )
            .join("")}</select>`
        : ""
    }</div>`;
  }
  function empty(
    title = "目前還沒有已評估案件",
    text = "送出需求後，將進行評估與媒合。",
  ) {
    return `<div class="empty"><div class="empty-symbol">⌂</div><h3>${title}</h3><p>${text}</p><button class="btn primary" data-view="new">＋ 提出一筆需求</button></div>`;
  }
  function cards(cases) {
    return cases.length
      ? `<div class="case-grid">${cases.map((c) => `<button class="case-card" data-case="${esc(c.id)}" aria-label="查看${esc(c.title)}"><div class="case-cover">${c.images?.length ? `<img data-image="${esc(c.images[0].id)}" alt="${esc(c.title)}的物件圖片" loading="lazy">` : `<span class="cover-type">${esc(c.propertyType || "房地")}</span>`}<div class="badge">${badge(c.status)}</div></div><div class="case-body"><div class="row wrap">${(c.categories || []).map((v) => `<span class="tag wine">${esc(v)}</span>`).join("")}</div><h3>${esc(c.title)}</h3><div class="case-location">⌖ ${esc([c.city, c.district].filter(Boolean).join("・") || "地區待補充")}</div><div class="case-excerpt">${esc(c.summary || c.helpNeeded || c.description)}</div><div class="case-footer"><span>${esc(c.memberName || "會內夥伴")} 提報</span><span>${date(c.publishedAt || c.updatedAt || c.createdAt)} 更新 ↗</span></div></div></button>`).join("")}</div>`
      : empty(
          state.query || state.category
            ? "沒有符合條件的案件"
            : "目前還沒有已評估案件",
          state.query || state.category
            ? "試試其他地區、關鍵字，或切換需求分類。"
            : undefined,
        );
  }
  function stats() {
    const published = state.cases.filter((c) => c.status === "published");
    return `<div class="stats">${categories.map((c) => `<div class="stat"><div class="stat-label">${c}<span class="stat-icon">${icons[c]}</span></div><div class="stat-number">${published.filter((x) => x.categories?.includes(c)).length}<small style="font-size:12px;font-weight:400;margin-left:6px;color:var(--muted)">件</small></div><div class="stat-foot">已評估的協作需求</div></div>`).join("")}</div>`;
  }
  function renderOverview() {
    shell(
      `${pageHead("PROPERTY COLLABORATION", "讓資源，連成機會。", "從一個標的、一份需求，開始下一次會內協作。", '<button class="btn primary" data-view="new">＋ 提出需求</button>')}<section class="hero"><div class="hero-copy"><div class="eyebrow">夥伴的需要，會內一起想辦法</div><h2>手上的房地產需求，<br>不必一個人找答案。</h2><p>整合、出售、出租或貸款活化，先說說您的需求。<br>整理您的需求，讓合適的專業接上線。</p><button class="btn" data-view="new">填寫需求 <span>→</span></button></div><div class="hero-art" aria-hidden="true"><span></span>${[1, 2, 3].map(() => '<div class="building">' + Array(12).fill("<i></i>").join("") + "</div>").join("")}</div></section>${stats()}<section><div class="section-head"><div><h2>最新協作案件</h2><p>整理需求，掌握後續媒合進度。</p></div><button class="btn small subtle" data-view="cases">查看全部 →</button></div>${cards(state.cases.filter((c) => c.status === "published").slice(0, 6))}</section><div class="steps-strip">${[
        ["01", "提出需求", "一個標的一筆資料，說明希望獲得的協助。"],
        ["02", "需求評估", "確認資料與分享內容，評估可串聯的資源。"],
        ["03", "會內協作", "查看核准案件，透過聯絡窗口展開下一步。"],
      ]
        .map(
          ([n, t, d]) =>
            `<div class="step-item"><span>${n}</span><div><strong>${t}</strong><p>${d}</p></div></div>`,
        )
        .join("")}</div>`,
    );
    hydrateImages();
  }
  function renderCases() {
    shell(
      `${pageHead("MEMBER EXCHANGE", "會內案件", "找到您能協助的需求，讓專業成為夥伴的資源。", '<button class="btn" data-action="export">↓ 下載清單</button>')}${filterbar()}<div id="results">${caseResults()}</div>`,
    );
    hydrateImages();
  }
  function caseResults() {
    const list = filteredCases().filter((c) => c.status === "published");
    return `<p class="result-count">共 ${list.length} 件已評估案件${state.category ? " · " + esc(state.category) : ""}</p>${cards(list)}`;
  }
  function renderReview() {
    const list = filteredCases();
    shell(
      `${pageHead("REVIEW WORKSPACE", "需求與媒合", "僅供授權處理人員協助媒合與引薦。", '<button class="btn" data-action="export">↓ 下載清單</button>')}<div class="panel">${filterbar(true)}<div id="review-results">${reviewResults(list)}</div></div>`,
    );
  }
  function reviewResults(list = filteredCases()) {
    return `<div class="result-count">共 ${list.length} 件 · 待審核 ${state.cases.filter((c) => c.status === "pending").length} 件</div>${list.length ? `<div class="table-wrap"><table class="review-case-table"><thead><tr><th>案件／地區</th><th>需求</th><th>提報人</th><th>狀態</th><th>更新</th><th>操作</th></tr></thead><tbody>${list.map((c) => `<tr><td class="review-case-title"><button type="button" class="review-case-link" data-case="${esc(c.id)}"><strong>${esc(c.title)}</strong><span>查看案件 →</span></button><span class="muted">${esc([c.city, c.district].filter(Boolean).join(" "))}</span></td><td data-label="需求">${(c.categories || []).map((x) => `<span class="tag wine">${esc(x)}</span>`).join(" ")}</td><td data-label="提報人">${esc(c.memberName || c.memberId)}</td><td data-label="狀態">${badge(c.status)}</td><td data-label="更新">${date(c.updatedAt || c.createdAt)}</td><td class="review-case-action"><button class="btn small" data-case="${esc(c.id)}">查看${c.status === "pending" ? "與審核" : ""}</button></td></tr>`).join("")}</tbody></table></div>` : empty("目前沒有案件", "新的提報送出後，會顯示在這裡。")}`;
  }
  function field(name, label, opts = {}) {
    const {
      required = false,
      type = "text",
      placeholder = "",
      value = "",
      hint = "",
      textarea = false,
      options = null,
      span = false,
      maxLength = textarea ? 6000 : name === "title" ? 100 : 500,
    } = opts;
    return `<div class="field ${span ? "span-2" : ""}"><label for="${name}">${label}${required ? '<span class="required">＊</span>' : ""}</label>${options ? `<select id="${name}" name="${name}" ${required ? "required" : ""}><option value="">請選擇</option>${options.map((o) => (typeof o === "string" ? `<option ${o === value ? "selected" : ""}>${esc(o)}</option>` : `<option value="${esc(o.value)}" ${o.value === value ? "selected" : ""}>${esc(o.label)}</option>`)).join("")}</select>` : textarea ? `<textarea id="${name}" name="${name}" ${required ? "required" : ""} maxlength="${maxLength}" placeholder="${esc(placeholder)}">${esc(value)}</textarea>` : `<input id="${name}" name="${name}" type="${type}" ${required ? "required" : ""} value="${esc(value)}" maxlength="${maxLength}" placeholder="${esc(placeholder)}">`}${hint ? `<p class="hint">${hint}</p>` : ""}</div>`;
  }
  function categoryFieldName(groupIndex, key) { return "categoryDetails_" + groupIndex + "_" + key; }
  function renderCategoryFields(edit) {
    const values = edit?.categoryDetails || {};
    return '<p id="category-question-intro" class="hint span-2" hidden>補充已知資訊即可，不清楚的項目可先留白。</p>' + categoryQuestions.groups.map((group, index) =>
      '<fieldset class="category-followup span-2" data-category-details="' + esc(group.category) + '" hidden disabled><legend>' + esc(group.title) + ' <span class="hint">選填</span></legend><div class="form-grid">' + group.fields.map((question) => field(categoryFieldName(index, question.key), question.label, {
        value: values[group.category]?.[question.key] || "", options: question.options,
        textarea: question.type === "textarea", span: question.type === "textarea", maxLength: question.maxLength,
        placeholder: question.key === "approximateRent" ? "例如：每月 3 萬元" : question.key === "loanBalance" || question.key === "appraisalAmount" ? "請註明金額及單位，也可填寫大約範圍" : "",
      })).join("") + '</div></fieldset>'
    ).join("");
  }
  function syncCategoryFields(form) {
    const selected = [...form.querySelectorAll('input[name="categories"]:checked')].map((input) => input.value);
    form.querySelectorAll('[data-category-details]').forEach((panel) => { panel.hidden = !selected.includes(panel.dataset.categoryDetails); panel.disabled = panel.hidden; });
    const intro = form.querySelector('#category-question-intro'); if (intro) intro.hidden = selected.length === 0;
  }
  function collectCategoryDetails(fd) {
    const selected = fd.getAll("categories"), answers = {};
    categoryQuestions.groups.forEach((group, index) => {
      if (!selected.includes(group.category)) return;
      answers[group.category] = {};
      group.fields.forEach((question) => { const value = fd.get(categoryFieldName(index, question.key)); if (typeof value === "string") answers[group.category][question.key] = value.trim(); });
    });
    return categoryQuestions.normalize(answers, selected);
  }
  function intakeIntroduction() {
    return `<section class="panel intake-introduction" aria-labelledby="intake-purpose"><h2 id="intake-purpose">從具體需求開始，一起促成引薦與協作</h2><p>如果您自己、家人或親友，手上有房屋或土地，需要整合、出租、出售或貸款活化，都歡迎填寫需求。</p><dl class="intake-needs"><div><dt>整合</dt><dd>尋找建商、開發公司或整合夥伴</dd></div><div><dt>出租</dt><dd>尋找租客、代租代管或出租規劃協助</dd></div><div><dt>出售</dt><dd>尋找買方或銷售合作夥伴</dd></div><div><dt>貸款活化</dt><dd>希望了解貸款、增貸或資金運用的可能性</dd></div></dl><p>我們會依您提供的資訊，協助引薦合適的專業夥伴，一起討論如何合作、推進案件。</p><p class="hint">需求越具體，越能知道如何協助。請填寫物件現況、期待與目前遇到的卡關；代親友填報前，請先向本人說明資料來源及資料使用說明及同意，並取得同意或合法代理授權。</p></section>`;
  }

  function renderConsent(edit) {
    return `<section class="consent-notice" aria-labelledby="consent-title">
      <h3 id="consent-title">資料使用說明及同意</h3>
      <p>我確認有權提供本次資料；如涉及他人，已向本人說明資料來源及以下事項，並取得同意或合法代理授權。</p>
      <p>我同意由本表單主辦單位及經授權的必要人員，在本案評估、媒合、引薦及聯繫所需期間，於臺灣以電子或紙本方式蒐集、處理及使用姓名、聯絡方式、家庭與財務概況、服務需求等資料，並寄送登錄確認信。資料會保密，不對一般會員或外部公開；對外分享前，會先說明對象、用途及內容，取得資料本人或合法代理人同意。</p>
      <p>資料可自由提供；未提供必要資料可能影響服務。資料本人可透過表單聯絡窗口，申請查閱、副本、更正、補充、停止蒐集、處理、利用或刪除資料。</p>
      <label class="checkbox-line"><input type="checkbox" id="shareConsent" name="shareConsent" required ${edit ? "checked" : ""}>我已閱讀並同意上述條款</label>
    </section>`;
  }

  function renderForm(edit = null) {
    state.editing = edit;
    const v = (key) => edit?.[key] || "";
    shell(
      `${pageHead("", edit ? "修改需求" : "房地產需求登錄", edit ? "修改後重新交由授權處理人員評估。" : "讓華都更的專業連結，從認識彼此，走向一起做案子。")}${edit ? "" : intakeIntroduction()}<form id="case-form"><div class="form-layout"><div><section class="form-section"><h2><span>01</span>物件與需求</h2><p class="section-desc">一個標的一筆資料，需求可複選。</p><div class="form-grid">${field("title", "物件名稱", { required: true, value: v("title"), placeholder: "例如：大安區老屋整合需求", span: true })}${field("propertyType", "標的類型", { required: true, value: v("propertyType"), options: ["房屋", "土地", "其他"] })}${field("city", "縣市", { required: true, value: v("city"), options: ["臺北市", "新北市", "桃園市", "新竹市", "新竹縣", "苗栗縣", "臺中市", "彰化縣", "南投縣", "雲林縣", "嘉義市", "嘉義縣", "臺南市", "高雄市", "屏東縣", "基隆市", "宜蘭縣", "花蓮縣", "臺東縣", "澎湖縣", "金門縣", "連江縣"] })}${field("district", "行政區", { required: true, value: v("district"), placeholder: "例如：大安區" })}${field("location", "詳細位置（選填）", { value: v("location"), placeholder: "路段、門牌或地號" })}<div class="field span-2"><label>需求類別<span class="required">＊</span><span class="hint">　可複選</span></label><div class="choice-grid">${categories.map((c) => `<label class="choice"><span class="choice-icon" aria-hidden="true">${icons[c]}</span>${c}<input type="checkbox" name="categories" value="${c}" ${edit?.categories?.includes(c) ? "checked" : ""}></label>`).join("")}</div></div>${renderCategoryFields(edit)}${field("description", "標的現況與需求說明", { required: true, value: v("description"), textarea: true, span: true, hint: "可自由補充前面未提到的現況、需求或其他資訊。", placeholder: "請說明物件現況、您的期待，以及目前遇到的卡關。" })}${field("helpNeeded", "希望會內協助什麼？", { required: true, value: v("helpNeeded"), textarea: true, span: true, placeholder: "例如：尋找整合夥伴、介紹租售窗口、討論貸款活化方向。" })}</div></section>${edit ? "" : `<section class="form-section"><h2><span>02</span>相關圖片 <small class="muted" style="font-size:12px;font-weight:400">選填</small></h2><p class="section-desc">JPG、PNG，每張最多25MB，每案最多15張。</p><label class="upload-zone" for="images"><strong>選擇圖片或拖曳檔案</strong><input id="images" type="file" accept="image/jpeg,image/png" multiple></label><div id="image-previews" class="image-previews"></div></section>`}<section class="form-section"><h2><span>${edit ? "02" : "03"}</span>聯絡資料</h2><p class="section-desc">確認信與本次物件的專屬連結將寄至此 Email。</p><div class="form-grid">${field("submitterName", "填報人姓名", { required: true, value: v("submitterName") || v("memberName"), placeholder: "您的姓名" })}${field("submitterEmail", "Email", { required: true, type: "email", value: v("submitterEmail") || v("contact"), placeholder: "name@example.com" })}${field("submitterPhone", "手機（選填）", { type: "tel", value: v("submitterPhone"), placeholder: "例如：0912-345-678" })}<div class="field span-2"><label class="checkbox-line"><input type="checkbox" name="onBehalf" id="onBehalf" ${edit?.onBehalf ? "checked" : ""}>我代其他人登錄這筆需求</label></div>${field("relationship", "與標的的關係（代登錄時必填）", { value: v("relationship"), placeholder: "例如：本人持有、受託處理、親友轉介", span: true })}</div>${renderConsent(edit)}${edit ? field("reason", "修改原因", { required: true, textarea: true }) : ""}<div id="form-error" class="notice error" role="alert" hidden></div><div id="form-progress" class="form-progress" role="status"></div></section><div class="form-actions"><span class="hint">請確認 Email 正確，以接收物件連結。</span><button class="btn primary" id="submit-case" type="submit">${edit ? "儲存修改" : "確認資料並送出"} →</button></div></div><aside class="form-aside"><div class="panel"><h3>登錄後會怎麼處理？</h3><p class="hint">送出後，我們會依您提供的資訊評估需求，尋找合適的專業夥伴，一起討論如何合作、推進案件。如需補充資料，會依您留下的 Email 或手機聯繫。</p><div class="divider"></div><h3>資料會提供給誰？</h3><p class="hint">資料由本表單主辦單位及經授權的必要人員處理，不對一般會員或外部公開。對外分享前，會先說明對象、用途及內容，取得資料本人或合法代理人同意。</p><div class="divider"></div><h3>查看自己的物件</h3><p class="hint">送出後，請由確認信中的專屬連結查看本次登錄內容。連結請妥善保管。</p></div></aside></div></form>`,
    );
    const questionForm = $("#case-form");
    syncCategoryFields(questionForm);
    questionForm.addEventListener("change", (event) => { if (event.target.matches('input[name="categories"]')) syncCategoryFields(questionForm); });
    renderPreviews();
    const zone = $(".upload-zone");
    if (zone) {
      zone.addEventListener("dragover", (e) => e.preventDefault());
      zone.addEventListener("drop", (e) => {
        e.preventDefault();
        addFiles([...e.dataTransfer.files]);
      });
    }
  }
  function addFiles(files) {
    if (state.submission) {
      toast("這筆資料已開始上傳，請先完成送審。", true);
      return;
    }
    for (const f of files) {
      if (state.files.length >= 15) {
        toast("每案最多 15 張圖片。", true);
        break;
      }
      if (!["image/jpeg", "image/png"].includes(f.type)) {
        toast(`${f.name}：請選擇 JPG 或 PNG。`, true);
        continue;
      }
      if (f.size > 25 * 1024 * 1024) {
        toast(`${f.name}：超過 25MB 上限。`, true);
        continue;
      }
      state.files.push(f);
    }
    renderPreviews();
  }
  function renderPreviews() {
    const target = $("#image-previews");
    if (!target) return;
    state.imageUrls.forEach(URL.revokeObjectURL);
    state.imageUrls = [];
    target.innerHTML = state.files
      .map((f, i) => {
        const u = URL.createObjectURL(f);
        state.imageUrls.push(u);
        return `<div class="image-preview"><img src="${u}" alt="待上傳圖片 ${i + 1}"><small>${esc(f.name)}</small><button type="button" data-remove-image="${i}" ${state.submission ? "disabled" : ""}>移除</button></div>`;
      })
      .join("");
  }
  function formPayload(form) {
    const fd = new FormData(form);
    return {
      title: fd.get("title").trim(),
      memberId: state.editing?.memberId || "",
      submitterName: fd.get("submitterName").trim(),
      submitterEmail: fd.get("submitterEmail").trim(),
      submitterPhone: fd.get("submitterPhone").trim(),
      contact: fd.get("submitterEmail").trim(),
      propertyType: fd.get("propertyType"),
      city: fd.get("city"),
      district: fd.get("district").trim(),
      location: fd.get("location").trim(),
      categories: fd.getAll("categories"),
      categoryDetails: collectCategoryDetails(fd),
      description: fd.get("description").trim(),
      helpNeeded: fd.get("helpNeeded").trim(),
      summary: state.editing?.summary || "",
      onBehalf: fd.has("onBehalf"),
      relationship: fd.get("relationship").trim(),
      shareConsent: fd.has("shareConsent"),
    };
  }
  async function submitCase(form) {
    if (state.busy) return;
    let payload;
    try { payload = formPayload(form); } catch (error) { toast(error.message, true); return; }
    if (!payload.categories.length) {
      toast("請至少選擇一種需求。", true);
      return;
    }
    if (payload.onBehalf && !payload.relationship) {
      $("#relationship").focus();
      toast("代他人提報時，請說明與標的的關係。", true);
      return;
    }
    if (!state.submission && !state.editing) {
      openConfirm(payload);
      return;
    }
    await persistCase(payload, form);
  }
  function openConfirm(p) {
    const detailsText = categoryQuestions.toText(p.categoryDetails, p.categories);
    openModal(
      "送出前，確認一下",
      `<div class="eyebrow">登錄資料確認</div><h2 class="detail-title">${esc(p.title)}</h2><div class="row wrap">${p.categories.map((c) => `<span class="tag wine">${esc(c)}</span>`).join("")}</div><dl class="detail-meta"><div><dt>標的地區</dt><dd>${esc(p.city + " " + p.district)}</dd></div><div><dt>圖片</dt><dd>${state.files.length} 張</dd></div><div><dt>填報人</dt><dd>${esc(p.submitterName)}</dd></div><div><dt>確認信 Email</dt><dd>${esc(p.submitterEmail)}</dd></div><div><dt>手機</dt><dd>${esc(p.submitterPhone || "未提供")}</dd></div></dl>${detailsText ? `<h3>需求補充資訊</h3><p class="summary-text">${esc(detailsText)}</p>` : ""}<h3>希望會內協助</h3><p class="summary-text">${esc(p.helpNeeded)}</p><p class="notice">資料僅供經授權的領導團隊評估、媒合與引薦，不對一般會員或外部公開。如需提供給引薦或合作對象，會先與您確認可分享的資訊。</p><div class="row wrap"><button class="btn" data-action="close-modal">返回修改</button><button class="btn primary" id="confirm-submit">確認送出 →</button></div>`,
    );
    $("#confirm-submit").onclick = async () => {
      closeModal();
      await persistCase(p, $("#case-form"));
    };
  }
  function dugengAngelArtwork() {
    return `<svg class="dugeng-angel-scene" viewBox="0 0 260 170" aria-hidden="true">

<ellipse cx="130" cy="151" rx="83" ry="10" fill="#eadce0" opacity=".6"/>
<g class="dugeng-angel-spark" fill="#f0bf4f"><path d="m55 57 3-9 3 9 9 3-9 3-3 9-3-9-9-3Z"/><circle cx="203" cy="85" r="3"/></g>
<g class="dugeng-angel-spark second" fill="#ac6d80"><path d="m204 41 2-7 3 7 7 3-7 2-3 7-2-7-7-2Z"/><circle cx="58" cy="102" r="3"/></g>
<rect x="73" y="118" width="114" height="28" rx="14" fill="#fffaf0" stroke="#d9c3ca" stroke-width="2"/>
<g class="dugeng-angel-wake">
<g class="dugeng-wing-left" fill="#fffdf4" stroke="#cbb3ba" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M113 112C82 112 65 89 72 78c5-5 14 5 21 9-7-12-3-21 3-18 8 4 13 23 17 43Z"/><path d="M85 94q12 12 24 12" fill="none"/></g>
<g class="dugeng-wing-right" fill="#fffdf4" stroke="#cbb3ba" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M147 112c31 0 48-23 41-34-5-5-14 5-21 9 7-12 3-21-3-18-8 4-13 23-17 43Z"/><path d="M175 94q-12 12-24 12" fill="none"/></g>
<path d="M115 98q15-8 30 0l14 38q-29 15-58 0Z" fill="#ad5e70" stroke="#762b3a" stroke-width="2.5"/>
<path d="m125 107 5 6 5-6" fill="none" stroke="#fffdf4" stroke-width="3" stroke-linecap="round"/>
<g class="dugeng-arm-left"><path d="m115 104-14 14" fill="none" stroke="#762b3a" stroke-width="15" stroke-linecap="round"/><path d="m115 104-14 14" fill="none" stroke="#ad5e70" stroke-width="10" stroke-linecap="round"/><circle cx="99" cy="119" r="6" fill="#ffdabd"/></g>
<g class="dugeng-arm-right"><path d="m145 104 14 14" fill="none" stroke="#762b3a" stroke-width="15" stroke-linecap="round"/><path d="m145 104 14 14" fill="none" stroke="#ad5e70" stroke-width="10" stroke-linecap="round"/><circle cx="161" cy="119" r="6" fill="#ffdabd"/></g>
<ellipse cx="130" cy="72" rx="28" ry="29" fill="#ffdfc5" stroke="#b67b54" stroke-width="2"/>
<path d="M102 68q-4-25 20-27 29-6 36 24-12-1-19-14-6 14-17 11l4-9q-10 13-24 15Z" fill="#946644"/>
<path d="M129 43q-7-13 3-16 7-2 6 5" fill="none" stroke="#946644" stroke-width="4" stroke-linecap="round"/>
<ellipse cx="113" cy="81" rx="5" ry="3" fill="#efa391"/><ellipse cx="147" cy="81" rx="5" ry="3" fill="#efa391"/>
<g class="dugeng-angel-open" fill="#41362b"><ellipse cx="120" cy="73" rx="2.5" ry="3.8"/><ellipse cx="140" cy="73" rx="2.5" ry="3.8"/></g>
<g class="dugeng-angel-sleep" fill="none" stroke="#654737" stroke-width="2.5" stroke-linecap="round"><path d="M116 74q4 4 8 0M136 74q4 4 8 0"/></g>
<path d="M125 84q5 7 10 0" fill="none" stroke="#9b5d4b" stroke-width="2" stroke-linecap="round"/>
<g class="dugeng-angel-halo"><ellipse cx="130" cy="30" rx="23" ry="6" fill="none" stroke="#f0bf4f" stroke-width="5"/><ellipse cx="130" cy="29" rx="23" ry="6" fill="none" stroke="#ffe59a" stroke-width="2"/></g>
</g>
<path d="M64 137q34-13 66 0 32-13 66 0l-2 15H66Z" fill="#eadce0" stroke="#b47c8b" stroke-width="2"/>
<path d="m119 141 3-5 3 5 6 1-5 4 1 5-5-3-5 3 1-5-5-4Z" fill="#fffaf0"/>
<g class="dugeng-sleep-z" fill="#805b65" font-family="system-ui,sans-serif" font-weight="700"><text x="175" y="55" font-size="17">z</text><text x="188" y="40" font-size="12">z</text></g>
<text x="145" y="149" text-anchor="middle" fill="#762b3a" font-size="12" font-family="system-ui,sans-serif" font-weight="700">都更</text></svg>`;
  }
  function caseLoading(message = "正在讀取案件資料…", guidance = "正在為您整理案件資料，請稍候，不需重複點擊。") {
    return `<section class="case-loading panel" role="status" aria-live="polite" aria-atomic="true">${dugengAngelArtwork()}<h2>都更小天使・載入中</h2><p class="case-loading-stage">${esc(message)}</p><p class="hint">${esc(guidance)}</p><div class="submission-working" aria-hidden="true"><i></i><i></i><i></i></div></section>`;
  }
  function showSubmissionAngel() {
    openModal("都更小天使・資料送出中", `${dugengAngelArtwork()}<p id="submission-stage" class="submission-stage" role="status" aria-live="polite" aria-atomic="true">正在送出您的需求…</p><p class="submission-guidance">都更小天使正在幫您整理資料，請稍候。<br>請保留此頁，不需重複點擊送出。</p><div class="submission-working" aria-hidden="true"><i></i><i></i><i></i></div><p id="submission-slow" class="hint" hidden>處理時間較長，圖片較多時可能需要多等一下。目前仍在處理中，請勿重新整理或重複送出。</p>`, { submission: true });
    $("#app").inert = true;
  }
  async function persistCase(payload, form) {
    if (state.busy) return;
    state.busy = true;
    const button = $("#submit-case");
    button.disabled = true;
    $("#form-error").hidden = true;
    const progress = $("#form-progress");
    const originalButtonText = button.textContent;
    button.textContent = "送出中，請稍候…";
    showSubmissionAngel();
    const updateProgress = (text) => {
      progress.textContent = text;
      const stage = $("#submission-stage");
      if (stage) stage.textContent = text;
    };
    const slowTimer = setTimeout(() => {
      const slow = $("#submission-slow");
      if (slow) slow.hidden = false;
    }, 15000);
    try {
      if (state.editing) {
        updateProgress("正在儲存修改內容…");
        await api("editCase", {
          id: state.editing.id,
          changes: payload,
          reason: new FormData(form).get("reason"),
        });
        toast("案件已更新，等待重新審核。");
        state.editing = null;
        await navigate("review");
        return;
      }
      if (!state.submission) {
        updateProgress("正在建立您的需求資料…");
        const data = await api("createCase", {
          ...payload,
          idempotencyKey:
            form.dataset.requestKey ||
            (form.dataset.requestKey = crypto.randomUUID()),
        });
        const c = data.case || data;
        state.submission = {
          id: c.id,
          receiptToken: c.receiptToken || data.receiptToken,
          uploaded: new Set(),
          title: payload.title,
        };
      }
      for (let i = 0; i < state.files.length; i++) {
        if (state.submission.uploaded.has(i)) continue;
        const f = state.files[i];
        updateProgress(`正在上傳第 ${i + 1}／${state.files.length} 張圖片…`);
        const base64 = await readBase64(f);
        const thumbnailBase64 = await makeThumbnail(f);
        await api("uploadImage", {
          caseId: state.submission.id,
          receiptToken: state.submission.receiptToken,
          fileName: f.name,
          mimeType: f.type,
          base64,
          thumbnailBase64,
          thumbnailMimeType: "image/jpeg",
          idempotencyKey: `${state.submission.id}-image-${i}`,
        });
        state.submission.uploaded.add(i);
      }
      updateProgress("正在完成登錄並處理確認信，請稍候…");
      const result = await api("finalizeCase", {
        id: state.submission.id,
        receiptToken: state.submission.receiptToken,
      });
      const id = state.submission.id;
      const submitted = result.case || {
        id,
        title: payload.title,
        submitterName: payload.submitterName,
        submitterEmail: payload.submitterEmail,
        submitterPhone: payload.submitterPhone,
      };
      const receiptUrl = safeReceiptUrl(result.receiptUrl);
      const emailMessage =
        result.emailStatus === "sent"
          ? `確認信已寄至 ${payload.submitterEmail}，信中包含這筆物件的專屬連結。`
          : result.emailStatus === "demo_not_sent" ||
              result.emailStatus === "local_preview"
            ? "目前為示範環境，不會寄出真實 Email；可使用下方連結查看本次登錄。"
            : "需求已保存，但確認信尚未寄出。請先保存下方連結或案件編號，必要時聯絡資訊組。";
      state.submission = null;
      state.files = [];
      state.view = "success";
      shell(
        `<section class="panel success-panel"><div class="success-icon">✓</div><h1>需求已登錄</h1><p class="muted">授權處理人員將協助盤點、媒合與引薦。</p><dl class="detail-meta"><div><dt>物件</dt><dd>${esc(submitted.title)}</dd></div><div><dt>填報人</dt><dd>${esc(submitted.submitterName)}</dd></div><div><dt>Email</dt><dd>${esc(submitted.submitterEmail)}</dd></div><div><dt>手機</dt><dd>${esc(submitted.submitterPhone || "未提供")}</dd></div><div><dt>案件編號</dt><dd>${esc(id)}</dd></div></dl><p class="notice ${result.emailStatus === "sent" ? "info" : ""}">${esc(emailMessage)}</p><div class="row wrap" style="justify-content:center">${receiptUrl ? `<a class="btn" href="${esc(receiptUrl)}" rel="noreferrer">查看本次登錄</a>` : ""}<button class="btn primary" data-view="new">再登錄一筆</button></div></section>`,
      );
    } catch (e) {
      $("#form-error").textContent =
        e.message +
        (state.submission
          ? " 已成功上傳的圖片會保留，請按「繼續上傳與送審」重試。"
          : "");
      $("#form-error").hidden = false;
      button.textContent = state.submission ? "繼續上傳與送審" : originalButtonText;
      progress.textContent = "尚未確認完成，請查看上方訊息後重試。";
    } finally {
      clearTimeout(slowTimer);
      state.busy = false;
      $("#app").inert = false;
      closeModal();
      if (button.isConnected) {
        button.disabled = false;
        if (button.textContent === "送出中，請稍候…") button.textContent = originalButtonText;
        const error = $("#form-error");
        if (error && !error.hidden) { error.tabIndex = -1; error.focus(); }
      }
    }
  }
  async function makeThumbnail(file) {
    const bitmap = await createImageBitmap(file);
    try {
      const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/jpeg", 0.78).split(",")[1];
    } finally {
      bitmap.close();
    }
  }
  function readBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = () => reject(new Error("圖片讀取失敗，請重新選擇。"));
      reader.readAsDataURL(file);
    });
  }
  let caseLoadSequence = 0;
  async function loadCases() {
    if (!staff()) {
      state.cases = [];
      return;
    }
    const data = await api("listCases", {});
    return data.cases || [];
  }
  async function navigate(view) {
    if (!staff() && !["new", "success", "receipt"].includes(view)) view = "new";
    if (state.busy) return;
    if (state.submission && view !== "new") {
      if (
        !confirm(
          "尚有未完成的上傳，離開後需要聯絡資訊組處理這筆草稿。確定離開？",
        )
      )
        return;
      state.submission = null;
    }
    const loadSequence = ++caseLoadSequence;
    closeModal();
    state.view = view;
    state.query = "";
    state.category = "";
    state.status = "";
    if (view === "new") {
      state.files = [];
      renderForm();
    } else if (view === "users") {
      if (!info()) return;
      await renderUsers();
    } else {
      shell(
        caseLoading("正在讀取案件清單…"),
      );
      try {
        const cases = await loadCases();
        if (loadSequence !== caseLoadSequence) return;
        state.cases = cases;
        if (view === "overview") renderOverview();
        else if (view === "review" && staff()) renderReview();
        else renderCases();
      } catch (e) {
        if (loadSequence !== caseLoadSequence) return;
        shell(
          `<div class="notice error">${esc(e.message)}</div><button class="btn" data-action="refresh" style="margin-top:20px">重新讀取</button>`,
        );
      }
    }
    window.scrollTo(0, 0);
  }
  function openModal(title, body, { submission = false } = {}) {
    lastFocus = document.activeElement;
    $("#modal-root").innerHTML =
      `<div class="modal-backdrop${submission ? " submission-backdrop" : ""}"><section class="modal${submission ? " submission-dialog" : ""}" role="dialog" aria-modal="true" aria-labelledby="dialog-title" tabindex="-1"><header class="modal-head"><h2 id="dialog-title">${title}</h2>${submission ? "" : '<button class="close-btn" aria-label="關閉視窗" data-action="close-modal">×</button>'}</header><div class="modal-body">${body}</div></section></div>`;
    document.body.style.overflow = "hidden";
    $(".modal").focus();
  }
  function closeModal() {
    if (state.busy && $(".submission-dialog")) return;
    closeImageViewer();
    if (!$("#modal-root").innerHTML) return;
    $("#modal-root").innerHTML = "";
    document.body.style.overflow = "";
    if (lastFocus?.isConnected) lastFocus.focus();
  }
  async function showCase(id) {
    if (!staff()) {
      toast("僅限授權處理人員查看案件。", true);
      return;
    }
    openModal(
      "案件詳情",
      caseLoading("正在讀取這筆案件的詳細內容…"),
    );
    const detailBody = $(".modal-body");
    try {
      const result = await api("getCase", { id });
      if (!detailBody.isConnected) return;
      state.detail = result.case || result;
      const c = state.detail;
      detailBody.innerHTML =
        `<div class="row spread wrap"><div class="row wrap">${(c.categories || []).map((x) => `<span class="tag wine">${esc(x)}</span>`).join("")}</div>${badge(c.status)}</div><h2 class="detail-title">${esc(c.title)}</h2><p class="hint">案件編號 ${esc(c.id)}　·　${date(c.updatedAt || c.createdAt)} 更新</p><dl class="detail-meta">${[
          ["標的類型", c.propertyType],
          ["地區", [c.city, c.district].filter(Boolean).join(" ")],
          ["提報會員", c.memberName || c.memberId],
          ["Email", c.submitterEmail || c.contact],
          ["手機", c.submitterPhone || "未提供"],
          ["詳細位置", c.location || "未提供"],
          [
            "提報關係",
            (c.onBehalf ? "代他人提報 · " : "") + (c.relationship || "未提供"),
          ],
        ]
          .map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`)
          .join("")}</dl>${[
          ["會內摘要", c.summary],
          ["需求補充資訊", categoryQuestions.toText(c.categoryDetails || {}, c.categories)],
          ["現況與需求", c.description],
          ["希望會內協助", c.helpNeeded],
        ]
          .filter((x) => x[1])
          .map(
            ([h, t]) =>
              `<section class="detail-section"><h3>${h}</h3><div class="summary-text">${esc(t)}</div></section>`,
          )
          .join(
            "",
          )}<section class="detail-section"><h3>相關圖片 <span class="hint">${c.images?.length || 0} 張</span></h3>${c.images?.length ? `<div class="detail-images">${c.images.map((im, index) => `<button type="button" class="detail-image image-preview-button" data-preview-index="${index}" aria-label="放大瀏覽第 ${index + 1} 張：${esc(im.fileName || "物件圖片")}"><img data-image="${esc(im.id)}" alt="${esc(im.fileName || "物件圖片")}"><span>點擊放大</span></button>`).join("")}</div>` : '<p class="hint">此案件未提供圖片。</p>'}</section><div class="row wrap"><button class="btn small" data-action="download-case">↓ 完整案件資料 PDF</button>${c.images?.length ? '<button class="btn small" data-action="download-images">↓ 原圖 ZIP</button>' : ""}</div>${staff() ? `<section class="review-panel"><h3>媒合與引薦紀錄</h3><p class="hint">以下內容僅供授權處理人員查看。</p>${field("review-summary", "需求摘要", { textarea: true, value: c.summary || c.helpNeeded })}${field("review-notes", "內部盤點備註", { textarea: true, value: "", placeholder: "媒合對象、引薦進度、後續窗口與下一步" })}<div id="review-error" class="notice error" role="alert" hidden></div>${(c.internalNotes || []).length ? '<div class="hint">' + c.internalNotes.map((n) => "<p><strong>" + esc(n.actor) + " · " + date(n.at) + "</strong><br>" + esc(n.text) + "</p>").join("") + "</div>" : ""}<div class="review-actions">${["pending", "needs_info"].includes(c.status) ? '<button class="btn primary" data-action="publish">完成評估</button><button class="btn" data-action="needs-info">要求補充資料</button>' : ""}<button class="btn" data-action="save-note">儲存盤點備註</button></div>${info() ? `<div class="divider"></div><h3>資訊組案件管理</h3>${field("change-reason", "異動原因", { placeholder: "修改、撤回、失效及封存時必填" })}<div class="review-actions"><button class="btn small" data-action="edit-case">修改內容</button><button class="btn small" data-action="withdraw">撤回</button><button class="btn small" data-action="expire">標記失效</button><button class="btn small danger" data-action="archive">封存案件</button></div>` : ""}</section>` : ""}`;
      hydrateImages(detailBody);
    } catch (e) {
      if (!detailBody.isConnected) return;
      detailBody.innerHTML =
        `<p class="notice error" role="alert">${esc(e.message)}</p><button class="btn" data-case="${esc(id)}">重新讀取案件</button>`;
    }
  }
  // Keep the case dialog mounted: opening a picture must not discard unsaved notes.
  function closeImageViewer() {
    const v = imageViewer;
    if (!v) return;
    imageViewer = null;
    if (v.url) URL.revokeObjectURL(v.url);
    v.dialog.close();
    v.dialog.remove();
    if (v.focus?.isConnected) v.focus.focus();
  }
  function resizeViewerImage() {
    const v = imageViewer;
    if (!v?.image.naturalWidth || v.image.hidden) return;
    const fit = Math.min((v.stage.clientWidth - 32) / v.image.naturalWidth,
      (v.stage.clientHeight - 32) / v.image.naturalHeight, 1);
    v.fit = fit;
    v.image.style.width = `${Math.max(1, v.image.naturalWidth * fit * v.zoom)}px`;
    v.dialog.querySelector('[data-zoom-label]').textContent = `${Math.round(v.zoom * fit * 100)}％`;
    v.dialog.querySelector('[data-picture="zoom-out"]').disabled = v.zoom <= 1;
    v.dialog.querySelector('[data-picture="zoom-in"]').disabled = v.zoom >= Math.max(5, 1 / fit);
  }
  async function loadViewerImage(index) {
    const v = imageViewer;
    if (!v) return;
    const request = ++v.request;
    v.index = index;
    v.zoom = 1;
    v.image.hidden = true;
    v.image.removeAttribute('src');
    if (v.url) URL.revokeObjectURL(v.url);
    v.url = null;
    const metadata = v.images[index];
    v.dialog.querySelector('[data-picture-title]').textContent = `圖片 ${index + 1}／${v.images.length}・${metadata.fileName || '物件圖片'}`;
    v.dialog.querySelector('[data-picture="previous"]').disabled = index === 0;
    v.dialog.querySelector('[data-picture="next"]').disabled = index === v.images.length - 1;
    const message = v.dialog.querySelector('[data-picture-status]');
    const retry = v.dialog.querySelector('[data-picture="retry"]');
    message.textContent = '正在載入原圖…';
    retry.hidden = true;
    try {
      const d = await api('getImage', { id: metadata.id, original: true });
      if (imageViewer !== v || v.request !== request) return;
      if (!['image/jpeg', 'image/png'].includes(d.mimeType)) throw Error('此圖片格式無法預覽。');
      const bytes = Uint8Array.from(atob(d.base64), c => c.charCodeAt(0));
      v.url = URL.createObjectURL(new Blob([bytes], { type: d.mimeType }));
      v.image.src = v.url;
      await v.image.decode();
      if (imageViewer !== v || v.request !== request) return;
      v.image.alt = metadata.fileName || `物件圖片 ${index + 1}`;
      v.image.hidden = false;
      message.textContent = '可放大查看細節，放大後可捲動圖片。';
      resizeViewerImage();
      v.stage.scrollTo(0, 0);
    } catch (error) {
      if (imageViewer !== v || v.request !== request) return;
      message.textContent = error.message || '原圖載入失敗，請重試。';
      retry.hidden = false;
    }
  }
  function openImageViewer(index) {
    if (!staff() || !state.detail?.images?.[index]) return;
    closeImageViewer();
    const dialog = document.createElement('dialog');
    dialog.className = 'image-viewer';
    dialog.setAttribute('aria-labelledby', 'picture-title');
    dialog.innerHTML = `<header class="picture-header"><h2 id="picture-title" data-picture-title>圖片瀏覽</h2><button type="button" class="btn" data-picture="close" autofocus>關閉圖片</button></header>
      <div class="picture-toolbar" role="group" aria-label="圖片瀏覽工具">
      <button type="button" class="btn small" data-picture="previous">上一張</button><button type="button" class="btn small" data-picture="next">下一張</button>
      <button type="button" class="btn small" data-picture="zoom-out" aria-label="縮小圖片">－</button><output data-zoom-label aria-live="polite">100％</output><button type="button" class="btn small" data-picture="zoom-in" aria-label="放大圖片">＋</button><button type="button" class="btn small" data-picture="fit">符合視窗</button><button type="button" class="btn small" data-picture="actual">原始尺寸</button></div>
      <div class="picture-status"><span role="status" data-picture-status></span><button type="button" class="btn small" data-picture="retry" hidden>重新載入</button></div>
      <div class="picture-stage" tabindex="0" aria-label="圖片，可捲動查看放大細節"><div class="picture-canvas"><img hidden alt=""></div></div>`;
    document.body.append(dialog);
    imageViewer = { dialog, image: dialog.querySelector('img'), stage: dialog.querySelector('.picture-stage'),
      images: [...state.detail.images], index, zoom: 1, request: 0, url: null, focus: document.activeElement };
    dialog.addEventListener('cancel', e => { e.preventDefault(); closeImageViewer(); });
    dialog.addEventListener('click', e => {
      const action = e.target.closest('[data-picture]')?.dataset.picture;
      const v = imageViewer;
      if (!v) return;
      if (action === 'close') return closeImageViewer();
      if (action === 'previous' && v.index > 0) return void loadViewerImage(v.index - 1);
      if (action === 'next' && v.index < v.images.length - 1) return void loadViewerImage(v.index + 1);
      if (action === 'retry') return void loadViewerImage(v.index);
      if (action === 'zoom-in') v.zoom = Math.min(Math.max(5, 1 / (v.fit || 1)), v.zoom + 0.5);
      if (action === 'zoom-out') v.zoom = Math.max(1, v.zoom - 0.5);
      if (action === 'fit') v.zoom = 1;
      if (action === 'actual') v.zoom = 1 / (v.fit || 1);
      resizeViewerImage();
    });
    dialog.showModal();
    void loadViewerImage(index);
  }
  window.addEventListener('resize', resizeViewerImage);
  async function hydrateImages(root = document) {
    for (const node of $$("[data-image]", root)) {
      const id = node.dataset.image;
      try {
        const d = await api("getImage", { id, original: false });
        if (node.isConnected)
          node.src = `data:${d.mimeType};base64,${d.base64}`;
      } catch {
        if (node.isConnected) {
          node.alt = "圖片暫時無法載入";
          node.style.padding = "15px";
        }
      }
    }
  }
  function saveFile(content, name, type = "application/octet-stream") {
    const blob =
      content instanceof Blob ? content : new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  async function downloadCase(button) {
    if (!staff() || !state.detail) return;
    const c = structuredClone(state.detail);
    const originalText = button.textContent;
    const fullDate = value => value ? new Date(value).toLocaleString("zh-TW", { hour12: false }) : "未提供";
    const sections = [
      { heading: "案件基本資料", fields: [
        ["案件編號", c.id], ["案件狀態", statusNames[c.status] || c.status],
        ["標的類型", c.propertyType], ["需求類別", (c.categories || []).join("、")],
        ["縣市", c.city], ["行政區", c.district], ["詳細位置", c.location],
        ["建立時間", fullDate(c.createdAt)], ["更新時間", fullDate(c.updatedAt)],
      ] },
      { heading: "聯絡與提報資料", fields: [
        ["填報人姓名", c.submitterName || c.memberName || c.memberId],
        ["提報會員", c.memberName || c.memberId],
        ["Email", c.submitterEmail || c.contact], ["手機", c.submitterPhone],
        ["代他人提報", c.onBehalf ? "是" : "否"], ["與標的的關係", c.relationship],
        ["資料使用同意", c.shareConsent ? "已同意" : "未記錄"],
      ] },
      { heading: "現況與需求", fields: [
        ["需求摘要", c.summary],
        ["需求補充資訊", categoryQuestions.toText(c.categoryDetails || {}, c.categories)],
        ["標的現況與需求說明", c.description], ["希望會內協助", c.helpNeeded],
      ] },
    ];
    if (c.internalNotes?.length) sections.push({
      heading: "媒合與引薦紀錄",
      fields: c.internalNotes.map(note => [
        [note.actor, fullDate(note.at)].filter(Boolean).join(" · "), note.text,
      ]),
    });
    if (c.reviewHistory?.length) sections.push({
      heading: "評估紀錄",
      fields: c.reviewHistory.map(record => [
        [record.actor, fullDate(record.at)].filter(Boolean).join(" · "),
        [record.decision === "publish" ? "完成評估" : record.decision === "needs_info" ? "要求補充資料" : record.decision,
          record.summary, record.notes].filter(Boolean).join("\n"),
      ]),
    });
    button.disabled = true;
    try {
      const pdf = await window.HuaduCasePdf.create({
        title: c.title || "完整案件資料", sections, images: c.images || [],
        loadImage: image => api("getImage", { id: image.id, original: true }),
        onProgress: message => { button.textContent = message; },
      });
      saveFile(pdf, `${safeName(c.title)}-完整案件資料.pdf`, "application/pdf");
      toast("完整案件 PDF 已下載。");
    } finally {
      if (button.isConnected) {
        button.disabled = false;
        button.textContent = originalText;
      }
    }
  }
  const safeName = (s) =>
    String(s || "案件")
      .replace(/[\\/:*?"<>|\x00-\x1f]/g, "_")
      .slice(0, 70);
  async function downloadImages() {
    const c = state.detail;
    toast("正在整理原圖，請稍候…");
    const files = [];
    for (let i = 0; i < (c.images || []).length; i++) {
      const d = await api("getImage", { id: c.images[i].id, original: true });
      files.push({
        name: `${String(i + 1).padStart(2, "0")}-${safeName(d.fileName)}`,
        bytes: Uint8Array.from(atob(d.base64), (x) => x.charCodeAt(0)),
      });
    }
    saveFile(makeZip(files), `${safeName(c.title)}-原圖.zip`);
    toast("原圖 ZIP 已下載。");
  }
  function makeZip(files) {
    const enc = new TextEncoder();
    let offset = 0;
    const chunks = [],
      central = [];
    const table = Array.from({ length: 256 }, (_, n) => {
      let c = n;
      for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      return c >>> 0;
    });
    for (const f of files) {
      const name = enc.encode(f.name),
        bytes = f.bytes;
      let crc = 0xffffffff;
      for (const b of bytes) crc = table[(crc ^ b) & 255] ^ (crc >>> 8);
      crc = (crc ^ 0xffffffff) >>> 0;
      const local = new Uint8Array(30 + name.length),
        v = new DataView(local.buffer);
      v.setUint32(0, 0x04034b50, true);
      v.setUint16(4, 20, true);
      v.setUint16(6, 0x800, true);
      v.setUint32(14, crc, true);
      v.setUint32(18, bytes.length, true);
      v.setUint32(22, bytes.length, true);
      v.setUint16(26, name.length, true);
      local.set(name, 30);
      const cd = new Uint8Array(46 + name.length),
        cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x800, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, bytes.length, true);
      cv.setUint32(24, bytes.length, true);
      cv.setUint16(28, name.length, true);
      cv.setUint32(42, offset, true);
      cd.set(name, 46);
      chunks.push(local, bytes);
      central.push(cd);
      offset += local.length + bytes.length;
    }
    const size = central.reduce((n, c) => n + c.length, 0),
      end = new Uint8Array(22),
      ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, size, true);
    ev.setUint32(16, offset, true);
    return new Blob([...chunks, ...central, end], { type: "application/zip" });
  }
  async function review(decision) {
    const summary = $("#review-summary").value.trim(),
      notes = $("#review-notes").value.trim();
    if (decision === "publish" && !summary) {
      toast("請先填寫需求摘要。", true);
      return;
    }
    await api("reviewCase", {
      id: state.detail.id,
      decision,
      summary,
      notes,
      // Preserve legacy metadata; leadership image access is role-based.
      approvedImageIds: (state.detail.images || []).filter((image) => image.approved === true).map((image) => image.id),
    });
    toast(decision === "publish" ? "需求已完成評估。" : "已標記為待補充資料。");
    closeModal();
    await navigate(state.view);
  }
  async function renderUsers() {
    shell(
      `${pageHead("ACCESS MANAGEMENT", "管理帳號", "管理需求處理人員及使用權限。")}<div class="skeleton"></div>`,
    );
    try {
      const data = await api("listAdminUsers");
      shell(
        `${pageHead("ACCESS MANAGEMENT", "管理帳號", "管理需求處理人員及使用權限。")}<div class="admin-user-grid"><section class="panel"><h2 style="font-size:16px">現有管理者</h2><div class="table-wrap"><table><thead><tr><th>帳號</th><th>權限</th><th>狀態</th></tr></thead><tbody>${(data.users || []).map((u) => `<tr><td><strong>${esc(u.displayName)}</strong>${esc(u.username)}</td><td>${esc(roleName(u.role))}</td><td>${u.active ? "啟用" : "停用"}</td></tr>`).join("")}</tbody></table></div></section><section class="panel"><h2 style="font-size:16px">新增或更新管理者</h2><form id="admin-form">${field("adminUsername", "帳號", { required: true, placeholder: "英數字帳號" })}${field("adminDisplayName", "顯示名稱", { required: true })}${field(
          "adminRole",
          "權限",
          {
            required: true,
            options: [
              { value: "reviewer", label: "處理人員" },
              { value: "info", label: "資訊組" },
            ],
          },
        )}${field("adminPassword", "新密碼", { type: "password", hint: "新增帳號必填，更新時留白代表不變更密碼。至少 12 個字元。" })}<label class="checkbox-line"><input type="checkbox" name="active" checked>啟用此帳號</label><button class="btn primary" style="margin-top:20px" type="submit">儲存管理者</button></form></section></div>`,
      );
    } catch (e) {
      toast(e.message, true);
    }
  }
  document.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      if (f.id === "name-email-login" && adminAdapter) {
        const button = $("button[type=submit]", f);
        button.disabled = true; button.textContent = "登入中…";
        try {
          const fd = new FormData(f);
          const result = await api("nameEmailLogin", { name: fd.get("name").trim(), email: fd.get("email").trim() });
          state.token = result.token; state.user = result;
          sessionStorage.setItem(sessionKey, result.token);
          await boot();
        } catch (failure) { renderLogin(failure.message); }
        finally { if (button.isConnected) { button.disabled = false; button.textContent = "登入"; } }
      } else if (f.id === "login-form") {
        const b = $("button[type=submit]", f);
        b.disabled = true;
        b.textContent = "登入中…";
        try {
          const fd = new FormData(f);
          const data = await api("login", {
            mode: "admin",
            username: fd.get("username") || "",
            password: fd.get("password"),
          });
          state.token = data.token;
          state.user = data;
          sessionStorage.setItem(sessionKey, data.token);
          await boot();
        } catch (err) {
          renderLogin(err.message);
        }
      } else if (f.id === "case-form") await submitCase(f);
      else if (f.id === "admin-form") {
        const fd = new FormData(f);
        await api("saveAdminUser", {
          username: fd.get("adminUsername").trim(),
          displayName: fd.get("adminDisplayName").trim(),
          role: fd.get("adminRole"),
          password: fd.get("adminPassword"),
          active: fd.has("active"),
        });
        toast("管理帳號已儲存。");
        await renderUsers();
      }
    } catch (err) {
      toast(err.message, true);
    }
  });
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("button,[data-view],[data-case]");
    if (!b) return;
    if (b.dataset.previewIndex !== undefined) {
      openImageViewer(Number(b.dataset.previewIndex));
      return;
    }
    if (b.dataset.loginMode) {
      state.loginMode = b.dataset.loginMode;
      renderLogin();
      return;
    }
    if (b.dataset.view) {
      await navigate(b.dataset.view);
      return;
    }
    if (b.dataset.case) {
      await showCase(b.dataset.case);
      return;
    }
    if (b.dataset.removeImage !== undefined) {
      state.files.splice(Number(b.dataset.removeImage), 1);
      renderPreviews();
      return;
    }
    const action = b.dataset.action;
    if (action === "google-login") {
      try {
        const result = await api("googleLogin", {});
        state.token = result.token;
        state.user = result;
        sessionStorage.setItem(sessionKey, result.token);
        await boot();
      } catch (error) {
        renderLogin(error.message);
      }
      return;
    }
    if (action === "reset-demo") {
      if (
        confirm(
          "只會重置此瀏覽器的虛構示範資料，不影響任何正式案件。確定重置？",
        )
      ) {
        await api("resetDemo");
        await navigate("overview");
        toast("示範資料已重置。");
      }
      return;
    }
    if (!action) return;
    try {
      if (action === "logout" && reviewAdapter) {
        const data = await api("login", { mode: "review", role: "member" });
        state.token = data.token;
        state.user = data;
        sessionStorage.setItem(sessionKey, data.token);
        await navigate("overview");
        toast("已回到夥伴審閱視角。");
        return;
      }
      if (action === "logout") {
        await api("logout");
        state.token = "";
        state.user = null;
        sessionStorage.removeItem(sessionKey);
        renderLogin();
      }
      if (action === "menu") {
        const open = $(".sidebar").classList.toggle("open");
        b.setAttribute("aria-expanded", String(open));
      }
      if (action === "close-modal") closeModal();
      if (action === "refresh") await navigate(state.view);
      if (action === "export") {
        const d = await api("exportCases", {
          query: state.query,
          category: state.category,
          status: state.view === "review" ? state.status : "published",
        });
        saveFile(
          d.csv,
          d.fileName || "華都更案件清單.csv",
          "text/csv;charset=utf-8",
        );
        toast("清單已下載。");
      }
      if (action === "download-case") await downloadCase(b);
      if (action === "download-images") {
        b.disabled = true;
        await downloadImages();
      }
      if (action === "publish" || action === "needs-info") {
        b.disabled = true;
        await review(action === "publish" ? "publish" : "needs_info");
      }
      if (action === "save-note") {
        await api("addNote", {
          id: state.detail.id,
          notes: $("#review-notes").value.trim(),
        });
        toast("盤點備註已儲存。");
      }
      if (["edit-case", "withdraw", "expire", "archive"].includes(action)) {
        const reason = $("#change-reason").value.trim();
        if (!reason) {
          $("#change-reason").focus();
          toast("請先填寫異動原因。", true);
          return;
        }
        if (action === "edit-case") {
          const c = { ...state.detail };
          closeModal();
          state.view = "new";
          state.files = [];
          renderForm(c);
          $("#reason").value = reason;
        } else {
          if (
            !confirm(
              action === "archive"
                ? "封存後不對會員顯示，資料仍保留。確定封存？"
                : "確定變更此案件狀態？",
            )
          )
            return;
          if (action === "archive")
            await api("removeCase", { id: state.detail.id, reason });
          else
            await api("changeStatus", {
              id: state.detail.id,
              status: action === "withdraw" ? "withdrawn" : "expired",
              reason,
            });
          toast("案件狀態已更新。");
          closeModal();
          await navigate(state.view);
        }
      }
    } catch (err) {
      toast(err.message, true);
    } finally {
      if (b.isConnected) b.disabled = false;
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "case-search") {
      state.query = e.target.value;
      if (state.view === "review")
        $("#review-results").innerHTML = reviewResults();
      else {
        $("#results").innerHTML = caseResults();
        hydrateImages($("#results"));
      }
    }
  });
  document.addEventListener("change", (e) => {
    if (e.target.id === "images") addFiles([...e.target.files]);
    if (e.target.id === "category-filter" || e.target.id === "status-filter") {
      state.category = $("#category-filter")?.value || "";
      state.status = $("#status-filter")?.value || "";
      if (state.view === "review")
        $("#review-results").innerHTML = reviewResults();
      else {
        $("#results").innerHTML = caseResults();
        hydrateImages($("#results"));
      }
    }
  });
  document.addEventListener("keydown", (e) => {
    if (imageViewer) return;
    const modal = $(".modal");
    if (!modal) return;
    if (e.key === "Escape") closeModal();
    if (e.key === "Tab") {
      const els = $$("button,input,select,textarea,a[href]", modal).filter(
        (x) => !x.disabled && !x.hidden,
      );
      if (!els.length) { e.preventDefault(); modal.focus(); return; }
      if (
        e.shiftKey &&
        (document.activeElement === els[0] || document.activeElement === modal)
      ) {
        e.preventDefault();
        els.at(-1).focus();
      } else if (!e.shiftKey && document.activeElement === els.at(-1)) {
        e.preventDefault();
        els[0].focus();
      }
    }
  });
  window.addEventListener("beforeunload", (e) => {
    if (state.submission || state.busy) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  function safeReceiptUrl(value) {
    if (!value) return "";
    try {
      const u = new URL(value, location.href);
      if (!["https:", "http:"].includes(u.protocol)) return "";
      if (u.origin === location.origin) return u.href;
      if (
        u.origin === "https://script.google.com" &&
        /^\/macros\/s\/[^/]+\/exec$/.test(u.pathname)
      )
        return u.href;
      return "";
    } catch {
      return "";
    }
  }
  async function renderReceipt(token) {
    state.view = "receipt";
    state.user = null;
    shell('<div class="panel"><p>正在讀取本次登錄…</p></div>');
    try {
      const data = await api("getReceipt", { receiptToken: token });
      const c = data.case || data;
      shell(
        `${pageHead("", "本次需求登錄", "此連結只供查看本次填報內容，請妥善保管。")}<article class="panel receipt-detail"><h2>${esc(c.title)}</h2><div class="row wrap">${(c.categories || []).map((x) => `<span class="tag wine">${esc(x)}</span>`).join("")}</div><dl class="detail-meta">${[
          ["填報人", c.submitterName || c.memberName],
          ["Email", c.submitterEmail || c.contact],
          ["手機", c.submitterPhone || "未提供"],
          ["案件編號", c.id],
          ["標的類型", c.propertyType],
          ["地區", [c.city, c.district].filter(Boolean).join(" ")],
          ["詳細位置", c.location || "未提供"],
        ]
          .map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`)
          .join("")}</dl>${[
          ["需求補充資訊", categoryQuestions.toText(c.categoryDetails || {}, c.categories)],
          ["現況與需求", c.description],
          ["希望協助", c.helpNeeded],
        ]
          .filter((item) => item[1])
          .map(
            ([h, t]) =>
              `<section class="detail-section"><h3>${h}</h3><p class="summary-text">${esc(t)}</p></section>`,
          )
          .join(
            "",
          )}${c.images?.length ? `<section class="detail-section"><h3>本次上傳圖片</h3><div class="detail-images">${c.images.map((im) => `<div class="detail-image"><img data-receipt-image="${esc(im.id)}" alt="${esc(im.fileName || "物件圖片")}"></div>`).join("")}</div></section>` : ""}<p class="hint">如需補充、修改或撤回，請將案件編號提供給資訊組。</p><a class="btn" href="https://hua-urban.com/">回華都更首頁</a></article>`,
      );
      for (const node of $$("[data-receipt-image]")) {
        try {
          const image = await api("getReceiptImage", {
            receiptToken: token,
            id: node.dataset.receiptImage,
            original: false,
          });
          node.src = `data:${image.mimeType};base64,${image.base64}`;
        } catch {
          node.alt = "圖片目前無法載入";
        }
      }
    } catch (error) {
      shell(
        `<section class="panel"><h1>無法開啟此物件</h1><p class="notice error">${esc(error.message)}</p><p class="hint">請確認使用確認信中的完整連結，或聯絡資訊組。</p></section>`,
      );
    }
  }
  async function boot() {
    $("#app").innerHTML = `<main id="main" class="opening-loading">${caseLoading("正在開啟華都更協作平台…", "正在準備表單與會員資料，請稍候。")}</main>`;
    if (document.body.dataset.adminApiUrl && !adminAdapter)
      throw new Error("登入元件未能載入，請重新載入頁面或聯絡資訊組。");
    const rawReceipt =
      [
        document.body.dataset.receiptToken,
        new URLSearchParams(location.hash.slice(1)).get("receipt"),
      ].find((value) => /^[A-Za-z0-9_-]{32,128}$/.test(value || "")) || "";
    if (/^[A-Za-z0-9_-]{32,128}$/.test(rawReceipt)) {
      state.receiptToken = rawReceipt;
      await renderReceipt(rawReceipt);
      return;
    }
    if (!gas && !reviewAdapter && !publicAdapter && !adminAdapter) {
      try {
        const h = await fetch("/api/health").then((r) => r.json());
        state.environment = h.data?.environment || "local";
      } catch {}
    }
    if (adminEntry && !state.token) {
      if (gas) {
        try {
          const data = await api("googleLogin", {});
          state.token = data.token;
          state.user = data;
          sessionStorage.setItem(sessionKey, data.token);
        } catch (error) {
          renderLogin(error.message);
          return;
        }
      } else {
        renderLogin(
          reviewAdapter ? "請由官網後臺使用已授權的 Google 帳戶登入。" : "",
        );
        return;
      }
    }
    if (!adminEntry && !state.token) {
      const data = await api("startSubmission", {});
      state.token = data.token;
      state.user = data;
      sessionStorage.setItem(sessionKey, data.token);
    }
    if (adminEntry) shell(caseLoading("正在準備後臺與案件資料…"));
    try {
      const data = await api("bootstrap");
      state.user = { ...state.user, ...data.user };
      state.environment = data.environment || state.environment;
      state.members = data.members || [];
      await navigate(staff() ? "review" : "new");
    } catch (error) {
      state.token = "";
      sessionStorage.removeItem(sessionKey);
      if (adminEntry) {
        renderLogin(error.message);
      } else if (["UNAUTHORIZED", "SESSION_EXPIRED", "AUTH_REQUIRED"].includes(error.code)) {
        const started = await api("startSubmission", {});
        state.token = started.token;
        sessionStorage.setItem(sessionKey, started.token);
        const fresh = await api("bootstrap");
        state.user = { ...started, ...fresh.user };
        state.members = fresh.members || [];
        await navigate("new");
      } else throw error;
    }
  }
  window.addEventListener("hashchange", () => {
    const token = new URLSearchParams(location.hash.slice(1)).get("receipt");
    if (/^[A-Za-z0-9_-]{32,128}$/.test(token || "")) renderReceipt(token);
  });
  boot().catch((error) => {
    $("#app").innerHTML =
      `<main id="main" class="loading-page">${brandMark()}<h1 style="font-size:22px">目前無法開啟平台</h1><p class="notice error">${esc(error.message || "請確認瀏覽器允許儲存資料，或改用一般瀏覽模式後重試。")}</p><button class="btn" id="retry-start">重新載入</button></main>`;
    $("#retry-start").onclick = () => location.reload();
  });
})();
