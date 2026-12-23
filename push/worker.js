// after:impression 每日推播服務（Cloudflare Worker + D1，可用免費方案）
// 只存三樣東西：瀏覽器給的推播網址與金鑰、提醒時間、時區。
// VAPID 金鑰在第一次使用時自動產生，存在 D1，不需要手動設定。

const enc = new TextEncoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length } return o };
const EC = { name: 'ECDH', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', namedCurve: 'P-256' };
const MIN = 6e4, MAX_SUBS = 2000, BATCH = 15;

// 只允許把通知送到各瀏覽器官方的推播伺服器
export const allowed = url => { try { const u = new URL(url); return u.protocol === 'https:' && !u.port && /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(u.hostname) } catch { return false } };

// 下一次在 tz 時區遇到 HH:MM 的時間（毫秒）
const minuteOfDay = (ms, tz) => { const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms).split(':'); return h * 60 + +m };
export function nextAt(time, tz, from) {
  const [h, m] = time.split(':').map(Number), want = h * 60 + m, base = Math.floor(from / MIN) * MIN;
  let at = base + (((want - minuteOfDay(base, tz) + 1440) % 1440) || 1440) * MIN;
  const off = ((want - minuteOfDay(at, tz) + 2160) % 1440) - 720; // 跨過日光節約時間時修正
  if (off) at += off * MIN;
  return at > from ? at : at + 1440 * MIN;
}

const hkdf = async (salt, ikm, info, len) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), len * 8));

// RFC 8291 / aes128gcm。test 只給測試用，讓結果固定。
export async function encrypt(text, p256dh, auth, test) {
  const ua = unb64(p256dh), pair = test?.pair ?? await crypto.subtle.generateKey(EC, true, ['deriveBits']), salt = test?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const as = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, EC, false, []) }, pair.privateKey, 256));
  const ikm = await hkdf(unb64(auth), secret, cat(enc.encode('WebPush: info\0'), ua, as), 32);
  const key = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']), cat(enc.encode(text), new Uint8Array([2])));
  return cat(salt, new Uint8Array([0, 0, 16, 0, as.length]), as, new Uint8Array(body));
}

export async function vapid(endpoint, keys, subject, now = Date.now()) {
  const part = o => b64(enc.encode(JSON.stringify(o)));
  const head = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await crypto.subtle.importKey('jwk', keys.jwk, SIGN, false, ['sign']), enc.encode(head));
  return `vapid t=${head}.${b64(sig)}, k=${keys.pub}`;
}

const vapidRow = db => db.prepare("SELECT v FROM meta WHERE k = 'vapid'").first();
let ready;
const setup = db => ready ??= (async () => {
  // 平常只要查一次。第一次使用時資料表還不存在，才需要建立
  let row = await vapidRow(db).catch(() => null);
  if (row) return JSON.parse(row.v);
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS subs (endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, time TEXT NOT NULL, tz TEXT NOT NULL, next INTEGER NOT NULL, tested INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE INDEX IF NOT EXISTS subs_next ON subs (next)'),
    db.prepare('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)')]);
  row = await vapidRow(db);
  if (!row) {
    const p = await crypto.subtle.generateKey(SIGN, true, ['sign', 'verify']);
    const v = JSON.stringify({ pub: b64(await crypto.subtle.exportKey('raw', p.publicKey)), jwk: await crypto.subtle.exportKey('jwk', p.privateKey) });
    await db.prepare("INSERT OR IGNORE INTO meta VALUES ('vapid', ?)").bind(v).run();
    row = await vapidRow(db);
  }
  return JSON.parse(row.v);
})().catch(e => { ready = undefined; throw e });

