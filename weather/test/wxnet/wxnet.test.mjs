// 날씨 버티는 힘 시험: node weather/test/wxnet/wxnet.test.mjs
import assert from 'node:assert/strict';
import { getBoardData } from '../../js/api/weather-data.js';
const NET = globalThis.JMWxNet;
let pass = 0; const t = async (name, fn) => { try { await fn(); pass++; console.log('ok  ' + name); } catch (e) { console.error('FAIL ' + name + '\n', e); process.exitCode = 1; } };

const NOW = new Date('2026-12-08T07:30:00+09:00');
const pad = n => String(n).padStart(2, '0');
const DAYS = ['07', '08', '09', '10', '11', '12', '13', '14'].map(d => '2026-12-' + d);   // 합쳐 받는 모양: 어제부터 8일
function omJson(temp = 6) {
  const time = []; for (const d of DAYS) for (let h = 0; h < 24; h++) time.push(`${d}T${pad(h)}:00`);
  const f = v => time.map(() => v);
  return { hourly: { time, temperature_2m: f(temp), apparent_temperature: f(temp), relative_humidity_2m: f(50), precipitation_probability: f(10), precipitation: f(0), weather_code: f(3), cloud_cover: f(80), wind_speed_10m: f(2), snowfall: f(0) },
    current: { time: '2026-12-08T07:30', temperature_2m: temp, apparent_temperature: temp, relative_humidity_2m: 50, weather_code: 3, cloud_cover: 80, wind_speed_10m: 2, precipitation: 0, snowfall: 0 },
    daily: { time: DAYS, temperature_2m_max: DAYS.map(() => temp + 3), temperature_2m_min: DAYS.map(() => temp - 2) } };
}
const airJson = () => ({ hourly: { time: ['2026-12-08T07:00'], pm10: [30], pm2_5: [12] }, current: { time: '2026-12-08T07:30', pm10: 30, pm2_5: 12 } });
const store = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };
const res = (body, status = 200, headers = {}) => ({ ok: status < 400, status, headers: { get: k => headers[k.toLowerCase()] || null }, json: async () => { if (body === '__html__') throw new SyntaxError('Unexpected token <'); return body; } });
const isAir = u => u.includes('air-quality-api');
const isProxy = u => u.includes('script.google.com');
const sleeps = []; const sleep = ms => { sleeps.push(ms); return Promise.resolve(); };
const CFG = { cacheKey: 'wxt', mockWhenOffline: true };
const run = (o = {}) => getBoardData(Object.assign({ now: NOW, sleep, storage: store(), config: CFG }, o));
const logged = []; globalThis.UsageLog = { log: (a, b) => logged.push(a + ':' + b) };
const reset = () => { sleeps.length = 0; logged.length = 0; NET._resetUsage(); };
const resetUse = () => { /* usage 30분 제한은 태그별 — 시험마다 다른 시각이 아니므로 tag 별 첫 호출만 */ };

await t('성공 경로는 그대로(재시도·대체 경로 없음)', async () => {
  reset(); const calls = [];
  const b = await run({ fetch: async u => { calls.push(u); return res(isAir(u) ? airJson() : omJson()); } });
  assert.equal(calls.length, 2); assert.equal(sleeps.length, 0); assert.equal(b.stale, false); assert.equal(b.isSample, false); assert.equal(b.current.temp, 6);
});

await t('실패 두 번 뒤 성공: 1.5초·6초 쉬고 다시', async () => {
  reset(); let n = 0;
  const b = await run({ fetch: async u => { if (isAir(u)) return res(airJson()); if (++n < 3) throw new TypeError('Failed to fetch'); return res(omJson()); } });
  assert.deepEqual(sleeps.filter(x => x !== undefined).slice(0, 2), [1500, 6000]); assert.equal(b.isSample, false); assert.equal(b.stale, false);
  assert.ok(logged.includes('wx:ok_retry'));
});

await t('429 면 더 천천히(5초·20초)', async () => {
  reset(); let n = 0;
  const b = await run({ fetch: async u => { if (isAir(u)) return res(airJson()); if (++n < 3) return res({}, 429); return res(omJson()); } });
  assert.deepEqual(sleeps.slice(0, 2), [5000, 20000]); assert.equal(b.isSample, false);
});

await t('Retry-After 헤더를 존중(최대 30초)', async () => {
  reset(); let n = 0;
  await run({ fetch: async u => { if (isAir(u)) return res(airJson()); if (++n < 2) return res({}, 429, { 'retry-after': '12' }); return res(omJson()); } });
  assert.equal(sleeps[0], 12000);
});

