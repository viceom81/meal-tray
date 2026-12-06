// 글자 짝꿍 다이얼 조작 계산 점검: node weather/test/hangul/hangul-dial.test.mjs
// 수준별 다이얼 목록 · 순환 · 스냅(자석) · 방향 힌트 · 정답 판정 · 합성 모음/겹받침 한 항목 · 시작 칸
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../../js/hangul-logic.js'), D = require('../../js/hangul-dial.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const s = x => x.split('');

// ① 수준별 전체 목록: 쉬움 기본 자음 14·단모음 10 · 보통 +쌍자음·ㅐㅒㅔㅖ · 어려움 전부(받침 「없음」 맨 앞)
eq(D.fullList('easy', 'c'), s('ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'), '쉬움 자음 14 가나다 순');
eq(D.fullList('easy', 'v'), s('ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ'), '쉬움 모음 10');
eq(D.fullList('normal', 'c').length, 19, '보통 자음 19'); eq(D.fullList('normal', 'v').length, 14, '보통 모음 14');
eq(D.fullList(3, 'c').length, 19, '어려움 자음 19'); eq(D.fullList('hard', 'v').length, 21, '어려움 모음 21');
eq(D.fullList('hard', 'f').length, 28, '어려움 받침 없음+27'); eq(D.fullList('hard', 'f')[0], L.NONE, '받침 맨 앞 = 없음');
eq(D.fullList('hard', 'c').slice(0, 8), s('ㄱㄴㄷㄹㅁㅂㅅㅇ'), 'ㄱ에서 위로 밀면 ㄴㄷㄹㅁㅂㅅㅇ…');
ok(D.fullList('hard', 'v').includes('ㅘ') && D.fullList('hard', 'f').includes('ㄺ'), '합성 모음·겹받침은 한 항목');
ok(!D.fullList('hard', 'v').includes('') && new Set(D.fullList('hard', 'f')).size === 28, '빈칸·중복 없음');
// 모든 자모가 어려움 목록에 정확히 한 번
L.CHO.forEach(c => eq(D.fullList('hard', 'c').filter(x => x === c).length, 1, '자음 ' + c));
L.JUNG.forEach(v => eq(D.fullList('hard', 'v').filter(x => x === v).length, 1, '모음 ' + v));
L.JONG.filter(Boolean).forEach(f => eq(D.fullList('hard', 'f').filter(x => x === f).length, 1, '받침 ' + f));

// ② listFor: 쉬움 짧은 후보(정답 + 3, 가나다 순, 정답 한 번) · 보통·어려움 전체 · 목록 밖 정답은 제자리에 끼움
for (const c of s('ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ')) { const l = D.listFor('easy', 'c', c); eq(l.length, 4, '쉬움 4개 ' + c); eq(l.filter(x => x === c).length, 1, '정답 한 번 ' + c); eq(l, [...l].sort((a, b) => D.ORDER.c.indexOf(a) - D.ORDER.c.indexOf(b)), '순서 ' + c); }
for (const v of s('ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ')) { const l = D.listFor('easy', 'v', v); eq(l.length, 4); ok(l.includes(v)); ok(l.every(x => D.ORDER.v.includes(x))); }
eq(D.listFor('normal', 'c', 'ㄲ'), D.fullList('normal', 'c'), '보통 = 전체 순서');
eq(D.listFor('hard', 'v', 'ㅢ'), D.fullList('hard', 'v'));
const outE = D.listFor('easy', 'v', 'ㅘ', { short: false }); ok(outE.includes('ㅘ') && outE.length === 11, '목록 밖 정답(모든 글자 범위)도 들어가요');
ok(D.listFor('normal', 'f', 'ㄺ').includes('ㄺ'), '보통 받침 목록에 겹받침 정답 끼움');
const shortF = D.listFor('easy', 'f', 'ㄺ'); ok(shortF.includes('ㄺ') && shortF.length === 4 && !shortF.includes(L.NONE), '쉬움 겹받침 짧은 목록(없음 빼고)');
ok(D.listFor('easy', 'v', 'ㅘ').includes('ㅘ'), '쉬움 합성 모음 짧은 목록');
eq(D.listFor('hard', 'v2', 'ㅘ'), D.fullList('hard', 'v'), 'v2 → v 로 봐요');

// ③ 순환·시작 칸
eq(D.mod(-1, 14), 13); eq(D.mod(14, 14), 0); eq(D.mod(29, 14), 1);
const cl = D.fullList('normal', 'c'); eq(D.startFor('normal', cl, cl.indexOf('ㄴ')), 0, '보통은 ㄱ부터'); eq(D.startFor('normal', cl, 0), 1, '정답이 ㄱ이면 ㄴ부터');
const el = D.listFor('easy', 'c', 'ㄱ'); eq(D.startFor('easy', el, el.indexOf('ㄱ')), D.mod(el.indexOf('ㄱ') - 1, el.length), '쉬움은 정답 바로 아래 칸(끝에서 처음으로 순환)');
eq(D.startFor('hard', D.fullList('hard', 'f'), 0), 1, '어려움 받침 정답이 없음이면 ㄱ부터');

