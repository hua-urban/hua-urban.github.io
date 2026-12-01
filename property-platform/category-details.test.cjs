// 案件登錄「需求補充」送出前的驗證：只接受白名單分類／欄位與選項，拒絕控制字元與超長字串。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// app.js 第一段是 Node／瀏覽器／Apps Script 共用的 UMD 模組；後面幾段要瀏覽器，只取第一段。
const source = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
const end = source.indexOf('/* Raster PDF export');
assert.ok(end > 0, 'app.js 第一段模組邊界找不到');
const sandbox = {module: {exports: {}}};
vm.runInNewContext(source.slice(0, end), sandbox);
const details = sandbox.module.exports;
const plain = value => JSON.parse(JSON.stringify(value));

test('沒有補充資料時回傳空物件；非物件一律拒絕', () => {
  assert.deepEqual(plain(details.normalize(undefined, ['出售'])), {});
  assert.deepEqual(plain(details.normalize(null, ['出售'])), {});
  for (const bad of ['文字', 42, ['出售'], true]) {
    assert.throws(() => details.normalize(bad, ['出售']), e => e.code === 'INVALID_CATEGORY_DETAILS');
  }
});

test('只保留有勾選的分類，答案去頭尾空白，空白答案不寫入', () => {
  const result = details.normalize({
    出售: {priorEntrustment: ' 有 ', entrustedParty: '  某仲介  ', entrustedWhen: '   '},
    出租: {previouslyRented: '有'},
  }, ['出售']);
  assert.deepEqual(plain(result), {出售: {priorEntrustment: '有', entrustedParty: '某仲介'}});
});

test('全部答案都空白的分類整組不出現', () => {
  assert.deepEqual(plain(details.normalize({出租: {approximateRent: '  '}}, ['出租'])), {});
});

test('不支援的分類、欄位、選項都拒絕，即使該分類沒被勾選', () => {
  assert.throws(() => details.normalize({都更: {}}, ['都更']), /不支援的分類/);
  assert.throws(() => details.normalize({出售: {hack: 'x'}}, ['出售']), /不支援的欄位/);
  assert.throws(() => details.normalize({出售: {priorEntrustment: '也許'}}, ['出售']), /有效選項/);
  assert.throws(() => details.normalize({出售: []}, ['出售']), /格式不正確/);
});

test('非字串、控制字元與超過字數上限的答案拒絕；剛好上限可以', () => {
  assert.throws(() => details.normalize({出租: {approximateRent: 20000}}, ['出租']), /字以內/);
  assert.throws(() => details.normalize({出租: {approximateRent: '2萬\u0000'}}, ['出租']), /字以內/);
  assert.throws(() => details.normalize({出租: {approximateRent: 'x'.repeat(501)}}, ['出租']), /500 字以內/);
  assert.equal(details.normalize({出租: {approximateRent: 'x'.repeat(500)}}, ['出租']).出租.approximateRent.length, 500);
  const long = 'y'.repeat(2000);
  assert.equal(details.normalize({整合: {discussionStage: long}}, ['整合']).整合.discussionStage, long);
  assert.throws(() => details.normalize({整合: {discussionStage: long + 'y'}}, ['整合']), /2000 字以內/);
  // 換行與 Tab 是正常輸入
  assert.equal(details.normalize({整合: {discussionStage: '第一行\n\t第二行'}}, ['整合']).整合.discussionStage, '第一行\n\t第二行');
});

test('金額類欄位（租金、貸款餘額、鑑價）照原文保存，不轉成數字', () => {
  const result = details.normalize({貸款活化: {loanBalance: '約 1,200 萬', appraisalAmount: '0'}}, ['貸款活化']);
  assert.deepEqual(plain(result), {貸款活化: {loanBalance: '約 1,200 萬', appraisalAmount: '0'}});
});

test('toText 依題目順序輸出已回答欄位，未勾選分類不輸出', () => {
  const text = details.toText({
    出租: {vacancyDuration: '半年', previouslyRented: '有'},
    出售: {buyerOffers: '沒有'},
  }, ['出租']);
  assert.equal(text, '【出租】\n過去是否曾經出租？ 有\n若已空置，大約多久了？ 半年');
});

test('題目設定已凍結，執行期無法被竄改', () => {
  assert.ok(Object.isFrozen(details.groups));
  assert.ok(Object.isFrozen(details.groups[0].fields[0]));
  assert.ok(Object.isFrozen(details.groups[0].fields[0].options));
});
