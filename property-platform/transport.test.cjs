// 對外寫入前的關卡：公開／管理兩個 Apps Script 轉接器只接受合法網址與白名單動作，失敗不丟例外、改回傳安全訊息。
// 全部用假 fetch，不連外。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const GOOD = 'https://script.google.com/macros/s/AKfyc_test-ID123/exec';
const files = {
  public: {file: 'transport.js', dataKey: 'publicApiUrl', global: 'HUADU_PUBLIC_ADAPTER'},
  admin: {file: 'admin-transport.js', dataKey: 'adminApiUrl', global: 'HUADU_ADMIN_ADAPTER'},
};

function load(kind, endpoint, fetchImpl) {
  const spec = files[kind];
  const calls = [];
  const window = {};
  const context = {
    window,
    document: {body: {dataset: endpoint === undefined ? {} : {[spec.dataKey]: endpoint}}},
    fetch: async (url, init) => { calls.push({url, init}); return fetchImpl(url, init); },
    AbortController, setTimeout, clearTimeout,
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, spec.file), 'utf8'), context);
  return {adapter: window[spec.global], calls};
}
const ok = body => async () => ({ok: true, json: async () => body});

for (const kind of Object.keys(files)) {
  test(`${kind}：沒設定網址就不建立轉接器`, () => {
    assert.equal(load(kind, undefined, ok({})).adapter, undefined);
  });

  test(`${kind}：網址不是 script.google.com 的 /macros/s/<id>/exec 一律拒絕`, () => {
    for (const bad of [
      'http://script.google.com/macros/s/abc/exec',
      'https://script.google.com.evil.tw/macros/s/abc/exec',
      'https://evil.tw/?https://script.google.com/macros/s/abc/exec',
      'https://script.google.com/macros/s/abc/dev',
      'https://script.google.com/macros/s/abc/exec?x=1',
      'https://script.google.com/macros/s/a/b/exec',
    ]) {
      assert.throws(() => load(kind, bad, ok({})), /網址設定錯誤/, bad);
    }
  });

  test(`${kind}：不在白名單的動作不送出`, async () => {
    const {adapter, calls} = load(kind, GOOD, ok({ok: true}));
    for (const request of [null, {}, {action: 'deleteAll'}, {action: 'constructor'}, {action: 'toString'}]) {
      const result = await adapter.rpc(request);
      assert.equal(result.ok, false);
      assert.equal(result.error.code, 'FORBIDDEN');
    }
    assert.equal(calls.length, 0);
  });

  test(`${kind}：合法動作以 POST、不帶 cookie、不帶 referrer 送出原始 JSON`, async () => {
    const {adapter, calls} = load(kind, GOOD, ok({ok: true, id: 'C1'}));
    const request = {action: 'createCase', payload: {name: '王小明', amount: '1,200 萬'}};
    const result = await adapter.rpc(request);
    assert.deepEqual(JSON.parse(JSON.stringify(result)), {ok: true, id: 'C1'});
    assert.equal(calls.length, 1);
    const {url, init} = calls[0];
    assert.equal(url, GOOD);
    assert.equal(init.method, 'POST');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.referrerPolicy, 'no-referrer');
    assert.equal(init.cache, 'no-store');
    assert.equal(init.headers['Content-Type'], 'text/plain;charset=UTF-8');
    assert.deepEqual(JSON.parse(init.body), request);
  });

  test(`${kind}：HTTP 錯誤、回應格式不對、網路失敗都回 NETWORK_ERROR 而不丟例外`, async () => {
    const cases = [
      async () => ({ok: false, json: async () => ({ok: true})}),
      ok(null),
      ok({ok: 'true'}),
      async () => ({ok: true, json: async () => { throw new SyntaxError('bad json'); }}),
      async () => { throw new TypeError('Failed to fetch'); },
    ];
    for (const impl of cases) {
      const result = await load(kind, GOOD, impl).adapter.rpc({action: 'bootstrap'});
      assert.equal(result.ok, false);
      assert.equal(result.error.code, 'NETWORK_ERROR');
      assert.match(result.error.message, /稍後重試/);
    }
  });

  test(`${kind}：逾時提醒資料可能已保存、避免重複登錄`, async () => {
    const abort = Object.assign(new Error('aborted'), {name: 'AbortError'});
    const result = await load(kind, GOOD, async () => { throw abort; }).adapter.rpc({action: 'bootstrap'});
    assert.equal(result.error.code, 'NETWORK_ERROR');
    assert.match(result.error.message, /可能已保存.*避免重複登錄/);
  });

  test(`${kind}：伺服器回 ok:false 原樣交給畫面處理`, async () => {
    const body = {ok: false, error: {code: 'DUPLICATE', message: '已登錄'}};
    const result = await load(kind, GOOD, ok(body)).adapter.rpc({action: 'bootstrap'});
    assert.deepEqual(JSON.parse(JSON.stringify(result)), body);
  });
}

test('公開入口不能呼叫管理動作；管理入口可以', async () => {
  const adminOnly = ['listCases', 'getCase', 'exportCases', 'reviewCase', 'changeStatus', 'removeCase', 'saveAdminUser', 'listAdminUsers', 'editCase'];
  const pub = load('public', GOOD, ok({ok: true}));
  for (const action of adminOnly) {
    assert.equal((await pub.adapter.rpc({action})).error.code, 'FORBIDDEN', action);
  }
  assert.equal(pub.calls.length, 0);
  const adm = load('admin', GOOD, ok({ok: true}));
  for (const action of adminOnly) assert.equal((await adm.adapter.rpc({action})).ok, true, action);
  assert.equal(adm.calls.length, adminOnly.length);
});