// ④ 스냅(자석): 놓은 자리 → 가장 가까운 칸, 자석이면 정답 근처에서 정답
eq(D.snapIndex(2.4, 14, 5, 0), 2); eq(D.snapIndex(2.6, 14, 5, 0), 3); eq(D.snapIndex(-0.6, 14, 5, 0), -1, '순환 전 값(음수도)');
eq(D.snapIndex(4.3, 14, 5, 0.78), 5, '쉬움 자석'); eq(D.snapIndex(4.3, 14, 5, 0.4), 4, '보통 약한 자석은 멀면 안 끌어요'); eq(D.snapIndex(4.7, 14, 5, 0.4), 5);
eq(D.snapIndex(18.6, 14, 5, 0.78), 19, '한 바퀴 돈 뒤에도 정답(5+14)으로'); eq(D.snapIndex(4.3, 14, 5, 0), 4, '어려움 자석 없음');
eq(D.magnetFor('easy'), 0.78); eq(D.magnetFor('normal'), 0.4); eq(D.magnetFor('hard'), 0);

// ⑤ 방향 힌트: 짧은 쪽(▲ +1 / ▼ -1)
eq(D.dirTo(0, 3, 14), 1); eq(D.dirTo(0, 12, 14), -1); eq(D.dirTo(5, 5, 14), 0); eq(D.dirTo(13, 1, 14), 1, '끝 → 처음 넘어서 위로');

// ⑥ 역할·정답·판정
const dak = L.jamoOf('닭'), gom = L.jamoOf('곰'), gwa = L.jamoOf('과'), a = L.jamoOf('아');
eq(D.rolesFor(dak, 'hard'), ['c', 'v', 'f']); eq(D.rolesFor(a, 'hard'), ['c', 'v', 'f'], '어려움은 받침 없는 글자도 받침 다이얼(없음)'); eq(D.rolesFor(a, 'easy'), ['c', 'v']);
eq(D.answerFor(dak, 'f'), 'ㄺ', '겹받침 한 항목'); eq(D.answerFor(gwa, 'v'), 'ㅘ', '합성 모음 한 항목'); eq(D.answerFor(a, 'f'), L.NONE); eq(D.answerFor(gom, 'v'), 'ㅗ');
eq(D.mapRoles(['c', 'v', 'v2', 'f', 'f2']), ['c', 'v', 'f']); eq(D.mapRoles(L.blanksOf({ kind: 'two', si: 1 }, dak, 'hard')), ['v', 'f']);
ok(D.judge('ㄺ', 'ㄺ') && !D.judge('ㄺ', 'ㄹ') && !D.judge('ㄱ', undefined), '정답 판정');
eq(D.passSound('ㄱ', 'c'), '그'); eq(D.passSound('ㄴ', 'c'), '느'); eq(D.passSound('ㄷ', 'c'), '드'); eq(D.passSound('ㅇ', 'c'), '', '소리 없는 ㅇ');
eq(D.passSound('ㅏ', 'v'), '아'); eq(D.passSound('ㅁ', 'f'), '음'); eq(D.passSound(L.NONE, 'f'), '없음'); eq(D.passSound('ㄺ', 'f'), '윽');

// ⑦ 낱말 끝까지(시뮬레이션): 어느 수준이든 정답까지 ▲만 눌러 도달 가능(순환), 만든 글자 = 원래 글자
for (const [lv, w] of [['easy', '아기'], ['hard', '감'], ['hard', '곰'], ['hard', '닭갈비'], ['normal', '고구마']]) {
  const P = L.planWord(lv, w, false);
  for (const si of P.build) {
    const sy = P.syls[si], got = {};
    for (const r of D.rolesFor(sy, lv)) {
      const lst = D.listFor(lv, r, D.answerFor(sy, r)), ai = lst.indexOf(D.answerFor(sy, r)); let i = D.startFor(lv, lst, ai), k = 0;
      while (lst[D.mod(i, lst.length)] !== D.answerFor(sy, r) && k < 60) { i++; k++; }
      ok(k < lst.length, w + ' ' + r + ' 한 바퀴 안에 도달'); got[r] = lst[D.mod(i, lst.length)];
    }
    eq(L.compose(got.c, got.v, got.f === L.NONE ? '' : (got.f || '')), sy.ch, w + ' ' + sy.ch + ' 조립');
  }
}
console.log('hangul-dial: ' + n + '개 통과');
