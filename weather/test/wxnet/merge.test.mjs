// 날씨 예보를 한 번만 받아 나눠 쓰기(js/wx-net.js NET.shared): node --test weather/test/wxnet/merge.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openMeteoUrl } from '../../js/api/weather-data.js';
const NET = globalThis.JMWxNet, S = NET.shared;

// 실제 코드에서 뽑은 두 주소: 시간 띠·날씨 창(board)과 알약·배경(env)
const src = readFileSync(new URL('../../js/env-engine.js', import.meta.url), 'utf8');
const list = name => [...new RegExp('var ' + name + ' = \\[([^\\]]+)\\]').exec(src)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).join(',');
const tail = /'(&timezone=Asia%2FSeoul&past_days=1&forecast_days=3&wind_speed_unit=ms)'/.exec(src)[1];
const BOARD = openMeteoUrl({ lat: 37.5, lon: 127 });
const ENV = 'https://api.open-meteo.com/v1/forecast?latitude=37.5&longitude=127&hourly=' + list('HOURLY') + '&current=' + list('CURRENT') + tail;

// 흉내 서버: 항목·시각마다 다른 값(칸이 하나만 밀려도 들켜요)
const h = s => { let x = 7; for (const c of s) x = (x * 31 + c.charCodeAt(0)) % 99991; return x / 10; };
function api(url) {
  const q = new URL(url).searchParams, past = +(q.get('past_days') || 0), n = +(q.get('forecast_days') || 7);
  const days = Array.from({ length: past + n }, (_, i) => new Date(Date.UTC(2026, 11, 24 - past + i)).toISOString().slice(0, 10));
  const hours = days.flatMap(d => Array.from({ length: 24 }, (_, i) => d + 'T' + String(i).padStart(2, '0') + ':00'));
  const out = { latitude: 37.5, longitude: 127, utc_offset_seconds: 32400, timezone: 'Asia/Seoul' };
  const put = (name, base, f) => { const ks = q.get(name); if (!ks) return; out[name] = { ...base }; out[name + '_units'] = Object.fromEntries(Object.keys(base).map(k => [k, 'iso'])); ks.split(',').forEach(k => { out[name][k] = f(k); out[name + '_units'][k] = 'u-' + k; }); };
  put('hourly', { time: hours }, k => hours.map(t => h(k + t)));
  put('daily', { time: days }, k => days.map(t => h('D' + k + t)));
  put('current', { time: '2026-12-24T07:30', interval: 900 }, k => h('C' + k));
  return out;
}
const ok = body => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => body });
const mk = () => { const calls = []; return { calls, fetch: async u => { calls.push(u); return ok(api(u)); } }; };
const get = (url, kind, m, o) => NET.getJSON(url, { fetch: m.fetch, kind, lat: 37.5, lon: 127, sleep: async () => {}, ...o });

test('같은 때 부르면 한 번만 받고, 두 쪽 모두 따로 받은 것과 글자 하나까지 같아요', async () => {
  S.reset(); const m = mk();
  const [b, e] = await Promise.all([get(BOARD, 'forecast', m), get(ENV, 'env', m)]);
  assert.equal(m.calls.length, 1);
  assert.deepEqual(b, api(BOARD)); assert.deepEqual(e, api(ENV));
  assert.equal(b.hourly.time.length, 168); assert.equal(e.hourly.time.length, 96);
});
test('같은 쪽이 다시 부르면 늘 새로 받아요', async () => {
  S.reset(); const m = mk();
  await get(ENV, 'env', m); await get(BOARD, 'forecast', m); assert.equal(m.calls.length, 1);
  await get(ENV, 'env', m); assert.equal(m.calls.length, 2);
  await get(BOARD, 'forecast', m); assert.equal(m.calls.length, 2);
});
test('다른 쪽이 받은 지 7분이 넘었으면 새로 받아요', async t => {
  S.reset(); const m = mk(); t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 24) });
  await get(ENV, 'env', m); t.mock.timers.tick(6 * 60000); await get(BOARD, 'forecast', m); assert.equal(m.calls.length, 1);
  t.mock.timers.tick(2 * 60000); await get(ENV, 'env', m); t.mock.timers.tick(8 * 60000); await get(BOARD, 'forecast', m); assert.equal(m.calls.length, 3);
});
test('학교 위치가 다르면 섞지 않아요', async () => {
  S.reset(); const m = mk();
  await Promise.all([get(BOARD, 'forecast', m), get(ENV.replace('latitude=37.5', 'latitude=37.6'), 'env', m)]);
  assert.equal(m.calls.length, 2); assert.ok(m.calls.some(u => u.includes('latitude=37.6')));
});
test('실패는 나눠 갖지 않고, 다시 시도하면 새로 받아요', async () => {
  S.reset(); const m = mk(); let n = 0;
  const f = async u => { m.calls.push(u); if (++n === 1) throw new TypeError('Failed to fetch'); return ok(api(u)); };
  const [b, e] = await Promise.all([get(BOARD, 'forecast', { fetch: f }), get(ENV, 'env', { fetch: f })]);
  assert.equal(m.calls.length, 2); assert.deepEqual(b, api(BOARD)); assert.deepEqual(e, api(ENV));
});
test('합친 부탁이 안 통하면(400·모양 다름) 예전 주소로 받아요', async () => {
  for (const bad of [{ ok: false, status: 400, headers: { get: () => null }, json: async () => ({}) }, ok({ hourly: { time: ['x'] } })]) {
    S.reset(); const calls = [];
    const b = await get(BOARD, 'forecast', { fetch: async u => { calls.push(u); return u === BOARD ? ok(api(u)) : bad; } });
    assert.deepEqual(b, api(BOARD)); assert.equal(calls.length, 2);
  }
});
test('모르는 항목·모델을 부탁하면 합치지 않아요', () => {
  assert.equal(S.plan(BOARD + '&models=kma_seamless'), null);
  assert.equal(S.plan(BOARD.replace('&current=', ',soil_temperature_0cm&current=')), null);
  assert.equal(S.plan('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=1'), null);
  assert.ok(S.plan(BOARD) && S.plan(ENV)); assert.equal(S.plan(BOARD).url, S.plan(ENV).url);
});