await t('시간초과: 응답이 안 오면 중단하고 종류=시간초과, 예시로', async () => {
  reset(); const st = store();
  const hang = (u, o) => new Promise((_, rej) => o.signal.addEventListener('abort', () => { const e = new Error('aborted'); e.name = 'AbortError'; rej(e); }));
  const b = await run({ storage: st, config: Object.assign({}, CFG, { timeoutMs: 20 }), fetch: hang });
  assert.equal(b.isSample, true);
  assert.ok(logged.includes('wx:fail_timeout')); assert.ok(logged.includes('wx:sample'));
  assert.match(NET.summary(st), /시간초과/);
});

await t('차단 추정(Failed to fetch) 종류 구분 + 점검 줄', async () => {
  reset(); const st = store();
  await run({ storage: st, fetch: async () => { throw new TypeError('Failed to fetch'); } });
  assert.ok(logged.includes('wx:fail_blocked')); assert.match(NET.summary(st), /네트워크 오류\(차단 추정\)/);
  assert.equal(NET.classify(new SyntaxError('x')), 'blocked'); assert.equal(NET.classify(Object.assign(new Error('HTTP 403 x'), {})), 'blocked'); assert.equal(NET.classify(new Error('HTTP 500 x')), 'http');
});

await t('차단 안내 페이지(200 + HTML)도 차단 추정', async () => {
  reset(); const st = store();
  await run({ storage: st, fetch: async () => res('__html__') });
  assert.ok(logged.includes('wx:fail_blocked'));
});

await t('보관 값: 30분 지나면 새로 받고, 실패하면 6시간까지 보관 값 + 시각 정보', async () => {
  reset(); const st = store();
  await run({ storage: st, fetch: async u => res(isAir(u) ? airJson() : omJson(7)) });   // 07:30 저장
  const later = new Date('2026-12-08T11:00:00+09:00');                                    // 3시간 30분 뒤
  const b = await run({ storage: st, now: later, fetch: async () => { throw new TypeError('Failed to fetch'); } });
  assert.equal(b.stale, true); assert.equal(b.isSample, false); assert.equal(b.current.temp, 6 + 1);
  assert.equal(new Date(b.savedAt).toISOString(), NOW.toISOString());
  assert.ok(logged.includes('wx:stale_used'));
});

await t('보관 값 6시간 넘으면 쓰지 않고 예시(마지막 수단)', async () => {
  reset(); const st = store();
  await run({ storage: st, fetch: async u => res(isAir(u) ? airJson() : omJson(7)) });
  const later = new Date('2026-12-08T13:31:00+09:00');   // 6시간 1분 뒤
  const b = await run({ storage: st, now: later, fetch: async () => { throw new TypeError('Failed to fetch'); } });
  assert.equal(b.isSample, true); assert.equal(b.source, 'mock');
  const ok6 = await run({ storage: st, now: new Date('2026-12-08T13:29:00+09:00'), fetch: async () => { throw new TypeError('x'); } });
  assert.equal(ok6.stale, true);
});

await t('고장 신고: 한 번 못 받은 것은 안 하고, 1분 뒤에도 못 받으면 신고', async () => {
  reset(); const sent = []; globalThis.JMSchool = { failSoft: (...a) => sent.push(a) };
  const at = m => new Date(+NOW + m * 60000), no = async () => { throw new TypeError('x'); };
  const go = (m, f) => run({ now: at(m), storage: null, fetch: f });
  const yes = async u => res(isAir(u) ? airJson() : omJson());
  await go(300, no); assert.equal(sent.length, 0);                          // 처음
  await go(300.1, no); assert.equal(sent.length, 0);                        // 같은 때 다른 화면이 또 불러도
  await go(301, yes); await go(302, no); assert.equal(sent.length, 0);      // 받았으면 처음부터
  await go(303, no); assert.deepEqual(sent, [['weather', 'no-data', ['weather', 'dust']]]);
  sent.length = 0; await go(400, no); assert.equal(sent.length, 0);         // 잠들었다 깨면 처음부터
  delete globalThis.JMSchool;
});

