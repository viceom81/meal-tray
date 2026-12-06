// 시간표 활동 공통 수준 틀 점검: node weather/test/levelacts/tt-level.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as L from '../../js/tt-activity-logic.js';
import * as Q from '../../js/tt-level-logic.js';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
const K = require('../../js/level-kit.js').logic;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const mk = (kind, period, subject, s, e, name) => ({ kind, period, subject, startMin: s, endMin: e, name: name || (kind === 'class' ? period + '교시' : kind) });
const DAY = [mk('arrive', null, '', 520, 540, '등교·조회'), mk('class', 1, '자립생활', 540, 580), mk('class', 2, '즐거운생활', 590, 630), mk('class', 3, '슬기로운생활', 640, 680), mk('lunch', null, '', 680, 730, '점심'), mk('class', 4, '수학', 730, 770), mk('leave', null, '', 870, 900, '하교')];
const at = (h, m) => new Date(2026, 11, 2, h, m);
const rng = (seed) => () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
const D = L.material(DAY, 'day'), T = L.material(DAY, 'tt');

// 수준 3개 · 저장 키(틀의 jm.level.<id>) · 옛 4단계 이어받기
eq(Q.LEVELS.map((l) => l.short), ['쉬움', '보통', '어려움']); eq(Q.KIT_ID, 'ttact'); eq(K.storageKey(Q.KIT_ID), 'jm.level.ttact');
ok(K.storageKey('ttact') !== K.storageKey('timetable'), '옛 키 jm.level.timetable 과 겹치지 않아요');
eq(Q.LEGACY_MAP, { 1: 1, 2: 3, 3: 2, 4: 3 }); eq([0, 1, 3, 4].map(Q.clampLevel), [0, 1, 3, 0]);
const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
const st = mem(); K.saveRec('ttact', { level: 2, mat: 'tt' }, st); eq(K.loadRec('ttact', st).level, 2); eq(K.loadRec('timetable', st), {}, '다른 키는 비어 있어요');

// 쉬움: 지금 수업 그림 고르기 — 보기 2장, 정답은 지금(또는 곧 올) 칸
for (const [h, m, mode, period] of [[9, 10, 'now', 1], [10, 30, 'next', 3], [8, 30, 'first', null]]) {
  const f = L.focusFor(D, at(h, m)); ok(f.mode === mode, mode);
  for (let s = 1; s <= 20; s++) {
    const q = Q.buildQuestion(1, D, f, { pos: 0, k: 0 }, rng(s));
    ok(q.options.length === 2 && new Set(q.options.map((o) => o.id)).size === 2, '쉬움 보기 2장 서로 다름');
    ok(q.answer === 'b' + f.index && q.options.some((o) => o.id === q.answer), '쉬움 정답 칸 ' + q.answer);
    ok(Q.judge(q, q.answer) && !Q.judge(q, q.options.find((o) => o.id !== q.answer).id), '쉬움 판정');
    const a = q.options.find((o) => o.id === q.answer); eq(a.label, L.nameOf(D[f.index]), '이름 라벨 그대로');
    if (period) ok(D[f.index].period === period, '지금 교시');
  }
}
{ const q = Q.buildQuestion(1, T, L.focusFor(T, at(13, 30)), null, rng(3)); ok(q.answer === 'b0', '수업 끝 → 첫 시간 연습'); }

// 보통: 순서 맞추기 — 맨 처음부터 한 칸씩, 끝나면 처음으로. 보기 3장(정답 하나)
{
  const f = L.focusFor(D, at(9, 10)), s = { pos: 0, k: 0 }; const got = [];
  for (let i = 0; i < D.length * 2; i++) {
    const q = Q.buildQuestion(2, D, f, s, rng(i + 1));
    ok(q.options.length === 3, '보통 보기 3장'); ok(q.answer === 'b' + (i % D.length), '보통 정답 = ' + (i % D.length) + '번째 ' + q.answer);
    ok(q.slots.filter((x) => x.done).length === i % D.length && q.slots.length === D.length, '놓은 칸 수');
    ok(q.prompt === (i % D.length === 0 ? '맨 처음은 무엇일까요?' : '다음은 무엇일까요?'), '질문');
    got.push(L.nameOf(D[+q.answer.slice(1)])); ok(Q.judge(q, q.answer), '정답'); ok(q.options.filter((o) => Q.judge(q, o.id)).length === 1, '정답은 하나');
    Q.advance(s, 2, D.length);
  }
  eq(got.slice(0, D.length), D.map(L.nameOf), '하루 순서 그대로');
  const q2 = Q.buildQuestion(2, D, f, { pos: 0, k: 0 }, rng(5)); ok(L.orderOk(0, 0, q2.slots.map((x) => x.i)), '옛 순서 규칙(orderOk)과 같은 번호');
}

// 어려움: 다음 수업 · 시작 시각 · 오전점심오후 를 돌아가며(보기 3장)
{
  const f = L.focusFor(D, at(10, 30)), s = { pos: 0, k: 0 }; const kinds = [];
  for (let i = 0; i < 9; i++) {
    const q = Q.buildQuestion(3, D, f, s, rng(i + 11)); kinds.push(q.kind);
    ok(q.options.length === 3 && new Set(q.options.map((o) => o.id)).size === 3, '어려움 보기 3장 ' + q.kind);
    ok(q.options.filter((o) => Q.judge(q, o.id)).length === 1, '정답 하나 ' + q.kind);
    if (q.kind === 'next') { const c = q.cur; ok(q.answer === 'b' + (c + 1) && D[c + 1], '다음 칸이 정답'); ok(q.options.every((o) => /^\d+:\d\d$/.test(o.time)), '시각 표시'); }
    if (q.kind === 'time') { const t = q.target, a = q.options.find((o) => o.id === q.answer); eq(a.time, Q.fmtTime(D[t].startMin), '시작 시각 정답'); ok(q.options.every((o) => /^\d+:\d\d$/.test(o.time) && o.say.includes('시')), '시각 말'); }
    if (q.kind === 'part') ok(q.answer === L.partOf(D, q.target) && q.options.map((o) => o.label).join() === '오전,점심,오후', '오전/점심/오후 옛 규칙 그대로');
    Q.advance(s, 3, D.length);
  }
  eq(kinds, ['next', 'time', 'part', 'next', 'time', 'part', 'next', 'time', 'part']);
  eq(Q.fmtTime(540), '9:00'); eq(Q.sayTime(640), '10시 40분'); eq(Q.sayTime(600), '10시');
  // 모든 칸에서 시간 문제 정답이 그 칸의 시작 시각
  for (let k = 1; k < 3 * D.length; k += 3) { const q = Q.buildQuestion(3, D, f, { pos: 0, k }, rng(k)); eq(q.options.find((o) => o.id === q.answer).time, Q.fmtTime(D[q.target].startMin)); }
}
// 시간표 재료(교시·점심만)와 칸이 모자랄 때
{
  const q = Q.buildQuestion(3, T, L.focusFor(T, at(9, 10)), { pos: 0, k: 0 }, rng(2)); ok(q.options.length === 3 && T.some((b) => 'b' + T.indexOf(b) === q.answer));
  const one = Q.buildQuestion(1, [D[1]], { mode: 'now', index: 0 }, null, rng(1)); eq(one.kind, 'none'); ok(!Q.judge(one, ''), '칸 부족이면 정답 없음');
  const two = Q.buildQuestion(3, D.slice(1, 3), { mode: 'now', index: 0 }, { pos: 0, k: 0 }, rng(1)); ok(two.options.length >= 2 && Q.judge(two, two.answer));
}
console.log('tt-level 점검 통과 ' + n + '개');
