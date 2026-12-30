// 학교별 방문 횟수 시험: node --test hub/test/visits.test.mjs   (서버 Code.gs · 화면 visits.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { makeHubEnv } = require('./fake-gas.cjs');
const V = require('../js/visits.js')._;
const DEV = 'visitdevice000000001', DEV2 = 'visitdevice000000002', NEW = 'sb101234567';
const kst = (t = Date.now()) => new Date(t + 9 * 3600000).toISOString().slice(0, 10), ymd = (t) => kst(t).replace(/-/g, '');
const H = (o) => Array.from({ length: 24 }, (_, i) => o[i] || 0);
const DAY = (o = {}) => ({ d: ymd(), h: H({ 9: 2, 13: 1 }), m: 40, f: { meal: 3, 'x<b>': 2 }, a: 1, ...o });
const push = (E, o = {}) => E.post({ action: 'msgVisitPush', school: 'baebong', dev: DEV, days: [DAY()], ...o });

test('보내면 그 학교 탭에만 쌓이고, 다시 보내면 덮어써요', () => {
  const E = makeHubEnv(), before = Object.keys(E.sheets);
  assert.deepEqual(push(E), { ok: true, okDays: [ymd()] });
  assert.deepEqual(Object.keys(E.sheets).filter((k) => !before.includes(k)), ['방문_baebong']);
  push(E, { days: [DAY({ h: H({ 9: 2, 13: 3 }) })] }); push(E, { dev: DEV2 });
  const rows = E.sheets['방문_baebong'].d; assert.equal(rows.length, 3); assert.deepEqual([rows[1][3], rows[2][3]], [5, 3]);
  assert.ok(!JSON.stringify(rows).includes(DEV), '기기 표시는 해시로만');
  assert.ok(!JSON.stringify(rows).includes('x<b>'), '모르는 기능 이름은 other');
});
test('정문·목록에 없는 학교·이상한 값은 적지 않아요', () => {
  const E = makeHubEnv(), before = Object.keys(E.sheets).length;
  assert.equal(push(E, { school: 'jeongmun' }).skip, 'school'); assert.equal(push(E, { school: NEW }).skip, 'school');
  assert.equal(push(E, { school: '../x' }).ok, false); assert.equal(push(E, { dev: 'x' }).error, 'dev');
  for (const d of ['20200101', '20991231', '2026-12-29', '']) assert.deepEqual(push(E, { days: [DAY({ d })] }).okDays, []);
  assert.equal(Object.keys(E.sheets).length, before);
});
test('본문 보내기가 막힌 기기는 주소로도 보내져요', () => {
  const E = makeHubEnv(), r = E.get({ action: 'msgVisitPush', q: JSON.stringify({ school: 'baebong', dev: DEV, days: [DAY()] }) });
  assert.deepEqual(r.okDays, [ymd()]); assert.equal(E.get({ action: 'msgVisitPush', q: '{' }).ok, false);
});
test('많이 보내면 조용히 멈춰요', () => {
  const E = makeHubEnv(); let r; for (let i = 0; i < 21; i++) r = push(E); assert.equal(r.limited, true); assert.deepEqual(r.okDays, []);
});
test('읽기는 관리자 열쇠가 있어야 하고, 학교끼리 섞이지 않아요', () => {
  const E = makeHubEnv(); assert.equal(E.post({ action: 'hubVisits' }).error, 'auth');
  const atk = E.login(); E.post({ action: 'hubSet', atk, school: NEW, set: { memo: 'LAB1 s=x' } });
  push(E); push(E, { dev: DEV2 }); push(E, { school: NEW, days: [DAY({ c: '초6-1' }), DAY({ d: ymd(Date.now() - 86400000), c: '가나다' })] });
  const j = E.post({ action: 'hubVisits', atk, days: 7 }), by = Object.fromEntries(j.schools.map((s) => [s.id, s]));
  assert.deepEqual(Object.keys(by), ['jeongmun', 'baebong', NEW]);
  assert.deepEqual(by.baebong.tot, { v: 6, n: 2, min: 80, act: 2 }); assert.equal(by.baebong.h[9], 4); assert.equal(by.baebong.feat.meal, 6);
  assert.equal(by[NEW].tot.v, 6); assert.deepEqual(by[NEW].cls.map((c) => [c.c, c.v]), [['초6-1', 3]]); assert.equal(by[NEW].daily.length, 2);
  assert.equal(by.baebong.wd.reduce((a, b) => a + b), 6); assert.equal(E.post({ action: 'hubVisits', atk, days: 1 }).schools[2].tot.v, 3);
});
test('정문 숫자는 예전 탭을 읽기만 해요', () => {
  const E = makeHubEnv(), atk = E.login(), ss = E.ctx.SpreadsheetApp.getActiveSpreadsheet(), t = kst();
  const a = ss.insertSheet('방문합계'); [['날짜', '입장 수'], ['전체', 90], ['세기 시작', '2026-12-02'], ['', ''], [t, 12]].forEach((r) => a.appendRow(r));
  const b = ss.insertSheet('반통계'); [['날짜', '반', '기기', '사용분', '시간대분', '기능', '활동', '단계', '내려받기', '방문'], [t, '초6-1', 'd1', 30, H({ 10: 30 }).join(','), '{"meal":2}', 1, 0, 0, 4], [t, '초6-15', 'd2', 0, '', '{}', 0, 0, 0, 1]].forEach((r) => b.appendRow(r));
  const snap = JSON.stringify([E.sheets['방문합계'].d, E.sheets['반통계'].d]), s = E.post({ action: 'hubVisits', atk, days: 7 }).schools[0];
  assert.deepEqual([s.old, s.tot.v, s.cls.length, s.cls[0].v, s.hm[10], s.h[10]], [true, 12, 1, 4, 30, 0]);
  assert.equal(JSON.stringify([E.sheets['방문합계'].d, E.sheets['반통계'].d]), snap);
});
test('하루만 골라 읽기: 그날 것만, 오늘보다 뒤는 안 돼요', () => {
  const E = makeHubEnv(), atk = E.login(), D1 = 86400000, y = kst(Date.now() - D1), old = kst(Date.now() - 200 * D1);
  push(E, { days: [DAY(), DAY({ d: ymd(Date.now() - D1), h: H({ 10: 5 }) })] });
  const ss = E.ctx.SpreadsheetApp.getActiveSpreadsheet(), a = ss.insertSheet('방문합계');
  [['날짜', '입장 수'], ['전체', 90], ['세기 시작', old], ['', ''], [old, 4], ...Array.from({ length: 70 }, (_, i) => [kst(Date.now() - (71 - i) * D1), 1]), [y, 9], [kst(), 12]].forEach((r) => a.appendRow(r));
  const c = ss.insertSheet('반통계'); [['날짜', '반', '기기', '사용분', '시간대분', '기능', '활동', '단계', '내려받기', '방문'], [old, '초1-1', 'd9', 7, '', '{}', 0, 0, 0, 1], [y, '초6-1', 'd1', 30, '', '{"meal":2}', 1, 0, 0, 4], [kst(), '초6-1', 'd1', 50, '', '{"meal":1}', 2, 0, 0, 2]].forEach((r) => c.appendRow(r));
  const j = E.post({ action: 'hubVisits', atk, date: y }); assert.deepEqual([j.date, j.from, j.today, j.days], [y, y, kst(), 1]);
  assert.deepEqual([j.schools[0].tot.v, j.schools[0].cls[0].min, j.schools[1].tot.v, j.schools[1].h[10], j.schools[1].h[9]], [9, 30, 5, 5, 0]);
  const s = E.post({ action: 'msgAdminStats', atk, date: y }); assert.deepEqual([s.date, s.visits.sum, s.visits.today, s.tot.min, s.feat.meal, s.cls.length, s.first], [y, 9, 12, 30, 2, 1, old]);
  const o = E.post({ action: 'msgAdminStats', atk, date: old }); assert.deepEqual([o.visits.sum, o.cls[0].c], [4, '초1-1'], '60일보다 오래된 날도 나와요');
  assert.equal(E.post({ action: 'hubVisits', atk, days: 1 }).date, undefined);
  for (const d of [kst(Date.now() + D1), '2026-13-01', 'x']) for (const action of ['hubVisits', 'msgAdminStats']) assert.equal(E.post({ action, atk, date: d }).error, 'date');
});
test('화면: 하루 고르기 줄', () => {
  assert.deepEqual([V.asDays('2026-12-30', '2026-12-30'), V.asDays('2026-12-31', '2026-12-30'), V.asDays('', '2026-12-30'), V.asDays('2026-12-24', '2026-12-30')], [1, 0, 0, '2026-12-24']);
  const b = V.dayBar('2026-12-02', '2026-12-02', 'data-vact', 'visits', '2026-12-30'); assert.ok(b.includes('12월 2일 (수)') && /data-v="2026-12-01"[^>]*disabled/.test(b) && /data-v="2026-12-03"[^>]*>/.test(b) && !/data-v="2026-12-03"[^>]*disabled/.test(b));
  assert.ok(V.dayBar(7, '', 'data-vact', 'visits', '2026-12-30').includes('하루 골라 보기</span>'));
});
test('화면: 모든 학교와 한 학교', () => {
  const D = { esc: (s) => String(s).replace(/</g, '&lt;'), name: (id) => ({ jeongmun: '정문', baebong: '배봉초' })[id] || id, known: (id) => id !== 'gone' };
  const mk = (id, v, o) => ({ id, since: '2026-12-29', last: 1, tot: { v, n: 2, min: 70, act: 1 }, daily: [{ d: '2026-12-29', v, n: 2 }], h: H({ 9: v }), hm: H({}), wd: [0, 0, v, 0, 0, 0, 0], cls: [], feat: { meal: 3, bar: 9 }, ...o });
  V.set(7, { from: '2026-12-23', today: '2026-12-29', schools: [mk('jeongmun', 5, { old: true, cls: [{ c: '초2-10', v: 1, min: 1, n: 1 }, { c: '초3-11', v: 2, min: 1, n: 1 }, { c: '초6-1', v: 2, min: 1, n: 1 }] }), mk('baebong', 7), mk('gone', 99)] }, D);
  const all = V.overview(); assert.ok(all.indexOf('배봉초') < all.indexOf('>정문<') && !all.includes('gone') && all.includes('#/visits/baebong'));
  const one = V.detail('baebong'); assert.ok(one.includes('7번') || one.includes('<b>7</b>')); assert.ok(one.includes('9시가 가장 많아요') && one.includes('급식') && !one.includes('반별<') && !one.includes('30분 안에'));
  const jm = V.detail('jeongmun'); assert.ok(jm.includes('교과 선생님') && jm.includes('30분 안에')); assert.equal(V.fill([], '2026-12-23', '2026-12-29').length, 7); assert.equal(V.mins(125), '2시간 5분');
});
