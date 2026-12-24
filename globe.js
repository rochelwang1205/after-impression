// 扭蛋機的物理：圓罩裡的球會落下、互相碰撞、沿著罩子滾動，也可以用手指拉或丟。
// Balls 只負責計算，Globe 負責畫面和手勢。座標以圓罩中心為原點，單位是像素與秒。
const ballSize = (n, R) => Math.min(R * .27, Math.sqrt(.46 * R * R / Math.max(n, 1)));
class Balls {
 constructor(R) { this.R = R; this.all = []; this.held = null }
 add(r, x, y, vx = 0, vy = 0) { const b = { r, x, y, vx, vy, a: 0, w: (vx / r) || 0, m: 1 }; this.all.push(b); return b }
 // 摩擦力：接觸點在滑動時，把一部分滑動轉成旋轉，球才會滾而不是滑
 rub(b, tx, ty, slip, grip) { const d = Math.max(-grip, Math.min(grip, -slip / 3)); b.vx += d * tx; b.vy += d * ty; b.w += 2 * d / b.r }
 step(h) {
  const { all, R } = this;
  for (const b of all) {
   if (b === this.held) { const k = 26, max = 2600; let vx = (b.tx - b.x) * k, vy = (b.ty - b.y) * k; const s = Math.hypot(vx, vy); if (s > max) { vx *= max / s; vy *= max / s } b.vx = vx; b.vy = vy; b.w *= .97 }
   else { b.vy += 1700 * h; b.vx *= .9995; b.vy *= .9995; b.w *= .999 }
   b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h;
  }
  for (let pass = 0; pass < 4; pass++) {
   for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r, d2 = dx * dx + dy * dy; if (d2 >= min * min) continue;
    const d = Math.sqrt(d2) || .01, nx = d2 ? dx / d : 0, ny = d2 ? dy / d : 1, ia = a === this.held ? .08 : 1, ib = b === this.held ? .08 : 1, sum = ia + ib, gap = (min - d) * .8;
    a.x -= nx * gap * ia / sum; a.y -= ny * gap * ia / sum; b.x += nx * gap * ib / sum; b.y += ny * gap * ib / sum;
    const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (vn >= 0) continue;
    const p = -(1 + (vn < -90 ? .35 : 0)) * vn / sum; a.vx -= p * nx * ia; a.vy -= p * ny * ia; b.vx += p * nx * ib; b.vy += p * ny * ib;
    const tx = -ny, ty = nx, slip = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty - (a.w * a.r + b.w * b.r), g = Math.min(Math.abs(slip) / 6, .25 * p) * Math.sign(slip);
    a.vx += g * tx * ia; a.vy += g * ty * ia; b.vx -= g * tx * ib; b.vy -= g * ty * ib; a.w += 2 * g / a.r; b.w += 2 * g / b.r; a.touch = b.touch = true;
   }
   for (const b of all) {
    const d = Math.hypot(b.x, b.y), max = R - b.r; if (d <= max) continue;
    const nx = b.x / d, ny = b.y / d; b.x = nx * max; b.y = ny * max;
    const vn = b.vx * nx + b.vy * ny; if (vn <= 0) continue;
    const p = (1 + (vn > 90 ? .42 : 0)) * vn; b.vx -= p * nx; b.vy -= p * ny;
    // 在圓罩內側滾動：接觸點的速度是平移加上旋轉
    const tx = -ny, ty = nx, slip = b.vx * tx + b.vy * ty + b.w * b.r; this.rub(b, tx, ty, slip, .5 * p + 1); b.touch = true;
   }
  }
  // 滾動阻力：碰到東西時才會慢下來，很慢時就停住
  for (const b of all) { if (b.touch && b !== this.held) { const k = Math.hypot(b.vx, b.vy) < 16 ? .95 : .9965; b.vx *= k; b.vy *= k; b.w *= k } b.touch = false }
 }
 // 和上次相比，移動或轉動最多的距離。用來判斷是不是都停了
 moved() { let m = 0; for (const b of this.all) { m = Math.max(m, Math.hypot(b.x - b.ox, b.y - b.oy) || 0, Math.abs(b.a - b.oa) * b.r || 0); b.ox = b.x; b.oy = b.y; b.oa = b.a } return m }
}

