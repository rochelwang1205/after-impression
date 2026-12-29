// 環境聲全部在手機上即時算出來，不用下載音檔，沒有網路也能播放。
// 每種聲音是 24 秒、頭尾相接的立體聲。
const SCENES = {
 sea: ['parliament', 'marseille', 'cliff', 'bordighera', 'sandvika', 'wave', 'pond', 'adresse', 'cabasson', 'holiday', 'calmsea', 'flowerclouds', 'etretat', 'lowtide', 'customs', 'bognor', 'harbor', 'headlands', 'baileys', 'boatsgo', 'honfleur', 'rockycoast', 'deepsea', 'twoboys', 'evening', 'waterfan', 'portdusk', 'coastbathers', 'nantasket'],
 water: ['mist', 'fishing', 'lilies', 'bridge', 'lake', 'andelys', 'mill', 'whitebridge', 'icebound', 'vetheuil', 'bennecourt', 'waterloo', 'farm', 'irises', 'rest', 'boyboat', 'moonbridge', 'millpond', 'monetiris', 'bath', 'wisteria', 'seinesand', 'charing', 'goldfish', 'marne', 'dario', 'loneboat', 'wintersun', 'fountain', 'riverbend', 'ducks', 'niagara', 'brooklyn', 'bathers', 'amsterdam', 'estuary', 'watermill', 'grandcanal', 'geese', 'battersea', 'cotopaxi', 'nemi', 'rapids'],
 rain: ['rainy', 'tiger', 'comp7', 'station', 'shower', 'fuji', 'havre', 'atwindow', 'naarden'],
 wind: ['mountain', 'wheat', 'louveciennes', 'comp4', 'house', 'music', 'valley', 'snowstack', 'sands', 'catskill', 'winterlove', 'troika', 'snowrabbit', 'kinryuzan', 'warren', 'nystreet', 'thistles', 'newmexico', 'windsands', 'sparrows', 'maples', 'greenhills', 'cockscomb', 'nile', 'eagle', 'threefriends'],
 night: ['snake', 'starry', 'cafe', 'kiss', 'cat', 'fireflies', 'glories', 'foxfires', 'magnolia', 'kintai', 'heron', 'mistset', 'fireflycage', 'numazu', 'fireworks', 'pine', 'sita', 'sanyacanal', 'nightlane'],
 birds: ['sunflowers', 'poppy', 'garden', 'sisters', 'ball', 'jatte', 'poet', 'bigtree', 'flowers', 'citypark', 'lark', 'plum', 'spring', 'reading', 'peach', 'marly', 'morning', 'auvers', 'eveningstacks', 'avenue', 'hibiscus', 'redplum', 'newfuji', 'flowergirl', 'balcony', 'fields', 'well', 'aqueduct', 'grove', 'flycatchers', 'kauterskill', 'croquet', 'cherryriver', 'surugacho', 'cows', 'swallows', 'cranes', 'orangesky', 'contarini', 'basketgirl', 'jattesketch', 'crystal', 'newengland', 'lookriver'],
 hearth: ['apples', 'cards', 'bedroom', 'red', 'tulips', 'fruit', 'mums', 'rabbit', 'berries', 'plate', 'geranium', 'sewing', 'applegrape', 'curtain', 'jeansewing', 'letter', 'bowl', 'asparagus', 'coffee', 'interrupted', 'redapples', 'eveningsnow', 'whitecloth', 'caress', 'halfdoor', 'ribbonbouquet', 'cornertable', 'grapesflowers', 'thestar', 'toilette'],
};
const sceneOf = p => Object.keys(SCENES).find(k => SCENES[k].includes(p.id)) ?? 'wind';

