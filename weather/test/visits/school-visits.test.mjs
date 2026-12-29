// 학교별 방문 횟수 세기 시험: node --test weather/test/visits/school-visits.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), V = require('../../js/school-visits.js');
const src = fs.readFileSync(new URL('../../js/school-visits.js', import.meta.url), 'utf8'), T = Date.parse('2026-12-29T09:10:00+09:00');
const URL_OK = 'https://script.google.com/macros/s/AAA_b-1/exec';

test('열 때마다 +1: 30분 안에 다시 열어도 세고, 같은 탭 새로고침은 안 세요', () => {
  const st = {}; assert.equal(V.hit(st, T, null), true); assert.equal(V.hit(st, T + 60000, null), true); assert.equal(V.hit(st, T + 120000, '20261229'), false);
  assert.equal(st.days['20261229'].h[9], 2); assert.equal(V.hit(st, T + 86400000, '20261229'), true, '켜 둔 채 날이 바뀌면 1번');
  V.hit(st, T + 20 * 86400000, null); assert.deepEqual(Object.keys(st.days), ['20270118'], '오래된 날은 지워요');
});
test('하루 합계에는 숫자와 정해진 이름만 들어가요', () => {
  const o = { h: Array(24).fill(0) }; o.h[9] = 3;
  const d = V.day('20261229', o, { s: [0, 90, 60], c: { 'btn:btn_meal': 2, 'popup:tray': 1, 'popup:비밀': 5, 'activity:calendar_done': 2 } }, '');
  assert.deepEqual([d.m, d.f, d.a, 'c' in d], [3, { meal: 3 }, 2, false]);
  assert.equal(V.pending({ sent: { 20261229: JSON.stringify(d) } }, [d]).length, 0);
});
test('정문·연습용·점검 주소·통합 관리에서 연 화면은 안 세요', () => {
  const e = (o, q = '') => V.skipWhy({ id: 'baebong', school: 'baebong', url: URL_OK, query: new URLSearchParams(q), ...o });
  assert.equal(e({}), ''); assert.equal(e({ isDefault: true }), 'jeongmun'); assert.equal(e({ practice: true }), 'noserver'); assert.equal(e({ url: 'mock' }), 'noserver');
  assert.equal(e({ quiet: true }), 'test'); assert.equal(e({}, 'time=09:00'), 'test'); assert.equal(e({ tour: true }), 'test'); assert.equal(e({ off: true }), 'off');
});
test('옛 서버면 하루 쉬고, 막히면 다시 보내요', () => {
  assert.equal(V.verdict({ ok: false, error: 'action' }), 'rest'); assert.equal(V.verdict({ ok: true, items: [] }), 'rest'); assert.equal(V.verdict({ ok: true, skip: 'school', okDays: [] }), 'rest');
  assert.equal(V.verdict({ ok: true, okDays: ['20261229'] }), 'ok'); assert.equal(V.verdict({ ok: true, limited: true, okDays: [] }), 'retry'); assert.equal(V.verdict(undefined), 'retry');
});
// 가짜 브라우저로 진짜 파일을 돌려요
function run({ school = {}, fetchImpl, ls = {}, level = 'els' }) {
  const calls = [], scripts = [], timers = [], store = (o) => ({ getItem: (k) => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); } }), ss = {};
  const P = { msgboxSchool: 'baebong', level, practice: false, noVisit: false, ...school };
  const w = { WEATHER_CONFIG: { suggestBox: { msgApiUrl: URL_OK } }, JMSchool: { id: 'baebong', isDefault: false, get: (k, d) => (k in P ? P[k] : d), has: () => true }, UsageLog: { data: () => ({ days: {} }), classLabel: () => '초6-1' },
    localStorage: store(ls), sessionStorage: store(ss), location: { search: '' }, navigator: {}, URLSearchParams, JSON, Date, Blob, encodeURIComponent, clearTimeout() {}, setTimeout: (f, ms) => { timers.push([f, ms]); return 1; }, setInterval() {}, addEventListener() {},
    document: { visibilityState: 'visible', addEventListener() {}, head: { appendChild: (s) => scripts.push(s) }, createElement: () => ({ remove() {} }) }, fetch: (u, o) => { calls.push(JSON.parse(o.body)); return fetchImpl(u, o); } };
  w.self = w; vm.runInNewContext(src, w); return { w, calls, scripts, ls };
}
const OK = (u, o) => Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, okDays: JSON.parse(o.body).days.map((d) => d.d) }) });
test('특수학급은 반을 안 보내고, 받은 날은 다시 안 보내요', async () => {
  const r = run({ fetchImpl: OK }); await r.w.JMSchoolVisits.push(); await r.w.JMSchoolVisits.push();
  assert.equal(r.calls.length, 1); assert.equal(r.calls[0].days[0].h.reduce((a, b) => a + b), 1); assert.ok(!('c' in r.calls[0].days[0]));
  const again = run({ fetchImpl: OK, ls: r.ls }); await again.w.JMSchoolVisits.push(); assert.equal(again.calls[0].days[0].h.reduce((a, b) => a + b), 2, '다시 열면 2번');
});
test('특수학교는 반까지 보내요', async () => { const r = run({ fetchImpl: OK, level: 'sps' }); await r.w.JMSchoolVisits.push(); assert.equal(r.calls[0].days[0].c, '초6-1'); });
test('보내기가 막히면 다른 길로 보내고, 그래도 안 되면 남겨 둬요', async () => {
  const r = run({ fetchImpl: () => Promise.reject(new TypeError('blocked')) }), p = r.w.JMSchoolVisits.push(); await new Promise((f) => setTimeout(f, 5));
  assert.equal(r.scripts.length, 1); const u = new URL(r.scripts[0].src), q = JSON.parse(u.searchParams.get('q')); assert.equal(u.searchParams.get('action'), 'msgVisitPush');
  r.w[u.searchParams.get('callback')]({ ok: true, okDays: q.days.map((d) => d.d) }); await p; await r.w.JMSchoolVisits.push(); assert.equal(r.calls.length, 1);
});
test('정문에서는 이 파일을 부르지 않아요', () => {
  const sync = fs.readFileSync(new URL('../../js/class-stats-sync.js', import.meta.url), 'utf8');
  assert.match(sync, /if \(!apiUrl\(\) && global\.JMSchool && !JMSchool\.isDefault && !JMSchool\.invalid\) \{[^\n]*school-visits\.js/);
  assert.ok(!fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8').includes('school-visits.js'));
});
