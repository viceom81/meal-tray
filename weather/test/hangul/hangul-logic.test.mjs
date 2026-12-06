// 글자 짝꿍 계산 점검: node weather/test/hangul/hangul-logic.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../../js/hangul-logic.js'), W = require('../../js/hangul-words.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// ① 조합·분해 왕복(완성형 11172자 전부)과 공식
let rt = 0; for (let c = 0xAC00; c <= 0xD7A3; c++) { const ch = String.fromCharCode(c), d = L.decompose(ch); if (L.compose(d.c, d.v, d.f) !== ch) rt++; }
eq(rt, 0, '조합·분해 왕복'); n++;
eq(L.compose('ㄱ', 'ㅏ', 'ㅁ'), '감'); eq(L.compose('ㅇ', 'ㅏ'), '아'); eq(L.compose('ㄱ', 'ㅗ', L.NONE), '고', '「없음」은 받침 없음');
eq(L.compose('ㄱ', 'ㅏ', 'ㅁ').charCodeAt(0), 0xAC00 + (0 * 21 + 0) * 28 + 16, '0xAC00+(초*21+중)*28+종');
eq(L.decompose('곰'), { c: 'ㄱ', v: 'ㅗ', f: 'ㅁ' }); eq(L.decompose('아'), { c: 'ㅇ', v: 'ㅏ', f: '' }); eq(L.decompose('a'), null); eq(L.compose('x', 'ㅏ'), '');
// ② 모음 방향: 세로(ㅏㅐㅑㅒㅓㅔㅕㅖㅣ) · 가로(ㅗㅛㅜㅠㅡ) · 합성(ㅘㅙㅚㅝㅞㅟㅢ) — 2026-12-06 이중모음 전부 지원으로 개정(자세한 시험은 hangul-ext.test.mjs)
'ㅏㅑㅓㅕㅣㅐㅒㅔㅖ'.split('').forEach(v => eq(L.orientOf(v), 'v', v)); 'ㅗㅛㅜㅠㅡ'.split('').forEach(v => eq(L.orientOf(v), 'h', v));
'ㅘㅙㅚㅝㅞㅟㅢ'.split('').forEach(v => eq(L.orientOf(v), 'm', v)); ['', 'ㄱ', 'a'].forEach(v => eq(L.orientOf(v), null, '모음 아님 ' + v));
// 글자 틀 칸 비율(설계서 표 그대로): 세로 50:50 · 받침 60/40, 가로 55:45 · 받침 38·28·34, 칸이 틈 없이 100×100 을 채움
eq(L.layoutOf('v', false).c, [0, 0, 50, 100]); eq(L.layoutOf('v', true).f, [0, 60, 100, 40]); eq(L.layoutOf('h', false).v, [0, 55, 100, 45]); eq(L.layoutOf('h', true).c, [0, 0, 100, 38]); eq(L.layoutOf('h', true).v, [0, 38, 100, 28]); eq(L.layoutOf('h', true).f, [0, 66, 100, 34]);
['v', 'h'].forEach(o => [false, true].forEach(f => { const t = L.layoutOf(o, f), cells = f ? [t.c, t.v, t.f] : [t.c, t.v]; const area = cells.reduce((s, a) => s + a[2] * a[3], 0); eq(area, 10000, o + f + ' 틀을 꽉 채움'); }));

