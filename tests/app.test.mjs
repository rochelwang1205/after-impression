import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { load, read, root } from './load.mjs';

const { TEXT } = load(['i18n.js'], 'TEXT');
const { SCENES, LOOP, RATE, renderScene } = load(['sound.js'], 'SCENES,LOOP,RATE,renderScene');
const { Balls, ballSize } = load(['globe.js'], 'Balls,ballSize');

test('中英文介面的項目相同', () => {
  // 求助專線依語言不同，數量不必一樣
  const shape = (o, at = '') => Object.entries(o).flatMap(([k, v]) => at + k === 'lines' ? [] : v && typeof v === 'object' ? shape(v, `${at}${k}.`) : [`${at}${k}: ${typeof v}`]).sort();
  assert.deepEqual(shape(TEXT.zh), shape(TEXT.en));
  assert.deepEqual(Object.keys(TEXT.en.sounds).sort(), Object.keys(SCENES).sort());
});

test('離線清單包含頁面用到的每個檔案', () => {
  const list = [...read('sw.js').match(/const A=\[(.+?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  const used = [...read('index.html').matchAll(/(?:src|href)="([\w-]+\.\w+)"/g)].map(m => m[1]);
  assert.ok(used.includes('i18n.js'));
  assert.deepEqual(used.filter(f => !list.includes(f)), []);
  assert.deepEqual(list.filter(f => f !== './' && !existsSync(new URL(f, root))), []);
});

test('環境聲不會破音，頭尾接得起來', () => {
  let seed = 1; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const scene of Object.keys(SCENES)) {
    const channels = renderScene(scene, random);
    assert.equal(channels.length, 2);
    for (const c of channels) {
      assert.equal(c.length, RATE * LOOP);
      let peak = 0, sum = 0, jump = 0;
      for (let i = 0; i < c.length; i++) { peak = Math.max(peak, Math.abs(c[i])); sum += c[i] ** 2; if (i) jump = Math.max(jump, Math.abs(c[i] - c[i - 1])) }
      assert.ok(peak <= .701, `${scene} 最大音量 ${peak}`);
      assert.ok(Math.sqrt(sum / c.length) > .01, `${scene} 太小聲`);
      assert.ok(Math.abs(c[0] - c.at(-1)) <= jump, `${scene} 的接縫有爆音`);
    }
  }
});

test('扭蛋機的球留在圓罩裡，最後會停下來', () => {
  const R = 130, world = new Balls(R), r = ballSize(24, R);
  for (let i = 0; i < 24; i++) world.add(r, (i % 6 - 2.5) * r * 1.5, (Math.floor(i / 6) - 2) * r * 1.5, i * 9 - 100, 60);
  for (let i = 0; i < 240 * 12; i++) world.step(1 / 240);
  world.moved(); world.step(1 / 240);
  assert.ok(world.all.every(b => Math.hypot(b.x, b.y) <= R - r + .5), '有球跑出圓罩');
  assert.ok(world.moved() < .3, '還在動');
});
