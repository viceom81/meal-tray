// 글자 짝꿍 「글자 보기 힌트」(잠깐 보기·고정 토글) 점검: node weather/test/hangul/hangul-peek.test.mjs
//   설정 합치기(옵션 → 저장값 → 기본) · 값 다듬기(1~6초, 0.5초 단위) · 기본 조건(쉬움·처음부터 보이기) ·
//   도움 기록 규칙(잠깐 보기 = 도움 1단계, 고정은 기본 조건보다 더 볼 때만, 설정 끄면 표시만) · 별 계산 · 저장 병합(다른 칸 그대로)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
const root = new URL('../../', import.meta.url).pathname.replace(/\/$/, '');
const L = require('../../js/hangul-logic.js');
const J = x => JSON.parse(JSON.stringify(x));
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// ① 기본값·값 다듬기
eq(J(L.PEEK_DEF), { peekSec: 2.5, peekFrame: true, showToggle: true, startShown: false, peekCountsHelp: true });
eq(L.clampPeek(2.5), 2.5); eq(L.clampPeek(0.2), 2.5, '0 이하·이상한 값 = 기본'); eq(L.clampPeek('x'), 2.5); eq(L.clampPeek(0.6), 1);
eq(L.clampPeek(9), 6); eq(L.clampPeek(1.26), 1.5, '0.5초 단위'); eq(L.clampPeek('4'), 4);
// ② 설정 합치기: 옵션 → 저장값 → 기본
eq(L.peekOpts({}, {}), J(L.PEEK_DEF), '아무것도 없으면 기본');
eq(L.peekOpts({ peekSec: 4, showToggle: false }, {}), { peekSec: 4, peekFrame: true, showToggle: false, startShown: false, peekCountsHelp: true }, '저장값');
eq(L.peekOpts({ peekSec: 4, showToggle: false }, { peekSec: 1, showToggle: true, startShown: true }), { peekSec: 1, peekFrame: true, showToggle: true, startShown: true, peekCountsHelp: true }, '옵션이 이겨요');
eq(L.peekOpts({ peekFrame: 'off', peekCountsHelp: 0 }, { startShown: '1' }).peekFrame, false); eq(L.peekOpts({ peekCountsHelp: 0 }).peekCountsHelp, false);
eq(L.peekOpts({ startShown: 'yes?' }).startShown, false, '모르는 값 = 기본');
eq(L.peekOpts(null, null).peekSec, 2.5); eq(L.peekOpts([], 'x').showToggle, true);
eq(L.peekOpts({ peekSec: 99 }).peekSec, 6);
// ③ 기본 조건: 쉬움은 늘 보이고 시작, 그 밖은 「처음부터 글자 보이기」
eq(L.showBase('easy', false), true); eq(L.showBase(1, false), true); eq(L.showBase('normal', false), false); eq(L.showBase('hard', true), true); eq(L.showBase('x', false), true, '모르는 수준 = 쉬움');
// ④ 도움 규칙
eq(L.peekIsHelp('peek', false, false), true, '잠깐 보기 = 늘 도움');
eq(L.peekIsHelp('peek', true, true), true, '쉬움에서도 잠깐 보기(틀에 비춤)는 도움');
eq(L.peekIsHelp('show', true, false), true, '보통: 학생이 켬 = 도움');
eq(L.peekIsHelp('show', true, true), false, '쉬움·처음부터 보이기로 켜진 것은 기본 조건 = 도움 아님');
eq(L.peekIsHelp('show', false, false), false, '꺼져 있으면 아님');
eq(L.peekIsHelp('x', true, false), false);
// ⑤ 기록 표시(markPeek)
let r = { w: '비', si: 0, r: 'v', j: 'ㅣ', wrong: 0, help: 0 };
L.markPeek(r, 'peek', true); eq(r.help, 1); eq(r.pk, 'peek'); ok(!L.isInd(r), '잠깐 보기 → 혼자 한 칸 아님');
L.markPeek(r, 'show', true); eq(r.pk, 'show', 'show 가 이겨요'); L.markPeek(r, 'peek', true); eq(r.pk, 'show');
r = { w: '비', r: 'v', j: 'ㅣ', wrong: 0, help: 3 }; L.markPeek(r, 'peek', true); eq(r.help, 3, '더 높은 도움 단계는 그대로');
r = { w: '비', r: 'v', j: 'ㅣ', wrong: 0, help: 0 }; L.markPeek(r, 'peek', false); eq(r.help, 0, '설정 끔 = 표시만'); eq(r.pk, 'peek'); ok(L.isInd(r), '설정 끔 → 혼자 한 칸');
eq(L.markPeek(null, 'peek', true), null); r = { help: 0 }; L.markPeek(r, 'nope', true); eq(r, { help: 0 });
// ⑥ 별 계산(summarize): 첫 낱말(같이)은 빼고, 글자를 본 칸은 도움 받음
const rec = (w, j, o) => Object.assign({ w, si: 0, r: 'c', j, wrong: 0, help: 0 }, o || {});
const mk = counts => {
  const a = [rec('아기', 'ㅇ'), rec('아기', 'ㄱ'), rec('비', 'ㅣ'), rec('나무', 'ㄴ'), rec('나무', 'ㅁ'), rec('고구마', 'ㄱ'), rec('고구마', 'ㅁ')];
  L.markPeek(a[2], 'peek', counts); L.markPeek(a[3], 'show', counts); return a;
};
let S = L.summarize(mk(true));
eq([S.n, S.ind, S.stars, S.peek], [5, 3, 2, 2], '도움으로 셈: 5칸 중 3칸 혼자 → 별 2 · 글자 본 칸 2');
ok(S.retry.includes('비') && S.retry.includes('나무'), '글자 본 낱말은 「틀린 것 다시」 후보');
S = L.summarize(mk(false));
eq([S.n, S.ind, S.stars, S.peek], [5, 5, 3, 2], '셈 안 함: 모두 혼자 → 별 3 · 표시는 남음');
// 도움 사다리와 같은 규칙: help ≥ 1 이면 같은 취급
eq(L.summarize([rec('a', 'ㄱ'), rec('b', 'ㄴ', { help: 1 }), rec('b', 'ㄷ')]).stars, L.summarize([rec('a', 'ㄱ'), rec('b', 'ㄴ', { pk: 'peek', help: 1 }), rec('b', 'ㄷ')]).stars);

