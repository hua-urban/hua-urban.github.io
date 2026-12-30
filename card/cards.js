// 可公開的設定。不要填入密碼、Channel secret 或 token。
const CONFIG = Object.freeze({ liffId: "2013492941-B0bE57VH", publicUrl: "https://hua-urban.com/card/" });
const EXAMPLE = {
  version: 1,
  cards: [
    { tag:"認識分會", title:"BNI 華都更分會", subtitle:"都市更新・老屋改建・跨業合作", body:"一棟老屋要改建，第一步該找誰？在華都更，地主、建築、設計、法律與金融夥伴透過引薦，一起釐清需求。", label:"認識華都更", url:"https://hua-urban.com/#about" },
    { tag:"產業群島", title:"五條產業鏈", subtitle:"從一個需求，找到不同專業", body:"從地主改建、老屋活化、高齡安居，到商用空間與房產金融，選一座產業島，看看哪些夥伴可以一起合作。", label:"探索五座產業島", url:"https://hua-urban.com/industry-islands/" },
    { tag:"專業引薦", title:"找對合作夥伴", subtitle:"從專業別開始找人", body:"想替老屋加裝電梯，或為店面改善通風？到分會名冊搜尋專業關鍵字，再請熟悉的夥伴協助引薦。", label:"查詢夥伴專業", url:"https://hua-urban.com/#roster" },
    { tag:"會員服務", title:"房地產需求登錄", subtitle:"整合・出售・出租・貸款活化", body:"手上有房子或土地，想找人一起評估？先整理物件現況與希望解決的問題，再到協作平台登錄，方便分會協助媒合。", label:"前往房地產協作平台", url:"https://hua-urban.com/property-platform/" },
    { tag:"近期活動", title:"走進夥伴的現場", subtitle:"參訪與交流・依官網公告為準", body:"想多認識一個產業，可以先從一場活動開始。查看近期場次、日期和參加方式，選一場有興趣的交流。", label:"查看近期活動", url:"https://hua-urban.com/#calendar" },
    { tag:"聯絡分會", title:"來當一次來賓", subtitle:"每週三 07:00–09:00・線上例會", body:"想了解華都更怎麼互相引薦？先預約一場線上例會，帶著你的專業和想認識的夥伴類型，來跟大家聊聊。", label:"預約來賓體驗", url:"https://hua-urban.com/guest/" }
  ]
};
const Deck = (() => {
  const keys = {tag:12,title:32,subtitle:48,body:140,label:16,url:1000};
  const colors = ['#B12036','#11665F','#305882','#94512F','#594882','#AF2239'];
  function requireThat(ok, msg) { if(!ok) throw new Error(msg); }
  function exact(obj,fields) {
    return obj && typeof obj==='object' && !Array.isArray(obj) &&
      Object.keys(obj).length===fields.length && fields.every(k=>Object.hasOwn(obj,k));
  }
  function checkUrl(raw) {
    let u;
    try { u=new URL(raw); } catch {}
    requireThat(/^https:\/\//i.test(raw) && !/[\s\\]/u.test(raw) && u && u.protocol==='https:' &&
      !u.username && !u.password && u.href.length<=1000,'請填完整的 HTTPS 網址，不含空白、帳密，編碼後最多 1,000 字元。');
    return u.href;
  }
  function validate(source) {
    requireThat(exact(source,['version','cards']) && source.version===1 && Array.isArray(source.cards) && source.cards.length===6,'請選用第 1 版名片 JSON，須包含完整六張。');
    return {version:1,cards:source.cards.map((card,i)=>{
      const prefix='第 '+(i+1)+' 張：';
      requireThat(exact(card,Object.keys(keys)),prefix+'欄位不符，請使用匯出的名片 JSON。');
      const clean={};
      for (const [key,limit] of Object.entries(keys)) {
        const v=card[key];
        requireThat(typeof v==='string' && v.trim() && v.length<=limit && !/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v) && (key==='body'||!v.includes('\n')) && !/[\ud800-\udfff]/u.test(v),prefix+({tag:'分類',title:'標題',subtitle:'副標',body:'介紹',label:'按鈕文字',url:'連結'})[key]+'不可空白、超長或含控制字元。');
        clean[key]=v.trim();
      }
      try { clean.url=checkUrl(clean.url); } catch(e) { throw new Error(prefix+e.message); }
      return clean;
    })};
  }
  const bytes=o=>new TextEncoder().encode(JSON.stringify(o)).length;
  function inspect(msg) {
    requireThat(msg?.type==='flex' && typeof msg.altText==='string' && msg.altText.trim() && msg.altText.length<=1500,'替代文字須為 1 至 1,500 字元。');
    const car=msg.contents, list=car?.contents;
    requireThat(car?.type==='carousel' && Array.isArray(list) && list.length>=1 && list.length<=12,'輪播限 1 至 12 張。');
    const sizes=list.map(b=>{
      requireThat(b?.type==='bubble' && b.size===list[0].size && b.size==='mega','本版只接受同寬的大型訊息卡片。');
      for (const part of [b.body,b.footer]) requireThat(part?.type==='box' && part.layout==='vertical' && Array.isArray(part.contents),'版面結構不符。');
      requireThat(b.body.contents.length===4 && b.body.contents.every(t=>t?.type==='text' && typeof t.text==='string' && t.text.trim() && t.wrap===true),'文字元件不符。');
      const button=b.footer.contents[0], a=button?.action;
      requireThat(b.footer.contents.length===1 && button?.type==='button' && a?.type==='uri' && typeof a.label==='string' && a.label.trim() && a.label.length<=40 && typeof a.uri==='string','按鈕須為網址連結，標籤限 40 字元。');
      checkUrl(a.uri);
      const n=bytes(b);
      requireThat(n<=30000,'單一氣泡超過 30 KB。'); return n;
    });
    requireThat(bytes(car)<=50000,'輪播超過 50 KB。');
    return {count:list.length,carousel:bytes(car),largest:Math.max(...sizes),message:bytes(msg)};
  }
  function flex(data) {
    const {cards}=validate(data);
    const message={type:'flex',altText:cards[0].title+'｜'+cards[0].subtitle+'・六張電子名片',contents:{type:'carousel',contents:cards.map((c,i)=>{
      const color=colors[i];
      const line=(text,size,props={})=>({type:'text',text,size,wrap:true,...props});
      return {type:'bubble',size:'mega',body:{type:'box',layout:'vertical',spacing:'md',contents:[
        line('0'+(i+1)+' / 06   '+c.tag,'sm',{color,weight:'bold'}),line(c.title,'xl',{weight:'bold',color:'#18332F'}),
        line(c.subtitle,'sm',{color}),line(c.body,'md',{color:'#405450'})
      ]},footer:{type:'box',layout:'vertical',contents:[{type:'button',style:'primary',color,action:{type:'uri',label:c.label,uri:c.url}}]}};
    })}};
    inspect(message); return message;
  }
  return {validate,flex,inspect,checkUrl,keys,colors};
})();
