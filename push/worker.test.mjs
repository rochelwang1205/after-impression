import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import worker, { encrypt, vapid, nextAt, allowed } from './worker.js';

const u = s => new Uint8Array(Buffer.from(s, 'base64url')), b = x => Buffer.from(x).toString('base64url');

test('加密結果與 RFC 8291 附錄 A 的範例相同', async () => {
  const pub = u('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'), d = 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw';
  const jwk = { kty: 'EC', crv: 'P-256', x: b(pub.slice(1, 33)), y: b(pub.slice(33)) }, alg = { name: 'ECDH', namedCurve: 'P-256' };
  const pair = { publicKey: await crypto.subtle.importKey('jwk', jwk, alg, true, []), privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d }, alg, true, ['deriveBits']) };
  const out = await encrypt('When I grow up, I want to be a watermelon', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg', { pair, salt: u('DGv6ra1nlYgDCS1FRnbzlw') });
  assert.equal(b(out), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});

test('下一次提醒時間', () => {
  const t = s => Date.parse(s), n = (...a) => new Date(nextAt(...a)).toISOString();
  assert.equal(n('21:30', 'Asia/Taipei', t('2026-12-23T10:00:20Z')), '2026-12-23T13:30:00.000Z');
  assert.equal(n('21:30', 'Asia/Taipei', t('2026-12-23T13:30:05Z')), '2026-12-24T13:30:00.000Z');
  assert.equal(n('00:00', 'Asia/Taipei', t('2026-12-23T15:59:59Z')), '2026-12-23T16:00:00.000Z');
  assert.equal(n('08:00', 'America/New_York', t('2026-03-07T14:00:00Z')), '2026-03-08T12:00:00.000Z'); // 日光節約開始
  assert.equal(n('08:00', 'America/New_York', t('2026-10-31T13:00:00Z')), '2026-11-01T13:00:00.000Z'); // 日光節約結束
});

test('只送到官方推播伺服器', () => {
  for (const x of ['https://web.push.apple.com/abc', 'https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x']) assert.ok(allowed(x), x);
  for (const x of ['http://web.push.apple.com/a', 'https://evil.com/web.push.apple.com', 'https://push.apple.com.evil.com/', 'https://evilpush.apple.com.tw/', 'https://web.push.apple.com:8443/', 'x']) assert.ok(!allowed(x), x);
});

// 最小的 D1 替身，底層是真的 SQLite
const d1 = () => { const db = new DatabaseSync(':memory:'), prepare = (q, a = []) => ({ bind: (...x) => prepare(q, x), first: async () => db.prepare(q).get(...a) ?? null, all: async () => ({ results: db.prepare(q).all(...a) }), run: async () => db.prepare(q).run(...a) }); return { prepare, batch: async l => { for (const s of l) await s.run() }, db } };

test('訂閱、測試、每日發送與退訂', async t => {
  const env = { DB: d1(), SITE: 'https://example.github.io/app/' }, sent = []; let status = 201;
  t.mock.method(globalThis, 'fetch', async (url, o) => { sent.push({ url, o }); return new Response(null, { status }) });
  t.mock.method(console, 'error', () => {});
  const call = async (method, path, body) => { const r = await worker.fetch(new Request('https://w.dev' + path, { method, body: body && JSON.stringify(body) }), env); return [r.status, await r.json(), r.headers] };
  const [, { key }, h] = await call('GET', '/key'); assert.equal(u(key).length, 65); assert.equal(h.get('access-control-allow-origin'), 'https://example.github.io');
  const ua = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const sub = { endpoint: 'https://web.push.apple.com/abc', p256dh: b(await crypto.subtle.exportKey('raw', ua.publicKey)), auth: b(crypto.getRandomValues(new Uint8Array(16))), time: '21:30', tz: 'Asia/Taipei' };
  for (const bad of [{ endpoint: 'https://evil.com/' }, { time: '25:00' }, { tz: 'Mars/One' }, { auth: 'x' }]) assert.equal((await call('PUT', '/sub', { ...sub, ...bad }))[0], 400);
  assert.equal((await call('PUT', '/sub', sub))[0], 200);
  assert.equal((await call('PUT', '/sub', { ...sub, time: '07:00' }))[0], 200);
  assert.equal(env.DB.db.prepare('SELECT COUNT(*) n FROM subs').get().n, 1);
  assert.equal((await call('POST', '/test', sub))[0], 200); assert.equal((await call('POST', '/test', sub))[0], 429);
  assert.equal((await call('POST', '/test', { endpoint: 'https://web.push.apple.com/unknown' }))[0], 404);

  // 用公開金鑰驗證簽章
  const [, jwt, k] = sent[0].o.headers.Authorization.match(/^vapid t=(.+), k=(.+)$/), [hd, pl, sg] = jwt.split('.');
  assert.equal(k, key); assert.equal(JSON.parse(u(pl).length && Buffer.from(pl, 'base64url')).aud, 'https://web.push.apple.com');
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await crypto.subtle.importKey('raw', u(key), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']), u(sg), Buffer.from(hd + '.' + pl)));

  sent.length = 0; const run = () => worker.scheduled({}, env), due = ms => env.DB.db.prepare('UPDATE subs SET next = ?').run(Date.now() - ms);
  await run(); assert.equal(sent.length, 0, '時間沒到不送');
  due(1000); await run(); await run(); assert.equal(sent.length, 1, '只送一次');
  due(2 * 3600e3); await run(); assert.equal(sent.length, 1, '太晚就略過');
  status = 410; due(1000); await run(); assert.equal(env.DB.db.prepare('SELECT COUNT(*) n FROM subs').get().n, 0, '失效的訂閱會刪除');
  await call('PUT', '/sub', sub); await call('DELETE', '/sub', sub); assert.equal(env.DB.db.prepare('SELECT COUNT(*) n FROM subs').get().n, 0);
});