// el 是圓罩，items 是 [{ id, style }]，舊的在前。still 為真時直接擺好，不播放落下
const Globe = (el, items, { still = false, onPick = () => {} } = {}) => {
 const R = el.clientWidth / 2, world = new Balls(R), r = ballSize(items.length, R), H = 1 / 240;
 const shapes = items.map(({ style }) => { const i = document.createElement('i'), b = document.createElement('b'); i.style.cssText = `width:${2 * r}px;height:${2 * r}px;margin:${-r}px`; b.style.cssText = style; i.append(b); el.append(i); i.style.visibility = 'hidden'; return i });
 let next = 0, wait = still ? 0 : .35, frame = 0, last = 0, rest = 0, spare = 0;
 const drop = () => { const x = (Math.random() - .5) * R * .7; world.add(r, x, -Math.sqrt((R - r) ** 2 - x * x) + 1, (Math.random() - .5) * 260, 60); shapes[next++].style.visibility = '' };
 const tick = h => { if (next < items.length && (wait -= h) <= 0) { drop(); wait = Math.min(.13, 1.6 / items.length) } world.step(h) };
 const draw = () => world.all.forEach((b, i) => { shapes[i].style.transform = `translate(${b.x}px,${b.y}px)`; shapes[i].firstChild.style.transform = `rotate(${b.a}rad)` });
 const loop = now => {
  if (!el.isConnected) return; frame = 0;
  spare += Math.min(.04, (now - last) / 1000 || 0); last = now; while (spare >= H) { tick(H); spare -= H } draw();
  rest = world.moved() < .3 && next === items.length && !world.held ? rest + 1 : 0; if (rest < 45) frame = requestAnimationFrame(loop);
 };
 // 系統開啟「減少動態效果」時不播放過程，直接算到全部停下
 const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
 const settle = () => { for (let i = 0; i < 240 * 5; i++) tick(H); world.all.forEach(b => { b.vx = b.vy = b.w = 0 }); draw() };
 const wake = () => { rest = 0; if (!frame) { last = performance.now(); frame = requestAnimationFrame(loop) } };
 const spot = e => { const q = el.getBoundingClientRect(); return [e.clientX - q.left - q.width / 2, e.clientY - q.top - q.height / 2] };
 shapes.forEach((s, i) => {
  let from = null;
  s.onpointerdown = e => { const b = world.all[i]; if (!b) return; e.preventDefault(); s.setPointerCapture(e.pointerId); const [x, y] = spot(e); from = { x, y, dx: b.x - x, dy: b.y - y, t: e.timeStamp, far: false }; world.held = b; b.tx = b.x; b.ty = b.y; s.classList.add('held'); wake() };
  s.onpointermove = e => { if (!from) return; const [x, y] = spot(e), b = world.all[i]; b.tx = x + from.dx; b.ty = y + from.dy; if (Math.hypot(x - from.x, y - from.y) > 7) from.far = true; wake() };
  const end = e => { if (!from) return; const b = world.all[i], tap = e.type === 'pointerup' && !from.far && e.timeStamp - from.t < 400; from = null; world.held = null; s.classList.remove('held');
   // 輕點：球跳一下，並告訴頁面是哪一幅畫
   if (tap) { b.vy = -620; b.vx = (Math.random() - .5) * 260; onPick(items[i].id) } calm ? settle() : wake() };
  s.onpointerup = end; s.onpointercancel = end;
 });
 still || calm ? settle() : wake();
 return { world, shake() { world.all.forEach(b => { b.vx += (Math.random() - .5) * 1100; b.vy -= 350 + Math.random() * 650 }); calm ? settle() : wake() } };
};