// ③ 낱말 검증: 기본 목록의 낱말은 모두 단모음·기본 자음·단순 받침(simpleProblems), 그림이 있음. 활동 낱말 규칙(wordProblems)은 한글 1~16글자 전부 허용
Object.keys(W.LISTS).forEach(id => W.LISTS[id].forEach(w => {
  eq(L.wordProblems(w), [], id + ' ' + w); eq(L.simpleProblems(w), [], id + ' 기본 범위 ' + w);
  L.syllables(w).forEach(s => { ok(L.CONS_OK.includes(s.c) && L.VOW_OK.includes(s.v) && (!s.f || L.FIN_OK.includes(s.f)), w + ' 자모가 목록 안'); ok(L.DIS[s.c] && L.DIS[s.v] && (!s.f || L.DIS[s.f]), w + ' 보기 짝이 있음'); ok(L.SND[s.c] != null && L.SND[s.v] != null, w + ' 소리값'); });
  ok(W.get(w).pic, w + ' 그림'); ok(W.get(w).levels.includes(id), w + ' 수준 태그 ' + id);
}));
['크레파스', '왜', '까치', '닭', '읽다', '일곱여덟'].forEach(w => { ok(!L.simpleOk(w), '기본 범위 밖 ' + w); ok(L.wordOk(w), '활동 낱말로는 허용 ' + w); });
['', 'abc', '우유2', '가나다라마바사아자차카타파하거너더'].forEach(w => ok(!L.wordOk(w), '거부 ' + w));
ok(L.simpleProblems('아이스크림콘아').some(x => x.includes('6글자'))); ok(L.wordProblems('가나다라마바사아자차카타파하거너더').some(x => x.includes('16글자')));
['easy', 'normal', 'hard'].forEach(id => W.LISTS[id].forEach(w => { const l = L.level(id); ok(w.length >= l.minLen && w.length <= l.maxLen, id + ' 글자 수 ' + w); }));
ok(W.LISTS.easy.every(w => !L.hasFinal(w)) && W.LISTS.normal.every(w => !L.hasFinal(w)), '쉬움·보통은 받침 없는 낱말');
ok(['감', '곰', '자동차', '아이스크림', '아이스크림콘'].every(w => L.hasFinal(w)), '어려움 받침 낱말');
eq(W.get('곰').n, 1); eq(W.get('아이스크림콘').n, 6); eq(W.get('왜').word, '왜', '이중모음 낱말도 항목'); eq(W.item('abc12'), null);
// 공급자 인터페이스(동기 예전 쓰임)
W.provider('시험', () => ['도라지', 'abc', { word: '새', pic: '<svg></svg>' }, '도라지']);
const fp = W.fromProviders({}); eq(fp.words.map(e => e.word), ['도라지', '새']); ok(fp.rejected.some(r => r.word === 'abc'), '한글 아닌 낱말 거부'); eq(fp.rejected.length >= 1, true);
W.provider('시험', null); eq(W.providers(), []);

// ④ 단계 계획·정답 한 개
const sy = L.syllables('감'), s0 = sy[0];
eq(L.plan('easy', 2, true).map(x => x.kind), ['see', 'seq', 'seq']); eq(L.plan('easy', 2, false).map(x => x.kind), ['seq', 'seq']);
eq(L.plan('normal', 3, true).map(x => x.kind), ['demo', 'one', 'one', 'one']); eq(L.plan('hard', 3, true).map(x => x.kind), ['seq', 'two', 'two']);
eq(L.rolesOf(L.syllables('아')[0], 'easy'), ['c', 'v']); eq(L.rolesOf(L.syllables('아')[0], 'hard'), ['c', 'v', 'f'], '어려움은 받침 칸이 열려요'); eq(L.rolesOf(s0, 'normal'), ['c', 'v', 'f']);
eq(L.blanksOf({ kind: 'one', si: 0 }, L.syllables('아')[0], 'normal'), ['v']); eq(L.blanksOf({ kind: 'one', si: 1 }, L.syllables('아')[0], 'normal'), ['c']); eq(L.blanksOf({ kind: 'one', si: 0 }, s0, 'normal'), ['f']);
eq(L.blanksOf({ kind: 'two', si: 1 }, s0, 'hard'), ['v', 'f']); eq(L.lockedOf({ kind: 'two', si: 1 }, s0, 'hard'), ['c']);
eq(L.answerOf(L.syllables('아')[0], 'f'), L.NONE); eq(L.answerOf(s0, 'f'), 'ㅁ');
let pools = 0, dup = 0;
['easy', 'normal', 'hard'].forEach((id, k) => { const lv = L.level(id);
  W.list({ level: id }).forEach(e => L.syllables(e.word).forEach(s => L.rolesOf(s, id).forEach(r => { for (let seed = 0; seed < 6; seed++) {
    const ans = L.answerOf(s, r), pool = L.poolFor(id, r, ans, seed); pools++;
    eq(pool.filter(p => L.judge({ r, j: ans }, p)).length, 1, id + ' ' + e.word + ' ' + r + ' 정답은 한 개');
    eq(pool.length, lv.nd + 1, id + ' 보기 수'); ok(pool.every(p => p.r === r), '같은 칸 조각만');
    if (new Set(pool.map(p => p.j)).size !== pool.length) dup++;
    if (r === 'f') ok(pool.every(p => p.j === L.NONE || L.FIN_OK.includes(p.j)), '받침 보기는 단순 받침·없음만');
    if (r === 'f' && id === 'hard') ok(pool.some(p => p.j === L.NONE), '어려움 받침 보기에는 「없음」 조각');
    if (r === 'c') ok(pool.every(p => L.CONS_ALL.includes(p.j)), '자음 보기 목록 안'); if (r === 'v') ok(pool.every(p => L.VOW_ALL.includes(p.j)), '모음 보기 목록 안'); } })));
});
eq(dup, 0, '보기에 같은 조각 두 번 없음'); ok(pools > 300);
ok(!L.judge({ r: 'c', j: 'ㄱ' }, { r: 'v', j: 'ㄱ' }), '칸이 다르면 오답'); ok(!L.judge({ r: 'c', j: 'ㄱ' }, { r: 'c', j: 'ㅋ' })); ok(!L.judge(null, { r: 'c', j: 'ㄱ' }));
eq(L.sndOf('ㄱ', 'c'), '그'); eq(L.sndOf('ㅇ', 'c'), ''); eq(L.sndOf('ㅁ', 'f'), '음'); eq(L.sndOf(L.NONE, 'f'), '받침이 없어요'); eq(L.sndOf('ㅏ', 'v'), '아');

