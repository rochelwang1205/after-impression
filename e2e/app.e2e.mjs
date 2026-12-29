import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { chromium } from 'playwright';

const root = new URL('../', import.meta.url), types = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let server, browser, home;
before(async () => {
  server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html';
    try { const body = await readFile(new URL(path, root)); res.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'text/plain' }).end(body) } catch { res.writeHead(404).end() }
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  home = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close() });

// 打開一支全新的手機。data 是事先存好的紀錄，at 是手機上的時間
const open = async (t, { hash = '', data = { welcomed: true, lang: 'zh' }, at, serviceWorkers = 'block', ...options } = {}) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 }, timezoneId: 'Asia/Taipei', serviceWorkers, ...options }), page = await context.newPage(), errors = [];
  t.after(() => context.close());
  await context.route(url => url.origin !== new URL(home).origin, route => route.abort());
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(data => {
    sessionStorage.setItem('intro', 1);
    if (!localStorage.length) for (const k in data) localStorage.setItem('ai.' + k, JSON.stringify(data[k]));
    // 記下螢幕保持開啟的狀態
    window.locks = [];
    navigator.wakeLock.request = async () => { const l = { released: false, async release() { this.released = true } }; locks.push(l); return l };
  }, data);
  if (at) { await page.clock.install({ time: new Date(at) }) }
  await page.goto(home + hash);
  await page.waitForSelector('#main h1');
  return { page, errors, title: () => page.textContent('.name h2'), label: () => page.textContent('.date span'), go: n => page.click(`nav a:nth-child(${n})`) };
};
// 模擬切到別的 App 再回來，系統會收回螢幕保持開啟的權限
const leave = page => page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); locks.forEach(l => { l.released = true }); document.dispatchEvent(new Event('visibilitychange')) });
const comeBack = page => page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')) });
const awake = page => page.evaluate(() => locks.filter(l => !l.released).length);

test('每一頁的兩種語言都打得開，沒有錯誤，也不會左右捲動', async t => {
  const { page, errors } = await open(t);
  for (const lang of ['zh', 'en']) {
    for (const hash of ['today', 'breathe', 'balls', 'gallery', 'remind', 'about']) {
      await page.evaluate(h => { location.hash = h }, hash);
      await page.waitForFunction(() => document.querySelector('#main h1')?.textContent);
      assert.ok(await page.evaluate(() => main.scrollWidth <= main.clientWidth), `${lang} ${hash} 太寬`);
    }
    await page.evaluate(() => { location.hash = 'remind' });
    await page.click('[data-lang]');
  }
  assert.deepEqual(errors, []);
});

test('APP 開著過了午夜，今天的畫會換新，自己挑的畫不會', async t => {
  const { page, title, label, go } = await open(t, { at: '2026-12-25T23:58:00+08:00' });
  assert.equal(await title(), '《神奈川沖浪裏》');
  await page.clock.setFixedTime(new Date('2026-12-26T00:02:00+08:00'));
  await go(3); await go(1);
  assert.equal(await title(), '《白橋》'); assert.match(await label(), /12月26日/);

  await page.selectOption('.pickmood', 'lonely'); await page.click('#feelNote button'); const mine = await title(); assert.match(await label(), /心情/);
  await page.clock.setFixedTime(new Date('2026-12-27T00:02:00+08:00'));
  await go(3); await go(1);
  assert.equal(await title(), mine);
});

test('慢慢看的時候隔天才回來，圖和文字還是同一幅，看完才換成新的', async t => {
  const { page, title } = await open(t, { at: '2026-12-25T22:00:00+08:00' });
  await page.click('#open'); await leave(page);
  await page.clock.setFixedTime(new Date('2026-12-26T08:00:00+08:00')); await comeBack(page);
  await page.click('#next');
  assert.equal(await page.textContent('.cap p'), await page.evaluate(() => PAINTINGS.find(p => p.id === 'wave').zh[4][0]));
  await page.click('#close');
  await page.waitForFunction(() => document.querySelector('.name h2').textContent === '《白橋》');
  assert.equal(await title(), '《白橋》');
});

