import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { load, read, root } from './load.mjs';

const { ARTISTS, BLUR, PAINTINGS, RATIO, ROUNDS, SCENES, TEXT, dayNo, paintingOf, textOf } = load(['i18n.js', 'paintings.js', 'blur.js', 'sound.js'], 'ARTISTS,BLUR,PAINTINGS,RATIO,ROUNDS,SCENES,TEXT,dayNo,paintingOf,textOf');
const ids = PAINTINGS.map(p => p.id), sorted = list => [...list].sort();

// 把所有有問題的畫一次列出來，不用修一幅跑一次
const each = check => assert.deepEqual(PAINTINGS.flatMap(p => { const wrong = check(p); return wrong ? [`${p.id}: ${wrong}`] : [] }), []);

const light = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return (hi + .05) / (lo + .05) };

// webp 與 jpg 檔頭裡的寬和高
const size = path => {
  const b = readFileSync(new URL(path, root));
  if (b.toString('latin1', 0, 4) === 'RIFF') {
    const kind = b.toString('latin1', 12, 16);
    if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
    if (kind === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, (n >>> 14 & 0x3fff) + 1] }
    return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  }
  for (let i = 2; i < b.length; i += 2 + b.readUInt16BE(i + 2)) if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(b[i + 1])) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
  throw Error(`看不懂 ${path}`);
};

test('id 不重複，畫家和分類都存在', () => {
  assert.equal(new Set(ids).size, ids.length);
  each(p => !ARTISTS[p.by] ? `沒有畫家 ${p.by}` : !Object.hasOwn(TEXT.en.moods, p.mood) && `沒有分類 ${p.mood}`);
});

test('兩種語言的內容都完整', () => {
  for (const lang of ['en', 'zh']) each(p => {
    const [title, heal, intro, rest, look, ...more] = p[lang] ?? [];
    if (![title, heal, intro, rest].every(t => typeof t === 'string' && t.trim()) || more.length) return `${lang} 少了內容`;
    if (heal.split('\n').length !== 2) return `${lang} 療癒的話不是兩行`;
    if (look?.length !== 3 || !look.every(Boolean)) return `${lang} 慢慢看不是三句`;
    if (/[<>"]/.test(title + heal + intro + rest + look)) return `${lang} 有會弄壞網頁的符號`;
    if (/undefined|null/.test(textOf(p, lang).full + textOf(p, lang).y)) return `${lang} 標題或年份不對`;
  });
});

test('慢慢看的三個位置都在畫面裡', () => each(p => (p.at.length !== 3 || !p.at.every(([x, y, z]) => x >= 0 && x <= 100 && y >= 0 && y <= 100 && z >= 1 && z <= 4)) && JSON.stringify(p.at)));

test('文字和愛心在底色上看得清楚', () => each(p => contrast(p.bg, p.ink) < 4.5 ? '文字對比不到 4.5' : contrast(p.bg, p.pop) < 3 && '重點色對比不到 3'));

test('每幅畫都有三種大小的圖片，寬高比和 RATIO 相同', () => {
  for (const [dir, ext] of [['img/', '.jpg'], ['img/m/', '.webp'], ['img/t/', '.webp']]) {
    assert.deepEqual(sorted(readdirSync(new URL(dir, root)).filter(f => f.includes('.'))), sorted(ids.map(id => id + ext)), dir);
    each(p => { const [w, h] = size(dir + p.id + ext); return Math.abs(w / h / RATIO[p.id] - 1) > .02 && `${dir} 是 ${(w / h).toFixed(3)}，RATIO 是 ${RATIO[p.id]}` });
  }
  assert.deepEqual(sorted(Object.keys(RATIO)), sorted(ids));
  assert.deepEqual(sorted(Object.keys(BLUR)), sorted(ids), 'blur.js 和畫作不一致，請執行 tools/images.py');
});

test('每幅畫剛好配一種聲音，也都有來源', () => {
  assert.deepEqual(sorted(Object.values(SCENES).flat()), sorted(ids));
  const sources = JSON.parse(read('sources.json'));
  assert.deepEqual(sorted(Object.keys(sources)), sorted(ids));
  each(p => !['museum', 'title', 'page', 'license'].every(k => sources[p.id][k]) && '來源資料不完整');
});

test('每日輪播：每一輪都不重複，也不改變已經上線的日子', () => {
  assert.equal(ROUNDS.at(-1)[1], PAINTINGS.length, '最後一輪要包含所有的畫');
  assert.ok(ROUNDS.every((r, i) => !i || r[0] > ROUNDS[i - 1][0]), '開始日要由早到晚');
  const [from, count] = ROUNDS.at(-1), run = Array.from({ length: count }, (_, i) => paintingOf(new Date(1970, 0, 1 + from + i)).id);
  assert.equal(new Set(run).size, count);
  assert.deepEqual([[2026, 11, 24], [2026, 11, 25], [2026, 11, 26]].map(d => paintingOf(new Date(...d)).id), ['comp4', 'wave', 'whitebridge']);
});

test('換日以當地的午夜為準', () => {
  assert.equal(dayNo(new Date(2026, 0, 1, 23, 59)), dayNo(new Date(2026, 0, 1)));
  assert.equal(dayNo(new Date(2026, 0, 2)), dayNo(new Date(2026, 0, 1, 23, 59)) + 1);
});

test('年份的中文寫法', () => {
  const zh = y => textOf({ ...PAINTINGS[0], y }, 'zh').y;
  assert.deepEqual(['c. 1893', '1890s', 'after 1895', '19th century', 'early 17th century', '1884–1886'].map(zh), ['約 1893', '1890 年代', '1895 年後', '19 世紀', '17 世紀初', '1884–1886']);
});

test('中文字型沒有漏字（漏了就執行 tools/fonts.py）', () => {
  const have = new Set(read('tools/type-zh.txt'));
  assert.deepEqual([...new Set(read('i18n.js') + read('paintings.js') + read('stories.js'))].filter(c => c > '\u2e7f' && !have.has(c)), []);
});

test('小故事的畫、類別、兩種語言和出處都齊全', () => {
  const { STORIES, PAGES } = load(['stories.js'], 'STORIES,PAGES');
  for (const [id, list] of Object.entries(STORIES)) {
    assert.ok(ids.includes(id), id);
    for (const [kind, zh, en, url] of list) assert.ok(['life', 'money', 'after'].includes(kind) && zh && en && (url ?? PAGES[id])?.startsWith('https://'), id);
  }
});