const RATE = 24000, LOOP = 24;
const renderScene = (scene, random = Math.random) => {
 const N = RATE * LOOP, F = RATE * 2, T = 2 * Math.PI, out = [new Float32Array(N), new Float32Array(N)], rnd = (a, b) => a + (b - a) * random();
 // 連續的雜訊：level 與 cutoff 是時間的函式，尾端兩秒和開頭交疊，循環時聽不出接縫
 const noise = (level, cutoff, { high = 0, q = 0 } = {}) => out.forEach((o, ch) => {
  const y = new Float32Array(N + F); let a = 0, b = 0, h = 0, g = 0, lv = 0;
  for (let i = 0; i < N + F; i++) {
   if (i % 32 === 0) { const t = i / RATE + ch * .15; g = 2 * Math.sin(Math.PI * Math.min(cutoff(t), 3800) / RATE); lv = level(t) }
   const x = random() * 2 - 1;
   if (q) { a += g * b; b += g * (x - a - b / q); y[i] = a * lv }
   else { a += g * (x - a); b += g * (a - b); y[i] = b * lv }
   if (high) { h += (T * high / RATE) * (y[i] - h); y[i] -= h }
  }
  for (let i = 0; i < N; i++) { const k = i / F; o[i] += k < 1 ? y[i] * Math.sqrt(k) + y[N + i] * Math.sqrt(1 - k) : y[i] }
 });
 // 單一的小聲音：超出結尾的部分接回開頭
 const blip = (at, len, pan, f) => { const s = Math.floor(at * RATE), n = Math.floor(len * RATE), l = Math.cos(pan * Math.PI / 2), r = Math.sin(pan * Math.PI / 2);
  for (let i = 0; i < n; i++) { const v = f(i / RATE, i / n), j = (s + i) % N; out[0][j] += v * l; out[1][j] += v * r } };
 const lfo = (period, phase = 0) => t => .5 - .5 * Math.cos(T * (t / period + phase));
 const tone = (f0, f1, amp) => { let ph = 0; return (t, k) => { ph += T * (f0 + (f1 - f0) * k) / RATE; return Math.sin(ph) * amp * Math.sin(Math.PI * k) ** 2 } };

 if (scene === 'sea') { const w1 = lfo(8), w2 = lfo(12, .4);
  noise(t => .6 + 1.3 * w1(t) ** 3, t => 340 + 900 * w1(t) ** 2); noise(t => .5 + 1 * w2(t) ** 3, t => 300 + 700 * w2(t) ** 2); noise(t => .22 * w1(t - .9) ** 4, () => 3600, { high: 1200 }) }
 if (scene === 'water') { const s = lfo(6);
  noise(t => .22 + .05 * s(t), () => 900, { high: 250 });
  for (let i = 0; i < 24 * 16; i++) { const f = rnd(420, 1300); blip(rnd(0, 24), rnd(.03, .09), rnd(.1, .9), tone(f, f * rnd(1.15, 1.6), rnd(.01, .06))) } }
 if (scene === 'rain') { const s = lfo(12);
  noise(t => .3 + .06 * s(t), () => 1700, { high: 400 }); noise(() => .5, () => 320);
  for (let i = 0; i < 24 * 30; i++) { const f = rnd(1400, 3600); blip(rnd(0, 24), rnd(.006, .02), rnd(0, 1), tone(f, f * .8, rnd(.01, .05))) } }
 if (scene === 'wind') { const a = lfo(12), b = lfo(8, .3);
  noise(t => .1 + .22 * a(t), t => 260 + 260 * a(t), { q: 1.6, high: 120 }); noise(t => .04 + .08 * b(t), t => 480 + 340 * b(t), { q: 2.2, high: 200 }) }
 if (scene === 'night') { const a = lfo(12);
  noise(t => .35 + .15 * a(t), () => 380, { high: 140 });
  for (const [every, f, pan, amp, off] of [[1.2, 3900, .2, .022, 0], [1.6, 4300, .82, .014, .5]]) for (let t = off; t < 24 + off - .01; t += every) for (let k = 0; k < 3; k++) blip((t + k * .055) % 24, .04, pan, tone(f, f, amp)) }
 if (scene === 'birds') { const a = lfo(12);
  noise(t => .22 + .12 * a(t), () => 560, { high: 150 });
  for (let t = .8; t < 23; t += rnd(1.6, 3.4)) { const pan = rnd(.1, .9), f = rnd(2100, 3400), n = 2 + Math.floor(random() * 4), amp = rnd(.02, .05), up = rnd(.8, 1.3), gap = rnd(.12, .2);
   for (let k = 0; k < n; k++) for (const [d, e] of [[0, 1], [.19, .3], [.37, .12]]) blip((t + k * gap + d) % 24, .09, pan, tone(f * (1 + k * .03), f * up, amp * e)) } }
 if (scene === 'hearth') { const a = lfo(8);
  noise(t => .7 + .25 * a(t), () => 340, { high: 130 });
  for (let i = 0; i < 24 * 7; i++) { const amp = .015 / (random() ** .55 + .06), d = rnd(150, 500); let z = 0; blip(rnd(0, 24), .03, rnd(.25, .75), t => { z += .45 * (random() * 2 - 1 - z); return z * amp * Math.exp(-t * d) }) } }

 // 各種聲音調到差不多的音量
 let sum = 0, peak = 0; for (const o of out) for (const v of o) { sum += v * v; peak = Math.max(peak, Math.abs(v)) }
 const k = Math.min(.075 / Math.sqrt(sum / N / 2), .7 / peak); for (const o of out) for (let i = 0; i < N; i++) o[i] *= k;
 return out;
};

