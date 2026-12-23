// 原創城市插畫，只使用固定的卡片序號，不在 SVG 中插入表單內容。
function landscape(i){
  const palettes=[
    ['#F7DED1','#E55445','#E9A495','#C85453','#8D303D','#472939','#FFF0CF'],
    ['#D1ECE6','#F3AD42','#8AC2B6','#2F8A88','#1C6266','#123A4A','#FFF6DC'],
    ['#DAE7F0','#FFAD60','#98BBD5','#4E81AD','#2E5683','#152D4C','#FDF0CC'],
    ['#F9E4BD','#F48646','#D5AD7D','#B46B4C','#784638','#452F31','#FFF4DC'],
    ['#E8DFF2','#F59477','#B0A1CE','#846A9C','#534575','#2D2E53','#FFF2D2'],
    ['#FAD5CE','#F56746','#E5A19C','#C14D56','#893045','#482338','#FFF3DB']
  ];
  const [sky,sun,mist,light,mid,ink,cream]=palettes[i];
  let seed=172+i*91;
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  const many=(n,fn)=>Array.from({length:n},(_,j)=>fn(j)).join('');
  const path=(d,col)=>'<path d="'+d+'" fill="'+col+'"/>';
  const line=(d,col,w=2)=>'<path d="'+d+'" stroke="'+col+'" stroke-width="'+w+'" fill="none" stroke-linecap="round"/>';
  const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
  const circ=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
  function block(x,y,w,h,face,side,glow,n){
    const step=(w-8)/n;
    return rect(x,y,w,h,face)+path('M'+x+' '+y+'l-12 7v'+(h-7)+'h12Z',side)+
      rect(x+4,y-6,w*.48,6,side)+many(Math.max(0,Math.floor((h-6)/15)),r=>many(n,j=>rect(x+5+step*j,y+7+r*15,step*.57,7,rnd()<.28?glow:side)));
  }
  const skyline=(x,y,k)=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+
    line('M0 0V42',ink,3)+rect(-5,22,10,31,mid)+rect(-10,35,20,25,mid)+
    many(8,j=>{const y=50+j*19;return path('M-24 '+y+'h48l-4 19h-36Z',mid)+path('M-24 '+y+'h14v19h-10Z',ink)+line('M-8 '+(y+5)+'h26',mist,2)})+
    rect(-23,202,46,65,mid)+rect(-28,225,56,45,ink)+'</g>';
  const tree=(x,y,k)=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+rect(-2,-45,4,48,ink)+circ(0,-44,21,mid)+circ(-12,-36,15,mid)+circ(12,-33,13,mid)+line('M0 0V-44m0 20-12-12M0-15l10-13',ink,3)+'</g>';
  const bridge='<g>'+line('M0 270 Q104 276 171 167 Q269 341 421 164 Q491 270 600 258',ink,4)+
    many(26,j=>{const x=j*24;const h=x<171?85*(x/171)**2:x<421?87*((x-296)/125)**2:88*((600-x)/179)**2;return rect(x,259-h,2,h+12,ink)})+
    rect(165,157,10,135,ink)+rect(415,154,10,139,ink)+rect(0,265,600,9,ink)+rect(0,263,600,3,cream)+'</g>';
  let s='<svg aria-hidden="true" viewBox="0 0 600 326" xmlns="http://www.w3.org/2000/svg">'+rect(0,0,600,326,sky);
  const sunX=[391,216,306,172,401,260][i];
  s+=circ(sunX,115,70,sun);
  s+=many(12,j=>line('M'+Math.floor(rnd()*520)+' '+(35+Math.floor(rnd()*118))+'h'+(28+Math.floor(rnd()*88)),cream,j%3+1));
  s+=path('M0 158L57 128 113 151 148 137 260 196 318 169 367 180 457 150 489 161 545 121 600 146V291H0Z',mist);
  s+=many(23,j=>{const y=148+Math.floor(rnd()*80);return rect(j*28,y,23+Math.floor(rnd()*22),285-y,light)});
  if(i===0||i===5)s+=skyline(i===0?311:397,24,.94);
  if(i===2||i===4)s+=skyline(i===2?165:240,25,.88);
  const positions=[[0,117,80],[92,177,62],[163,147,53],[226,205,42],[354,191,59],[438,141,48],[496,108,77],[585,160,52]];
  s+=positions.map(([x,y,w],j)=>{const yy=y+Math.round(rnd()*32)-14;return block(x,yy,w,285-yy,j%2?mid:light,j%2?ink:mid,cream,Math.floor(w/15))}).join('');
  s+=rect(0,265,600,61,ink);
  if(i===1||i===4){
    s+=rect(0,275,600,51,light)+many(40,()=>line('M'+Math.floor(rnd()*570)+' '+(278+Math.floor(rnd()*46))+'h'+Math.floor(rnd()*44),rnd()<.5?mid:mist,2))+bridge;
  }else{
    s+=path('M0 287Q157 238 321 278T600 249V326H0Z',mid);
    s+=path('M100 326L270 272H323L524 326Z',ink)+path('M254 326L291 272H296L303 326Z',cream);
    s+=many(6,j=>tree(20+j*42,299-j*4,1.4-j*.16))+many(5,j=>tree(579-j*43,301-j*6,1.6-j*.19));
    s+=path('M0 274Q64 265 153 306L233 326H0ZM600 288Q545 272 483 313L439 326H600Z',ink);
  }
  s+=many(3,j=>line('M'+(sunX>320?165+29*j:339+30*j)+' '+(85-9*j+(j%2)*20)+'q7 -1 12 6q4 -8 13 -9',ink,2.7));
  return s+'</svg>';
}
