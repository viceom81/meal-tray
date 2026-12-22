// 첫 화면용 보관 날씨(peekCachedBoard) 시험: node weather/test/quickboot/quickboot.test.mjs
//  보관 값 = 12/8 15:30 에 받은 것: 그때의 지금 15°, 시간별 예보 12/8 은 12° · 12/9 는 7°, 최고 12/8 20° · 12/9 9°
import assert from 'node:assert/strict';
import { getBoardData, peekCachedBoard, toLegacyBoard } from '../../js/api/weather-data.js';
let pass = 0; const t = async (name, fn) => { try { await fn(); pass++; console.log('ok  ' + name); } catch (e) { console.error('FAIL ' + name + '\n', e); process.exitCode = 1; } };
const pad = n => String(n).padStart(2, '0');
const DAYS = ['2026-12-08', '2026-12-09', '2026-12-10'];
function omJson() {
  const time = []; for (const d of DAYS) for (let h = 0; h < 24; h++) time.push(`${d}T${pad(h)}:00`);
  const f = v => time.map(() => v), temp = time.map(x => (x.startsWith('2026-12-08') ? 12 : 7));
  return { hourly: { time, temperature_2m: temp, apparent_temperature: temp, relative_humidity_2m: f(50), precipitation_probability: f(10), precipitation: f(0), weather_code: f(3), cloud_cover: f(80), wind_speed_10m: f(2), snowfall: f(0) },
    current: { time: '2026-12-08T15:30', temperature_2m: 15, apparent_temperature: 15, relative_humidity_2m: 50, weather_code: 3, cloud_cover: 80, wind_speed_10m: 2, precipitation: 0, snowfall: 0 },
    daily: { time: DAYS, temperature_2m_max: [20, 9, 8], temperature_2m_min: [12, 3, 2] } };
}
const airJson = () => { const time = []; for (const d of DAYS.slice(0, 2)) for (let h = 0; h < 24; h++) time.push(`${d}T${pad(h)}:00`); return { hourly: { time, pm10: time.map(x => (x.startsWith('2026-12-08') ? 90 : 30)), pm2_5: time.map(() => 12) }, current: { time: '2026-12-08T15:30', pm10: 90, pm2_5: 12 } }; };
const store = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };
const res = body => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => body });
const CFG = { cacheKey: 'qbt', mockWhenOffline: true };
const T0 = new Date('2026-12-08T15:30:00+09:00');
const at = h => new Date(T0.getTime() + h * 3600000);
const sleep = () => Promise.resolve();
async function seeded() {
  const st = store();
  const b = await getBoardData({ now: T0, storage: st, config: CFG, sleep, fetch: async u => res(u.includes('air-quality') ? airJson() : omJson()) });
  assert.equal(b.current.temp, 15); assert.equal(b.stale, false);
  return st;
}
const peek = (st, h, cfg) => peekCachedBoard({ now: at(h), storage: st, config: Object.assign({}, CFG, cfg || {}) });
const failing = async () => { throw new TypeError('Failed to fetch'); };

await t('보관 값이 없으면 null(네트워크를 부르지 않아요)', async () => { assert.equal(peek(store(), 0), null); });

await t('10분 전 보관 값: 그대로(딱지 없음 = stale:false), 그때의 지금 15°', async () => {
  const b = peek(await seeded(), 10 / 60);
  assert.equal(b.stale, false); assert.equal(b.quick, true); assert.equal(b.fromCache, true); assert.equal(b.current.temp, 15);
});

await t('40분 전: stale:true(「저장된 날씨」 딱지) · 45분 안이라 그때의 지금 15° 를 아직 써요', async () => {
  const b = peek(await seeded(), 40 / 60);
  assert.equal(b.stale, true); assert.equal(b.current.temp, 15);
});

await t('5시간 전: 그때의 지금(15°)이 아니라 지금 시각 칸의 예보(12°), stale·quick, 받은 때(savedAt)는 그대로', async () => {
  const b = peek(await seeded(), 5);
  assert.equal(b.stale, true); assert.equal(b.quick, true); assert.equal(b.isSample, false);
  assert.equal(b.current.temp, 12); assert.equal(b.hourly[0].temp, 12);
  assert.equal(new Date(b.savedAt).getTime(), T0.getTime());
  const L = toLegacyBoard(b, CFG); assert.equal(L.stale, true); assert.equal(L.quick, true); assert.equal(L.source, 'live'); assert.equal(L.today[0].temp, 12);
});

await t('어제 받은 값(17시간 뒤 = 다음 날 아침 8:30): 오늘 예보 7° · 오늘 최고 9°·최저 3°(어제 20°·12° 아님) · 내일은 12/10', async () => {
  const b = peek(await seeded(), 17);
  assert.equal(b.current.temp, 7); assert.equal(b.current.tempMax, 9); assert.equal(b.current.tempMin, 3);
  assert.equal(b.tomorrow.date, '2026-12-10'); assert.equal(b.tomorrow.tempMax, 8);
  assert.equal(b.dust.pm10, 30);   // 먼지도 어제의 「지금」(90)이 아니라 지금 시각 칸(30)
  assert.equal(b.stale, true);
});

await t('24시간을 넘으면 쓰지 않아요(null) · quickMaxHours 로 줄일 수 있어요', async () => {
  const st = await seeded();
  assert.equal(peek(st, 24.5), null);
  assert.ok(peek(st, 10)); assert.equal(peek(st, 10, { quickMaxHours: 6 }), null);
});

await t('기기 시계가 뒤로 갔으면(보관 값이 미래) 쓰지 않아요', async () => { assert.equal(peek(await seeded(), -2), null); });

await t('자료에 오늘 날짜가 없으면 null(지어내지 않아요)', async () => {
  const st = await seeded(); const k = [...st.m.keys()].find(x => x.startsWith('qbt')); const c = JSON.parse(st.getItem(k));
  c.weather.hourly = c.weather.hourly.filter(h => h.time.startsWith('2026-12-08')); st.setItem(k, JSON.stringify(c));
  assert.equal(peek(st, 17), null);
});

await t('옛 판 보관 값(v 가 다름)·좌표를 모르는 학교는 null', async () => {
  const st = await seeded(); const k = [...st.m.keys()].find(x => x.startsWith('qbt')); const c = JSON.parse(st.getItem(k));
  assert.equal(peekCachedBoard({ now: at(1), storage: st, config: Object.assign({}, CFG, { lat: null, lon: null }) }), null);
  c.v = 1; st.setItem(k, JSON.stringify(c)); assert.equal(peek(st, 1), null);
});

await t('새로 못 받았을 때의 보관 날씨(6시간 안)도 같은 규칙: 5시간 뒤엔 12°, 7시간 뒤엔 예시', async () => {
  const st = await seeded();
  const b = await getBoardData({ now: at(5), storage: st, config: CFG, sleep, fetch: failing });
  assert.equal(b.stale, true); assert.equal(b.isSample, false); assert.equal(b.current.temp, 12);
  const b2 = await getBoardData({ now: at(7), storage: st, config: CFG, sleep, fetch: failing });
  assert.equal(b2.isSample, true);
});

await t('peek 는 보관 값을 바꾸지 않아요', async () => {
  const st = await seeded(); const k = [...st.m.keys()].find(x => x.startsWith('qbt')); const before = st.getItem(k);
  peek(st, 5); peek(st, 17); assert.equal(st.getItem(k), before);
});
console.log(pass + ' passed');