// 播放。只能在使用者點擊後呼叫，手機才允許出聲
const Sound = typeof window === 'undefined' ? null : (() => {
 let ctx, now = null; const ready = {};
 const open = () => { if (!ctx) { const A = window.AudioContext ?? window.webkitAudioContext; if (!A) return null; if (navigator.audioSession) navigator.audioSession.type = 'playback'; ctx = new A } if (ctx.state !== 'running') ctx.resume().catch(() => {}); return ctx };
 const stop = (fade = 1.2) => { if (!now) return; const { src, gain } = now, t = ctx.currentTime; now = null; gain.gain.cancelScheduledValues(t); gain.gain.setTargetAtTime(0, t, fade / 4); src.stop(t + fade + .3) };
 const start = scene => { if (now?.scene === scene) return open(); if (!open()) return; stop();
  if (!ready[scene]) { const [l, r] = renderScene(scene); const b = ready[scene] = ctx.createBuffer(2, l.length, RATE); b.copyToChannel(l, 0); b.copyToChannel(r, 1) }
  const src = ctx.createBufferSource(), gain = ctx.createGain(), t = ctx.currentTime; src.buffer = ready[scene]; src.loop = true; gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(1, t + 2); src.connect(gain).connect(ctx.destination); src.start(); now = { src, gain, scene } };
 // 頌缽：音高不變，只有大小聲跟著球走。吸氣開始時輕敲一下，聲音慢慢變滿；吐氣開始時敲得更輕，聲音慢慢淡掉。
 // 每個泛音是 [倍率, 音量, 衰減秒數]，各用一強一弱、差一點點的兩個頻率疊出輕微的嗡嗡起伏，才不會蓋過呼吸的大小聲，再經過回音和空間殘響
 const BOWL = 196, PARTIALS = [[1, 1, 7], [2.71, .42, 4.5], [5.1, .1, 2]], QUIET = .1;
 let bowl = null, room = null;
 const pair = (to, t, end) => PARTIALS.flatMap(([m, a, d], i) => [-1, 1].map(side => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = BOWL * m + side * (.22 + i * .2); to(g, a * (side < 0 ? .84 : .16), d); o.connect(g); o.start(t); if (end) o.stop(end); return o }));
 const hall = () => { if (room) return room; const n = Math.floor(ctx.sampleRate * 3.2), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const y = b.getChannelData(ch); let z = 0; for (let i = 0; i < n; i++) { z += .25 * (Math.random() * 2 - 1 - z); y[i] = z * Math.min(1, i / 900) * Math.exp(-4.6 * i / n) } }
  return room = b };
 const wake = () => { if (bowl) return bowl; const t = ctx.currentTime, out = ctx.createGain(), swell = ctx.createGain(), bus = ctx.createGain(), echo = ctx.createDelay(1), back = ctx.createGain(), wet = ctx.createConvolver(), wetLevel = ctx.createGain();
  out.gain.value = .13; swell.gain.setValueAtTime(0, t); echo.delayTime.value = .46; back.gain.value = .38; wet.buffer = hall(); wetLevel.gain.value = .5;
  swell.connect(bus); bus.connect(out); bus.connect(echo); echo.connect(back).connect(echo); back.connect(out); bus.connect(wet); wet.connect(wetLevel).connect(out); out.connect(ctx.destination);
  return bowl = { out, bus, swell, level: 0, o: pair((g, a) => { g.gain.value = a * .6; g.connect(swell) }, t) } };
 // 敲一下：起音柔和，沒有金屬的尖銳聲
 const strike = amp => { const t = ctx.currentTime; pair((g, a, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * amp, t + .06); g.gain.setTargetAtTime(0, t + .06, d / 4); g.connect(bowl.bus) }, t, t + 9) };
 // 和球一樣慢慢起步、慢慢停下
 const swellTo = (to, sec) => { const g = bowl.swell.gain, t = ctx.currentTime, from = bowl.level; g.cancelScheduledValues(t); g.setValueAtTime(from, t); for (let i = 1; i <= 16; i++) g.linearRampToValueAtTime(from + (to - from) * (.5 - .5 * Math.cos(Math.PI * i / 16)), t + sec * i / 16); bowl.level = to };
 const breath = (act, sec) => { if (!ctx) return; wake(); if (act === 'in') { strike(.5); swellTo(1, sec) } else if (act === 'sip') swellTo(1.25, sec); else if (act === 'out') { strike(.2); swellTo(QUIET, sec) } };
 const hush = (fade = .4) => { if (!bowl) return; const { out, o } = bowl, t = ctx.currentTime; bowl = null; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, fade / 4); o.forEach(o => o.stop(t + fade * 2)); setTimeout(() => out.disconnect(), fade * 2e3 + 200) };
 const bell = () => { if (!ctx) return; const t = ctx.currentTime; [[523.25, .09], [784, .05], [1318.5, .02]].forEach(([f, a]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + 3); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 3.1) }) };
 // 切到別的 App 就暫停，回來再繼續
 if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}) });
 return { start, stop, breath, hush, bell, get playing() { return now?.scene ?? null } };
})();