await t('먼지만 실패: 날씨는 새로, 먼지는 3시간 안 보관 값(없으면 정보 없음)', async () => {
  reset(); const st = store();
  const b0 = await run({ storage: st, fetch: async () => { throw new TypeError('x'); } });   // 보관 없음 → 예시
  assert.equal(b0.isSample, true);
  const st2 = store();
  const b1 = await run({ storage: st2, fetch: async u => { if (isAir(u)) throw new TypeError('x'); return res(omJson()); } });
  assert.equal(b1.isSample, false); assert.equal(b1.current.temp, 6); assert.equal(b1.dust.word, '정보 없음');
  await run({ storage: st2, now: new Date('2026-12-08T08:30:00+09:00'), fetch: async u => res(isAir(u) ? airJson() : omJson()) });
  const b2 = await run({ storage: st2, now: new Date('2026-12-08T09:30:00+09:00'), fetch: async u => { if (isAir(u)) throw new TypeError('x'); return res(omJson()); } });
  assert.equal(b2.dustStale, true); assert.equal(b2.dust.pm10, 30);
  const b3 = await run({ storage: st2, now: new Date('2026-12-08T12:00:00+09:00'), fetch: async u => { if (isAir(u)) throw new TypeError('x'); return res(omJson()); } });   // 먼지 받은 지 3.5시간
  assert.equal(b3.dust.word, '정보 없음');
});

await t('날씨만 실패: 새로 받은 먼지는 보관 날씨와 함께 쓰고 날씨 보관 시각은 그대로', async () => {
  reset(); const st = store();
  await run({ storage: st, fetch: async u => res(isAir(u) ? airJson() : omJson(7)) });
  const later = new Date('2026-12-08T09:00:00+09:00');
  const a2 = airJson(); a2.current.pm10 = 100;
  const b = await run({ storage: st, now: later, fetch: async u => { if (isAir(u)) return res(a2); throw new TypeError('x'); } });
  assert.equal(b.stale, true); assert.equal(b.dust.pm10, 100); assert.equal(new Date(b.savedAt).toISOString(), NOW.toISOString());
});

await t('프록시 경로: 직접이 막히면 구글 주소로, 주소가 비어 있으면 시도 안 함', async () => {
  reset(); const st = store(), calls = [];
  const PX = 'https://script.google.com/macros/s/AKfycTEST/exec';
  const f = async u => { calls.push(u); if (isProxy(u)) return res(u.includes('kind=air') ? airJson() : omJson(9)); throw new TypeError('Failed to fetch'); };
  const b = await run({ storage: st, fetch: f, config: Object.assign({}, CFG, { weatherProxyUrl: PX }) });
  assert.equal(b.isSample, false); assert.equal(b.current.temp, 9); assert.equal(sleeps.length, 0);
  assert.ok(calls.some(u => u.startsWith(PX + '?action=weatherGet&kind=forecast&lat=') && u.includes('&lon='))); assert.ok(calls.some(u => u.includes('kind=air')));
  assert.ok(logged.includes('wx:ok_proxy')); assert.match(NET.summary(st), /서버 경유/);
  // 다음에는 프록시를 먼저(직접 안 부름)
  calls.length = 0;
  await run({ storage: st, force: true, now: new Date('2026-12-08T07:40:00+09:00'), fetch: f, config: Object.assign({}, CFG, { weatherProxyUrl: PX }) });
  assert.ok(isProxy(calls[0]), '프록시 먼저');
  // 비어 있으면 안 씀
  reset(); const calls2 = [];
  await run({ fetch: async u => { calls2.push(u); throw new TypeError('x'); } });
  assert.ok(!calls2.some(isProxy));
});

await t('프록시가 오류 JSON 을 주면 실패로 보고 예시까지 내려감', async () => {
  reset();
  const b = await run({ fetch: async u => (isProxy(u) ? res({ ok: false, error: true, message: 'upstream' }) : (() => { throw new TypeError('x'); })()), config: Object.assign({}, CFG, { weatherProxyUrl: 'https://script.google.com/macros/s/X/exec' }) });
  assert.equal(b.isSample, true);
});

await t('개인정보 없음: 점검 기록·사용 기록에 이름·주소 없음', async () => {
  reset(); const st = store();
  await run({ storage: st, fetch: async () => { throw new TypeError('Failed to fetch'); } });
  const raw = st.m.get('jm-weather.wxcheck.v1'); assert.ok(raw && !/(http|@|학교|name)/i.test(raw), raw);
  assert.ok(logged.every(x => /^wx:[a-z0-9_]+$/.test(x)));
});

await t('같은 이유는 30분에 한 번만 사용 기록', async () => {
  reset(); NET.usage('fail_other'); NET.usage('fail_other'); assert.equal(logged.filter(x => x === 'wx:fail_other').length, 1);
});

console.log(pass + ' 통과' + (process.exitCode ? ' (실패 있음)' : ''));
