const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const api=require('../assets/site-content.js');
const sample=()=>({ok:true,content:{'home.about.title':'<img src=x onerror=alert(1)>','private.key':'not public'},groups:'ABCDE'.split('').map(code=>({code,name:'組'+code,leader:'組長'+code,schedule:'新時間'+code})),services:[{id:'tea',title:'新茶敘',description:'新說明',url:'/tea-new/',enabled:true}]});
test('public copy is allowlisted and remains literal text data',()=>{const d=api.normalize(sample());assert.equal(d.content['home.about.title'],'<img src=x onerror=alert(1)>');assert.ok(!('private.key' in d.content));});
test('unsafe service URLs and unknown ids cannot replace existing links',()=>{const d=sample();d.services=[{id:'tea',title:'x',url:'javascript:alert(1)',enabled:true},{id:'unknown',url:'https://evil.test',enabled:true}];assert.equal(api.normalize(d).services.length,0);for(const s of ['//evil.test','/\\evil.test','data:text/html,x','http://example.com','https://a:b@example.com'])assert.equal(api.safeUrl(s),null);});
test('directory changes only selected public entry; maintenance links remain intact',()=>{const services=[{title:'新人茶敘',description:'old',use:[{href:'/old'}],maintenance:[{href:'https://github.com/hua-urban/huadu-tea'}]}];api.applyDirectory(services,api.normalize(sample()));assert.equal(services[0].title,'新茶敘');assert.equal(services[0].use[0].href,'/tea-new/');assert.equal(services[0].maintenance[0].href,'https://github.com/hua-urban/huadu-tea');});
test('invalid or incomplete settings fail instead of replacing verified defaults',()=>{const d=sample();d.groups.pop();assert.throws(()=>api.normalize(d),/Incomplete/);assert.throws(()=>api.normalize({ok:false}),/unavailable/);});
test('disabled service removes only its use entry',()=>{const d=sample();d.services[0].enabled=false;const services=[{title:'新人茶敘',use:[{href:'/old'}],data:[{status:'保留'}]}];api.applyDirectory(services,api.normalize(d));assert.equal(services[0].use[0].href,undefined);assert.equal(services[0].data[0].status,'保留');});
test('homepage no longer calculates group times from hardcoded rotation',()=>{const s=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');assert.doesNotMatch(s,/var GROUP_ROTATION\s*=/);assert.doesNotMatch(s,/function groupRotationNextDate/);assert.match(s,/HuaSiteContent.applyHome/);assert.match(s,/data-label="組聚時間"/);
  const section=s.split('id="powerteam"')[1].split('</section>')[0];
  assert.equal((section.match(/組 Zoom<\/a>/g)||[]).length,5);
  for(const code of 'ABCDE'){
    const row=section.split('data-chain="'+code+'"')[1].split('</tr>')[0];
    assert.ok(row.includes('加入 '+code+' 組 Zoom'));
    assert.ok(row.includes('stbl-time'));
  }
  });
test('admin CSP explicitly permits the settings endpoint and redirect without inline scripts',()=>{const s=fs.readFileSync(path.join(__dirname,'../admin/index.html'),'utf8');assert.match(s,/connect-src[^;]*https:\/\/script.google.com[^;]*https:\/\/script.googleusercontent.com;/);assert.match(s,/script-src 'self';/);assert.doesNotMatch(s,/unsafe-inline/);assert.match(s,/site-content.js/);});
test('existing secondary service actions and the actual traffic-light label remain supported',()=>{const services=[{title:'AI 應用問卷',use:[{href:'/old'},{label:'統計',href:'/stats'}],description:''},{title:'紅綠燈統計',use:[{href:'/old'}],description:''}];const d=sample();d.services=[{id:'aiSurvey',title:'AI問卷',description:'',url:'/survey-new',enabled:true},{id:'trafficLight',title:'紅綠燈統計',description:'',url:'/traffic-new',enabled:true}];api.applyDirectory(services,api.normalize(d));assert.equal(services[0].use[1].href,'/stats');assert.equal(services[1].use[0].href,'/traffic-new');});