test('呼吸時切到別的 APP 再回來，螢幕仍保持開啟，停止後才放開', async t => {
  const { page } = await open(t, { hash: '#breathe' });
  await page.click('#start'); await page.waitForFunction(() => locks.length === 1);
  await leave(page); assert.equal(await awake(page), 0);
  await comeBack(page); await page.waitForFunction(() => locks.length === 2); assert.equal(await awake(page), 1);
  await page.click('#start'); assert.equal(await awake(page), 0);
  await leave(page); await comeBack(page); assert.equal(await awake(page), 0);
});

test('離開呼吸頁，聲音就停止', async t => {
  const { page, go } = await open(t, { hash: '#breathe' });
  await page.click('#start'); assert.ok(await page.evaluate(() => Sound.playing));
  await go(1); await page.waitForSelector('#hear');
  assert.equal(await page.evaluate(() => Sound.playing), null);
});

test('完成一分鐘呼吸會得到一顆扭蛋，也能記下心情', async t => {
  const { page } = await open(t, { hash: '#breathe', at: '2026-12-25T20:00:00+08:00' });
  await page.click('#start');
  for (let i = 0; i < 12; i++) await page.clock.runFor(5000);
  await page.click('.caps'); await page.selectOption('.feel2 select', 'calm');
  const saved = await page.evaluate(() => [JSON.parse(localStorage['ai.breaths']), JSON.parse(localStorage['ai.feels'])]);
  assert.equal(saved[0].length, 1); assert.equal(saved[0][0][1], 'wave');
  assert.deepEqual(saved[1][0].slice(1), ['wave', 'breath', ['calm']]);
});

test('開啟「減少動態效果」時，搖扭蛋機會直接擺好', async t => {
  const now = Date.now(), { page } = await open(t, { hash: '#balls', reducedMotion: 'reduce', data: { welcomed: true, breaths: ['snake', 'mist', 'kiss'].map((id, i) => [now - i, id]) } });
  const spots = () => page.evaluate(() => [...document.querySelectorAll('.globe i')].map(i => i.style.transform).join());
  await page.click('.knob'); const first = await spots();
  await page.waitForTimeout(150); assert.equal(await spots(), first);
});

test('用鍵盤操作時，焦點不會不見', async t => {
  const { page } = await open(t, { hash: '#breathe' });
  await page.focus('[data-mode=sleep]'); await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.mode), 'sleep');
  await page.evaluate(() => { location.hash = 'gallery' }); await page.waitForSelector('.wall');
  await page.focus('[data-p=kiss]'); await page.keyboard.press('Enter'); await page.waitForSelector('.art');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'main');
});

test('切換呼吸法時，圓形圖不會移動', async t => {
  const { page } = await open(t, { hash: '#breathe', data: { welcomed: true, lang: 'en' }, viewport: { width: 375, height: 667 } }), spots = [];
  await page.evaluate(() => document.fonts.ready);
  for (const m of ['calm', 'sleep', 'focus', 'ease']) { await page.click(`[data-mode=${m}]`); spots.push(await page.evaluate(() => document.querySelector('.orb').offsetTop + ',' + document.querySelector('#set').getBoundingClientRect().top)) }
  assert.equal(new Set(spots).size, 1, spots.join(' '));
});