async function send(env, keys, s, kind) {
  const r = await fetch(s.endpoint, { method: 'POST', redirect: 'manual', headers: { Authorization: await vapid(s.endpoint, keys, env.SITE), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '3600', Urgency: 'normal' }, body: await encrypt(JSON.stringify({ kind }), s.p256dh, s.auth) });
  if (r.status === 404 || r.status === 410) await env.DB.prepare('DELETE FROM subs WHERE endpoint = ?').bind(s.endpoint).run(); // 使用者已關閉通知
  else if (!r.ok) console.error('push', r.status, new URL(s.endpoint).hostname, (await r.text()).slice(0, 200));
  return r.status;
}

const validTz = tz => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true } catch { return false } };
const validKey = (s, n) => { try { return typeof s === 'string' && s.length < 200 && unb64(s).length === n } catch { return false } };

export default {
  async fetch(req, env) {
    const origin = new URL(env.SITE).origin, cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
    const reply = (o, status = 200) => Response.json(o, { status, headers: cors });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const path = new URL(req.url).pathname, route = req.method + ' ' + path;
    try {
      const keys = await setup(env.DB);
      if (route === 'GET /' || route === 'GET /key') return reply({ ok: true, key: keys.pub });
      if (!['PUT /sub', 'DELETE /sub', 'POST /test'].includes(route)) return reply({ error: 'not found' }, 404);
      const b = await req.json().catch(() => null), endpoint = b?.endpoint;
      if (typeof endpoint !== 'string' || endpoint.length > 1000 || !allowed(endpoint)) return reply({ error: 'bad endpoint' }, 400);
      if (route === 'DELETE /sub') { await env.DB.prepare('DELETE FROM subs WHERE endpoint = ?').bind(endpoint).run(); return reply({ ok: true }) }
      if (route === 'POST /test') {
        const now = Date.now(), s = await env.DB.prepare('UPDATE subs SET tested = ? WHERE endpoint = ? AND tested < ? RETURNING *').bind(now, endpoint, now - 20000).first();
        if (!s) return await env.DB.prepare('SELECT 1 FROM subs WHERE endpoint = ?').bind(endpoint).first() ? reply({ error: 'too soon' }, 429) : reply({ error: 'unknown' }, 404);
        const status = await send(env, keys, s, 'test');
        return reply({ ok: status < 300, status }, status < 300 ? 200 : 502);
      }
      const { p256dh, auth, time, tz } = b;
      if (!validKey(p256dh, 65) || !validKey(auth, 16) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || typeof tz !== 'string' || !validTz(tz)) return reply({ error: 'bad subscription' }, 400);
      const next = nextAt(time, tz, Date.now());
      const saved = await env.DB.prepare('INSERT INTO subs (endpoint, p256dh, auth, time, tz, next) SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE (SELECT COUNT(*) FROM subs) < ?7 OR EXISTS (SELECT 1 FROM subs WHERE endpoint = ?1) ON CONFLICT (endpoint) DO UPDATE SET p256dh = ?2, auth = ?3, time = ?4, tz = ?5, next = ?6 RETURNING next').bind(endpoint, p256dh, auth, time, tz, next, MAX_SUBS).first();
      return saved ? reply({ ok: true, next, key: keys.pub }) : reply({ error: 'full' }, 503);
    } catch (e) { console.error(e); return reply({ error: 'server' }, 500) }
  },

  // 每分鐘執行一次。先排好下一次再送出，所以同一天不會重複通知。
  async scheduled(event, env) {
    const now = Date.now(), keys = await setup(env.DB);
    const { results } = await env.DB.prepare('SELECT * FROM subs WHERE next <= ? ORDER BY next LIMIT ?').bind(now, BATCH).all();
    if (!results.length) return;
    await env.DB.batch(results.map(s => env.DB.prepare('UPDATE subs SET next = ? WHERE endpoint = ?').bind(nextAt(s.time, s.tz, now), s.endpoint)));
    // 晚了超過一小時就略過，避免在不對的時間打擾人
    await Promise.allSettled(results.filter(s => now - s.next < 60 * MIN).map(s => send(env, keys, s, 'daily')));
  }
};