// 睡前的聲音。手機鎖定後網頁的計時器會停，所以把整段長度和結尾的漸弱直接寫進一個 WAV 檔，交給系統播放
const nightFile = (scene, minutes) => {
 const [l, r] = renderScene(scene), N = l.length, loops = minutes * 60 / LOOP, tail = 8, one = new Int16Array(N), first = new Int16Array(N), fade = new Int16Array(N * tail);
 for (let i = 0; i < N; i++) { one[i] = Math.max(-1, Math.min(1, (l[i] + r[i]) * .65)) * 32767; first[i] = one[i] * Math.min(1, i / (RATE * 4)) }
 for (let i = 0; i < fade.length; i++) fade[i] = one[i % N] * (1 - i / fade.length) ** 2;
 const h = new DataView(new ArrayBuffer(44)), size = N * 2 * loops, s = (at, t) => [...t].forEach((c, i) => h.setUint8(at + i, c.charCodeAt(0)));
 s(0, 'RIFF'); h.setUint32(4, 36 + size, true); s(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, RATE, true); h.setUint32(28, RATE * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); s(36, 'data'); h.setUint32(40, size, true);
 const body = new Blob([one]); // 中間重複的部分共用同一份資料，不佔額外的記憶體
 return new Blob([h, first, ...Array(loops - tail - 1).fill(body), fade], { type: 'audio/wav' });
};