test('呼吸時只留下引導的字和停止鍵，停止後恢復', async t => {
  const { page } = await open(t, { hash: '#breathe' });
  const texts = () => page.evaluate(() => [...document.querySelectorAll('#app *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && e.checkVisibility({ visibilityProperty: true })).map(e => e.textContent));
  await page.click('#start'); await page.waitForTimeout(2600);
  assert.deepEqual(await texts(), ['慢慢吸氣']);
  assert.ok(await page.locator('.corner').isHidden());
  await page.click('#start'); assert.ok((await texts()).includes('呼吸')); assert.ok(await page.locator('.corner').isVisible());
});

test('從下拉選單選心情，可以加自己的，也可以移除', async t => {
  const { page } = await open(t), saved = () => page.evaluate(() => JSON.parse(localStorage['ai.feels'])[0]?.[3]);
  await page.selectOption('.pickmood', 'tired'); await page.selectOption('.pickmood', 'calm');
  await page.fill('.own input', '放空'); await page.click('.own button');
  assert.deepEqual(await saved(), ['tired', 'calm', '#放空']);
  await page.fill('.own input', '開心'); await page.click('.own button');
  await page.click('#tags [data-f=tired]');
  assert.deepEqual(await saved(), ['calm', '#放空', 'happy']);
  await page.reload(); await page.waitForSelector('.pickmood');
  assert.deepEqual(await page.locator('#tags button').allTextContents(), ['平靜', '放空', '開心']);
});

test('畫廊的畫開在自己的頁面，不更改今天的畫，返回時回到原來的位置', async t => {
  const { page, title, go, errors } = await open(t), before = await title();
  await go(3); const card = page.locator('.wall button').nth(60); await card.scrollIntoViewIfNeeded();
  await page.evaluate(() => addEventListener('click', () => { window.y = main.scrollTop }, { capture: true, once: true }));
  const name = await card.evaluate(b => b.childNodes[1].data);
  await card.click(); await page.waitForSelector('.art'); const y = await page.evaluate(() => window.y); assert.ok(y > 500);
  assert.equal(await page.textContent('.art h1'), name); assert.equal(await page.evaluate(() => main.scrollTop), 0);
  assert.equal(await page.locator('.pickmood, #air, .moods, #hear').count(), 0);
  await page.click('#like'); await page.click('#open'); await page.click('#close');
  await page.click('#ret'); await page.waitForSelector('.wall');
  assert.equal(await page.evaluate(() => main.scrollTop), y);
  await go(1); assert.equal(await title(), before);
  // 直接打開網址也有返回鍵，不認得的畫回到畫廊
  await page.evaluate(() => { location.hash = 'art/kiss' }); await page.waitForSelector('.art'); await page.reload(); await page.click('#ret'); await page.waitForSelector('.wall');
  await page.evaluate(() => { location.hash = 'art/nope' }); await page.waitForSelector('.wall');
  assert.deepEqual(errors, []);
});

test('我的扭蛋可以把今天的紀錄做成兩種版型的圖，並記得上次挑的', async t => {
  const now = Date.now(), { page, errors } = await open(t, { hash: '#balls', data: { welcomed: true, lang: 'zh', breaths: [[now - 9e8, 'kiss'], [now, 'mist']] } });
  await page.click('#record');
  const ready = () => page.waitForFunction(() => { const i = document.querySelector('#share img'); return !document.querySelector('#send').disabled && !i.hidden && i.naturalWidth });
  await ready();
  const styles = await page.locator('#shapes button').evaluateAll(l => l.map(b => b.dataset.k)), sizes = [];
  for (const k of styles) { await page.click(`#shapes [data-k=${k}]`); await ready(); sizes.push(await page.evaluate(() => { const i = document.querySelector('#share img'); return [i.naturalWidth, i.naturalHeight].join('x') })) }
  assert.deepEqual(styles, ['margin', 'vertical']);
  assert.deepEqual(sizes, Array(2).fill('1080x1920'));
  await page.click('#shut'); await page.click('#record');
  assert.equal(await page.getAttribute('#shapes [data-k=vertical]', 'aria-pressed'), 'true');
  await ready(); await page.click('#shut');
  // 單獨分享一幅畫時，還是原本的兩種
  await page.evaluate(() => { location.hash = 'art/kiss' }); await page.click('#give'); await ready();
  assert.equal(await page.locator('#shapes button').count(), 2);
  assert.deepEqual(errors, []);
});

test('日記可以寫到 2,000 字，快到上限時會提示，還原備份也不會截短', async t => {
  const { page, errors } = await open(t, { hash: '#today' }), box = page.locator('#main textarea'), left = page.locator('#main .wrote p'), done = page.locator('#main .wrote button');
  assert.ok(await done.isHidden());
  await box.fill('字'.repeat(1899)); assert.equal(await left.textContent(), '');
  await box.fill('字'.repeat(1990)); assert.equal(await left.textContent(), '還可以寫 10 個字');
  await box.press('End'); await box.pressSequentially('多'.repeat(12));
  assert.equal((await box.inputValue()).length, 2000); assert.equal(await left.textContent(), '已經到 2,000 字的上限');
  if (process.env.SHOT) await done.scrollIntoViewIfNeeded(), await page.screenshot({ path: process.env.SHOT });
  await done.click(); assert.equal(await left.textContent(), '已經存好了'); assert.ok(await done.isHidden());
  assert.ok(await box.evaluate(b => b !== document.activeElement));
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '2.png' });
  await page.reload(); await page.waitForSelector('#main textarea');
  assert.equal((await box.inputValue()).length, 2000); assert.equal(await left.textContent(), '已經到 2,000 字的上限');

  const other = (await open(t, { hash: '#about' })).page, words = '長'.repeat(2000);
  await other.setInputFiles('#file', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'after-impression', version: 1, likes: [], breaths: [], feels: [[Date.now(), 'kiss', 'day', [], words]], settings: {} })) });
  await other.waitForFunction(() => document.querySelector('#msg').textContent.startsWith('還原完成'));
  assert.equal(await other.evaluate(() => JSON.parse(localStorage['ai.feels'])[0][4]), words);
  assert.deepEqual(errors, []);
});

