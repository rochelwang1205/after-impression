// 把畫做成可以存到相簿或分享的圖片。SHAPES 是單獨分享一幅畫，KEEPS 是「我的扭蛋」裡今天的紀錄，值都是圖片的寬高
const SHAPES={card:[1080,1350],wall:[1290,2796]},KEEPS={arch:[1080,1350],capsule:[1080,1350],ticket:[1080,1350],frame:[1080,1350],story:[1080,1920]};
// 準備畫布、原圖和字型。more 是畫作文字以外還會用到的字
const easel=async(p,[W,H],lang,more='')=>{
 const w=textOf(p,lang),en=lang==='en',c=document.createElement('canvas'),g=c.getContext('2d'),im=new Image;c.width=W;c.height=H;im.src=`img/${p.id}.jpg`;await im.decode();
 const F=en?'"Young Serif",Georgia,serif':'"LXGW WenKai TC","Kaiti TC","PingFang TC",serif',B=en?400:700,text=w.heal+w.full+w.y+'after:impression'+more;
 try{await Promise.race([Promise.all([document.fonts.load(`${B} 60px ${F}`,text),document.fonts.load(`400 30px ${F}`,text)]),new Promise(r=>setTimeout(r,2500))])}catch{}
 // 等同 CSS 的 object-fit: cover 加上 object-position
 const cover=(x,y,w,h)=>{const [px,py]=p.pos.split(' ').map(v=>parseFloat(v)/100),k=Math.max(w/im.width,h/im.height),sw=w/k,sh=h/k;g.drawImage(im,(im.width-sw)*px,(im.height-sh)*py,sw,sh,x,y,w,h)};
 // 寫一行或幾行字，太寬就一起縮小
 const write=(t,x,y,size,{max=W-152,bold=false,gap=1.35,color=p.ink}={})=>{const lines=t.split('\n');do g.font=`${bold?B:400} ${size}px ${F}`;while(lines.some(l=>g.measureText(l).width>max)&&--size>18);g.fillStyle=color;lines.forEach((l,i)=>g.fillText(l,x,y+i*size*gap))};
 const save=async name=>{const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.93));return new File([blob],`after-impression-${name}.jpg`,{type:'image/jpeg'})};
 return{W,H,w,en,g,im,F,B,cover,write,save}};
const drawShare=async(p,kind,lang)=>{
 const {W,H,w,en,g,F,B,cover,save}=await easel(p,SHAPES[kind],lang);
 g.fillStyle=p.bg;g.fillRect(0,0,W,H);g.save();g.beginPath();
 if(kind==='card'){
  const h=870;g.moveTo(0,0);g.lineTo(W,0);g.lineTo(W,h-120);g.ellipse(W/2,h-120,W/2,120,0,0,Math.PI);g.closePath();g.clip();cover(0,0,W,h);g.restore();
  g.fillStyle=p.ink;g.textBaseline='alphabetic';let size=76;const lines=w.heal.split('\n');do g.font=`${B} ${size}px ${F}`;while(lines.some(l=>g.measureText(l).width>W-152)&&--size>40);lines.forEach((l,i)=>g.fillText(l,76,1002+i*(en?96:108)));
  g.font=`400 34px ${F}`;g.fillText(en?`${w.full}, ${w.y}`:w.full+w.y,76,1210,W-152);g.fillText('after:impression',76,1272);
 }else{
  // 上方留白給鎖定畫面的時間
  const y=1080;g.moveTo(0,H);g.lineTo(0,y+W/2);g.arc(W/2,y+W/2,W/2,Math.PI,0);g.lineTo(W,H);g.closePath();g.clip();cover(0,y,W,H-y);g.restore();
 }
 return save(`${p.id}-${kind}`)};