// ⑦ 저장 병합: 톱니(saveRec)·관리 화면(writeRec)이 다른 칸(scope·input·level·hintSec·words·days)을 지우지 않아요
function sandbox() {
  const store = {}, ls = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  const g = { localStorage: ls, JMHangulLogic: L, JMHangulWords: require('../../js/hangul-words.js'), console, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } }, dispatchEvent() {}, addEventListener() {}, location: { search: '' } };
  g.window = g; g.self = g; vm.createContext(g); return { g, store };
}
{
  const { g, store } = sandbox();
  vm.runInContext(readFileSync(root + '/js/hangul-flip.js', 'utf8'), g);
  const base = { level: 2, scope: 'all', input: 'dial', hintSec: 6, words: { easy: ['아기'] }, days: { '2026-12-07': { n: 3, ind: 2 } } };
  store['jm.level.hangul'] = JSON.stringify(base);
  g.JMHangulFlip.saveRec({ peekSec: 4 }); g.JMHangulFlip.saveRec({ peekFrame: false }); g.JMHangulFlip.saveRec({ showToggle: false, startShown: true, peekCountsHelp: false });
  const s1 = JSON.parse(store['jm.level.hangul']);
  eq(s1, Object.assign({}, base, { peekSec: 4, peekFrame: false, showToggle: false, startShown: true, peekCountsHelp: false }), '톱니 저장 = 병합(scope·input·level·hintSec·words·days 그대로)');
  eq(L.peekOpts(s1), { peekSec: 4, peekFrame: false, showToggle: false, startShown: true, peekCountsHelp: false }, '저장값 → 설정');
  vm.runInContext(readFileSync(root + '/js/hangul-hooks-admin.js', 'utf8'), g);
  g.JMHangulHooksAdmin.writeRec({ peekSec: 1.5, showToggle: true });
  const s2 = JSON.parse(store['jm.level.hangul']);
  eq([s2.peekSec, s2.showToggle, s2.peekFrame, s2.scope, s2.input, s2.level, s2.hintSec], [1.5, true, false, 'all', 'dial', 2, 6], '관리 화면 저장도 병합');
  eq(J(s2.words), base.words); eq(J(s2.days), base.days);
  g.JMHangulFlip.saveRec({ scope: 'chunks' }); eq(JSON.parse(store['jm.level.hangul']).peekSec, 1.5, '범위 저장이 글자 보기 칸을 지우지 않음');
}
console.log('hangul-peek ok', n);
