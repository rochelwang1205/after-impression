// 把畫做成可以存到相簿或分享的圖片。SHAPES 是單獨分享一幅畫，KEEPS 是「我的扭蛋」裡今天的紀錄，值都是圖片的寬高
const SHAPES={card:[1080,1350],wall:[1290,2796]},KEEPS={margin:[1080,1920],vertical:[1080,1920]};
const drawShare=async(p,kind,lang)=>{
 const [W,H]=SHAPES[kind],w=textOf(p,lang),en=lang==='en',c=document.createElement('canvas'),g=c.getContext('2d'),im=new Image;c.width=W;c.height=H;im.src=`img/${p.id}.jpg`;await im.decode();
 const F=en?'"Young Serif",Georgia,serif':'"LXGW WenKai TC","Kaiti TC","PingFang TC",serif',B=en?400:700,text=w.heal+w.full+w.y+'after:impression';
 try{await Promise.race([Promise.all([document.fonts.load(`${B} 60px ${F}`,text),document.fonts.load(`400 30px ${F}`,text)]),new Promise(r=>setTimeout(r,2500))])}catch{}
 // 等同 CSS 的 object-fit: cover 加上 object-position
 const cover=(x,y,w,h)=>{const [px,py]=p.pos.split(' ').map(v=>parseFloat(v)/100),k=Math.max(w/im.width,h/im.height),sw=w/k,sh=h/k;g.drawImage(im,(im.width-sw)*px,(im.height-sh)*py,sw,sh,x,y,w,h)};
 g.fillStyle=p.bg;g.fillRect(0,0,W,H);g.save();g.beginPath();
 if(kind==='card'){
  const h=870;g.moveTo(0,0);g.lineTo(W,0);g.lineTo(W,h-120);g.ellipse(W/2,h-120,W/2,120,0,0,Math.PI);g.closePath();g.clip();cover(0,0,W,h);g.restore();
  g.fillStyle=p.ink;g.textBaseline='alphabetic';let size=76;const lines=w.heal.split('\n');do g.font=`${B} ${size}px ${F}`;while(lines.some(l=>g.measureText(l).width>W-152)&&--size>40);lines.forEach((l,i)=>g.fillText(l,76,1002+i*(en?96:108)));
  g.font=`400 34px ${F}`;g.fillText(en?`${w.full}, ${w.y}`:w.full+w.y,76,1210,W-152);g.fillText('after:impression',76,1272);
 }else{
  // 上方留白給鎖定畫面的時間
  const y=1080;g.moveTo(0,H);g.lineTo(0,y+W/2);g.arc(W/2,y+W/2,W/2,Math.PI,0);g.lineTo(W,H);g.closePath();g.clip();cover(0,y,W,H-y);g.restore();
 }
 const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.93));
 return new File([blob],`after-impression-${p.id}-${kind}.jpg`,{type:'image/jpeg'})};