// ⑤ 도움 사다리(시간 지연): 수준 배율 × 기다림, 틀린 뒤 첫 도움 1.2초, 2~10초로 제한
eq(L.hintDelays('normal', 4), [4000, 8000, 12000]); eq(L.hintDelays('easy', 4), [2400, 4800, 7200]); eq(L.hintDelays('hard', 4), [6000, 12000, 18000]); eq(L.hintDelays('normal', 4, true), [1200, 5200, 9200]);
eq(L.hintDelays('normal', 1), [2000, 4000, 6000]); eq(L.hintDelays('normal', 99), [10000, 20000, 30000]); eq(L.hintDelays('normal', 'x'), [4000, 8000, 12000]);
const hd = L.hintDelays('normal', 4); eq([0, 3999, 4000, 8000, 12000, 99999].map(t => L.hintStage(t, hd)), [0, 0, 1, 2, 3, 3]);

// ⑥ 별·결과: 도움 없이 맞힌 비율, 끝까지 하면 1개 이상(감점·실패 없음)
const R = (w, wrong, help) => ({ w, si: 0, r: 'c', j: 'ㄱ', wrong, help });
eq(L.stars([]), 0); eq(L.stars([R('a', 0, 0), R('a', 0, 0), R('a', 0, 0), R('a', 0, 0), R('a', 0, 0)]), 3); eq(L.stars([R('a', 0, 0), R('a', 0, 0), R('a', 0, 0), R('a', 0, 0), R('a', 1, 0)]), 3, '4/5 = .8 → 3');
eq(L.stars([R('a', 0, 0), R('a', 0, 0), R('a', 0, 0), R('a', 1, 0), R('a', 0, 2)]), 2, '3/5 → 2'); eq(L.stars([R('a', 0, 0), R('a', 2, 3), R('a', 0, 1), R('a', 1, 0)]), 1, '1/4 → 1'); eq(L.stars([R('a', 3, 3)]), 1, '전부 도움이어도 별 1개');
ok(L.isInd(R('a', 0, 0)) && !L.isInd(R('a', 1, 0)) && !L.isInd(R('a', 0, 1)));
const sm = L.summarize([{ w: '아기', si: 0, r: 'v', j: 'ㅏ', wrong: 0, help: 0 }, { w: '우유', si: 0, r: 'v', j: 'ㅜ', wrong: 2, help: 3 }, { w: '우유', si: 1, r: 'c', j: 'ㅇ', wrong: 0, help: 0 }, { w: '나무', si: 0, r: 'c', j: 'ㄴ', wrong: 0, help: 0 }]);
eq(sm.all, 4); eq(sm.n, 3, '첫 낱말(같이)은 별에서 뺌'); eq(sm.ind, 2); eq(sm.stars, 2); eq(sm.wrong, { 'ㅜ': 2 }); eq(sm.retry, ['우유']);
eq(L.summarize([R('아기', 0, 0), R('아기', 1, 0)]).n, 2, '낱말이 하나뿐이면 전부 셈');
eq(L.advice(1, 3, {}), 'up'); eq(L.advice(3, 3, {}), null, '마지막 수준은 권유 없음'); eq(L.advice(1, 2, {}), null);
eq(L.advice(1, 2, { '2026-12-01': { n: 10, ind: 8 }, '2026-12-02': { n: 10, ind: 7 }, '2026-12-03': { n: 10, ind: 9 }, '2026-12-04': { n: 10, ind: 7 }, '2026-12-05': { n: 10, ind: 2 } }), 'up', '5일 중 4일 70%↑');