// 今天的紀錄。info 是 {date:完整日期, time:時間, short:短日期, line:呼吸幾次的一句話, count:[標題, 次數], labels:[日期, 時間]}
const drawKeep=async(p,kind,lang,info)=>{
 const {W,H,w,en,g,im,cover,write,save}=await easel(p,KEEPS[kind],lang,Object.values(info).flat().join('')),mid=W/2,by=en?`${w.full}, ${w.y}`:`${w.full}${w.y}`,when=`${info.date}  ${info.time}`,brand='after:impression';
 // 舊的手機沒有 roundRect，就畫直角
 const slab=(...a)=>g.roundRect?g.roundRect(...a):g.rect(...a.slice(0,4));
 const clip=(shape,draw)=>{g.save();g.beginPath();shape();g.closePath();g.clip();draw();g.restore()},fill=(color,shape)=>{g.fillStyle=color;g.beginPath();shape();g.fill()};
 fill(p.bg,()=>g.rect(0,0,W,H));g.textBaseline='alphabetic';
 // 置中的版型共用同一段文字
 const caption=y=>{g.textAlign='center';write(w.heal,mid,y,64,{bold:true,gap:1.3});write(by,mid,y+165,36);write(when,mid,y+225,34);write(info.line,mid,y+282,34);write(brand,mid,y+352,28)};
 if(kind==='arch'){
  clip(()=>{g.moveTo(180,830);g.lineTo(180,440);g.arc(mid,440,360,Math.PI,0);g.lineTo(900,830)},()=>cover(180,80,720,750));caption(945);
 }else if(kind==='capsule'){
  // 打開的扭蛋：上下兩半殼往外分開，畫在中間
  const half=(dy,turn,a,color)=>{g.save();g.translate(mid,445+dy);g.rotate(turn);fill(color,()=>g.arc(0,0,322,a,a+Math.PI));g.restore()};half(-66,-.24,Math.PI,p.pop);half(66,-.24,0,p.ink);
  for(let i=0;i<12;i++){const a=i*Math.PI/6+.26;if(Math.abs(Math.sin(a))>.8)continue;const r=i%2?452:478;fill(i%2?p.ink:p.pop,()=>g.arc(mid+Math.cos(a)*r,445+Math.sin(a)*r*.86,i%2?8:12,0,7))}
  fill(p.bg,()=>g.arc(mid,445,312,0,7));clip(()=>g.arc(mid,445,296,0,7),()=>cover(mid-296,149,592,592));caption(945);
 }else if(kind==='ticket'){
  // 票根：紙用文字的顏色，字用底色，兩側打洞再畫虛線
  const x=90,r=990,cut=940;fill(p.ink,()=>slab(x,70,r-x,1210,36));fill(p.bg,()=>{g.arc(x,cut,30,0,7);g.closePath();g.moveTo(r+30,cut);g.arc(r,cut,30,0,7)});
  clip(()=>slab(x+36,106,r-x-72,560,18),()=>cover(x+36,106,r-x-72,560));
  g.strokeStyle=p.bg;g.lineWidth=4;g.setLineDash([4,16]);g.lineCap='round';g.beginPath();g.moveTo(x+56,cut);g.lineTo(r-56,cut);g.stroke();
  const o={max:r-x-100,color:p.bg};write(w.heal,x+50,752,58,{...o,bold:true,gap:1.28});write(by,x+50,888,30,o);
  [[info.labels[0],info.short],[info.labels[1],info.time],info.count].forEach(([t,v],i)=>{const cx=x+50+[0,264,590][i];write(t,cx,1010,26,{max:250,color:p.bg});write(String(v),cx,1086,60,{max:250,bold:true,color:p.bg})});
  write(info.date,x+50,1160,28,o);write(info.line,x+50,1206,28,o);g.textAlign='right';write(brand,r-50,1206,26,{max:300,color:p.bg});
 }else if(kind==='frame'){
  // 不裁切的整幅畫，加上卡紙、畫框和美術館的說明牌
  const k=Math.min(820/im.width,640/im.height),iw=im.width*k,ih=im.height*k,cy=430,m=42,f=14,box=e=>g.rect(mid-iw/2-e,cy-ih/2-e,iw+e*2,ih+e*2);
  g.save();g.shadowColor='#0005';g.shadowBlur=46;g.shadowOffsetY=20;fill('#2a211b',()=>box(m+f));g.restore();fill('#fbf8f1',()=>box(m));g.drawImage(im,mid-iw/2,cy-ih/2,iw,ih);
  g.textAlign='center';write(w.heal,mid,908,60,{bold:true,gap:1.3});
  g.save();g.shadowColor='#0003';g.shadowBlur=14;g.shadowOffsetY=5;fill('#fbf8f1',()=>slab(190,1046,700,240,8));g.restore();
  g.textAlign='left';const o={max:620,color:'#2a211b'};write(w.name,230,1104,36,{...o,bold:true});write(`${w.a}${en?', ':'，'}${w.y}`,230,1148,26,o);write(when,230,1200,26,o);write(info.line,230,1240,26,{...o,max:400});g.textAlign='right';write(brand,850,1240,22,{max:210,color:'#2a211b'});
 }else{
  // 限時動態：畫放滿上方，下方是弧形的底
  const y=1240;clip(()=>{g.moveTo(0,0);g.lineTo(W,0);g.lineTo(W,y-90);g.ellipse(mid,y-90,mid,90,0,0,Math.PI)},()=>cover(0,0,W,y));
  write(w.heal,76,1370,80,{bold:true,gap:1.3});write(by,76,1570,36);write(when,76,1636,34);write(info.line,76,1698,34);write(brand,76,1800,30);
 }
 return save(`${p.id}-${kind}`)};
