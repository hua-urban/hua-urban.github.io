'use strict';
const $=id=>document.getElementById(id);
const iconPaths={
 folder:'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 11h18',
 edit:'M14 5l5 5M4 20l5-1L21 7l-5-5L4 14Z',
 share:'M12 15V2m-5 5 5-5 5 5M5 10H3v11h18V10h-2',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',close:'M6 6l12 12M18 6 6 18',
 arrow:'M5 19 19 5M6 5h13v13',download:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',
 copy:'M8 8h13v13H8zM15 5V3H3v12h2',reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
 link:'M9 15l6-6M8 11l-3 3a4 4 0 0 0 6 6l3-3M16 13l3-3a4 4 0 0 0-6-6l-3 3',
 code:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16'
};
const icon=name=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="'+iconPaths[name]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);el.style.lineHeight=0});
document.querySelectorAll('[data-close]').forEach(el=>el.onclick=()=>el.closest('dialog').close());
function el(tag,txt,cls){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n}
const KEY='hua.cards.v1:'+location.pathname, SNAP=KEY+':preview';
const base=Deck.validate(EXAMPLE);
let data=base, current=0, snapshot=false, saved=false, notice='', timer, line=null, inClient=false;
let status='尚未設定 LINE 應用程式識別碼，目前無法直接分享整組卡片到 LINE。';
const stage=$('stage'), panel=$('panel'), area=$('panelBody');
function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,3600)}
function sameBase(){return JSON.stringify(data)===JSON.stringify(base)}
function load(){
  if(location.hash.startsWith('#preview=')){
    snapshot=true;
    try {
      const v=JSON.parse(localStorage.getItem(SNAP));
      if(!v || '#preview='+v.id!==location.hash)throw Error();
      data=Deck.validate(v.data);notice='本機快照・限原瀏覽器，僅供預覽';
    }catch{ $('caption').textContent='快照已失效';$('count').hidden=true;
      stage.replaceChildren(el('p','找不到這份快照。請用建立連結的瀏覽器開啟，或請對方提供可攜 HTML。','info'));
      document.querySelectorAll('.tools,.nav').forEach(n=>n.hidden=true);
      const back=el('a','回到我的名片','btn primary');back.href=location.pathname; $('hint').append(back);return false; }
  } else if(location.hash==='#published') {
    snapshot=true;notice='華都更公開測試版・僅供預覽';
  } else {
    try{const raw=localStorage.getItem(KEY);if(raw!==null){data=Deck.validate(JSON.parse(raw));saved=true}}
    catch{notice='無法讀取本機資料，暫時顯示預設版。請先備份。'}
  }
  if(snapshot){
    $('edit').hidden=$('manage').hidden=true;
    const back=el('a','編輯頁','btn outline');back.href=location.pathname; $('share').before(back);
  }
  return true;
}
function save(next){
  const clean=Deck.validate(next);
  try{localStorage.setItem(KEY,JSON.stringify(clean))}
  catch{throw Error('瀏覽器拒絕儲存或空間不足，未覆蓋原資料。請允許網站儲存或改用本機網頁預覽。')}
  data=clean;saved=true;notice='';render();
}
function card(c,i){
  const n=el('article',null,'card');n.style.setProperty('--tone',Deck.colors[i]);
  n.setAttribute('aria-label','第 '+(i+1)+' 張，'+c.tag);
  const art=el('div',null,'art');art.innerHTML=landscape(i);

  const body=el('div',null,'content');
  const a=el('a',c.label,'cta');a.href=c.url;a.target='_blank';a.rel='noopener noreferrer';a.draggable=false;

  body.append(el('div',c.tag,'cardHeading'),el('h2',c.title),el('p',c.subtitle,'sub'),el('p',c.body,'desc'),a);
  n.append(art,body);
  n.onclick=e=>{if(i!==current){e.preventDefault();go(i)}};
  return n;
}
function render(){
  stage.replaceChildren(...data.cards.map(card));
  const state=notice || (sameBase()?'公開測試版・編輯僅存本機':saved?'已儲存在這個瀏覽器，未公開':'本機草稿');
  $('hint').textContent=state+'　·　'+(line?'已連接 LINE 應用程式':CONFIG.liffId?'查看分享狀態':'未連接 LINE');
  go(current);
}
function go(index){
  if(stage.children.length!==6)return;
  current=(index+6)%6;
  Array.from(stage.children).forEach((n,i)=>{
    const d=(i-current+9)%6-3;
    n.style.setProperty('--offset',d);
    n.classList.toggle('active',d===0); n.classList.toggle('far',Math.abs(d)>1);
    n.setAttribute('aria-hidden',String(d!==0)); n.querySelector('a').tabIndex=d===0?0:-1;
    $('dots').children[i].setAttribute('aria-current',String(d===0));
  });
  $('count').textContent='0'+(current+1)+' / 06';
  $('count').setAttribute('aria-label','第 '+(current+1)+' 張，共 6 張，'+data.cards[current].title);
}
for(let i=0;i<6;i++){const dot=el('button',null,'dot');dot.setAttribute('aria-label','第 '+(i+1)+' 張');dot.onclick=()=>go(i);$('dots').append(dot)}
$('next').onclick=()=>go(current+1);$('prev').onclick=()=>go(current-1);
document.addEventListener('keydown',e=>{
  if(stage.children.length!==6||document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
  const targets={ArrowLeft:current-1,ArrowRight:current+1,Home:0,End:5};
  if(Object.hasOwn(targets,e.key)){e.preventDefault();if(stage.contains(document.activeElement))stage.focus({preventScroll:true});go(targets[e.key])}
});
let start=null,blockClick=false;
stage.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  blockClick=false;start={x:e.clientX,y:e.clientY,id:e.pointerId};
};
stage.onpointermove=e=>{
  if(start?.id!==e.pointerId)return;
  const dx=e.clientX-start.x,dy=e.clientY-start.y;
  if(Math.abs(dx)>9&&Math.abs(dx)>Math.abs(dy)){
    stage.setPointerCapture(e.pointerId);stage.classList.add('drag');blockClick=true;
    stage.style.setProperty('--drag',Math.min(160,Math.max(-160,dx))+'px');
  }
};
function endDrag(e){
  if(start?.id!==e.pointerId)return;
  const dx=e.clientX-start.x,dy=e.clientY-start.y;
  start=null;stage.classList.remove('drag');stage.style.removeProperty('--drag');
  if(e.type==='pointerup'&&Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.25){blockClick=true;go(current-Math.sign(dx))}
}
stage.onpointerup=stage.onpointercancel=endDrag;
window.addEventListener('pointerup',endDrag);
stage.addEventListener('click',e=>{if(blockClick && e.detail!==0){e.preventDefault();e.stopImmediatePropagation();blockClick=false}},true);
let wheelTime=0;
stage.addEventListener('wheel',e=>{
  if(Math.abs(e.deltaX)<=Math.abs(e.deltaY)||Math.abs(e.deltaX)<3||e.ctrlKey)return;
  e.preventDefault();const now=Date.now();
  if(now-wheelTime>260)go(current+Math.sign(e.deltaX));wheelTime=now;
},{passive:false});
$('edit').onclick=()=>{
  $('editTitle').textContent='編輯第 '+(current+1)+' 張';
  for(const [k,v] of Object.entries(data.cards[current]))$('form').elements.namedItem(k).value=v;
  $('editError').textContent='';$('editor').showModal();
};
$('form').oninput=()=>{$('editError').textContent=''};
$('form').onsubmit=e=>{
  e.preventDefault();
  const copy=data.cards.slice();copy[current]=Object.fromEntries(new FormData(e.target));
  try{save({version:1,cards:copy});$('editor').close();toast('第 '+(current+1)+' 張已儲存在這個瀏覽器，未公開。')}
  catch(err){$('editError').textContent=err.message}
};
function openPanel(title){
  $('toast').hidden=true;
  $('panelTitle').textContent=title;area.replaceChildren();$('result').textContent='';$('manual').hidden=true;
  if(!panel.open)panel.showModal();panel.scrollTop=0;
}
function report(t,error=false){$('result').className=error?'error':'info';$('result').textContent=t;$('result').scrollIntoView({block:'nearest'})}
function action(symbol,title,note,run){
  const btn=el('button',null,'row');btn.innerHTML=icon(symbol);
  const text=el('span',title);text.append(el('small',note));btn.append(text);
  btn.onclick=async()=>{btn.disabled=true;$('manual').hidden=true;try{await run()}catch(err){report(err.message||'無法完成，請再試一次。',true)}finally{btn.disabled=false}};
  area.append(btn);return btn;
}
function download(name,body,mime='application/json'){
  const file=URL.createObjectURL(new Blob([body],{type:mime+';charset=utf-8'}));
  const a=el('a');a.href=file;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(file),30000);
  report('已要求瀏覽器下載 '+name+'，請查看下載項目。');
}
function portable(){
  const doc=document.implementation.createHTMLDocument('華都更分會｜六張快照');
  doc.documentElement.lang='zh-Hant-TW';
  doc.head.innerHTML='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';base-uri \'none\';form-action \'none\'"><title>華都更分會｜六張快照</title>';
  doc.head.append(document.querySelector('style').cloneNode(true),el('style',`
    main{display:block;text-align:center}section{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:20px;padding:22px calc((100% - var(--width))/2) 36px}
    .card{flex:none;scroll-snap-align:center;cursor:auto;text-align:left;transform:none;opacity:1}
    .nav{gap:5px;flex-wrap:wrap}.nav a{min-width:39px;min-height:39px;padding:0 8px}
    .hint{margin:14px auto}h1{font-size:19px}
  `));
  const main=el('main'),rail=el('section'),nav=el('nav',null,'nav');
  data.cards.forEach((c,i)=>{const n=card(c,i);n.classList.add('active');n.id='card-'+(i+1);rail.append(n.cloneNode(true));const a=el('a',String(i+1),'btn outline');a.href='#'+n.id;nav.append(a)});
  main.append(el('h1','BNI 華都更分會'),el('p','六張唯讀快照・左右滑動或點選頁碼','hint'),rail,nav);
  doc.body.append(main);return '<!doctype html>\n'+doc.documentElement.outerHTML;
}
async function copyText(t,msg){
  try{await navigator.clipboard.writeText(t);report(msg)}
  catch{$('manual').hidden=false;$('manual').value=t;$('manual').focus();$('manual').select();report('無法自動複製，請手動複製下方已選取的內容。',true)}
}
function publicLink(){
  if(!sameBase()||!CONFIG.publicUrl)return '';
  try{const u=new URL(Deck.checkUrl(CONFIG.publicUrl));if(u.origin!==location.origin||u.pathname!==location.pathname||u.search||u.hash||/^(localhost|127\.|\[::1\])/.test(u.hostname))return '';return u.href+'#published'}catch{return ''}
}
function localLink(){
  const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
  try{localStorage.setItem(SNAP,JSON.stringify({id,data}))}catch{throw Error('無法儲存快照，請改用可攜 HTML。')}
  return location.origin+location.pathname+'#preview='+id;
}
function plain(){return data.cards.map((c,i)=>[i+1+' / 6　'+c.tag,c.title,c.subtitle,c.body,c.label+'　'+c.url].join('\n')).join('\n\n')}
function sharePanel(){
  openPanel('分享整組名片');
  const pub=publicLink(), local=/^https?:$/.test(location.protocol)&&['127.0.0.1','localhost','[::1]'].includes(location.hostname);
  const note=el('p',status,'info');area.append(note);
  if(line){
    if(!line.isLoggedIn()&&!inClient)action('share','登入 LINE','由你選擇是否登入，完成後再按分享。',()=>line.login({redirectUri:location.origin+location.pathname}));
    else if(line.isLoggedIn()&&line.isApiAvailable('shareTargetPicker'))action('share','用 LINE 分享六張','開啟對象選擇器，送出目前六張文字與連結。',async()=>{
      try{
        const result=await line.shareTargetPicker([Deck.flex(data)]);
        report(result?.status==='success'?'LINE 回報已送出。':'已取消或 LINE 未回傳送出結果。');
      }catch{report('LINE 分享未完成，請檢查登入、網路和選擇器設定。',true)}
    });
  }
  if(pub)action('link','複製公開版本網址','開啟華都更預設六張，不帶入個人草稿。',()=>copyText(pub,'已複製華都更公開版本的網址。'));
  else if(!sameBase())area.append(el('p','這份修改只存在本機，請用可攜檔或複製文字分享。','info'));
  action('download','下載可攜 HTML','六張內容與插圖都在檔案裡。用瀏覽器開啟，無須登入。',()=>download('hua-six.html',portable(),'text/html'));
  action('folder','預覽可攜版','在隔離的預覽框檢查六張內容，連結僅在下載檔中開啟。',()=>{
    openPanel('可攜版預覽');
    const frame=el('iframe');frame.setAttribute('sandbox','');frame.title='六張唯讀快照';frame.style.cssText='width:100%;height:60svh;border:0';frame.srcdoc=portable();area.append(frame);
    action('left','返回分享選項','預覽不會改動已儲存的內容。',sharePanel);
  });
  action('copy','複製六張文字與連結','可直接貼到訊息。傳送前請確認沒有私人資料。',()=>copyText(plain(),'已複製六張的文字與連結，未傳送。'));
  if(local)action('link','複製本機快照網址','僅限同一台、同一瀏覽器及相同服務位址。每次產生會取代上一個連結，不能傳給別人。',()=>copyText(localLink(),'已複製本機快照網址，僅限這個瀏覽器。'));
  else if(!pub && sameBase())area.append(el('p','目前沒有可對外分享的網址。請傳可攜 HTML 或六張文字，網址不會包含本機修改。','info'));
  if(navigator.share)action('share','使用系統分享',pub?'分享公開版本網址。':'分享完整六張純文字與連結，請先核對內容。',async()=>{
    try{await navigator.share(pub?{url:pub}:{text:plain()});report('已交給系統分享，無法確認收件狀態。')}
    catch(e){report(e.name==='AbortError'?'已取消系統分享。':'系統分享無法使用，請改用複製或下載。',true)}
  });
}
$('share').onclick=sharePanel;
function review(next,title){
  openPanel(title);
  area.append(el('p','確認後會取代本機六張名片。請先核對標題與連結，必要時先取消並匯出備份。','info'));
  const list=el('ol');list.id='pendingList';
  next.cards.forEach(c=>list.append(el('li',c.title+' — '+c.url)));area.append(list);
  action('folder','確認取代六張','僅在這個瀏覽器生效。',()=>{save(next);go(0);panel.close();toast('已更新六張名片。')});
  action('left','取消','保留原來的名片。',manage);
}
function manage(){
  openPanel('管理名片資料');
  area.append(el('p','你的修改只存於這個瀏覽器，不會更新官網。清除網站資料或更換網址前，請先匯出備份。','info'));
  action('download','匯出名片 JSON','包含六張文字和網址，可再次匯入。',()=>download('hua-cards.json',JSON.stringify(data,null,2)));
  const input=el('input');input.type='file';input.accept='.json,application/json';input.hidden=true;area.append(input);
  action('folder','匯入名片 JSON','先檢查六張資料，確認後才會取代。',()=>{input.value='';input.click()});
  input.onchange=async()=>{
    const file=input.files[0];if(!file)return;
    try{if(file.size>65536)throw Error('檔案超過 65,536 位元組。');const clean=Deck.validate(JSON.parse(await file.text()));if(panel.open&&area.contains(input))review(clean,'確認匯入')}
    catch(e){report(e instanceof SyntaxError?'JSON 格式錯誤，原資料未變更。':e.message,true)}
  };
  const flex=Deck.flex(data),stats=Deck.inspect(flex);
  action('code','下載 LINE 輪播訊息（JSON）','1 則訊息、6 張氣泡，輪播 '+stats.carousel+' 位元組。這份檔案供開發檢查，不能匯回名片。',()=>download('hua-flex.json',JSON.stringify(flex)));
  action('reset','還原分會名片','先預覽，確認後才會取代本機資料。',()=>review(base,'還原分會名片'));
}
$('manage').onclick=manage;
async function initLine(){
  if(!CONFIG.liffId)return;
  if(snapshot){status='唯讀快照不啟動 LINE 應用程式。請回編輯頁使用 LINE 功能。';return}
  status='正在檢查 LINE 分享環境，請稍後重開分享。';
  try{
    if(location.protocol!=='https:'||!/^\d+-[A-Za-z0-9_-]+$/.test(CONFIG.liffId))throw Error();
    const sdk=document.createElement('script');sdk.src='https://static.line-scdn.net/liff/edge/versions/2.32.1/sdk.js';
    await new Promise((ok,bad)=>{const t=setTimeout(bad,12000);sdk.onload=()=>{clearTimeout(t);ok()};sdk.onerror=()=>{clearTimeout(t);bad()};document.head.append(sdk)});
    await window.liff.init({liffId:CONFIG.liffId});
    const api=window.liff;inClient=api.isInClient();
    status=(inClient?'LINE 內部瀏覽器':'外部瀏覽器')+'・'+(!api.isLoggedIn()?'尚未登入 LINE。':api.isApiAvailable('shareTargetPicker')?'可選擇 LINE 分享對象。':'目前無法使用 LINE 分享選擇器。');
    line=api;
  }catch{status='LINE 應用程式啟動失敗。請確認安全連線、應用程式識別碼與端點網址。'}
  render();
  if(panel.open&&$('panelTitle').textContent==='分享整組名片')sharePanel();
}
if(load()){render();initLine()}
window.addEventListener('hashchange',()=>location.reload());
