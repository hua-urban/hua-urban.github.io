// 首頁「培訓快訊」卡片：資料來自 GAS 每天抓的 BNI 官網內容，屬第三方資料，組 HTML 前必須跳脫（2026-12-10 體檢）
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
function grab(re){const m=html.match(re);assert.ok(m,'找不到 '+re);return m[0];}
const src=[
  grab(/var TF_TYPE_LABEL = \{[\s\S]*?\n\};/),
  grab(/function tfTag\(title\)\{[\s\S]*?\n\}/),
  grab(/function tfTagLabel\(key\)\{.*\}/),
  grab(/function tfModeBadge\(mode\)\{[\s\S]*?\n\}/),
  grab(/function tfCardHTML\(x\)\{[\s\S]*?\n\}/),
  grab(/function acEsc\(s\)\{.*\}/),
].join('\n');
const ctx={};vm.createContext(ctx);vm.runInContext(src,ctx);
const card=x=>ctx.tfCardHTML(x);

test('training card escapes title and credit from the feed',()=>{
  const out=card({title:'<img src=x onerror=alert(1)>培訓',date:'2026-12-20',link:'https://example.com/a',mode:'online',credit:'<b>3</b>'});
  assert.doesNotMatch(out,/<img/);
  assert.doesNotMatch(out,/<b>3<\/b>/);
  assert.match(out,/&lt;img src=x onerror=alert\(1\)&gt;培訓/);
});
test('training card link cannot break out of href or run script',()=>{
  const quote=card({title:'A',link:'https://example.com/"onmouseover="alert(1)',mode:'online'});
  assert.doesNotMatch(quote,/href="[^"]*"onmouseover=/);
  const js=card({title:'A',link:'javascript:alert(1)',mode:'online'});
  assert.doesNotMatch(js,/javascript:/);
  assert.match(js,/href="#"/);
});
test('normal training card keeps its official link and external-browser flag',()=>{
  const out=card({title:'領導培訓',date:'2026-12-20',link:'https://bntw.niiice-design.com/x/',mode:'offline',credit:'2'});
  assert.match(out,/href="https:\/\/bntw\.niiice-design\.com\/x\/\?openExternalBrowser=1"/);
  assert.match(out,/領導培訓/);
  assert.match(out,/2 學分/);
  assert.equal(card({title:'無連結',mode:'online'}).includes('href="#"'),true);
});
