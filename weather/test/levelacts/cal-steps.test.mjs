// 정문 달력 활동 8단계 점검: node weather/test/levelacts/cal-steps.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
const L = require('../../js/cal-steps-logic.js'), Q = require('../../js/cal-level-logic.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const rng = (seed) => () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };

// 단계 표: 8단계 = 네 묶음 × 2, 저장 칸은 3수준과 같은 calact
eq(L.STEPS.map((s) => s.n), [1, 2, 3, 4, 5, 6, 7, 8]); eq(L.GROUPS.flatMap((g) => g.steps), [1, 2, 3, 4, 5, 6, 7, 8]); eq(L.KIT_ID, Q.KIT_ID);
eq(L.groupOf(6).name, '풀잎'); eq(L.groupOf(9), null);

// 옛 수준 이어받기: 쉬움 3 · 보통 4 · 어려움 7, 한 번만
eq([1, 2, 3].map((l) => L.migrate({ level: l }).level), [3, 4, 7]); eq(L.migrate({}).level, 0); eq(L.migrate(null).level, 0);
const once = L.migrate({ level: 3, hint: 'min', days: { '2026-12-01': { n: 1, ind: 1 } } });
eq(once, { level: 7, hint: 'min', steps: 8 }); eq(L.migrate(once), once, '두 번 옮기지 않아요'); eq(L.migrate({ level: 2, steps: 8 }).level, 2, '새 2단계는 그대로');
// 묶음 단추: 하던 단계가 그 묶음이면 이어서, 아니면 첫 단계
eq([L.stepForGroup(2, 4), L.stepForGroup(2, 7), L.stepForGroup(1, 0), L.stepForGroup(5, 1)], [4, 3, 1, 0]);

// 보기: 늘 정답 하나 포함, 겹치지 않아요
for (let i = 1; i < 30; i++) for (const c of [1, 2, 3]) {
  const o = L.choose(L.dayPool(new Date(2026, 11, (i % 31) + 1)).map((id) => ({ id })), (i % 31) + 1, c, rng(i));
  ok(o.length === c && new Set(o.map((x) => x.id)).size === c && o.some((x) => x.id === (i % 31) + 1), '보기 ' + c + '장');
}
eq(L.dayPool(new Date(2027, 1, 28)), [24, 25, 26, 27, 28], '달 끝을 넘지 않아요');

// 일주일 기차 · 한 달 달력(연말, 윤년 2월)
eq(L.weekDays(new Date(2026, 11, 31)).map((d) => d.getDate()), [27, 28, 29, 30, 31, 1, 2]);
for (let i = 1; i < 20; i++) { const m = L.missing(3, rng(i)); ok(m.length === 3 && m.every((x, k) => x >= 1 && x <= 5 && (!k || x > m[k - 1])), '빠진 칸은 월~금, 앞에서부터'); }
eq(L.monthInfo(new Date(2028, 1, 10)), { year: 2028, month: 2, first: 2, last: 29 });
{ const mi = L.monthInfo(new Date(2026, 11, 24)); eq([L.rowOf(mi, 1), L.rowOf(mi, 5), L.rowOf(mi, 6), L.rowOf(mi, 31)], [0, 0, 1, 4]); }
for (let i = 1; i < 60; i++) { const t = L.monthTarget(new Date(2026, 11, 24), rng(i)); ok(t >= 1 && t <= 31 && t !== 24, '찾을 날은 이번 달, 오늘은 빼요'); }

// 며칠 남았을까: 2~7밤 뒤의 진짜 일정, 없으면 토요일·월요일
const E = (name, type, start, off) => ({ name, type, start, end: start, off: !!off });
const info = { events: [E('성탄절', 'christmas', '20261225', true), E('체험학습', 'fieldtrip', '20261229'), E('방학식', 'ceremony', '20261231'), E('겨울방학', 'vacation', '20270104', true), E('생일', 'birthday', '20261228')], off: { 20261225: '성탄절', 20270101: '신정' } };
const T = new Date(2026, 11, 24), g = [0, 1, 2].map((r) => L.countTarget(info, T, r));
eq(g.map((x) => [x.name, x.k]), [['체험학습', 5], ['방학식', 7], ['체험학습', 5]]); ok(g.every((x) => x.real));
for (let d = 20; d <= 26; d++) { const t = new Date(2026, 11, d), c = L.countTarget(null, t, 0); ok(!c.real && c.k >= 2 && c.k <= 6 && Q.ymd(Q.addDays(t, c.k)) === c.date && Q.DAYS[Q.parse(c.date).getDay()] + '요일' === c.name, '일정 없음 ' + d); }
eq(L.countPool(2), [1, 2, 3, 4], '0일 뒤는 보기에 없어요');

// 내 계획: 다음 주 월~금, 쉬는 날 표시. 거의 다 쉬는 주는 모두 열어요
eq(L.planWeek(info, T).map((d) => [d.date.getDate(), d.off]), [[28, ''], [29, ''], [30, ''], [31, ''], [1, '신정']]); eq(L.planWeek(null, new Date(2026, 11, 27))[0].date.getDate(), 28, '일요일이면 내일부터');
ok(L.planWeek({ off: { 20261228: '방학', 20261229: '방학', 20261230: '방학', 20261231: '방학' } }, T).every((d) => !d.off));

// 정문에서만 켜져요: 다른 학교 · 학교 정보 없음은 3수준 그대로
const code = readFileSync(new URL('../../js/cal-steps.js', import.meta.url), 'utf8');
const on = (school) => { const w = { JMCalLevelLogic: Q, JMCalStepsLogic: L, JMLevelKit: {}, JMSchool: school }; vm.runInNewContext(code, { window: w }); return w.JMCalSteps.enabled(); };
eq([on({ id: 'jeongmun', isDefault: true }), on({ id: 'baebong', isDefault: false }), on(undefined)], [true, false, false]);
console.log('cal-steps OK ' + n);
