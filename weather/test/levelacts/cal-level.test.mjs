// 달력 활동 공통 수준 틀 점검: node weather/test/levelacts/cal-level.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
const K = require('../../js/level-kit.js').logic, C = require('../../js/cal-level-logic.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const rng = (seed) => () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
const today = new Date(2026, 11, 5);   // 2026-12-05 토요일
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];

eq(C.LEVELS.map((l) => l.n), [1, 2, 3]); eq(C.KIT_ID, 'calact'); eq(K.storageKey(C.KIT_ID), 'jm.level.calact');
const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
const st0 = mem(); K.saveRec('calact', { level: 3 }, st0); eq(K.loadRec('calact', st0).level, 3); eq(K.loadRec('ttact', st0), {}, '시간표 활동 키와 안 겹쳐요');

// 쉬움: 며칠 → 무슨 요일 → 몇 월, 보기 2장, 정답은 오늘
{
  const s = { pos: 0, k: 0 }, seen = [];
  for (let i = 0; i < 9; i++) {
    const q = C.buildQuestion(1, { today, info: null }, s, rng(i + 3)); seen.push(q.kind);
    ok(q.options.length === 2 && new Set(q.options.map((o) => o.id)).size === 2, '쉬움 보기 2장');
    ok(q.options.filter((o) => C.judge(q, o.id)).length === 1, '정답 하나');
    const a = q.options.find((o) => C.judge(q, o.id));
    if (q.kind === 'date') { ok(a.num === 5 && a.label === '5일' && q.prompt === '오늘은 며칠일까요?', '며칠 정답'); ok(q.options.every((o) => o.num >= 1 && o.num <= 31), '날짜 범위'); }
    if (q.kind === 'weekday') ok(a.wd === 6 && a.label === '토요일', '요일 정답');
    if (q.kind === 'month') ok(a.num === 12 && a.label === '12월', '월 정답');
    C.advance(s, 1);
  }
  eq(seen, ['date', 'weekday', 'month', 'date', 'weekday', 'month', 'date', 'weekday', 'month']);
}
// 보통: 어제 → 오늘 → 내일 3칸 순서(보기 3장, 하루씩 다른 날짜)
{
  const s = { pos: 0, k: 0 }, want = [['어제', '12월 4일 금요일', 'y'], ['오늘', '12월 5일 토요일', 't'], ['내일', '12월 6일 일요일', 'm']];
  for (let i = 0; i < 6; i++) {
    const q = C.buildQuestion(2, { today, info: null }, s, rng(i + 9)), w = want[i % 3];
    ok(q.options.length === 3 && q.answer === w[2], '보통 정답 ' + w[0]); ok(q.prompt === { 어제: '어제는', 오늘: '오늘은', 내일: '내일은' }[w[0]] + ' 어느 날일까요?', '질문 ' + q.prompt);
    eq(q.options.find((o) => C.judge(q, o.id)).say, w[1], '날짜·요일 정답'); eq(q.slots.filter((x) => x.done).length, i % 3);
    ok(new Set(q.options.map((o) => o.date)).size === 3, '세 날짜는 서로 달라요');
    C.advance(s, 2);
  }
  // 연말 경계: 12월 31일 → 내일은 1월 1일
  const q = C.buildQuestion(2, { today: new Date(2026, 11, 31), info: null }, { pos: 2, k: 0 }, rng(1)); eq(q.options.find((o) => o.id === 'm').label, '1월 1일');
}
// 어려움: 달력 자료(이번 주 일정·체험학습·공휴일)가 있을 때와 없을 때
const E = (name, type, start, end, off) => ({ name, type, start, end: end || start, off: !!off });
const info = { events: [E('음악회', 'show', '20261207'), E('현장체험학습', 'fieldtrip', '20261215'), E('성탄절', 'holiday', '20261225', '20261225', true), E('겨울방학', 'vacation', '20261226', '20270301', true), E('토요 행사', 'event', '20261205')],
  off: { '20261225': '성탄절', '20261226': '겨울방학', '20261227': '겨울방학' } };
{
  const ev = C.eventsOf(info, today);
  eq(ev.week.map((e) => e.name), ['음악회'], '토요일에는 다음 주 평일 학교 일정(토요 행사 제외)'); eq(ev.trip.map((e) => e.name), ['현장체험학습']); eq(ev.holiday.map((e) => e.name), ['성탄절'], '쉬는 날(방학 제외)');
  eq(C.hardKinds(ev), ['week', 'trip', 'holiday', 'calc', 'calcwd']); eq(C.hardKinds(C.eventsOf(null, today)), ['calc', 'calcwd']);
  const s = { pos: 0, k: 0 }, kinds = [];
  for (let i = 0; i < 10; i++) {
    const q = C.buildQuestion(3, { today, info }, s, rng(i + 21)); kinds.push(q.kind);
    ok(q.options.length === 3 && new Set(q.options.map((o) => o.id)).size === 3, '어려움 보기 3장 ' + q.kind);
    ok(q.options.filter((o) => C.judge(q, o.id)).length === 1, '정답 하나 ' + q.kind);
    const a = q.options.find((o) => C.judge(q, o.id));
    if (q.kind === 'week') { eq(a.label, '월요일', '12/7 은 월요일'); eq(q.prompt, '다음 주 음악회는 무슨 요일일까요?'); ok(q.options.every((o) => o.wd >= 1 && o.wd <= 5), '평일만 보기'); }
    if (q.kind === 'trip') { eq(a.date, '20261215'); eq(a.label, '12월 15일'); eq(a.say, '12월 15일 화요일'); ok(q.options.every((o) => o.date > '20261205'), '지난 날 보기 없음'); }
    if (q.kind === 'holiday') { eq(a.date, '20261225'); eq(q.prompt, '쉬는 날 성탄절은 며칠일까요?'); eq(a.say, '12월 25일 금요일'); }
    if (q.kind === 'calc') { const t = new Date(2026, 11, 5 + q.n); eq(a.date, t.getFullYear() + String(t.getMonth() + 1).padStart(2, '0') + String(t.getDate()).padStart(2, '0'), '날짜 계산 ' + q.n); ok(q.n >= 1 && q.n <= 6); }
    if (q.kind === 'calcwd') { const t = new Date(2026, 11, 5 + q.n); eq(a.wd, t.getDay(), '요일 계산 ' + q.n); eq(a.label, DAYS[t.getDay()] + '요일'); }
    C.advance(s, 3);
  }
  eq(kinds, ['week', 'trip', 'holiday', 'calc', 'calcwd', 'week', 'trip', 'holiday', 'calc', 'calcwd']);
  // 자료가 없으면 날짜 계산만
  const s2 = { pos: 0, k: 0 }; for (let i = 0; i < 6; i++) { const q = C.buildQuestion(3, { today, info: null }, s2, rng(i + 4)); ok(q.kind === 'calc' || q.kind === 'calcwd', '자료 없음 → 계산'); ok(C.judge(q, q.answer)); C.advance(s2, 3); }
  // 월 경계 계산: 12월 30일 + 3일 = 1월 2일
  const q = C.buildQuestion(3, { today: new Date(2026, 11, 30), info: null }, { pos: 0, k: 2 }, rng(3)); eq(q.n, 3); eq(q.options.find((o) => C.judge(q, o.id)).label, '1월 2일');
}
eq(C.weekOf(today).map((d) => d.getDate()), [7, 8, 9, 10, 11], '토요일에는 다음 주 월~금'); eq(C.weekOf(new Date(2026, 11, 3)).map((d) => d.getDate()), [30, 1, 2, 3, 4], '목요일엔 이번 주 월~금'); eq(C.weekWord(today), '다음 주'); eq(C.weekWord(new Date(2026, 11, 3)), '이번 주');
ok(C.weekOf(new Date(2026, 11, 7)).map((d) => d.getDate()).join() === '7,8,9,10,11', '월요일은 그 주 첫날');
console.log('cal-level 점검 통과 ' + n + '개');
