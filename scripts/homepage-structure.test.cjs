// 首頁結構與載入檢查（依 Google Lighthouse／modern-web-guidance，2026-12-10）
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');

test('homepage has exactly one main landmark and a skip link to it',()=>{
  assert.equal((html.match(/<main\b/g)||[]).length,1);
  assert.match(html,/<main id="main">/);
  assert.match(html,/<a class="skip-link" href="#main">/);
});
test('mobile menu button exposes its open state',()=>{
  assert.match(html,/class="hamburger"[^>]*aria-controls="mNav"[^>]*aria-expanded="false"/);
  assert.match(html,/function setMNavExpanded/);
});
test('Google Fonts stylesheet does not block first paint and skips unused weight 300',()=>{
  assert.doesNotMatch(html,/<link href="https:\/\/fonts\.googleapis\.com[^>]*rel="stylesheet">/);
  assert.match(html,/fonts\.googleapis\.com[^"]*" media="print" onload="this\.media='all'"/);
  assert.doesNotMatch(html,/wght@300/);
});
test('hero image is high priority and content images reserve their size',()=>{
  assert.match(html,/class="hero-photo-full"[^>]*fetchpriority="high"/);
  assert.match(html,/dual-track-collab\.jpg" width="1400" height="764"/);
});
test('filter buttons are groups with pressed state, not tabs',()=>{
  assert.doesNotMatch(html,/role="tablist"/);
  assert.match(html,/class="tf-tab active"[^>]*aria-pressed="true"/);
});
test('video cover is keyboard operable',()=>{
  assert.match(html,/id="ytCover" role="button" tabindex="0"/);
  assert.doesNotMatch(html,/class="yt-play-btn" aria-label/);
});
test('share metadata points to the official domain',()=>{
  assert.match(html,/og:url" content="https:\/\/hua-urban\.com\/"/);
  assert.doesNotMatch(html,/og:[a-z]+" content="https:\/\/hua-urban\.github\.io/);
});