// 今天的紀錄：白紙、細線、大量留白，像畫冊的內頁。info 是 {date, week, time, count:次數, lines:次數的說明，一兩行}
const PAPER='#fbfaf7',INK='#2b2723',SOFT='#6d665e',LINE='#a8a199',SERIF='"Cormorant Garamond","Noto Serif TC","Songti TC",Georgia,serif',SANS='-apple-system,"PingFang TC","Helvetica Neue","Noto Sans TC","Microsoft JhengHei",sans-serif';
// 中文的明體第一次分享時才下載，沒有網路就用手機內建的宋體
const serifZh=()=>document.querySelector('#songti')?null:new Promise(r=>{const l=Object.assign(document.createElement('link'),{id:'songti',rel:'stylesheet',href:'https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@500&display=swap',onload:r,onerror:()=>{l.remove();r()}});document.head.append(l)});
const drawKeep=async(p,kind,lang,info)=>{
 const [W,H]=KEEPS[kind],w=textOf(p,lang),en=lang==='en',c=document.createElement('canvas'),g=c.getContext('2d'),im=new Image,M=100;c.width=W;c.height=H;im.src=`img/${p.id}.jpg`;
 const fonts=(async()=>{if(!en)await serifZh();await document.fonts.load(`500 60px ${SERIF}`,w.heal+w.name+'0123456789()')})().catch(()=>{});
 await Promise.all([im.decode(),Promise.race([fonts,new Promise(r=>setTimeout(r,3500))])]);
 g.fillStyle=PAPER;g.fillRect(0,0,W,H);g.textBaseline='alphabetic';
 const heal=w.heal.split('\n');
 // 每個字之間留一點空，回傳寬度。舊的 Safari 沒有 letterSpacing，所以一個字一個字畫
 const run=(t,x,y,gap,draw)=>{for(const ch of t){if(draw)g.fillText(ch,x,y);x+=g.measureText(ch).width+gap}return x-gap};
 const wide=(t,gap)=>gap?run(t,0,0,gap):g.measureText(t).width;
 // 寫一行字。太寬就縮小；at 可以設成靠右
 const say=(t,x,y,size,{max=W-M*2,sans=true,color=INK,at='left',gap=sans?size*.06:0}={})=>{const font=s=>g.font=`${sans?400:500} ${s}px ${sans?SANS:SERIF}`;font(size);while(wide(t,gap)>max&&size>18)font(--size);const n=wide(t,gap);if(at==='right')x-=n;g.fillStyle=color;if(gap)run(t,x,y,gap,true);else g.fillText(t,x,y);return size};
 // 幾行一起縮到同樣大小
 const lines=(list,x,y,size,step,o={})=>{g.font=`500 ${size}px ${SERIF}`;const n=Math.max(...list.map(t=>g.measureText(t).width)),k=Math.min(1,(o.max??W-M*2)/n);list.forEach((t,i)=>say(t,x,y+i*size*k*step,Math.floor(size*k),{...o,sans:false}))};
 const rule=(x1,y1,x2,y2)=>{g.strokeStyle=LINE;g.lineWidth=2;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke()};
 // 把畫裁成指定的框，裁切的位置和 App 裡一樣
 const crop=(x,y,bw,bh)=>{const [px,py]=p.pos.split(' ').map(v=>parseFloat(v)/100),k=Math.max(bw/im.width,bh/im.height),sw=bw/k,sh=bh/k;g.drawImage(im,(im.width-sw)*px,(im.height-sh)*py,sw,sh,x,y,bw,bh)};
 const by=`${w.a}${en?', ':'，'}${w.y}`,num=`(${info.count})`,brand='after:impression';
 // 上下各留約 200 以上不放字，限時動態的按鈕才不會蓋到
 if(kind==='margin'){
  // 留白：畫靠右，文字沿著左邊和下方
  const x=410,y=320,bh=880,max=W-M-x;rule(0,220,W,220);say(info.date,M,y+22,28,{max:x-M-20});say(info.week,M,y+66,28,{max:x-M-20});say(info.time,M,y+110,28);
  crop(x,y,max,bh);
  say(num,M,y+bh-92,72,{sans:false});info.lines.forEach((t,i)=>say(t,M,y+bh-2-(info.lines.length-1-i)*42,26,{max:x-M-20,color:SOFT}));
  say(w.name,x,y+bh+62,31,{max});say(by,x,y+bh+108,26,{max,color:SOFT});
  lines(heal,M,1480,en?92:78,en?1.08:1.36);say(brand,W-M,1700,24,{at:'right',color:SOFT});
 }else{
  // 直書：句子沿著畫的左側直排，英文整句轉 90 度
  const x=410,y=320,bw=W-M-x,bh=1050,foot=y+bh+110;crop(x,y,bw,bh);say(info.date,M,244,28);say(`${info.week}  ${info.time}`,W-M,244,28,{at:'right'});
  if(en){g.save();g.translate(x-36,y+bh);g.rotate(-Math.PI/2);const size=Math.min(112,...heal.map(t=>{g.font=`500 100px ${SERIF}`;return 100*bh/g.measureText(t).width}));heal.forEach((t,i)=>say(t,0,-(heal.length-1-i)*size*1.02-size*.12,Math.floor(size),{sans:false,max:bh+9}));g.restore()}
  else{const n=Math.max(...heal.map(t=>[...t].length)),size=Math.min(80,bh/n/1.12);g.font=`500 ${size}px ${SERIF}`;g.fillStyle=INK;g.textAlign='center';heal.forEach((t,i)=>[...t].forEach((ch,k)=>g.fillText(ch,x-36-size/2-i*size*1.5,y+size*.88+k*size*1.12)));g.textAlign='left'}
  rule(0,foot,W,foot);say(w.name,M,foot+82,34,{max:560});say(by,M,foot+132,26,{max:560,color:SOFT});say(brand,M,foot+190,24,{color:SOFT});
  say(num,W-M,foot+94,72,{sans:false,at:'right'});info.lines.forEach((t,i)=>say(t,W-M,foot+148+i*42,26,{max:300,at:'right',color:SOFT}));
 }
 const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.94));
 return new File([blob],`after-impression-${p.id}-${kind}.jpg`,{type:'image/jpeg'})};
