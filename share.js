// 把畫做成可以存到相簿或分享的圖片。
const SHAPES={card:[1080,1350],wall:[1290,2796]};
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
