// 入口頁讀 config.json（外部資料）後，只把合法的 Apps Script exec 網址掛到「開始登錄」按鈕。不連外。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, 'entry.js'), 'utf8');

async function run({config, kind = 'public', status = 200, fetchError, configUrl}) {
  const statusEl = {textContent: '', hidden: false};
  const launch = {href: '', hidden: true};
  const requested = [];
  const context = {
    document: {
      getElementById: id => ({'service-status': statusEl, launch})[id],
      body: {dataset: Object.assign({entryKind: kind}, configUrl ? {configUrl} : {})},
    },
    fetch: async (url, init) => {
      requested.push({url, init});
      if (fetchError) throw fetchError;
      return {ok: status >= 200 && status < 300, json: async () => config};
    },
    URL, Error,
  };
  vm.runInNewContext(source, context);
  for (let i = 0; i < 10; i++) await new Promise(r => setImmediate(r));
  return {statusEl, launch, requested};
}

const EXEC = 'https://script.google.com/macros/s/AKfyc_abc-123/exec';

test('公開入口用 publicWebAppUrl，舊欄位 webAppUrl 作為備援', async () => {
  let r = await run({config: {publicWebAppUrl: EXEC, webAppUrl: 'https://script.google.com/macros/s/old/exec'}});
  assert.equal(r.launch.href, EXEC);
  assert.equal(r.launch.hidden, false);
  assert.equal(r.statusEl.hidden, true);
  assert.equal(r.requested[0].url, 'config.json');
  assert.equal(r.requested[0].init.cache, 'no-store');
  r = await run({config: {webAppUrl: EXEC}});
  assert.equal(r.launch.href, EXEC);
});

test('管理入口用 adminWebAppUrl 並加上 admin=1，不會退回公開網址', async () => {
  let r = await run({kind: 'admin', config: {adminWebAppUrl: EXEC, publicWebAppUrl: EXEC}});
  assert.equal(r.launch.href, EXEC + '?admin=1');
  r = await run({kind: 'admin', config: {publicWebAppUrl: EXEC}});
  assert.equal(r.launch.hidden, true);
  assert.match(r.statusEl.textContent, /管理入口尚未完成啟用/);
});

test('尚未設定網址時顯示準備中，按鈕保持隱藏', async () => {
  const r = await run({config: {}});
  assert.equal(r.launch.hidden, true);
  assert.equal(r.launch.href, '');
  assert.match(r.statusEl.textContent, /準備中/);
});

test('不合法的網址不掛上按鈕', async () => {
  for (const bad of [
    'http://script.google.com/macros/s/abc/exec',
    'https://script.google.com.evil.tw/macros/s/abc/exec',
    'https://evil.tw/macros/s/abc/exec',
    'https://script.google.com/macros/s/abc/dev',
    'https://script.google.com/macros/s/a/b/exec',
    EXEC + '?next=https://evil.tw',
    EXEC + '#x',
    'javascript:alert(1)',
    'not a url',
  ]) {
    const r = await run({config: {publicWebAppUrl: bad}});
    assert.equal(r.launch.hidden, true, bad);
    assert.equal(r.launch.href, '', bad);
    assert.match(r.statusEl.textContent, /無法確認服務入口/, bad);
  }
});

test('config 讀取失敗（HTTP 錯誤或連線失敗）時不掛按鈕', async () => {
  for (const options of [{status: 404, config: {publicWebAppUrl: EXEC}}, {fetchError: new TypeError('offline')}]) {
    const r = await run(options);
    assert.equal(r.launch.hidden, true);
    assert.match(r.statusEl.textContent, /無法確認服務入口/);
  }
});

test('可由 data-config-url 指定設定檔位置', async () => {
  const r = await run({configUrl: '/property-platform/config.json', config: {publicWebAppUrl: EXEC}});
  assert.equal(r.requested[0].url, '/property-platform/config.json');
});

test('目前 repo 內的 config.json 公開與管理網址都能通過驗證（防止設定檔改壞）', async () => {
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
  for (const kind of ['public', 'admin']) {
    const r = await run({kind, config});
    assert.equal(r.launch.hidden, false, kind);
  }
});