test('備份可以還原到另一支手機，看不懂的內容會略過', async t => {
  const { page } = await open(t, { hash: '#about', data: { welcomed: true, lang: 'zh', likes: ['mist'] } }), now = Date.now();
  const backup = { app: 'after-impression', version: 1, likes: ['kiss', 'mist', 'nope'], breaths: [[now, 'kiss'], ['x', 'kiss'], [now, 'nope']], feels: [[now, 'kiss', 'day', ['calm', '#放空', '<b>'], '你好 <img src=x>']], settings: { time: '07:15', mode: 'nope' } };
  await page.setInputFiles('#file', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await page.waitForFunction(() => document.querySelector('#msg').textContent.startsWith('還原完成'));
  const saved = await page.evaluate(() => ['likes', 'breaths', 'feels', 'time', 'mode'].map(k => JSON.parse(localStorage['ai.' + k] ?? 'null')));
  assert.deepEqual(saved, [['mist', 'kiss'], [[now, 'kiss']], [[now, 'kiss', 'day', ['calm', '#放空'], '你好 <img src=x>']], '07:15', null]);
  await page.evaluate(() => { location.hash = 'balls' }); await page.waitForSelector('.diary');
  assert.equal(await page.locator('.diary img').count(), 0);
  await page.evaluate(() => { location.hash = 'about' }); await page.waitForSelector('#file', { state: 'attached' });
  await page.setInputFiles('#file', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await page.waitForFunction(() => document.querySelector('#msg').textContent.startsWith('這不是'));
});

test('沒有網路也打得開，原圖只留最近看過的 30 張', async t => {
  const { page, errors } = await open(t, { serviceWorkers: 'allow' });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const kept = await page.evaluate(async () => {
    const ids = PAINTINGS.map(p => p.id), get = async id => (await fetch(`img/${id}.jpg`)).blob();
    const big = async () => (await (await caches.open('ai-art-2')).keys()).map(r => r.url.match(/\/img\/([^/]+)\.jpg$/)?.[1]).filter(Boolean);
    // 快取在背景寫入，最多等五秒
    const until = async done => { for (let i = 0; i < 100 && !await done(); i++) await new Promise(r => setTimeout(r, 50)) };
    for (const id of ids.slice(0, 30)) await get(id);
    await get(ids[0]); // 再看一次最早的那幅
    await until(async () => (await big()).at(-1) === ids[0]);
    await get(ids[30]);
    await until(async () => { const now = await big(); return now.includes(ids[30]) && now.length <= 30 });
    const left = await big(); return [left.length, left.includes(ids[0]), left.includes(ids[1])];
  });
  assert.deepEqual(kept, [30, true, false]);
  await page.context().setOffline(true); await page.reload(); await page.waitForSelector('#main h1');
  assert.deepEqual(errors, []);
});

test('第一次來的人可以走完功能導覽，之後不再出現邀請', async t => {
  const { page, errors } = await open(t, { data: {} });
  await page.click('#hello [data-lang]');
  await page.click('[data-goal=calm]');
  await page.click('#on2');
  await page.click('#see');
  await page.waitForSelector('#tour[open]');
  const seen = [];
  let signs = 0;
  while (await page.locator('#tour[open]').count()) {
    seen.push(await page.evaluate(() => location.hash.slice(1)));
    // 等點亮的範圍移到定位，再確認卡片在畫面內，也沒有蓋住它
    await page.waitForFunction(() => document.querySelector('#tour').getAnimations({ subtree: true }).every(a => a.playState !== 'running'));
    assert.ok(await page.evaluate(() => { const [a, b] = ['#lit', '#tour .card'].map(s => document.querySelector(s).getBoundingClientRect()); return b.top >= 0 && b.bottom <= innerHeight && a.height >= 44 && (a.bottom <= b.top || a.top >= b.bottom) }), `第 ${seen.length} 步的位置不對`);
    // 換頁前要先指出接下來去哪一頁
    const before = seen.at(-1);
    await page.click('#tNext');
    await page.waitForFunction(() => { const s = document.querySelector('#way.on')?.textContent; if (s) window.signs = new Set([...(window.signs ?? []), s]); return !document.querySelector('#tour').open || !document.querySelector('#tour .card.off') });
    if (await page.evaluate(b => location.hash.slice(1) !== b && document.querySelector('#tour').open, before)) signs++;
  }
  assert.deepEqual(seen, ['today', 'today', 'today', 'today', 'breathe', 'balls', 'gallery', 'remind']);
  assert.equal(signs, 4);
  assert.deepEqual(await page.evaluate(() => [...window.signs]), ['接著到「呼吸」', '接著到「我的扭蛋」', '接著到「畫廊」', '接著到「設定」']);
  await page.waitForFunction(() => location.hash === '#today');
  assert.equal(await page.locator('.invite').count(), 0);
  await page.evaluate(() => { location.hash = 'remind' });
  await page.click('#tourGo');
  assert.equal(await page.locator('#tour[open]').count(), 1);
  assert.deepEqual(errors, []);
});

test('略過歡迎畫面的人會看到導覽邀請，按「不用了」就不再出現', async t => {
  const { page } = await open(t, { data: {} });
  await page.click('#skip');
  await page.waitForSelector('.invite');
  await page.click('#tourNo');
  await page.reload();
  await page.waitForSelector('.pickmood');
  assert.equal(await page.locator('.invite').count(), 0);
});

test('提醒時間跟著 APP 的語言顯示，不受瀏覽器語言影響', async t => {
  const { page, errors } = await open(t, { hash: '#remind', data: { welcomed: true, lang: 'en', time: '21:35' }, locale: 'zh-TW' });
  const shown = () => page.evaluate(() => ['#hh', '#mm'].map(s => document.querySelector(s).selectedOptions[0].text));
  assert.deepEqual(await shown(), ['9 PM', ':35']);
  assert.equal(await page.locator('input[type=time]').count(), 0);
  await page.selectOption('#hh', '07');
  await page.selectOption('#mm', '05');
  assert.equal(await page.evaluate(() => localStorage['ai.time']), '"07:05"');
  await page.click('[data-lang]');
  assert.deepEqual(await shown(), ['上午7時', '05 分']);
  // 不是 5 的倍數的舊設定也要照原樣保留
  await page.evaluate(() => { localStorage['ai.time'] = '"22:47"' });
  await page.reload();
  assert.deepEqual(await shown(), ['下午10時', '47 分']);
  assert.deepEqual(errors, []);
});