// ⑦ 기록: 최근 20회만, 이름·메모는 저장하지 않음, 글자 키만
let log = []; for (let i = 0; i < 25; i++) log = L.addLog(log, { d: '2026-12-06', lv: 2, stars: 3, n: 5, ind: 4, wrong: { 'ㅗ': 1 }, name: '홍길동', memo: '메모', 이름: 'x' });
eq(log.length, 20, '최근 20회'); eq(Object.keys(log[0]).sort(), ['d', 'ind', 'lv', 'n', 'stars', 'wrong'], '이름·메모 칸 없음'); ok(!JSON.stringify(log).includes('홍길동') && !JSON.stringify(log).includes('메모'));
const c = L.cleanRec({ lv: 9, stars: 9, n: -3, ind: 'x', wrong: { 'ㅗ': 5, '홍길동입니다': 2, 'ㅜ': 300, '<b>': 1 }, d: '아무 날' });
eq(c.lv, 3); eq(c.stars, 3); eq(c.n, 0); eq(c.ind, 0); eq(c.wrong, { 'ㅗ': 5, 'ㅜ': 99 }, '자모·글자 키만'); ok(/^\d{4}-\d{2}-\d{2}$/.test(c.d));
eq(L.addLog('깨짐', { lv: 1 }).length, 1); eq(L.addLog([null, 3, { lv: 2 }], { lv: 1 }).length, 2);
let d = {}; for (let i = 1; i <= 20; i++) d = L.addDay(d, 5, 4, '2026-11-' + String(i).padStart(2, '0')); eq(Object.keys(d.days).length, 14, '하루 합계 최근 14일'); eq(L.addDay({}, 5, 4, '2026-12-01').days['2026-12-01'], { n: 5, ind: 4 });
eq(L.pickRound('easy', ['a', 'b', 'c', 'd', 'e'], 4), ['e', 'a', 'b']); eq(L.pickRound('easy', ['a'], 0), ['a']); eq(L.pickRound('easy', [], 0), []);

// ⑧ 글자 틀 배치: 4개 화면 × 글자 수 1~6 × 활성 번호 — 줄 상자 밖·겹침·축소 틀 64px 미만 없음
const BOX = [[1920, 1080, 1208, 697], [540, 1200, 505, 475], [844, 390, 614, 187], [1840, 2040, 1787, 1189]];
BOX.forEach(([vw, vh, W, H]) => { for (let cnt = 1; cnt <= 6; cnt++) for (let act = 0; act < cnt; act++) {
  const r = L.layoutFrames(cnt, W, H, act, { vw, vh }), tag = vw + 'x' + vh + ' n' + cnt + ' a' + act + ' ' + r.mode;
  r.rect.forEach((a, i) => { if (!a.vis) return; ok(a.x >= -1 && a.y >= -1 && a.x + a.w <= W + 1 && a.y + a.h <= H + 1, tag + ' 줄 상자 안 #' + i); ok(a.w >= 24, tag + ' 크기'); if (i !== act) ok(a.w >= L.FR_CFG.minSmall - 1 || r.mode === 'nb', tag + ' 축소 틀 64px↑ #' + i);
    r.rect.forEach((b, j) => { if (j <= i || !b.vis) return; const ow = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oh = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); ok(!(ow > 1 && oh > 1), tag + ' 겹침 #' + i + '/' + j); }); });
  ok(r.rect[act].w >= r.rect.filter((_, i) => i !== act && r.rect[i].vis).reduce((m, b) => Math.max(m, b.w), 0), tag + ' 활성 틀이 가장 큼');
  const f = L.layoutFrames(cnt, W, H, 0, { vw, vh, final: true }); f.rect.forEach((a, i) => { ok(a.x >= -1 && a.y >= -1 && a.x + a.w <= W + 1 && a.y + a.h <= H + 1, tag + ' 완성 상자 안'); });
} });
ok(L.layoutFrames(6, 1208, 697, 0, { vw: 1920, vh: 1080 }).F >= 360, '1920x1080 6글자 활성 틀 360px 이상'); eq(L.layoutFrames(2, 1208, 697, 0, { vw: 1920, vh: 1080 }).F, 507);

console.log('hangul-logic: ' + n + ' 검사 통과');
